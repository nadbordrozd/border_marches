/**
 * Hero effects in battle (RULES_V2 3, 4.6): how skills, feats, vows,
 * specialties and artifacts enter the battle grammar through the registry.
 *
 * - **Strike percentages and stack stats** (form 1 battle numbers: Onslaught,
 *   Bulwark, a Creature specialty, Vow of the Unlettered) become registered
 *   abilities with ids `hero-mod:<side>:...`. Every stack on the field
 *   carries both sides' hero abilities; each applies only while its owner
 *   fights for that side (RULES_V2 1.2: "a stack with hero bonuses takes
 *   them from the hero of the side it currently fights for"). The id
 *   encodes the numbers, so registration is lazy and deterministic.
 * - **Battle-start rules** (form 2) are `startRules` that name the effect
 *   {@link HERO_START_EFFECT} with the rule as JSON arguments.
 * - **Item acts** (form 4) are acts of kind "item" registered here; a side
 *   may use those its hero lists in `HeroBattleStats.itemActs`.
 * - **Rule switches** (form 5) travel in the game layer's battle profile
 *   (core/game/battle.ts) for the magic bead (bzc.9) to read.
 *
 * Speed from a stack-stats effect is added to the stack's creature stats
 * at setup ({@link heroSpeedBonus}): the grammar has no Speed hook for
 * abilities.
 */
import { LUCK_RETURNS } from "../../data/effects.ts";
import type {
  BattleStartRule,
  RoundStartRule,
  StackSelector,
  StrikeFilter,
} from "../../data/effects.ts";
import { getCreature, isCreatureId } from "../../data/creatures.ts";
import { isAlive } from "./abilities.ts";
import { healFromWounds } from "./creature-abilities.ts";
import { creatureFightValue } from "./damage.ts";
import {
  conditionKind,
  hasConditionKind,
  registerAbility,
  registerAct,
  registerEffect,
  type AbilityDef,
  type EffectFn,
} from "./registry.ts";
import { bears, canTeleportTo, effectiveSpeed, sideOf } from "./resolve.ts";
import { hexIndex, inBounds, neighbors, type Hex } from "./hex.ts";
import { otherSide, strongestOf } from "./rules.ts";
import type {
  BattleCreatureStats,
  ActTarget,
  BattleSide,
  BattleStack,
  BattleState,
  ConditionSpec,
  EffectRef,
  JsonValue,
  StrikeKind,
} from "./types.ts";

/** Prefix of every hero modifier ability id. */
export const HERO_ABILITY_PREFIX = "hero-mod:";

/** A Strike percentage from a hero's skill, feat or artifact. */
export interface HeroStrikeModifier {
  /** Display label, e.g. "Onslaught 2". */
  label: string;
  strike: StrikeFilter;
  direction: "dealt" | "taken";
  /** +10 is 10% more damage, -20 is 20% less. */
  percent: number;
  /** Only against a stack bearing one of these condition kinds. */
  targetBears?: readonly string[];
  /** Only for the side's strongest stack ({@link leadStackId}). */
  strongest?: true;
  /** Only in the battle's first so many rounds. */
  rounds?: number;
  /** Only while the stack Defends ("taken" only). */
  defending?: true;
}

/**
 * The side's strongest stack heals `percent` of the damage its Strikes
 * deal, bringing back its dead (Bloodstone Ring).
 */
export interface HeroDrainModifier {
  label: string;
  percent: number;
}

/** Flat stats for the side's stacks, or one creature's (a specialty). */
export interface HeroStackModifier {
  label: string;
  /** Creature id; every stack when absent. */
  creature?: string;
  attack: number;
  defense: number;
  speed: number;
  /** The other army's stacks instead of the hero's own. */
  side?: "enemy";
}

/** One creature's fight value (it is asked for on every Strike). */
const fightValues = new WeakMap<BattleCreatureStats, number>();
function creatureValue(c: BattleCreatureStats): number {
  let v = fightValues.get(c);
  if (v === undefined) {
    v = creatureFightValue(c);
    fightValues.set(c, v);
  }
  return v;
}

