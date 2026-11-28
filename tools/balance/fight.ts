/**
 * One battle through the real engine, and the policies that play it (bead
 * border_marches-bzc.180).
 *
 * Three ways to play a side:
 *
 * - `ai`: the game's battle AI in full mode (what neutrals, auto-combat and
 *   quick battle use).
 * - `brawl`: a scripted all-in fighter for creature duels: shoot, else take
 *   the best attack, else close in. The battle AI often refuses to engage
 *   when each side is a single melee stack (both walk around until the
 *   round limit), so duels need a policy that always fights.
 * - `careful`: a scripted cautious player for army-versus-guard fights:
 *   shoot first, attack only on good trades while it out-shoots the guard,
 *   otherwise wait for the guard to come.
 *
 * `brawl` and `careful` ask the AI only for a creature's cast or activated
 * ability.
 */
import {
  activeStack,
  applyAction,
  chooseAiAction,
  createAiMemo,
  createBattle,
  creatureFightValue,
  creaturePagesLeft,
  effectiveSpeed,
  hexDistance,
  legalActions,
  previewAttack,
  ability,
} from "../../src/core/battle/index.ts";
import type {
  AttackAction,
  BattleAction,
  BattleSetup,
  BattleSide,
  BattleStack,
  BattleState,
  Hex,
} from "../../src/core/battle/index.ts";
import "../../src/core/battle/stray-abilities.ts";
import "../../src/core/battle/sea-abilities.ts";
import { registerSpells } from "../../src/core/magic/index.ts";
import type { Faction, Rules, Unit } from "./units.ts";

registerSpells();

export type Policy = "ai" | "brawl" | "careful";

export interface ArmyStack {
  readonly unit: Unit;
  readonly count: number;
}

export interface Army {
  readonly faction: Faction | null;
  readonly hero: { readonly attack: number; readonly defense: number } | null;
  readonly stacks: readonly ArmyStack[];
}

export interface Loss {
  /** Fight value lost to the enemy's own melee attacks. */
  melee: number;
  /** ... to retaliations against our attacks. */
  retaliation: number;
  /** ... to shots. */
  shot: number;
  /** ... to everything else (area extras, Harm, burns). */
  other: number;
}

export interface Fought {
  readonly winner: BattleSide | null;
  readonly limit: boolean;
  readonly rounds: number;
  /**
   * Share of each side's starting fight value still there after the battle,
   * in whole creatures (the top creature heals): what attrition counts.
   */
  readonly left: Record<BattleSide, number>;
  /** The same by hit points left: how close a duel was. */
  readonly leftHp: Record<BattleSide, number>;
  /** Fight value the attacker lost, by cause (gross: heals not taken off). */
  readonly attackerLoss: Loss;
}

function setupOf(
  rules: Rules,
  seed: number,
  attacker: Army,
  defender: Army,
): BattleSetup {
  const side = (army: Army) => {
    const starts = army.faction === null ? [] : rules.startRules(army.faction);
    return {
      hero: army.hero,
      stacks: army.stacks.map((s, slot) => ({
        creature: s.unit.stats,
        count: s.count,
        slot,
        native: s.unit.native,
      })),
      ...(starts.length > 0
        ? { startRules: starts.map((id) => ({ id })) }
        : {}),
    };
  };
  return { seed, attacker: side(attacker), defender: side(defender) };
}

function armyValue(army: Army): number {
  return army.stacks.reduce(
    (t, s) => t + s.count * creatureFightValue(s.unit.stats),
    0,
  );
}

// ---------------------------------------------------------------------------
// Scripted policies

const isShooter = (s: BattleStack): boolean =>
  (s.creature.shots ?? 0) > 0 && s.shotsLeft > 0;

function punch(s: BattleStack): number {
  return s.count * s.creature.damage;
}

/** Value of `hp` hit points of a stack. */
function worth(s: BattleStack, hp: number): number {
  return (hp * creatureFightValue(s.creature)) / s.creature.hp;
}

function find(state: BattleState, id: string): BattleStack {
  return state.stacks.find((s) => s.id === id) as BattleStack;
}

