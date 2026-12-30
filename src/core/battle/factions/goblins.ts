/**
 * The Goblin Horde (FACTION_GOBLINS.md): Gang Up (birthright), the six
 * units' abilities, the three Drills, Launched (the Launch Ramp's, granted
 * to natives by the battle resolver) and the two Commands.
 *
 * Cannonball (the Great Flinger's), and the cut Bomb, Hurl and Stomp, stay
 * registered: old battle saves carry them.
 */

import {
  hexDistance,
  inBounds,
  isAdjacent,
  neighbors,
  sameHex,
  stepHex,
} from "../hex.ts";
import type { Hex } from "../hex.ts";
import { COMMANDS } from "../../../data/classes.ts";
import { isAlive, withinReach } from "../abilities.ts";
import {
  adjacentBonus,
  knockBack,
  pierce,
  splash,
} from "../creature-abilities.ts";
import { registerAbility, registerAct } from "../registry.ts";
import type { AbilityDef, AreaRef } from "../registry.ts";
import { stackTotalHp } from "../resolve.ts";
import type { ActTarget, BattleSide, BattleStack, StackId } from "../types.ts";
import {
  commandC,
  enemiesOf,
  friendsOf,
  inBlast,
  living,
  sideFlags,
  stackOf,
  targetHex,
  targetStack,
} from "./common.ts";

/** Side flag: Launch Ramp (a Launched native gains Lucky). */
export const LAUNCH_RAMP = "launch-ramp";

/** Gang Up: Attack for each other Horde native next to the target. */
export const GANG_UP_ATTACK = 3;
/** Gang Up adds at most this. */
export const GANG_UP_MAX = 9;
/** Smash: the Strike percentage against a stack that has retaliated. */
export const SMASH_PERCENT = 150;
/** Fire Pots: Burning per Bomb Chucker, and its clock. */
export const FIRE_POTS_PER_CHUCKER = 1;
export const FIRE_POTS_CLOCK = 2;

/** Hex direction (0 E .. 5 NE) toward the enemy's deployment column. */
function towardEnemy(side: BattleSide): number {
  return side === "attacker" ? 0 : 3;
}

/** A hex and the hexes adjacent to it (a blast's outline). */
function blastHexes(centre: Hex): Hex[] {
  return [centre, ...neighbors(centre)];
}

/** The direction from `from` to a hex in a straight line from it, or null. */
export function lineDirection(from: Hex, to: Hex): number | null {
  const n = hexDistance(from, to);
  if (n === 0) return null;
  for (let dir = 0; dir < 6; dir++) {
    let cur = from;
    for (let i = 0; i < n; i++) cur = stepHex(cur, dir);
    if (sameHex(cur, to)) return dir;
  }
  return null;
}

/**
 * A stack pushed or pulled up to an enemy strikes it (the one that stopped
 * it, else the first beside it), 25% harder for each hex it flew, at most
 * 150%. Nobody strikes back.
 */
function cannonball(label: string): Pick<AbilityDef, "onMoved"> {
  return {
    onMoved(info, owner) {
      const me = owner.id;
      return (fx) => {
        if (!fx.isAlive(me)) return;
        const side = fx.sideOf(me);
        const at = fx.stack(me).hex;
        const enemies = living(fx.state).filter(
          (s) => fx.sideOf(s.id) !== side && isAdjacent(s.hex, at),
        );
        if (enemies.length === 0) return;
        const stopper =
          info.stoppedBy !== null
            ? enemies.find((s) => s.id === info.stoppedBy)
            : undefined;
        const target = (stopper ?? enemies[0]) as BattleStack;
        fx.strike(me, target.id, {
          kind: "special",
          percent: 100 + Math.min(150, 25 * info.hexes),
          label,
        });
      };
    },
  };
}