/**
 * The stack an artifact's "your strongest stack" names for the whole
 * battle (bead bzc.307): of the side's own living stacks (none summoned),
 * the one that was worth most when the battle began, so losses do not
 * move the bonus from stack to stack; when it dies the next one has it.
 */
export function leadStackId(
  stacks: readonly BattleStack[],
  side: BattleSide,
): string | null {
  let best: BattleStack | null = null;
  let bestValue = -1;
  for (const s of stacks) {
    if (s.owner !== side || s.summoned || !isAlive(s)) continue;
    const v = s.initialCount * creatureValue(s.creature);
    if (v > bestValue) {
      best = s;
      bestValue = v;
    }
  }
  return best?.id ?? null;
}

const registered = new Set<string>();

function strikeMatches(filter: StrikeFilter, kind: StrikeKind): boolean {
  if (filter === "all") return true;
  if (filter === "shot") return kind === "shot";
  return kind === "melee" || kind === "retaliation";
}

/** "A, B or C". */
function orList(items: readonly string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} or ${items[items.length - 1]}`;
}

/**
 * A Strike percentage in plain words, as the hero texts say it: "Strikes
 * by this side's stacks deal 25% more damage to Delayed or Slowed stacks
 * (hero)."
 */
export function strikeModifierText(m: HeroStrikeModifier): string {
  const amount = `${Math.abs(m.percent)}% ${m.percent < 0 ? "less" : "more"} damage`;
  const strikes =
    m.strike === "shot"
      ? "shots"
      : m.strike === "melee"
        ? "melee Strikes"
        : "Strikes";
  const names = (m.targetBears ?? []).map((k) =>
    hasConditionKind(k) ? conditionKind(k).name : k,
  );
  const upper = strikes.charAt(0).toUpperCase() + strikes.slice(1);
  if (m.strongest === true || m.defending === true) {
    const who = m.strongest === true ? "The strongest stack" : "A stack";
    const verb = m.direction === "dealt" ? "deals" : "takes";
    const from = m.direction === "dealt" ? "" : " from attacks";
    const when =
      (m.defending === true ? " while it Defends" : "") +
      (m.rounds === undefined
        ? ""
        : ` in the first ${m.rounds === 1 ? "round" : `${m.rounds} rounds`}`);
    return `${who} ${verb} ${amount}${from}${when}.`;
  }
  if (m.direction === "dealt") {
    const to = names.length > 0 ? ` to ${orList(names)} stacks` : "";
    return `${upper} by this side's stacks deal ${amount}${to} (hero).`;
  }
  const on = names.length > 0 ? `${orList(names)} stacks` : "stacks";
  return `${upper} against this side's ${on} deal ${amount} (hero).`;
}

/** Flat stats in plain words: "+2 Attack and +1 Defense for Squires (hero)." */
export function stackModifierText(m: HeroStackModifier): string {
  const parts: string[] = [];
  if (m.attack !== 0)
    parts.push(`${m.attack > 0 ? "+" : ""}${m.attack} Attack`);
  if (m.defense !== 0)
    parts.push(`${m.defense > 0 ? "+" : ""}${m.defense} Defense`);
  const who =
    m.creature === undefined
      ? "this side's stacks"
      : isCreatureId(m.creature)
        ? getCreature(m.creature).name
        : m.creature;
  return `${parts.join(" and ")} for ${who} (hero).`;
}

function key(text: string): string {
  return text.replace(/[^a-z0-9.-]+/gi, "_");
}

/** Whether a modifier's stack, round and Defend limits let it act now. */
function strikeApplies(
  m: HeroStrikeModifier,
  state: Pick<BattleState, "stacks" | "round">,
  side: BattleSide,
  owner: BattleStack,
): boolean {
  if (m.rounds !== undefined && state.round > m.rounds) return false;
  if (m.defending === true && !owner.defending) return false;
  return m.strongest !== true || leadStackId(state.stacks, side) === owner.id;
}

/**
 * Hero abilities that act on some stacks only, or some of the time: whether
 * each acts on this stack now. The stack's card shows them
 * ({@link heroStackNotes}); the rest are the whole army's.
 */
const notes = new Map<
  string,
  (state: BattleState, stack: BattleStack) => boolean
>();

