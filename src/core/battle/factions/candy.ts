/**
 * The Candy Kingdom (FACTION_CANDY.md): Sticky (birthright) and the Stuck
 * condition, the six units' abilities, the three Drills, the Larder and The
 * Four O'Clock (granted to natives by the battle resolver while their owner
 * holds the building), and the two Commands.
 *
 * Engine pieces they lean on: the "cannot walk" condition flag, strike and
 * return (`strikeAndReturn`), the teleport walk (flight), the shared breath
 * (creature-abilities.ts), the per-round "struck in melee" flag
 * (`meleeStruckRound`), the re-aimed pull (`pull(..., { reaim })`) and the
 * abilities' battle-start hook.
 *
 * The cut Sugar Rush, Reel In, Afters and Long Pull stay registered: old
 * battle saves carry them.
 *
 * The mighty feats of the Kingdom's builds (docs/design/BUILDS.md): You
 * Can't Catch Me here and in engine.ts (returnHome), One Big Bite in
 * common.ts (stampede), While You Were Sleeping in src/data/feats.ts alone.
 */

import { COMMANDS } from "../../../data/classes.ts";
import { withinReach } from "../abilities.ts";
import { breath, softFirstBlow } from "../creature-abilities.ts";
import { hexDistance, sameHex } from "../hex.ts";
import {
  ability,
  conditionKind,
  hasConditionKind,
  registerAbility,
  registerAct,
  registerConditionKind,
} from "../registry.ts";
import type { Effects } from "../registry.ts";
import { stackTotalHp } from "../resolve.ts";
import { ruleUsed } from "../rules.ts";
import { clockText } from "../standard.ts";
import type { ActTarget, BattleStack, BattleState, StackId } from "../types.ts";
import {
  commandC,
  enemiesOf,
  friendsOf,
  living,
  oneEach,
  stackOf,
  stampede,
  targetStack,
} from "./common.ts";

/** Stuck's clock as Sticky, Come In, Dear and the Flypaper Ribbon make it. */
export const STUCK_CLOCK = 2;
/** Tight Knot: the clock of a Taffy Wrangler's own Stuck. */
export const TIGHT_KNOT_CLOCK = 3;
/** Run, Run: after a run this long he is gone before the answer. */
export const RUN_IN = 2;
/** You Can't Catch Me: the Attack each run home adds. */
export const HOME_ATTACK = 4;
/** Reel In: range and HP per Wrangler (FACTION_CANDY 5, 5.1). */
export const REEL_IN_RANGE = 6;
export const LONG_PULL_RANGE = 8;
export const REEL_IN_HP_PER_WRANGLER = 30;
/** Sugar Rush: gate HP per Gingerbread Man. */
export const SUGAR_RUSH_HP = 20;
/** The Larder: HP healed per creature of the stack that eats. */
export const LARDER_HEAL = 5;

function bearsKind(s: BattleStack, kind: string): boolean {
  return s.conditions.some((c) => c.kind === kind);
}

function hasConditionFlag(s: BattleStack, flag: "cannotWalk"): boolean {
  return s.conditions.some((c) => conditionKind(c.kind)[flag] === true);
}

/** The stack has had its turn this round (not active, queued or waiting). */
function turnOver(state: BattleState, id: StackId): boolean {
  return (
    state.activeStackId !== id &&
    !state.queue.includes(id) &&
    !state.waiting.includes(id)
  );
}

function stick(
  fx: Effects,
  id: StackId,
  source: string,
  clock: number = STUCK_CLOCK,
): void {
  fx.addCondition(id, { kind: "stuck", clock, source });
}

/** Stuck's clock in words. */
function stuckClockText(clock: number | null): string {
  if (clock === 1) return "until the end of this round";
  if (clock === 2) return "until the end of the next round";
  return clockText(clock);
}

/** Pulls a stack toward a hex until it is next to it (re-aimed each hex). */
function reelTo(fx: Effects, id: StackId, to: StackId): void {
  if (!fx.isAlive(id) || !fx.isAlive(to)) return;
  const n = hexDistance(fx.stack(id).hex, fx.stack(to).hex) - 1;
  if (n > 0) fx.pull(id, fx.stack(to).hex, n, { reaim: true });
}

/** Reel In's reach and HP limit for the Wranglers against a stack. */
export function reelInLimits(
  me: BattleStack,
  target: BattleStack,
): { range: number; hp: number } {
  const long = me.creature.abilities.includes("long-pull");
  const doubled = long && bearsKind(target, "slowed");
  return {
    range: long ? LONG_PULL_RANGE : REEL_IN_RANGE,
    hp: REEL_IN_HP_PER_WRANGLER * me.count * (doubled ? 2 : 1),
  };
}

