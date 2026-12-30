/**
 * The Restless (FACTION_UNDEAD.md, CREATURES_V3.md): Rise Again (the
 * faction trait), the six units' abilities, the three Drills and the two
 * Commands. Getting up itself is engine machinery (resolve.ts `tryGetUp`);
 * these abilities opt into it. Abilities no creature has any more (Not Done
 * Yet, Feast, Keen, Long Live the King, Royal Displeasure, Spare Parts,
 * Mesmerise) stay registered.
 */

import { COMMANDS } from "../../../data/classes.ts";
import { withinReach } from "../abilities.ts";
import { drain, splash } from "../creature-abilities.ts";
import { sameHex } from "../hex.ts";
import type { Hex } from "../hex.ts";
import { hasConditionKind, registerAbility, registerAct } from "../registry.ts";
import type { StackId } from "../types.ts";
import {
  commandC,
  discAround,
  enemiesOf,
  friendsOf,
  oneEach,
  polarityCount,
  remainsCount,
  stackOf,
  targetHex,
  targetStack,
  within,
} from "./common.ts";

// Drill (CREATURES_V3 14).
export const CHARM_PERCENT = 50;

export function registerUndead(): void {
  // --- Faction trait: Rise Again -------------------------------------------
  registerAbility({
    id: "rise-again",
    name: "Rise Again",
    description:
      "Once a battle, gets up after dying with a third of its health, and stays.",
    getUp: "once",
  });

  registerAbility({
    id: "not-done-yet",
    name: "Not Done Yet",
    description:
      "Once per battle, when this native stack dies and leaves remains, it gets up on them at the start of the next round with a third of its starting health (rounded up).",
    getUp: "once",
  });

  // --- Units ---------------------------------------------------------------
  registerAbility({
    id: "feast",
    name: "Feast",
    description:
      "When the Ghouls end a walk on remains, they eat them up and heal 6 HP per Ghoul, reviving. They can still attack.",
    onWalkEnd(fx, ownerId, hex) {
      const g = fx.state.ground.find((x) => sameHex(x.hex, hex));
      if (!g || g.class !== "remains") return;
      if (fx.useRemains(hex) === null) return;
      fx.heal(ownerId, 6 * fx.stack(ownerId).count, { revive: true });
    },
  });

  registerAbility({
    id: "two-claws",
    name: "Two Claws",
    description: "Attacks twice.",
    strikesTwice: "melee",
  });

  registerAbility({
    id: "wail",
    name: "Wail",
    description: "Its shot also hits enemies next to the target for half.",
    ...splash({ label: "Wail", on: "shot" }),
  });

  registerAbility({
    id: "keen",
    name: "Keen",
    description:
      "The Banshees' shots deal 10% more damage for each set of remains on the field (at most 50% more).",
    damageMultiplier(ctx, owner) {
      if (owner.id !== ctx.attacker.id || ctx.kind !== "shot") return null;
      const bonus = Math.min(50, 10 * remainsCount(ctx.state));
      return bonus > 0
        ? { source: "keen", label: "Keen", percent: 100 + bonus }
        : null;
    },
  });

  registerAbility({
    id: "drain",
    name: "Life Drain",
    description: "Heals half the damage it deals, bringing back its dead.",
    ...drain(["melee", "retaliation", "special"]),
  });

  // A debt (Reckoning): Compound Interest and Joint and Several work on it.
  registerAbility({
    id: "final-demand",
    name: "Final Demand",
    description:
      "What it hits takes half that damage again at the end of the next round.",
    onStrike(ctx, owner) {
      if (owner.id !== ctx.attacker.id) return null;
      if (ctx.kind !== "melee" && ctx.kind !== "retaliation") return null;
      const target = ctx.defender.id;
      return (fx) => {
        const cause = fx.cause;
        if (cause === null || cause.type !== "damage") return;
        const owed = Math.floor(cause.hpLost / 2);
        if (owed <= 0 || !fx.isAlive(target)) return;
        if (!hasConditionKind("reckoning")) return; // magic's kinds are off
        const old = fx
          .stack(target)
          .conditions.find((c) => c.kind === "reckoning");
        // A second hit adds to the debt; it does not put off the day.
        if (old !== undefined) fx.feedCondition(target, old.uid, owed);
        else
          fx.addCondition(target, { kind: "reckoning", size: owed, clock: 2 });
      };
    },
  });

  registerAbility({
    id: "mist",
    name: "Mist",
    description: "Flies: moves to any free hex within its Speed.",
    teleportWalk: true,
  });

  registerAbility({
    id: "royal-dread",
    name: "Royal Dread",
    description: "What he attacks cannot retaliate.",
    preventsRetaliation(ctx, owner) {
      return owner.id === ctx.attacker.id;
    },
  });

  registerAbility({
    id: "long-live-the-king",
    name: "Long Live the King",
    description:
      "When the Late Kings die and would not get up otherwise, they use up the nearest other remains and get up as with Not Done Yet. Any number of times per battle.",
    getUp: "paid",
  });

  registerAbility({
    id: "royal-displeasure",
    name: "Royal Displeasure",
    description:
      "The Late Kings' Strikes deal 25% more damage for each bane on the target (at most 100% more), retaliations included.",
    damageMultiplier(ctx, owner) {
      if (owner.id !== ctx.attacker.id) return null;
      const bonus = Math.min(100, 25 * polarityCount(ctx.defender, "bane"));
      return bonus > 0
        ? {
            source: "royal-displeasure",
            label: "Royal Displeasure",
            percent: 100 + bonus,
          }
        : null;
    },
  });

  // --- Drills --------------------------------------------------------------
  registerAbility({
    id: "well-stitched",
    name: "Well Stitched",
    description: "Rises with half of its health.",
    risesWithHalf: true,
  });

  registerAbility({
    id: "charm",
    name: "Charm",
    description: "Retaliations against it deal half damage.",
    // In a retaliation's context the owner is the one being struck.
    damageMultiplier(ctx, owner) {
      if (owner.id !== ctx.defender.id || ctx.kind !== "retaliation")
        return null;
      return { source: "charm", label: "Charm", percent: CHARM_PERCENT };
    },
  });

  registerAbility({
    id: "spare-parts",
    name: "Spare Parts",
    description:
      "When the Skeletons get up, their bones are not used up: they stay on the field under them.",
    keepsRemainsOnGetUp: true,
  });

  registerAbility({
    id: "grave-rot",
    name: "Grave Rot",
    description:
      "A stack without shots that the Ghouls strike in melee (attacking or retaliating) gains Venomed 3 for 2 rounds.",
    onStrike(ctx, owner) {
      if (owner.id !== ctx.attacker.id) return null;
      if (ctx.kind !== "melee" && ctx.kind !== "retaliation") return null;
      // Shooters (a creature with shots, spent or not) do not rot.
      if ((ctx.defender.creature.shots ?? 0) > 0) return null;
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
    id: "mesmerise",
    name: "Mesmerise",
    text: "An adjacent enemy stack falls Asleep for 2 rounds. Gate 30 HP per Vampire, doubled against a Hushed or Mollified stack.",
    kind: "ability",
    targets: 1,
    targetKinds: ["stack"],
    check(state, actorId, t) {
      const me = stackOf(state, actorId);
      const e = stackOf(state, targetStack(t[0]) ?? "");
      if (!me || !e || e.side === me.side) return "choose an enemy stack";
      return withinReach(state, me, me, e) ? null : "it must be adjacent";
    },
    aiTargets: (state, actorId) => oneEach(enemiesOf(state, actorId)),
    resolve(fx, actorId, t) {
      const me = fx.stack(actorId);
      const id = targetStack(t[0]) as StackId;
      // Doubled against a Hushed or Mollified stack (a quiet or soothed
      // stack is easier to lull).
      const soft =
        fx.isAlive(id) &&
        fx
          .stack(id)
          .conditions.some((c) => c.kind === "hushed" || c.kind === "mollified")
          ? 2
          : 1;
      fx.addCondition(id, {
        kind: "asleep",
        clock: 2,
        gate: { measure: "hp", max: 30 * me.count * soft },
        source: actorId,
      });
    },
  });
  registerAbility({
    id: "mesmerise",
    name: "Mesmerise",
    description:
      "Once per battle, instead of attacking (it may move first): an adjacent enemy stack falls Asleep for 2 rounds. Gate 30 HP per Vampire, doubled against a Hushed or Mollified stack.",
    act: "mesmerise",
    moveFirst: true,
  });

  // --- Commands --------------------------------------------------------------
  registerAct({
    id: "one-more-time",
    name: "One More Time",
    text: COMMANDS["one-more-time"]?.text ?? "",
    kind: "command",
    targets: 1,
    targetKinds: ["stack"],
    maxTargets: (state, actorId) => {
      const me = stackOf(state, actorId);
      return me ? commandC(state, me.side) : 1;
    },
    check(state, actorId, t) {
      const me = stackOf(state, actorId);
      const seen = new Set<string>();
      for (const x of t) {
        const s = stackOf(state, targetStack(x) ?? "");
        if (!me || !s || s.side !== me.side) return "choose friendly stacks";
        if (s.summoned) return "summoned stacks cannot get up";
        if (seen.has(s.id)) return "each stack once";
        seen.add(s.id);
      }
      return null;
    },
    aiTargets: (state, actorId) =>
      oneEach(friendsOf(state, actorId).filter((s) => !s.summoned)),
    resolve(fx, _actorId, t) {
      for (const x of t) fx.setGetsUp(targetStack(x) as StackId, true);
    },
  });

  registerAct({
    id: "last-rites",
    name: "Last Rites",
    text: COMMANDS["last-rites"]?.text ?? "",
    kind: "command",
    targets: 1,
    targetKinds: ["hex"],
    area(state, actorId, t) {
      const h = targetHex(t[0]);
      const me = stackOf(state, actorId);
      if (h === null || !me) return [];
      return discAround(h, commandC(state, me.side));
    },
    check(state, _actorId, t) {
      const h = targetHex(t[0]);
      if (h === null) return "choose remains";
      const g = state.ground.find((x) => sameHex(x.hex, h));
      return g && g.class === "remains" ? null : "no remains there";
    },
    aiTargets: (state) =>
      state.ground
        .filter((g) => g.class === "remains")
        .map((g) => [{ hex: g.hex }]),
    resolve(fx, actorId, t) {
      const h = targetHex(t[0]) as Hex;
      const side = fx.sideOf(actorId);
      const c = commandC(fx.state, side);
      if (fx.useRemains(h) === null) return;
      for (const s of within(fx.state, h, c)) {
        if (fx.sideOf(s.id) === side) continue;
        fx.addCondition(s.id, {
          kind: "shaken",
          clock: 2,
          source: "last-rites",
        });
        fx.addCondition(s.id, {
          kind: "jinxed",
          size: 25,
          clock: 2,
          source: "last-rites",
        });
      }
    },
  });
}