/** The hero abilities acting on this very stack now, to show on its card. */
export function heroStackNotes(
  state: BattleState,
  stack: BattleStack,
): string[] {
  return stack.creature.abilities.filter(
    (id) =>
      id.startsWith(`${HERO_ABILITY_PREFIX}${sideOf(stack)}:`) &&
      notes.get(id)?.(state, stack) === true,
  );
}

/** The ability id of a Strike percentage of `side`, registered on first use. */
export function strikeAbilityId(
  side: BattleSide,
  m: HeroStrikeModifier,
): string {
  const bears = (m.targetBears ?? []).join("+");
  const only = [
    ...(m.strongest === true ? ["strongest"] : []),
    ...(m.rounds !== undefined ? [`rounds-${m.rounds}`] : []),
    ...(m.defending === true ? ["defending"] : []),
  ];
  const id = `${HERO_ABILITY_PREFIX}${side}:strike:${m.strike}:${m.direction}:${m.percent}:${bears}:${key(m.label)}${only.map((x) => `:${x}`).join("")}`;
  if (registered.has(id)) return id;
  registered.add(id);
  if (m.strongest === true || m.rounds !== undefined || m.defending === true)
    notes.set(id, (state, stack) => strikeApplies(m, state, side, stack));
  const percent = 100 + m.percent;
  registerAbility({
    id,
    name: m.label,
    description: strikeModifierText(m),
    damageMultiplier(ctx, owner) {
      if (sideOf(owner) !== side || !strikeMatches(m.strike, ctx.kind)) {
        return null;
      }
      const mine = m.direction === "dealt" ? ctx.attacker : ctx.defender;
      if (owner.id !== mine.id) return null;
      if (!strikeApplies(m, ctx.state, side, owner)) return null;
      if (
        m.targetBears !== undefined &&
        !ctx.defender.conditions.some((c) => m.targetBears?.includes(c.kind))
      ) {
        return null;
      }
      return { source: id, label: m.label, percent };
    },
  });
  return id;
}

/** The ability id of flat stack stats of `side`, registered on first use. */
export function stackAbilityId(
  side: BattleSide,
  m: HeroStackModifier,
): string | null {
  if (m.attack === 0 && m.defense === 0) return null;
  const id = `${HERO_ABILITY_PREFIX}${side}:stack:${m.creature ?? "*"}:${m.attack}:${m.defense}:${key(m.label)}`;
  if (registered.has(id)) return id;
  registered.add(id);
  const applies = (s: BattleStack): boolean =>
    sideOf(s) === side &&
    (m.creature === undefined || s.creature.id === m.creature);
  registerAbility({
    id,
    name: m.label,
    description: stackModifierText(m),
    attackModifier(ctx, owner) {
      if (owner.id !== ctx.attacker.id || !applies(owner) || m.attack === 0) {
        return null;
      }
      return { source: id, label: m.label, amount: m.attack };
    },
    defenseModifier(ctx, owner) {
      if (owner.id !== ctx.defender.id || !applies(owner) || m.defense === 0) {
        return null;
      }
      return { source: id, label: m.label, amount: m.defense };
    },
  });
  return id;
}

/** The ability id of a strongest-stack drain, registered on first use. */
export function drainAbilityId(side: BattleSide, m: HeroDrainModifier): string {
  const id = `${HERO_ABILITY_PREFIX}${side}:drain:${m.percent}:${key(m.label)}`;
  if (registered.has(id)) return id;
  registered.add(id);
  const applies = (
    state: Pick<BattleState, "stacks">,
    s: BattleStack,
  ): boolean => sideOf(s) === side && leadStackId(state.stacks, side) === s.id;
  notes.set(id, applies);
  const onStrike: AbilityDef["onStrike"] = (ctx, owner) => {
    if (owner.id !== ctx.attacker.id || !applies(ctx.state, owner)) return null;
    return (fx) => {
      const cause = fx.cause;
      if (cause === null || cause.type !== "damage") return;
      const dealt = cause.redirectedTo === null ? cause.hpLost : cause.damage;
      healFromWounds(fx, owner.id, Math.floor((dealt * m.percent) / 100));
    };
  };
  registerAbility({
    id,
    name: m.label,
    description: `The strongest stack heals ${m.percent}% of the damage it deals, bringing back its dead.`,
    drains: (state, owner) => applies(state, owner),
    onStrike,
  });
  return id;
}