/** Hexes a melee stack could strike next turn (distance check only). */
function reaches(enemy: BattleStack, hex: Hex): boolean {
  return hexDistance(enemy.hex, hex) <= effectiveSpeed(enemy) + 1;
}

function exposure(state: BattleState, me: BattleStack, hex: Hex): number {
  let total = 0;
  for (const e of state.stacks) {
    if (e.count <= 0 || e.side === me.side || !reaches(e, hex)) continue;
    total += worth(me, Math.min(punch(e), me.count * me.creature.hp));
  }
  return total;
}

/** A walk back to the starting hex, for Strike and Return. */
function walksBack(s: BattleStack): boolean {
  return s.creature.abilities.some(
    (a) => (ability(a).walkAfterAttack ?? 0) >= 6,
  );
}

function strikeScore(state: BattleState, action: AttackAction): number {
  const p = previewAttack(state, action);
  let gain = 0;
  let cost = 0;
  const me = find(state, action.stackId);
  for (const e of p.chain) {
    if (e.type !== "damage" && e.type !== "harm") continue;
    const target = find(state, e.targetId);
    const lost =
      e.type === "damage"
        ? e.hpLost
        : Math.min(e.harm, target.count * target.creature.hp);
    if (target.side === me.side) cost += worth(target, lost);
    else {
      gain += worth(target, lost);
      // Killing the last shooters is what stops the bleeding.
      if (isShooter(target)) gain += 0.3 * worth(target, lost);
    }
  }
  return gain - cost;
}

function best<T>(items: readonly T[], score: (t: T) => number): T | null {
  let out: T | null = null;
  let top = -Infinity;
  for (const item of items) {
    const v = score(item);
    if (v > top) {
      top = v;
      out = item;
    }
  }
  return out;
}

function scripted(state: BattleState, careful: boolean): BattleAction {
  const me = activeStack(state) as BattleStack;
  const legal = legalActions(state);
  const special =
    creaturePagesLeft(me).length > 0 ||
    me.creature.abilities.some(
      (a) => ability(a).act !== undefined && !me.abilitiesUsed.includes(a),
    );
  if (special) {
    const choice = chooseAiAction(state, { mode: "fast" });
    if (choice.type === "creatureCast" || choice.type === "ability")
      return choice;
  }
  const shots = legal.filter(
    (a): a is AttackAction => a.type === "shoot" && a.swapWith === undefined,
  );
  if (shots.length > 0)
    return best(shots, (a) => strikeScore(state, a)) as AttackAction;

  const enemies = state.stacks.filter((e) => e.count > 0 && e.side !== me.side);
  const back = walksBack(me);
  const attacks = legal
    .filter(
      (a): a is Extract<AttackAction, { type: "attack" }> =>
        a.type === "attack" && a.swapWith === undefined,
    )
    .map((a) => (back ? { ...a, after: me.hex } : a));
  const attackValue = (a: Extract<AttackAction, { type: "attack" }>) =>
    strikeScore(state, a) -
    (careful ? 0.25 * exposure(state, me, a.after ?? a.from) : 0);
  const attack = best(attacks, attackValue);

  // Out-shooting the enemy means it has to come to us.
  const shooting = (side: BattleSide) =>
    state.stacks
      .filter((s) => s.count > 0 && s.side === side && isShooter(s))
      .reduce((t, s) => t + punch(s), 0);
  const other: BattleSide = me.side === "attacker" ? "defender" : "attacker";
  const hold =
    careful && state.round <= 6 && shooting(me.side) > shooting(other) * 1.2;

  if (attack !== null && (!hold || attackValue(attack) > 0)) return attack;

  const canWait = legal.some((a) => a.type === "wait");
  const enemyToCome = state.queue.some(
    (id) => find(state, id).side !== me.side,
  );
  if (canWait && enemyToCome) return { type: "wait", stackId: me.id };

  // A stack that stokes on Defend does so while melee enemies are coming.
  const stokes = me.creature.abilities.includes("stoke");
  const steam = me.conditions.find((c) => c.kind === "steam")?.size ?? 0;
  const nearest = Math.min(...enemies.map((e) => hexDistance(e.hex, me.hex)));
  if (
    stokes &&
    steam < 2 &&
    state.round <= 6 &&
    enemies.every((e) => !isShooter(e)) &&
    nearest > effectiveSpeed(me) + 1
  )
    return { type: "defend", stackId: me.id };

  if (hold) return { type: "defend", stackId: me.id };

  const moves = legal.filter(
    (a): a is Extract<BattleAction, { type: "move" }> =>
      a.type === "move" && a.swapWith === undefined,
  );
  const approach = (hex: Hex) =>
    Math.min(...enemies.map((e) => hexDistance(e.hex, hex)));
  const step = best(moves, (m) => {
    const safe =
      careful && state.round <= 4
        ? -0.02 * exposure(state, me, m.to) - approach(m.to)
        : -approach(m.to);
    return safe;
  });
  if (step !== null && approach(step.to) < nearest) return step;
  return { type: "defend", stackId: me.id };
}

