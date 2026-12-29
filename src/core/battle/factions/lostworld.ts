/**
 * The Lost World (FACTION_LOST_WORLD.md): Running Start (birthright), the
 * six units' abilities, the three Drills, the Stamping Ground's flag and
 * the Hot Springs (granted to natives by the battle resolver while their
 * owner holds the buildings) and the Beastcaller's Command, Tame. The
 * Chieftain's Stampede is common.ts's. War Paint is a faction page (the
 * magic catalogue's FACTION_PAGES) that the Shamans cast.
 *
 * Engine pieces they lean on: the Strike context's `run` (the hex
 * distance from where the attacker began its turn, engine.ts), strikes
 * twice and strike and return made conditional on it (`minRun`), the
 * battle-start hook (Spear Toss, the Hot Springs), the push and its "no
 * longer adjacent, no retaliation" (Ram's, for Gore) and `stackKey` on
 * multipliers (Roar).
 *
 * The MVP abilities (Mob, Venom, Pack Hunter, War Drums, Charge, Terror)
 * stay registered in abilities.ts for old saves.
 */

import { COMMANDS } from "../../../data/classes.ts";
import { withinReach } from "../abilities.ts";
import { hexDistance, isAdjacent } from "../hex.ts";
import { hasConditionKind, registerAbility, registerAct } from "../registry.ts";
import { stackTotalHp } from "../resolve.ts";
import { stackValue } from "../rules.ts";
import type { BattleStack, BattleState, StackId } from "../types.ts";
import {
  commandC,
  enemiesOf,
  oneEach,
  sideFlags,
  stackOf,
  targetStack,
} from "./common.ts";

/** Side flag: the Stamping Ground, Running Start may reach +12. */
export const STAMPING_GROUND = "stamping-ground";

/** Running Start: Attack per hex of run, and its caps (FACTION_LOST_WORLD 3). */
export const RUN_ATTACK_PER_HEX = 2;
export const RUN_ATTACK_MAX = 8;
export const RUN_ATTACK_MAX_STAMPING = 12;
/** Spear Toss: the shot Strike's percentage. */
export const SPEAR_TOSS_PERCENT = 50;
/** Pounce and Fern Dash: the run that makes the Raptors strike twice. */
export const POUNCE_RUN = 3;
/** Roar: Strikes by enemies next to the T-Rexes. */
export const ROAR_PERCENT = 75;
/** Tame's gate: 60 + 60 x C hit points. */
export const TAME_BASE = 60;
export const TAME_PER_C = 60;
/** The Hot Springs: Mending of this x the creatures' tier, clock 3. */
export const HOT_SPRINGS_PER_TIER = 10;

/** Running Start's cap for a stack of `owner`'s side. */
export function runningStartCap(
  state: BattleState,
  owner: BattleStack,
): number {
  return sideFlags(state, owner.owner).includes(STAMPING_GROUND)
    ? RUN_ATTACK_MAX_STAMPING
    : RUN_ATTACK_MAX;
}

/** Tame's gate for the side's hero (60 + 60 x C). */
export function tameGate(
  state: BattleState,
  side: BattleStack["side"],
): number {
  return TAME_BASE + TAME_PER_C * commandC(state, side);
}

/**
 * Spear Toss's target (FACTION_LOST_WORLD 5): the enemy stack with the
 * highest stack fight value; ties to the nearest, then the first in
 * deployment order (field order).
 */
export function spearTossTarget(
  state: BattleState,
  ownerId: StackId,
): BattleStack | null {
  const me = stackOf(state, ownerId);
  if (me === null) return null;
  const foes = enemiesOf(state, ownerId);
  let best: BattleStack | null = null;
  for (const s of foes) {
    if (best === null) {
      best = s;
      continue;
    }
    const dv = stackValue(s) - stackValue(best);
    const dd = hexDistance(me.hex, s.hex) - hexDistance(me.hex, best.hex);
    if (dv > 0 || (dv === 0 && dd < 0)) best = s;
  }
  return best;
}