/** Every hero ability id of one side's modifiers. */
export function heroAbilityIds(
  side: BattleSide,
  strikes: readonly HeroStrikeModifier[],
  stacks: readonly HeroStackModifier[],
  drains: readonly HeroDrainModifier[] = [],
): string[] {
  const out: string[] = [];
  for (const m of strikes) out.push(strikeAbilityId(side, m));
  for (const m of stacks) {
    const id = stackAbilityId(m.side === "enemy" ? otherSide(side) : side, m);
    if (id !== null) out.push(id);
  }
  for (const m of drains) out.push(drainAbilityId(side, m));
  return out;
}

/**
 * Speed a side's hero adds to stacks of one creature (stack-stats speed);
 * `whose` "enemy": what it takes from the other army's.
 */
export function heroSpeedBonus(
  stacks: readonly HeroStackModifier[],
  creature: string,
  whose: "own" | "enemy" = "own",
): number {
  let n = 0;
  for (const m of stacks) {
    if ((m.side ?? "own") !== whose) continue;
    if (m.creature === undefined || m.creature === creature) n += m.speed;
  }
  return n;
}

// ---------------------------------------------------------------- start rules

/** The effect id battle-start rules of heroes name. */
export const HERO_START_EFFECT = "hero-start";

/** Stacks of `side` chosen by a selector (ties to field order). */
export function selectStacks(
  stacks: readonly BattleStack[],
  side: BattleSide,
  selector: StackSelector,
  count = 1,
): BattleStack[] {
  const mine = stacks
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => isAlive(s) && sideOf(s) === side);
  if (selector === "all") return mine.map(({ s }) => s);
  const fv = (s: BattleStack): number =>
    s.count * creatureFightValue(s.creature);
  const pool =
    selector === "strongest-shooter"
      ? mine.filter(({ s }) => (s.creature.shots ?? 0) > 0)
      : mine;
  const measure = (s: BattleStack): number => {
    switch (selector) {
      case "strongest":
      case "strongest-shooter":
        return -fv(s);
      case "weakest":
        return fv(s);
      case "fastest":
        return -effectiveSpeed(s);
      case "slowest":
        return effectiveSpeed(s);
    }
  };
  return pool
    .sort((a, b) => measure(a.s) - measure(b.s) || a.i - b.i)
    .slice(0, count)
    .map(({ s }) => s);
}

const heroStart: EffectFn = (fx, args, owner) => {
  const rule = args as unknown as BattleStartRule & { source?: string };
  if (!hasConditionKind(rule.condition)) return; // kind not implemented yet
  const side = rule.side === "own" ? owner.side : otherSide(owner.side);
  const spec: ConditionSpec = {
    kind: rule.condition,
    ...(rule.size !== undefined ? { size: rule.size } : {}),
    clock: rule.clock,
    // A gateless Hold says so (CONTENT_ARTIFACTS 4); rules give no gate.
    gate: null,
    source: rule.source ?? owner.source,
  };
  for (const s of selectStacks(
    fx.state.stacks,
    side,
    rule.selector,
    rule.count,
  )) {
    if (rule.linkTo !== undefined) {
      const farSide =
        rule.linkTo.side === "own" ? owner.side : otherSide(owner.side);
      const far = selectStacks(
        fx.state.stacks,
        farSide,
        rule.linkTo.selector,
      )[0];
      if (far !== undefined) fx.link(s.id, far.id, spec);
    } else {
      fx.addCondition(s.id, spec);
    }
  }
};

registerEffect(HERO_START_EFFECT, heroStart);

/** A hero's battle-start rules as the setup's `startRules`. */
export function startRuleRefs(
  rules: ReadonlyArray<{ rule: BattleStartRule; source: string }>,
): EffectRef[] {
  return rules.map(({ rule, source }) => ({
    id: HERO_START_EFFECT,
    args: { ...rule, source } as unknown as JsonValue,
  }));
}

/** The fastest enemy stack misses its next turn (Winter's Pocket Watch). */
export const HERO_LATE_EFFECT = "hero-late";

