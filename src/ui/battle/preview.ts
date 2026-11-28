/**
 * The exact attack preview as readable text (GAME_DESIGN.md 9.6): damage and
 * kills, the retaliation on the survivors, and every modifier that applied.
 * Pure: the screen renders these strings; the tests pin them.
 */

import { CREATURES, isCreatureId } from "../../data/creatures.ts";
import {
  ability,
  conditionKind,
  getStack,
  retaliationsLeft,
} from "../../core/battle/index.ts";
import type {
  AttackPreview,
  BattleCreatureStats,
  BattleStack,
  BattleState,
  DamageBreakdown,
  Rational,
  StackId,
  StrikeResult,
} from "../../core/battle/index.ts";

/** "Raptor" / "Raptors" for a count. */
export function creatureName(c: BattleCreatureStats, count: number): string {
  if (isCreatureId(c.id)) {
    const def = CREATURES[c.id];
    return count === 1 ? def.name : def.plural;
  }
  return c.name ?? c.id;
}

/** A multiplier with two decimals: 20/24 -> "0.83", 27/20 -> "1.35". */
export function formatMultiplier(m: Rational): string {
  // Round half up on the exact value, at two decimals.
  const hundredths = Math.floor((m.num * 200 + m.den) / (2 * m.den));
  return (hundredths / 100).toFixed(2);
}

function signed(n: number): string {
  return n >= 0 ? `+${n}` : `−${-n}`;
}

/** Percent bonus text: 140 -> "+40%", 50 -> "−50%". */
function percentText(percent: number): string {
  return `${signed(percent - 100)}%`;
}

/** The modifiers of one strike, as short labels. */
export function breakdownBonuses(b: DamageBreakdown): string[] {
  const out: string[] = [];
  if (b.heroAttack !== 0) out.push(`Hero ${signed(b.heroAttack)} Atk`);
  for (const m of b.attackModifiers)
    out.push(`${m.label} ${signed(m.amount)} Atk`);
  if (b.heroDefense !== 0) out.push(`Hero ${signed(b.heroDefense)} Def`);
  for (const m of b.defenseModifiers)
    out.push(`${m.label} ${signed(m.amount)} Def`);
  if (b.defending) out.push("Defending ×1.3 Def");
  for (const m of b.abilityMultipliers)
    out.push(`${m.label} ${percentText(m.percent)}`);
  if (b.rangedInMelee) out.push("Ranged in melee ½");
  return out;
}

/** "Atk 10 vs Def 6 → ×1.20". */
export function attackLine(b: DamageBreakdown): string {
  return `Atk ${b.attack} vs Def ${b.defense} → ×${formatMultiplier(b.multiplier)}`;
}

export interface StrikeSummary {
  readonly damage: number;
  readonly kills: number;
  /** Creatures in the struck stack before and after. */
  readonly before: number;
  readonly after: number;
  /** Top creature's HP after the strike, and the creature's full HP. */
  readonly topAfter: number;
  readonly hp: number;
  /** Name of the struck stack (by its count before the strike). */
  readonly victim: string;
  readonly attackLine: string;
  readonly bonuses: readonly string[];
}

/**
 * One summary of a stack's strikes on another (one or two blows): the
 * damage and kills of all of them and the modifiers that applied, with
 * those only the second one has named apart. `twice` labels the split.
 */
function summarizeBlows(
  first: StrikeResult,
  second: StrikeResult | null,
  twice: string,
  struck: BattleStack,
): StrikeSummary {
  const bonuses = breakdownBonuses(first.breakdown);
  const last = second ?? first;
  if (second !== null) {
    bonuses.push(`${twice}: ${first.damage} + ${second.damage}`);
    for (const b of breakdownBonuses(second.breakdown))
      if (!bonuses.includes(b)) bonuses.push(`2nd: ${b}`);
  }
  return {
    damage: first.damage + (second?.damage ?? 0),
    kills: first.kills + (second?.kills ?? 0),
    before: struck.count,
    after: last.targetCountAfter,
    topAfter: last.targetTopHpAfter,
    hp: struck.creature.hp,
    victim: creatureName(struck.creature, struck.count),
    attackLine: attackLine(first.breakdown),
    bonuses,
  };
}

/**
 * Lines for the Strikes that are not on the hovered pair (splash, breath),
 * one for each striker and victim, both blows together.
 */
function otherLines(
  state: BattleState,
  attackerId: StackId,
  strikes: readonly StrikeResult[],
): string[] {
  const pairs = new Map<string, StrikeResult[]>();
  for (const r of strikes) {
    const key = `${r.attackerId}>${r.targetId}`;
    pairs.set(key, [...(pairs.get(key) ?? []), r]);
  }
  return [...pairs.values()].map((list) => {
    const first = list[0] as StrikeResult;
    const by = getStack(state, first.attackerId);
    const on = getStack(state, first.targetId);
    const who =
      first.attackerId === attackerId
        ? "Also hits"
        : `${creatureName(by.creature, by.count)} ${conjugate("strike", by.count)}`;
    const damage = list.reduce((t, r) => t + r.damage, 0);
    const kills = list.reduce((t, r) => t + r.kills, 0);
    const killed =
      list[list.length - 1]?.targetCountAfter === 0
        ? ", all killed"
        : kills === 0
          ? ""
          : `, ${kills} killed`;
    return `${who} ${creatureName(on.creature, on.count)}: ${damage} damage${killed}`;
  });
}