// ---------------------------------------------------------------------------
// The fight

/**
 * The proposed Rise Again: a stack that gets up has a third of the health
 * it started with (the engine's own rule is a third of its count). Patched
 * onto the state after the engine's get-up.
 */
function getUpByHealth(state: BattleState, id: string): BattleState {
  return {
    ...state,
    stacks: state.stacks.map((s) => {
      if (s.id !== id) return s;
      const hp = Math.ceil((s.initialCount * s.creature.hp) / 3);
      const count = Math.ceil(hp / s.creature.hp);
      return { ...s, count, topHp: hp - (count - 1) * s.creature.hp };
    }),
  };
}

export function fight(
  rules: Rules,
  attacker: Army,
  defender: Army,
  policy: { readonly attacker: Policy; readonly defender: Policy },
  seed: number,
  mode: "full" | "fast" = "full",
): Fought {
  let state = createBattle(setupOf(rules, seed, attacker, defender)).state;
  const loss: Loss = { melee: 0, retaliation: 0, shot: 0, other: 0 };
  const memo = createAiMemo();
  let guard = 0;
  while (state.winner === null) {
    if (++guard > 4000) throw new Error("battle did not end");
    const me = activeStack(state) as BattleStack;
    const how = policy[me.side];
    const action =
      how === "ai"
        ? chooseAiAction(
            state,
            mode === "fast" ? { mode, memo } : { mode: "full" },
          )
        : scripted(state, how === "careful");
    const before = state;
    const step = applyAction(state, action);
    state = step.state;
    if (rules.risenStay)
      for (const e of step.events)
        if (e.type === "getUp") state = getUpByHealth(state, e.stackId);
    for (const e of step.events) {
      if (e.type !== "damage" && e.type !== "harm") continue;
      const target = before.stacks.find((s) => s.id === e.targetId);
      if (target === undefined || target.owner !== "attacker") continue;
      const lost =
        e.type === "damage"
          ? e.hpLost
          : Math.min(e.harm, target.count * target.creature.hp);
      const value = worth(target, lost);
      if (e.type === "harm") loss.other += value;
      else if (e.kind === "melee") loss.melee += value;
      else if (e.kind === "retaliation") loss.retaliation += value;
      else if (e.kind === "shot") loss.shot += value;
      else loss.other += value;
    }
  }
  const limit = state.endReason === "roundLimit";
  const left = { attacker: 0, defender: 0 };
  const leftHp = { attacker: 0, defender: 0 };
  for (const side of ["attacker", "defender"] as const) {
    const army = side === "attacker" ? attacker : defender;
    // At the round limit the loser flees (RULES_V2 1.12).
    if (limit && state.winner !== side) continue;
    let value = 0;
    let byHp = 0;
    for (const s of state.stacks) {
      if (s.owner !== side || s.summoned || s.count <= 0) continue;
      byHp += worth(s, (s.count - 1) * s.creature.hp + s.topHp);
      if (s.risen === true && !rules.risenStay) continue;
      value += s.count * creatureFightValue(s.creature);
    }
    left[side] = value / Math.max(1, armyValue(army));
    leftHp[side] = byHp / Math.max(1, armyValue(army));
  }
  return {
    winner: state.winner,
    limit,
    rounds: state.round,
    left,
    leftHp,
    attackerLoss: loss,
  };
}