registerEffect(HERO_LATE_EFFECT, (fx, _args, owner) => {
  const s = selectStacks(fx.state.stacks, otherSide(owner.side), "fastest")[0];
  if (s !== undefined) fx.missTurn(s.id);
});

/** The effect an artifact's rule for the start of every round names. */
export const HERO_ROUND_EFFECT = "hero-round";

/** HP the stack has lost since the battle began. */
export function missingHp(s: BattleStack): number {
  const now = s.count > 0 ? (s.count - 1) * s.creature.hp + s.topHp : 0;
  return s.initialCount * s.creature.hp - now;
}

/** The side's living stack that has lost the most HP, or null. */
export function mostWounded(
  stacks: readonly BattleStack[],
  side: BattleSide,
): BattleStack | null {
  let best: BattleStack | null = null;
  let bestLoss = 0;
  for (const s of stacks) {
    if (!isAlive(s) || sideOf(s) !== side) continue;
    const loss = missingHp(s);
    if (loss > bestLoss) {
      best = s;
      bestLoss = loss;
    }
  }
  return best;
}

registerEffect(HERO_ROUND_EFFECT, (fx, args, owner) => {
  const rule = args as unknown as {
    act: RoundStartRule["act"];
    amount: number;
  };
  if (rule.act === "hearten") {
    if (fx.state.round !== rule.amount) return;
    for (const s of selectStacks(fx.state.stacks, owner.side, "all"))
      fx.addCondition(s.id, { kind: "heartened" });
    return;
  }
  if (rule.act === "luck") {
    if (fx.state.round !== LUCK_RETURNS) return;
    const without = fx.state.stacks.filter(
      (s) => !s.conditions.some((c) => c.kind === "lucky"),
    );
    for (const s of selectStacks(without, owner.side, "strongest", rule.amount))
      fx.addCondition(s.id, { kind: "lucky" });
    return;
  }
  if (rule.act === "heal") {
    const s = mostWounded(fx.state.stacks, owner.side);
    if (s !== null) fx.heal(s.id, rule.amount, { revive: true });
    return;
  }
  const foe = strongestOf(fx.state.stacks, otherSide(owner.side), 1)[0];
  if (foe !== undefined)
    fx.harm(foe.id, rule.amount, { lightningOf: owner.side });
});

/** A hero's round-start rules (`amount` with its level) for the setup. */
export function roundRuleRefs(
  rules: ReadonlyArray<{
    act: RoundStartRule["act"];
    amount: number;
    source: string;
  }>,
): EffectRef[] {
  return rules.map(({ act, amount, source }) => ({
    id: HERO_ROUND_EFFECT,
    args: { act, amount, source },
  }));
}

// ---------------------------------------------------------------- item acts

/** The side the active stack (the hero's acting stack) fights for. */
function actorSide(state: BattleState, actorId: string): BattleSide | null {
  const a = state.stacks.find((x) => x.id === actorId);
  return a === undefined ? null : sideOf(a);
}

/** The living stack of the hero's side a target names, or a refusal. */
function ownTarget(
  state: BattleState,
  actorId: string,
  t: ActTarget | undefined,
): BattleStack | string {
  if (t === undefined || !("stack" in t)) return "choose one of your stacks";
  const s = state.stacks.find((x) => x.id === t.stack);
  if (s === undefined || !isAlive(s)) return "no such stack";
  return sideOf(s) === actorSide(state, actorId)
    ? s
    : "the stack must be one of yours";
}

function ownStacks(state: BattleState, actorId: string): BattleStack[] {
  const side = actorSide(state, actorId);
  return state.stacks.filter((s) => isAlive(s) && sideOf(s) === side);
}

/** A Pinch of Sand (CONTENT_ARTIFACTS 5): one own stack, an extra turn. */
registerAct({
  id: "a-pinch-of-sand",
  name: "A Pinch of Sand",
  text: "One of your stacks takes an extra turn, right after this one.",
  kind: "item",
  targets: 1,
  targetKinds: ["stack"],
  check(state, actorId, targets) {
    const s = ownTarget(state, actorId, targets[0]);
    if (typeof s === "string") return s;
    if (bears(s, "cannotAct")) return "the stack cannot act";
    return s.extraTurnRound === state.round
      ? "the stack has had its extra turn this round"
      : null;
  },
  aiTargets: (state, actorId) =>
    ownStacks(state, actorId).map((s) => [{ stack: s.id }]),
  resolve(fx, _actorId, targets) {
    const t = targets[0];
    if (t !== undefined && "stack" in t) fx.extraTurn(t.stack);
  },
});