export interface PreviewSummary {
  readonly verb: "Attack" | "Shoot";
  readonly attacker: string;
  readonly attackerCount: number;
  readonly target: string;
  readonly hexesMoved: number;
  /** null when no strike lands; see `noStrike`. */
  readonly strike: StrikeSummary | null;
  /** Other Strikes of the action (splash, breath, Bodyguard), as lines. */
  readonly others: readonly string[];
  /** Why no strike lands, e.g. "Wolf Riders die on the way: no attack". */
  readonly noStrike: string | null;
  /** null when there is no retaliation; see `noRetaliation`. */
  readonly retaliation: StrikeSummary | null;
  /** The retaliation comes before the attack (first strike). */
  readonly firstStrike: boolean;
  /** The attacker runs back to where it started (strike and return). */
  readonly returns: boolean;
  /** Why there is no retaliation; null when there is one or no strike. */
  readonly noRetaliation: string | null;
  /** Conditions applied, e.g. "Venomed on Orc Brutes (−3 Def, 2 rounds)". */
  readonly statuses: readonly string[];
}

/** The name of the attacker's ability that denies the retaliation, or null. */
function denies(
  state: BattleState,
  attacker: BattleStack,
  target: BattleStack,
  preview: AttackPreview,
): string | null {
  const action = preview.action;
  const ctx = {
    state,
    attacker:
      action.type === "attack" ? { ...attacker, hex: action.from } : attacker,
    defender: target,
    kind: "melee" as const,
    hexesMoved: preview.hexesMoved,
  };
  for (const id of attacker.creature.abilities) {
    const def = ability(id);
    if (def.preventsRetaliation?.(ctx, ctx.attacker)) return def.name;
  }
  return null;
}

/** Everything the preview panel shows for an attack or shot. */
export function summarizePreview(
  state: BattleState,
  preview: AttackPreview,
): PreviewSummary {
  const action = preview.action;
  const attacker = getStack(state, action.stackId);
  const target = getStack(state, action.targetId);
  const s = preview.strike;
  const strike: StrikeSummary | null =
    s === null
      ? null
      : summarizeBlows(s, preview.secondStrike, "Strikes twice", target);
  const attackerName = creatureName(attacker.creature, attacker.count);
  const targetName = creatureName(target.creature, target.count);
  const none = action.type === "shoot" ? "no shot" : "no attack";
  const where = preview.firstStrike
    ? "to the first strike"
    : action.type === "attack" && preview.hexesMoved > 0
      ? "on the way"
      : "first";
  const noStrike =
    preview.noStrike === "attackerDied"
      ? `${attackerName} ${conjugate("die", attacker.count)} ${where}: ${none}`
      : preview.noStrike === "targetDied"
        ? `${targetName} ${conjugate("die", target.count)} first: ${none}`
        : preview.noStrike === "averted"
          ? `The ${action.type === "shoot" ? "shot" : "attack"} never lands`
          : null;
  let retaliation: StrikeSummary | null = null;
  let noRetaliation: string | null = null;
  const r = preview.retaliation;
  if (r !== null) {
    retaliation = summarizeBlows(
      r,
      preview.secondRetaliation,
      "Retaliates twice",
      attacker,
    );
  } else if (s === null) {
    // No strike, nothing to retaliate against: `noStrike` says why.
  } else if (action.type === "shoot") {
    noRetaliation = "Shots are never retaliated";
  } else if (s.targetCountAfter === 0) {
    noRetaliation = "Target destroyed: no retaliation";
  } else {
    const denial = denies(state, attacker, target, preview);
    noRetaliation =
      denial !== null
        ? `${denial}: no retaliation`
        : target.retaliatedThisRound && retaliationsLeft(state, target) === 0
          ? "Already retaliated this round"
          : "No retaliation";
  }
  const statuses = preview.conditionsApplied.map((st) => {
    const holder = getStack(state, st.stackId);
    const name = creatureName(holder.creature, holder.count);
    const kind = conditionKind(st.kind).name;
    const clock =
      st.clock === null
        ? "until the battle ends"
        : `${st.clock} round${st.clock === 1 ? "" : "s"}`;
    return st.kind === "venomed"
      ? `${kind} on ${name} (−${st.size} Def, ${clock})`
      : `${kind} on ${name} (${clock})`;
  });
  return {
    verb: action.type === "shoot" ? "Shoot" : "Attack",
    attacker: attackerName,
    attackerCount: attacker.count,
    target: targetName,
    hexesMoved: preview.hexesMoved,
    strike,
    others: otherLines(state, action.stackId, preview.otherStrikes),
    noStrike,
    retaliation,
    firstStrike: preview.firstStrike,
    returns: preview.returnsTo !== null,
    noRetaliation,
    statuses,
  };
}

/**
 * "42 damage, 1 killed" / "12 damage, none killed" / "35 damage, all 7
 * killed" / "22 damage, the last one killed".
 */
export function strikeHeadline(s: StrikeSummary): string {
  if (s.after === 0) {
    const who = s.before === 1 ? "the last one" : `all ${s.before}`;
    return `${s.damage} damage, ${who} killed`;
  }
  const k = s.kills === 0 ? "none killed" : `${s.kills} killed`;
  return `${s.damage} damage, ${k}`;
}

/** "Trolls 3 \u2192 2, top 27/75 HP" / "Raptors 7 \u2192 0". */
export function stackChange(s: StrikeSummary): string {
  const counts = `${s.victim} ${s.before} \u2192 ${s.after}`;
  return s.after === 0 ? counts : `${counts}, top ${s.topAfter}/${s.hp} HP`;
}

/** A verb for a stack's count: ("attack", 1) -> "attacks"; plural stays. */
export function conjugate(verb: string, count: number): string {
  if (count !== 1) return verb;
  const [head = "", ...rest] = verb.split(" ");
  return [`${head}s`, ...rest].join(" ");
}