export function registerCandy(): void {
  // --- Stuck (FACTION_CANDY 3) -------------------------------------------
  registerConditionKind({
    id: "stuck",
    name: "Stuck",
    school: "clock",
    polarity: "bane",
    defaultClock: STUCK_CLOCK,
    cannotWalk: true,
    refusedBy: "loose",
    text: (c) => `Cannot walk ${stuckClockText(c.clock)}. Defend to pull free.`,
    // The way out: a turn spent on Defending, and then a round in which
    // nothing sticks, so nobody is held a whole battle from out of reach.
    onDefend(fx, holder, c) {
      fx.endCondition(holder, c.uid);
      fx.addCondition(holder, { kind: "loose" });
    },
  });
  registerConditionKind({
    id: "loose",
    name: "Pulled Free",
    school: "clock",
    polarity: "boon",
    defaultClock: 2,
    text: (c) => `Nothing sticks to it ${stuckClockText(c.clock)}.`,
  });
  // You Can't Catch Me: what a stack has gained by running home unhurt.
  registerConditionKind({
    id: "uncaught",
    name: "Uncaught",
    school: "clock",
    polarity: "boon",
    defaultClock: null,
    endsOnDamage: true,
    text: (c) => `+${c.size} Attack until something hurts it.`,
    attackModifier(ctx, holder, c) {
      if (holder.id !== ctx.attacker.id || c.size === 0) return null;
      return { source: "uncaught", label: "Uncaught", amount: c.size };
    },
  });

  // --- Birthright ----------------------------------------------------------
  registerAbility({
    id: "sticky",
    name: "Sticky",
    description:
      "What it hits in melee cannot walk until the end of the next round.",
    aiMeleeMakes: "stuck",
    onStrike(ctx, owner) {
      if (owner.id !== ctx.attacker.id) return null;
      if (ctx.kind !== "melee" && ctx.kind !== "retaliation") return null;
      const target = ctx.defender.id;
      const clock = owner.creature.abilities.includes("tight-knot")
        ? TIGHT_KNOT_CLOCK
        : STUCK_CLOCK;
      return (fx) => stick(fx, target, owner.id, clock);
    },
  });

  // --- Units ---------------------------------------------------------------
  registerAbility({
    id: "run-run",
    name: "Run, Run",
    description:
      "Strikes and runs home. After a run of 2 or more hexes nobody can strike back.",
    strikeAndReturn: true,
    preventsRetaliation(ctx, owner) {
      return owner.id === ctx.attacker.id && (ctx.run ?? 0) >= RUN_IN;
    },
  });

  // The feat You Can't Catch Me gives it to every native (resolver.ts).
  registerAbility({
    id: "you-cant-catch-me",
    name: "You Can't Catch Me",
    description:
      "Runs home after it attacks, and gains 4 Attack each time until something hurts it.",
    strikeAndReturn: true,
    onReturnHome(fx, ownerId) {
      const old = fx
        .stack(ownerId)
        .conditions.find((c) => c.kind === "uncaught");
      if (old !== undefined) fx.feedCondition(ownerId, old.uid, HOME_ATTACK);
      else
        fx.addCondition(ownerId, {
          kind: "uncaught",
          size: HOME_ATTACK,
          maxSize: 99,
        });
    },
  });

  registerAbility({
    id: "nighty-night",
    name: "Nighty-Night",
    description:
      "Once a battle, what she attacks falls asleep until something hurts it.",
    onStrike(ctx, owner) {
      if (owner.id !== ctx.attacker.id || ctx.kind !== "melee") return null;
      // Her own attack only: not a Command's Strike.
      if (ctx.run === undefined) return null;
      const spent = `nighty-night:${owner.id}`;
      if (ruleUsed(ctx.state, owner.side, spent)) return null;
      const target = ctx.defender.id;
      // Through its next turn, whether that is in this round or the next.
      return (fx) => {
        if (!fx.isAlive(target)) return;
        const acted = turnOver(fx.state, target);
        const clock = acted ? 2 : 1;
        // One that will not sleep does not cost her the lullaby.
        if (fx.addCondition(target, { kind: "asleep", clock }).landed)
          fx.useRule(owner.side, spent);
      };
    },
  });

  registerAbility({
    id: "lasso",
    name: "Lasso",
    description: "What he attacks cannot retaliate.",
    preventsRetaliation(ctx, owner) {
      return owner.id === ctx.attacker.id;
    },
  });

  registerAbility({
    id: "crystal-breath",
    name: "Crystal Breath",
    description: "Also hits the stack behind the target.",
    ...breath({ label: "Crystal Breath" }),
  });

  registerAbility({
    id: "flight",
    name: "Flies",
    description:
      "It flies to any free hex within its Speed, over anything in the way.",
    teleportWalk: true,
  });

  registerAct({
    // Not "sugar-rush": that is the Kingdom's spell (MAGIC_V3, bzc.309).
    id: "candy:sugar-rush",
    name: "Sugar Rush",
    text: "Another friendly stack next to the Gingerbread Men becomes Hastened for 2 rounds. Gate 20 HP per Gingerbread Man.",
    kind: "ability",
    targets: 1,
    targetKinds: ["stack"],
    check(state, actorId, t) {
      const me = stackOf(state, actorId);
      const other = stackOf(state, targetStack(t[0]) ?? "");
      if (!me || !other || other.id === me.id)
        return "choose another friendly stack";
      if (other.side !== me.side) return "choose a friendly stack";
      return withinReach(state, me, me, other) ? null : "it must be adjacent";
    },
    aiTargets: (state, actorId) =>
      oneEach(friendsOf(state, actorId).filter((s) => s.id !== actorId)),
    resolve(fx, actorId, t) {
      const me = fx.stack(actorId);
      fx.addCondition(targetStack(t[0]) as StackId, {
        kind: "hastened",
        clock: 2,
        gate: { measure: "hp", max: SUGAR_RUSH_HP * me.count },
        source: actorId,
      });
    },
  });
  registerAbility({
    id: "sugar-rush",
    name: "Sugar Rush",
    description:
      "Once per battle, instead of attacking (it may move first): another friendly stack next to the Gingerbread Men becomes Hastened for 2 rounds. Gate 20 HP per Gingerbread Man.",
    act: "candy:sugar-rush",
    moveFirst: true,
  });

  registerAbility({
    id: "sitting-ducks",
    name: "Sitting Ducks",
    description:
      "The Peppermint Archers' shots deal +50% damage to a Stuck stack.",
    damageMultiplier(ctx, owner) {
      if (owner.id !== ctx.attacker.id || ctx.kind !== "shot") return null;
      return bearsKind(ctx.defender, "stuck")
        ? { source: "sitting-ducks", label: "Sitting Ducks", percent: 150 }
        : null;
    },
  });

  registerAct({
    id: "reel-in",
    name: "Reel In",
    text: "A stack, friend or foe, within 6 hexes of the Taffy Wranglers is pulled toward them until it is next to them. It works only on a stack with at most 30 HP per Wrangler.",
    kind: "ability",
    targets: 1,
    targetKinds: ["stack"],
    check(state, actorId, t) {
      const me = stackOf(state, actorId);
      const s = stackOf(state, targetStack(t[0]) ?? "");
      if (!me || !s || s.id === me.id) return "choose another stack";
      const { range, hp } = reelInLimits(me, s);
      if (hexDistance(me.hex, s.hex) > range)
        return `it must be within ${range} hexes`;
      const has = stackTotalHp(s);
      return has <= hp ? null : `limit ${hp} HP, the stack has ${has}`;
    },
    // The AI pulls enemies, and friends only when the pull does what their
    // own walk could not (FACTION_CANDY 12): one that cannot walk, one
    // whose turn this round is over (a Dragon before its Afters), or one
    // whose rules answer being pulled (guest Goblins' Cannonball).
    aiTargets: (state, actorId) => {
      const me = stackOf(state, actorId);
      return oneEach(
        living(state).filter(
          (s) =>
            s.id !== actorId &&
            (me === null ||
              s.side !== me.side ||
              hasConditionFlag(s, "cannotWalk") ||
              turnOver(state, s.id) ||
              s.creature.abilities.some((a) => ability(a).onMoved)),
        ),
      );
    },
    resolve(fx, actorId, t) {
      // A stack already next to the Wranglers is not moved; the use is
      // still spent for the turn.
      reelTo(fx, targetStack(t[0]) as StackId, actorId);
    },
  });
  registerAbility({
    id: "reel-in",
    name: "Reel In",
    description:
      "Every turn, instead of attacking (it may move first): a stack, friend or foe, within 6 hexes of the Taffy Wranglers is pulled toward them until it is next to them. Only a stack with at most 30 HP per Wrangler.",
    act: "reel-in",
    moveFirst: true,
    everyTurn: true,
  });

  registerAbility({
    id: "chewy",
    name: "Chewy",
    description:
      "The first melee Strike on the Gummy Bears each round, an attack or a retaliation, deals half damage.",
    ...softFirstBlow("chewy", "Chewy"),
  });

  registerAbility({
    id: "afters",
    name: "Afters",
    description:
      "At the end of each round, before the round-end events, the Dragons take an extra turn if they have had none this round and bear no Hold. In it they cannot walk.",
    roundEndTurn: true,
  });

  // --- Drills --------------------------------------------------------------
  // Read by Sticky above.
  registerAbility({
    id: "tight-knot",
    name: "Tight Knot",
    description: "His Stuck lasts 3 rounds.",
  });

  registerAbility({
    id: "hot-from-the-oven",
    name: "Hot from the Oven",
    description: "The Gingerbread Men start each battle Hastened for 1 round.",
    onBattleStart(fx, ownerId) {
      fx.hasten(ownerId, 1);
    },
  });

  registerAbility({
    id: "cool-mint",
    name: "Cool Mint",
    description:
      "Every other volley of the Peppermint Archers, starting with their first, leaves the stack hit Slowed 1 for 2 rounds.",
    onStrike(ctx, owner) {
      if (owner.id !== ctx.attacker.id || ctx.kind !== "shot") return null;
      // The shot is spent before it strikes: 1 is the first volley.
      const volley =
        (ctx.attacker.creature.shots ?? 0) - ctx.attacker.shotsLeft;
      if (Math.abs(volley % 2) !== 1) return null;
      const target = ctx.defender.id;
      return (fx) => {
        // Slowed is a magic kind (core/magic/kinds.ts).
        if (!hasConditionKind("slowed")) return;
        fx.addCondition(target, {
          kind: "slowed",
          size: 1,
          clock: 2,
          source: owner.id,
        });
      };
    },
  });

  registerAbility({
    id: "long-pull",
    name: "Long Pull",
    description:
      "Reel In reaches 8 hexes, and its HP limit is doubled against a Slowed stack.",
  });

  // --- Town buildings (granted to natives by the battle resolver) ---------
  registerAbility({
    id: "larder",
    name: "Larder",
    description:
      "When this native stack ends a walk on sweets, it eats them: it becomes Hastened for 2 rounds and heals 5 HP per creature, reviving.",
    aiWalkOnto: ["sweets"],
    onWalkEnd(fx, ownerId, hex) {
      const g = fx.state.ground.find((x) => sameHex(x.hex, hex));
      if (!g || g.class !== "remains" || g.kind !== "sweets") return;
      if (fx.useRemains(hex) === null) return;
      fx.hasten(ownerId, 2);
      fx.heal(ownerId, LARDER_HEAL * fx.stack(ownerId).count, {
        revive: true,
      });
    },
  });

  registerAbility({
    id: "the-four-oclock",
    name: "The Four O'Clock",
    description: "This native stack starts each battle Hastened for 1 round.",
    onBattleStart(fx, ownerId) {
      fx.hasten(ownerId, 1);
    },
  });

  // --- Commands --------------------------------------------------------------
  registerAct({
    id: "crack",
    name: "Crack!",
    text: COMMANDS.crack?.text ?? "",
    kind: "command",
    targets: 1,
    targetKinds: ["stack"],
    check(state, actorId, t) {
      const me = stackOf(state, actorId);
      const e = stackOf(state, targetStack(t[0]) ?? "");
      if (!me || !e || e.side === me.side) return "choose an enemy stack";
      return bearsKind(e, "stuck") ? null : "the enemy must be Stuck";
    },
    aiTargets: (state, actorId) =>
      oneEach(enemiesOf(state, actorId).filter((e) => bearsKind(e, "stuck"))),
    resolve(fx, actorId, t) {
      stampede(fx, actorId, targetStack(t[0]) as StackId, "Crack!");
    },
  });

  registerAct({
    id: "come-in-dear",
    name: "Come In, Dear",
    text: COMMANDS["come-in-dear"]?.text ?? "",
    kind: "command",
    targets: 2,
    targetKinds: ["stack", "stack"],
    check(state, actorId, t) {
      const me = stackOf(state, actorId);
      const e = stackOf(state, targetStack(t[0]) ?? "");
      const f = stackOf(state, targetStack(t[1]) ?? "");
      if (!me || !e || !f) return "choose an enemy and a friendly stack";
      if (e.side === me.side) return "the first must be an enemy";
      if (f.side !== me.side) return "the second must be friendly";
      const reach = commandC(state, me.side) + 4;
      return hexDistance(e.hex, f.hex) <= reach
        ? null
        : `they must be within ${reach} hexes of each other`;
    },
    aiTargets: (state, actorId) => {
      const out: ActTarget[][] = [];
      for (const e of enemiesOf(state, actorId))
        for (const f of friendsOf(state, actorId))
          out.push([{ stack: e.id }, { stack: f.id }]);
      return out;
    },
    resolve(fx, actorId, t) {
      const enemy = targetStack(t[0]) as StackId;
      const friend = targetStack(t[1]) as StackId;
      reelTo(fx, enemy, friend);
      if (fx.isAlive(enemy)) stick(fx, enemy, actorId);
    },
  });
}