/** Free neighbours of `hex` the stack could stand on. */
function landings(state: BattleState, s: BattleStack, hex: Hex): Hex[] {
  return neighbors(hex).filter(
    (h) => inBounds(h) && canTeleportTo(state, s.id, h),
  );
}

/**
 * The Bellhop's Cap (CONTENT_ARTIFACTS 3): one own stack to any free hex.
 * Targets: { stack }, { hex }.
 */
registerAct({
  id: "the-bellhops-cap",
  name: "The Bellhop's Cap",
  text: "Move one of your stacks to any free hex.",
  kind: "item",
  targets: 2,
  targetKinds: ["stack", "hex"],
  check(state, actorId, targets) {
    const s = ownTarget(state, actorId, targets[0]);
    if (typeof s === "string") return s;
    const to = targets[1];
    if (to === undefined || !("hex" in to)) return "choose a free hex";
    return inBounds(to.hex) && canTeleportTo(state, s.id, to.hex)
      ? null
      : "the hex is not free";
  },
  // The AI brings its two strongest melee stacks beside the strongest
  // enemies, shooters first.
  aiTargets(state, actorId) {
    const side = actorSide(state, actorId);
    if (side === null) return [];
    const mine = strongestOf(state.stacks, side, 7)
      .filter((s) => (s.creature.shots ?? 0) === 0)
      .slice(0, 2);
    const foes = strongestOf(state.stacks, otherSide(side), 7);
    const shooters = foes.filter((s) => s.shotsLeft > 0);
    const goals = [...shooters, ...foes.filter((s) => s.shotsLeft <= 0)].slice(
      0,
      3,
    );
    const seen = new Set<string>();
    return mine.flatMap((s) =>
      goals.flatMap((g) =>
        landings(state, s, g.hex)
          .slice(0, 2)
          .flatMap((hex) => {
            const k = `${s.id}:${hexIndex(hex)}`;
            if (seen.has(k)) return [];
            seen.add(k);
            return [[{ stack: s.id }, { hex }]];
          }),
      ),
    );
  },
  resolve(fx, _actorId, targets) {
    const [who, to] = targets;
    if (who === undefined || !("stack" in who)) return;
    if (to !== undefined && "hex" in to) fx.teleport(who.stack, to.hex);
  },
});

/** Cider Flask's Heal (CONTENT_ARTIFACTS 3). */
export const CIDER_FLASK_HEAL = 150;

/** Cider Flask: one own stack that has lost health heals, reviving. */
registerAct({
  id: "cider-flask",
  name: "Cider Flask",
  text: `One of your stacks heals ${CIDER_FLASK_HEAL} HP, bringing back its dead.`,
  kind: "item",
  targets: 1,
  targetKinds: ["stack"],
  check(state, actorId, targets) {
    const s = ownTarget(state, actorId, targets[0]);
    if (typeof s === "string") return s;
    return missingHp(s) > 0 ? null : "the stack has lost no health";
  },
  aiTargets: (state, actorId) =>
    ownStacks(state, actorId)
      .filter((s) => missingHp(s) > 0)
      .map((s) => [{ stack: s.id }]),
  resolve(fx, _actorId, targets) {
    const t = targets[0];
    if (t !== undefined && "stack" in t)
      fx.heal(t.stack, CIDER_FLASK_HEAL, { revive: true });
  },
});

/**
 * Every artifact `itemActs` entry: registered here, except the Conch of
 * the Deep (NAVAL 7.4), which summons the magic's Hermit Crab and so is
 * registered by core/magic (registerSpells).
 */
export const ITEM_ACT_IDS: readonly string[] = [
  "a-pinch-of-sand",
  "the-bellhops-cap",
  "cider-flask",
  "conch-of-the-deep",
];