export function registerGoblins(): void {
  // --- Birthright ----------------------------------------------------------
  registerAbility({
    id: "gang-up",
    name: "Gang Up",
    description:
      "+3 Attack for each other goblin stack next to the target (at most +9).",
    ...adjacentBonus({
      id: "gang-up",
      label: "Gang Up",
      stat: "attack",
      per: GANG_UP_ATTACK,
      max: GANG_UP_MAX,
    }),
  });

  // --- Launch Ramp (town) --------------------------------------------------
  registerAbility({
    id: "launched",
    name: "Launched",
    description:
      "When an area effect of its own side catches this native stack, it takes nothing from it and is thrown 3 hexes directly away from the centre (from the centre itself: 3 hexes toward the enemy).",
    onArea(fx, ownerId, area: AreaRef) {
      const side = fx.sideOf(ownerId);
      if (side !== area.side) return false;
      const me = fx.stack(ownerId);
      if (sameHex(me.hex, area.centre))
        fx.pushDir(ownerId, towardEnemy(side), 3);
      else fx.push(ownerId, area.centre, 3);
      if (
        fx.isAlive(ownerId) &&
        sideFlags(fx.state, side).includes(LAUNCH_RAMP)
      )
        fx.addCondition(ownerId, { kind: "lucky", source: LAUNCH_RAMP });
      return true;
    },
  });

  // --- Units ---------------------------------------------------------------
  // "Goblin stack" is a Horde native, one that has Gang Up: guests and the
  // neutral Goblins of the map have none, so no guard denies a retaliation
  // (CREATURES_V3 3.6). A creature ability, so Long Shadow stretches it.
  registerAbility({
    id: "dirty-fighting",
    name: "Dirty Fighting",
    description:
      "No retaliation if another goblin stack is next to the target.",
    preventsRetaliation(ctx, owner) {
      if (owner.id !== ctx.attacker.id) return false;
      return ctx.state.stacks.some(
        (s) =>
          isAlive(s) &&
          s.id !== owner.id &&
          s.side === owner.side &&
          s.creature.abilities.includes("gang-up") &&
          withinReach(ctx.state, owner, s, ctx.defender),
      );
    },
  });

  registerAbility({
    id: "splash-bomb",
    name: "Splash Bomb",
    description: "Also hits enemies next to the target for half.",
    ...splash({ label: "Splash Bomb", on: "shot" }),
  });

  registerAbility({
    id: "boom-stick",
    name: "Boom Stick",
    description:
      "What it attacks is blown back 2 hexes, too far away to strike back.",
    ...knockBack(2),
  });

  registerAbility({
    id: "smash",
    name: "Smash",
    description: "+50% damage to a stack that has already retaliated.",
    damageMultiplier(ctx, owner) {
      if (owner.id !== ctx.attacker.id || ctx.kind !== "melee") return null;
      return ctx.defender.retaliatedThisRound
        ? { source: "smash", label: "Smash", percent: SMASH_PERCENT }
        : null;
    },
  });

  registerAbility({
    id: "cleave",
    name: "Cleave",
    description: "Also hits every other enemy next to him for half.",
    ...splash({ label: "Cleave", on: "melee", around: "self" }),
  });

  registerAbility({
    id: "cannonball",
    name: "Cannonball",
    description:
      "When this stack is pushed or pulled and stops next to an enemy, it Strikes the stack that stopped it (or another enemy next to it) for 25% more damage per hex moved, at most 150% more. No retaliation.",
    ...cannonball("Cannonball"),
  });

  // The feat Incoming! gives it to every native (resolver.ts).
  registerAbility({
    id: "incoming",
    name: "Incoming!",
    description:
      "Strikes the enemy it is thrown at, harder the farther it flew.",
    ...cannonball("Incoming!"),
  });

  registerAbility({
    id: "bomb",
    name: "Bomb",
    description:
      "The shot can target any hex and blasts it: a full shot at the stack on that hex and a half-damage shot at every stack next to it, friend or foe. An area effect.",
    shootAnyHex: true,
    shotArea: (_state, centre) => blastHexes(centre),
    shot(fx, ownerId, centre, targetId) {
      const me = fx.stack(ownerId);
      const area: AreaRef = { centre, side: fx.sideOf(ownerId) };
      const pots = me.creature.abilities.includes("fire-pots");
      const count = me.count;
      const around = inBlast(fx.state, centre)
        .filter((s) => !sameHex(s.hex, centre))
        .map((s) => s.id);
      if (targetId !== null && fx.isAlive(targetId)) {
        const hit = fx.strike(ownerId, targetId, { kind: "shot", area });
        if (hit && pots && fx.isAlive(targetId)) {
          fx.addCondition(targetId, {
            kind: "burning",
            size: FIRE_POTS_PER_CHUCKER * count,
            clock: FIRE_POTS_CLOCK,
            source: "fire-pots",
          });
        }
      }
      for (const id of around) {
        if (!fx.isAlive(id) || !fx.isAlive(ownerId)) continue;
        fx.strike(ownerId, id, {
          kind: "shot",
          area,
          percent: 50,
          label: "Bomb splash",
        });
      }
    },
  });

  registerAbility({
    id: "worry",
    name: "Savage Bite",
    description:
      "What it bites in melee is Venomed (-3 Defense) until the end of the next round.",
    onStrike(ctx, owner) {
      if (owner.id !== ctx.attacker.id) return null;
      if (ctx.kind !== "melee" && ctx.kind !== "retaliation") return null;
      const target = ctx.defender.id;
      return (fx) => {
        fx.addCondition(target, {
          kind: "venomed",
          size: 3,
          clock: 2,
          source: owner.id,
        });
      };
    },
  });

  registerAct({
    id: "hurl",
    name: "Hurl",
    text: "An adjacent stack, friend or foe, is thrown 6 hexes directly away from the Ogres. It works only on a stack with at most 40 HP per Ogre, never on a Shielded one.",
    kind: "ability",
    targets: 1,
    targetKinds: ["stack"],
    check(state, actorId, t) {
      const me = stackOf(state, actorId);
      const s = stackOf(state, targetStack(t[0]) ?? "");
      if (!me || !s || s.id === me.id) return "choose another stack";
      if (!withinReach(state, me, me, s)) return "it must be adjacent";
      if (s.conditions.some((c) => c.kind === "shielded"))
        return "a Shielded stack stands firm";
      const limit = 40 * me.count;
      const hp = stackTotalHp(s);
      return hp <= limit ? null : `limit ${limit} HP, the stack has ${hp}`;
    },
    aiTargets: (state, actorId) =>
      living(state)
        .filter((s) => s.id !== actorId)
        .map((s) => [{ stack: s.id }]),
    resolve(fx, actorId, t) {
      fx.push(targetStack(t[0]) as StackId, fx.stack(actorId).hex, 6);
    },
  });
  registerAbility({
    id: "hurl",
    name: "Hurl",
    description:
      "Every turn, instead of attacking (it may move first): an adjacent stack, friend or foe, is thrown 6 hexes directly away from the Ogres. It works only on a stack with at most 40 HP per Ogre, never on a Shielded one.",
    act: "hurl",
    moveFirst: true,
    everyTurn: true,
  });

  registerAbility({
    id: "stomp",
    name: "Stomp",
    description:
      "The Warbosses' melee attack hits all around them: the target takes the full Strike and every other stack next to them, friend or foe, a half-damage Strike. Only the target retaliates. An area effect.",
    onStrike(ctx, owner) {
      if (owner.id !== ctx.attacker.id || ctx.kind !== "melee") return null;
      const target = ctx.defender.id;
      const centre = owner.hex;
      const side = owner.side;
      const others = ctx.state.stacks
        .filter(
          (s) =>
            s.count > 0 &&
            s.id !== owner.id &&
            s.id !== target &&
            isAdjacent(s.hex, centre),
        )
        .map((s) => s.id);
      return (fx) => {
        const area: AreaRef = { centre, side };
        for (const id of others) {
          if (!fx.isAlive(id) || !fx.isAlive(owner.id)) continue;
          fx.strike(owner.id, id, {
            kind: "special",
            area,
            percent: 50,
            label: "Stomp",
          });
        }
      };
    },
  });

  // --- Drills --------------------------------------------------------------
  registerAbility({
    id: "sharp-sticks",
    name: "Sharp Sticks",
    description: "Ignores half of the target's Defense.",
    ...pierce(50),
  });

  registerAbility({
    id: "fire-pots",
    name: "Fire Pots",
    description:
      "The stack a shot hits directly also gains Burning (1 per Bomb Chucker) for 2 rounds.",
    // The first shot Strike of a step is the direct one: the splash comes
    // after it, and a reaction fires once a step. The old Bomb (old saves)
    // applies its own pots.
    onStrike(ctx, owner) {
      if (owner.id !== ctx.attacker.id || ctx.kind !== "shot") return null;
      if (owner.creature.abilities.includes("bomb")) return null;
      const target = ctx.defender.id;
      const size = FIRE_POTS_PER_CHUCKER * ctx.attacker.count;
      return (fx) => {
        fx.addCondition(target, {
          kind: "burning",
          size,
          clock: FIRE_POTS_CLOCK,
          source: "fire-pots",
        });
      };
    },
  });

  registerAbility({
    id: "hit-and-run",
    name: "Hit and Run",
    description:
      "After their melee attack and its retaliation, the Wolf Riders may walk up to 3 more hexes.",
    walkAfterAttack: 3,
  });

  // --- Commands --------------------------------------------------------------
  registerAct({
    id: "heave-ho",
    name: "Heave-Ho",
    text: COMMANDS["heave-ho"]?.text ?? "",
    kind: "command",
    targets: 2,
    targetStep: 2,
    targetKinds: ["stack", "hex"],
    maxTargets: (state, actorId) => {
      const me = stackOf(state, actorId);
      return 2 * ((me ? commandC(state, me.side) : 1) + 1);
    },
    area(state, _actorId, t) {
      // The push line of the last pair: 4 hexes on from the stack.
      const i = t.length % 2 === 0 ? t.length - 2 : t.length - 1;
      const s = stackOf(state, targetStack(t[i]) ?? "");
      const h = targetHex(t[i + 1]);
      if (!s || h === null) return [];
      const dir = lineDirection(s.hex, h);
      if (dir === null) return [];
      const out: Hex[] = [];
      let cur = s.hex;
      for (let k = 0; k < 4; k++) {
        cur = stepHex(cur, dir);
        if (!inBounds(cur)) break;
        out.push(cur);
      }
      return out;
    },
    check(state, actorId, t) {
      const me = stackOf(state, actorId);
      for (let i = 0; i + 1 < t.length; i += 2) {
        const s = stackOf(state, targetStack(t[i]) ?? "");
        const h = targetHex(t[i + 1]);
        if (!me || !s || s.side !== me.side) return "choose a friendly stack";
        if (h === null || lineDirection(s.hex, h) === null)
          return "choose a hex in a straight line from it";
      }
      return null;
    },
    aiTargets: (state, actorId) => {
      const out: ActTarget[][] = [];
      for (const s of friendsOf(state, actorId)) {
        for (let dir = 0; dir < 6; dir++) {
          let h = s.hex;
          for (let i = 0; i < 4; i++) {
            const n = stepHex(h, dir);
            if (!inBounds(n)) break;
            h = n;
          }
          if (!sameHex(h, s.hex)) out.push([{ stack: s.id }, { hex: h }]);
        }
      }
      return out;
    },
    resolve(fx, _actorId, t) {
      for (let i = 0; i + 1 < t.length; i += 2) {
        const id = targetStack(t[i]) as StackId;
        const h = targetHex(t[i + 1]) as Hex;
        if (!fx.isAlive(id)) continue;
        const dir = lineDirection(fx.stack(id).hex, h);
        if (dir !== null) fx.pushDir(id, dir, 4);
      }
    },
  });

  registerAct({
    id: "kaboom",
    name: "Kaboom",
    text: COMMANDS.kaboom?.text ?? "",
    kind: "command",
    targets: 1,
    targetKinds: ["hex"],
    area: (_s, _a, t) => {
      const h = targetHex(t[0]);
      return h === null ? [] : blastHexes(h);
    },
    check: (_s, _a, t) => (targetHex(t[0]) === null ? "choose a hex" : null),
    aiTargets: (state, actorId) => {
      const seen = new Set<string>();
      const out: ActTarget[][] = [];
      for (const e of enemiesOf(state, actorId)) {
        for (const h of [e.hex, ...neighbors(e.hex)]) {
          const k = `${h.col},${h.row}`;
          if (!inBounds(h) || seen.has(k)) continue;
          seen.add(k);
          out.push([{ hex: h }]);
        }
      }
      return out;
    },
    resolve(fx, actorId, t) {
      const centre = targetHex(t[0]) as Hex;
      const side = fx.sideOf(actorId);
      const x = 30 * commandC(fx.state, side);
      for (const s of inBlast(fx.state, centre))
        fx.harm(s.id, x, { area: { centre, side } });
    },
  });
}