export function registerLostWorld(): void {
  // --- Birthright ----------------------------------------------------------
  registerAbility({
    id: "running-start",
    name: "Running Start",
    description:
      "Its melee attack gets +2 Attack for each hex between where it began its turn and where it attacks from (at most +8).",
    readsRun: true,
    attackModifier(ctx, owner) {
      if (owner.id !== ctx.attacker.id || ctx.kind !== "melee") return null;
      const run = ctx.run ?? 0;
      const amount = Math.min(
        runningStartCap(ctx.state, owner),
        RUN_ATTACK_PER_HEX * run,
      );
      return amount > 0
        ? { source: "running-start", label: "Running Start", amount }
        : null;
    },
  });

  // --- Units ---------------------------------------------------------------
  registerAbility({
    id: "spear-toss",
    name: "Spear Toss",
    description:
      "At the start of the battle the Cavemen throw their spears: a shot Strike at half damage on the enemy stack with the highest fight value.",
    onBattleStart(fx, ownerId) {
      const target = spearTossTarget(fx.state, ownerId);
      if (target === null) return;
      fx.strike(ownerId, target.id, {
        kind: "shot",
        percent: SPEAR_TOSS_PERCENT,
        label: "Spear Toss",
      });
      // Bolas (the Bola Pit): the stack struck is Slowed 1 for 2 rounds.
      // Slowed is a magic kind (core/magic/kinds.ts).
      if (
        fx.isAlive(target.id) &&
        fx.stack(ownerId).creature.abilities.includes("bolas") &&
        hasConditionKind("slowed")
      )
        fx.addCondition(target.id, {
          kind: "slowed",
          size: 1,
          clock: 2,
          source: "bolas",
        });
    },
  });

  registerAbility({
    id: "blinding-spit",
    name: "Blinding Spit",
    description:
      "A stack hit by the Spitters' shot cannot retaliate until the end of this round (Jinxed 0).",
    aiShotMakes: "jinxed",
    onStrike(ctx, owner) {
      if (owner.id !== ctx.attacker.id || ctx.kind !== "shot") return null;
      const target = ctx.defender.id;
      return (fx) => {
        fx.addCondition(target, {
          kind: "jinxed",
          size: 0,
          clock: 1,
          source: owner.id,
        });
      };
    },
  });

  registerAbility({
    id: "pounce",
    name: "Pounce",
    description:
      "After a run of 3 hexes or more, the Raptors' melee attack strikes twice: the first blow, its retaliation, then the second blow.",
    readsRun: true,
    strikesTwice: "melee",
    minRun: POUNCE_RUN,
  });

  registerAbility({
    id: "gore",
    name: "Gore",
    description:
      "The Triceratops' melee attack pushes the stack struck 1 hex directly away before it retaliates. No longer next to them, it does not retaliate.",
    aiAttackPush: 1,
    onStrike(ctx, owner) {
      // The attack only: not a retaliation, a Command's or a rule's Strike.
      if (owner.id !== ctx.attacker.id || ctx.kind !== "melee") return null;
      if (ctx.run === undefined) return null;
      if (!isAdjacent(ctx.attacker.hex, ctx.defender.hex)) return null;
      const target = ctx.defender.id;
      return (fx) => {
        if (!fx.isAlive(target) || !fx.isAlive(owner.id)) return;
        fx.push(target, fx.stack(owner.id).hex, 1);
      };
    },
  });

  registerAbility({
    id: "roar",
    name: "Roar",
    description:
      "Strikes by enemy stacks next to the T-Rexes deal 25% less damage, retaliations included, whoever they strike. Several Roars do not add up.",
    aiAuraPercent: ROAR_PERCENT,
    damageMultiplier(ctx, owner) {
      const a = ctx.attacker;
      if (a.id === owner.id || a.side === owner.side) return null;
      if (!withinReach(ctx.state, owner, owner, a)) return null;
      return {
        source: "roar",
        label: "Roar",
        percent: ROAR_PERCENT,
        stackKey: "roar",
      };
    },
  });

  // --- Drills --------------------------------------------------------------
  // Read by Spear Toss above.
  registerAbility({
    id: "bolas",
    name: "Bolas",
    description:
      "The stack Spear Toss strikes also gains Slowed 1 for 2 rounds.",
  });

  registerAbility({
    id: "acid-spit",
    name: "Acid Spit",
    description:
      "A stack hit by the Spitters' shot also gains Venomed 2 for 2 rounds.",
    onStrike(ctx, owner) {
      if (owner.id !== ctx.attacker.id || ctx.kind !== "shot") return null;
      const target = ctx.defender.id;
      return (fx) => {
        fx.addCondition(target, {
          kind: "venomed",
          size: 2,
          clock: 2,
          source: owner.id,
        });
      };
    },
  });

  registerAbility({
    id: "fern-dash",
    name: "Fern Dash",
    description:
      "After an attack in which they Pounced on a stack that has already acted this round, the Raptors run back to the hex their attack started from, if they can.",
    readsRun: true,
    strikeAndReturn: true,
    returnsAfterTargetActed: true,
    minRun: POUNCE_RUN,
  });

  // --- Town buildings (granted to natives by the battle resolver) ---------
  registerAbility({
    id: "the-hot-springs",
    name: "The Hot Springs",
    description:
      "This native stack starts each battle with Mending of 10 x its creatures' tier for 3 rounds.",
    onBattleStart(fx, ownerId) {
      // Mending is a magic kind (core/magic/kinds.ts).
      if (!hasConditionKind("mending")) return;
      const tier = fx.stack(ownerId).creature.tier;
      fx.addCondition(ownerId, {
        kind: "mending",
        size: HOT_SPRINGS_PER_TIER * tier,
        clock: 3,
        source: "the-hot-springs",
      });
    },
  });

  // --- Commands --------------------------------------------------------------
  registerAct({
    id: "tame",
    name: "Tame",
    text: COMMANDS.tame?.text ?? "",
    kind: "command",
    targets: 1,
    targetKinds: ["stack"],
    check(state, actorId, t) {
      const me = stackOf(state, actorId);
      const e = stackOf(state, targetStack(t[0]) ?? "");
      if (!me || !e || e.side === me.side) return "choose an enemy stack";
      const gate = tameGate(state, me.side);
      return stackTotalHp(e) <= gate
        ? null
        : `it must have at most ${gate} HP left`;
    },
    aiTargets: (state, actorId) =>
      oneEach(
        enemiesOf(state, actorId).filter((s) => {
          const me = stackOf(state, actorId);
          return me !== null && stackTotalHp(s) <= tameGate(state, me.side);
        }),
      ),
    resolve(fx, actorId, t) {
      const target = targetStack(t[0]) as StackId;
      if (!fx.isAlive(target)) return;
      fx.addCondition(target, {
        kind: "turned",
        clock: 1,
        gate: { measure: "hp", max: tameGate(fx.state, fx.sideOf(actorId)) },
        source: "tame",
      });
    },
  });
}
