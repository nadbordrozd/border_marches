/**
 * Birthrights and their engine attachments (RULES_V2 3.8) on hand-built
 * battles: the Sworn link (the Realm's old birthright, still made by Swear
 * In: swap, heal sharing), Rise Again (get-up events) and Launched (area
 * effects, the "after being moved" reaction).
 */

import { describe, expect, it } from "vitest";
import {
  engineSetupFromGame,
  gameResultFromEngine,
  getStack,
  legalActions,
} from "../../../src/core/battle/index.ts";
import type { BattleState } from "../../../src/core/battle/index.ts";
import { battleResult } from "../../../src/core/battle/auto.ts";
import type { BattleSetup as GameBattleSetup } from "../../../src/core/game/battle.ts";
import {
  at,
  battle,
  countTop,
  kinds,
  strikes,
  unit,
} from "./faction-helpers.ts";
import { patchStack, play, withFx } from "./helpers.ts";

function until(s: BattleState, id: string): BattleState {
  let cur = s;
  for (let i = 0; i < 40 && cur.activeStackId !== id; i++)
    cur = play(cur, {
      type: "defend",
      stackId: cur.activeStackId as string,
    }).state;
  expect(cur.activeStackId).toBe(id);
  return cur;
}

const SWORN = { startRules: [{ id: "birthright:sworn" }] };

describe("Sworn (the link)", () => {
  function realm(): BattleState {
    return battle(
      {
        ...SWORN,
        stacks: [
          unit("knight", 2, at(1, 5), { native: true }), // a0
          unit("squire", 20, at(6, 5), { native: true }), // a1
          unit("ghoul", 5, at(0, 0)), // a2: a guest, skipped
          unit("friar", 4, at(0, 8), { native: true }), // a3: odd one out
        ],
      },
      { stacks: [unit("orc-brute", 10, at(7, 5))] },
    );
  }

  it("pairs natives in slot order at deployment; guests and the last odd one stay out", () => {
    const s = realm();
    expect(getStack(s, "a0").conditions[0]).toMatchObject({
      kind: "sworn",
      link: "a1",
      clock: null,
      polarity: "boon",
    });
    expect(getStack(s, "a1").conditions[0]).toMatchObject({ link: "a0" });
    expect(kinds(s, "a2")).toEqual([]);
    expect(kinds(s, "a3")).toEqual([]);
  });

  it("shares every Heal with the far end, once", () => {
    let s = realm();
    s = patchStack(s, "a0", { count: 1, topHp: 50 });
    s = patchStack(s, "a1", { topHp: 4 });
    const { state, events } = withFx(s, (fx) => {
      fx.heal("a1", 40, { revive: true });
    });
    // The Squires restore 6 of the 40 (full); the Knights get all 40,
    // reviving: 50 + 35 fills the top, 5 revive a second Knight.
    expect(
      events
        .filter((e) => e.type === "heal")
        .map((e) => e.type === "heal" && [e.stackId, e.amount, e.revived]),
    ).toEqual([
      ["a1", 6, 0],
      ["a0", 40, 1],
    ]);
    expect(countTop(state, "a0")).toEqual([2, 5]);
  });

  it("a swap stands in for the walk and counts 0 hexes (no Charge)", () => {
    const s = realm();
    expect(s.activeStackId).toBe("a0");
    const swaps = legalActions(s).filter(
      (a) => "swapWith" in a && a.swapWith !== undefined,
    );
    expect(swaps).toContainEqual({
      type: "attack",
      stackId: "a0",
      targetId: "d0",
      from: at(6, 5),
      swapWith: "a1",
    });
    const { state, events } = play(s, {
      type: "attack",
      stackId: "a0",
      targetId: "d0",
      from: at(6, 5),
      swapWith: "a1",
    });
    expect(getStack(state, "a0").hex).toEqual(at(6, 5));
    expect(getStack(state, "a1").hex).toEqual(at(1, 5));
    expect(
      events
        .filter((e) => e.type === "move")
        .map((e) => e.type === "move" && e.mode),
    ).toEqual(["swap", "swap"]);
    const hit = events.find((e) => e.type === "damage");
    if (hit?.type !== "damage") throw new Error("no strike");
    expect(hit.breakdown.abilityMultipliers.map((m) => m.source)).not.toContain(
      "charge",
    );
  });
});

describe("Rise Again (the Restless)", () => {
  function restless(flags: string[] = [], extra: string[] = []): BattleState {
    return battle(
      {
        birthright: "rise-again",
        flags,
        stacks: [
          unit("skeleton", 10, at(5, 5), { native: true, extra }), // a0
          unit("skeleton", 10, at(0, 0)), // a1: a guest (no birthright)
          unit("banshee", 4, at(0, 10), { native: true }), // a2
          unit("late-king", 1, at(1, 10), { native: true }), // a3
        ],
      },
      { stacks: [unit("orc-brute", 10, at(12, 5))] },
    );
  }

  /** Kills `id`, then plays defends to the next round. */
  function killAndWait(state: BattleState, id: string): BattleState {
    let s = withFx(state, (fx) => {
      fx.harm(id, 9999);
    }).state;
    const round = s.round;
    while (s.round === round && s.winner === null)
      s = play(s, { type: "defend", stackId: s.activeStackId as string }).state;
    return s;
  }

  it("a dead native is on the timeline at once and gets up next round with a third of its health", () => {
    let s = restless();
    s = withFx(s, (fx) => {
      fx.harm("a0", 999);
    }).state;
    // Visible within the round: the event and the bones.
    expect(s.scheduled).toEqual([
      expect.objectContaining({ round: 2, phase: "start", returnsStack: true }),
    ]);
    expect(s.ground.map((g) => [g.kind, g.source])).toEqual([["bones", "a0"]]);
    s = until(s, "a2");
    while (s.round === 1)
      s = play(s, { type: "defend", stackId: s.activeStackId as string }).state;
    // 10 x 9 HP = 90: a third is 30, three whole and 3 HP.
    expect(countTop(s, "a0")).toEqual([4, 3]);
    expect(getStack(s, "a0").risen).toBe(true);
    // The bones are consumed and it joins this round.
    expect(s.ground).toEqual([]);
    expect([s.activeStackId, ...s.queue]).toContain("a0");
    // Once per battle: a second death stays dead.
    const again = withFx(s, (fx) => {
      fx.harm("a0", 999);
    }).state;
    expect(again.scheduled).toEqual([]);
  });

  it("a lone King does not rise whole; Banshees leave a corpse and rise", () => {
    const king = killAndWait(restless(), "a3");
    // A third of 170 HP, rounded up.
    expect(countTop(king, "a3")).toEqual([1, 57]);
    const banshees = killAndWait(restless(), "a2");
    expect(countTop(banshees, "a2")).toEqual([2, 7]);
  });

  it("Family Crypt and Well Stitched: half, and they do not add up", () => {
    for (const [flags, extra] of [
      [["get-up-half"], []],
      [[], ["well-stitched"]],
      [["get-up-half"], ["well-stitched"]],
    ] as const) {
      const s = killAndWait(restless([...flags], [...extra]), "a0");
      // Half of 90 HP: five Skeletons.
      expect(countTop(s, "a0")).toEqual([5, 9]);
    }
  });

  it("Hall of Ancestors: natives rise twice a battle", () => {
    let s = killAndWait(restless(["rise-twice"]), "a0");
    s = killAndWait(s, "a0");
    // A third of what it started with, each time.
    expect(countTop(s, "a0")).toEqual([4, 3]);
    const third = withFx(s, (fx) => {
      fx.harm("a0", 999);
    }).state;
    expect(third.scheduled).toEqual([]);
  });

  it("is cancelled when the remains are used first; guests never get up", () => {
    let s = restless();
    s = withFx(s, (fx) => {
      fx.harm("a0", 999);
      fx.useRemains(at(5, 5));
      fx.harm("a1", 999);
      fx.harm("a2", 999);
      fx.useRemains(at(0, 10));
      fx.harm("a3", 999);
      fx.useRemains(at(1, 10));
    }).state;
    while (s.round === 1 && s.winner === null)
      s = play(s, { type: "defend", stackId: s.activeStackId as string }).state;
    for (const id of ["a0", "a1", "a2", "a3"])
      expect(getStack(s, id).count).toBe(0);
    expect(s.winner).toBe("defender");
  });

  it("the battle is not lost while a return is pending", () => {
    let s = battle(
      {
        birthright: "rise-again",
        stacks: [unit("skeleton", 3, at(5, 5), { native: true })],
      },
      { stacks: [unit("orc-brute", 10, at(12, 5))] },
    );
    s = withFx(s, (fx) => {
      fx.harm("a0", 999);
    }).state;
    expect(s.winner).toBeNull();
  });

  it("what rose is kept after a battle won", () => {
    let s = restless();
    s = withFx(s, (fx) => {
      fx.harm("a0", 999);
    }).state;
    while (s.round === 1)
      s = play(s, { type: "defend", stackId: s.activeStackId as string }).state;
    const done = {
      ...s,
      winner: "attacker" as const,
      endReason: "eliminated" as const,
    };
    const result = battleResult(done, "eliminated");
    expect(result.stacks.find((x) => x.id === "a0")).toMatchObject({
      count: 4,
      risen: true,
    });
    const setup: GameBattleSetup = {
      seed: 1,
      terrain: "grass",
      attacker: {
        owner: 0,
        hero: null,
        stacks: [
          { creature: "skeleton", count: 10 },
          { creature: "skeleton", count: 10 },
          { creature: "banshee", count: 4 },
          { creature: "late-king", count: 1 },
        ],
        defenseBonus: 0,
      },
      defender: {
        owner: null,
        hero: null,
        stacks: [{ creature: "orc-brute", count: 10 }],
        defenseBonus: 0,
      },
      battle: { kind: "monster", objectId: "m", heroId: "h" },
    };
    expect(gameResultFromEngine(setup, result).attacker).toEqual([4, 10, 4, 1]);
  });
});

describe("Launched (the Horde's Launch Ramp)", () => {
  function horde(flags: string[] = []): BattleState {
    return battle(
      {
        birthright: "launched",
        flags,
        stacks: [
          unit("goblin", 10, at(6, 5), { native: true }), // a0
          unit("goblin", 10, at(8, 4)), // a1: a guest
          unit("bomb-chucker", 10, at(0, 0), { native: true }), // a2
        ],
      },
      { stacks: [unit("orc-brute", 20, at(7, 5))] },
    );
  }
  const own = { centre: at(7, 5), side: "attacker" as const };

  it("natives take nothing from their own side's area effects and fly 3 hexes", () => {
    const s = horde();
    const { state, events } = withFx(s, (fx) => {
      for (const id of ["d0", "a0", "a1"]) fx.harm(id, 30, { area: own });
    });
    expect(
      events
        .filter((e) => e.type === "harm")
        .map((e) => e.type === "harm" && e.targetId),
    ).toEqual(["d0", "a1"]);
    expect(countTop(state, "a0")).toEqual([10, 10]);
    expect(getStack(state, "a0").hex).toEqual(at(3, 5));
    // The guest takes the blast.
    expect(getStack(state, "a1").count).toBeLessThan(10);
  });

  it("an enemy's area effect hits natives as usual", () => {
    const s = horde();
    const { state } = withFx(s, (fx) => {
      fx.harm("a0", 30, { area: { centre: at(7, 5), side: "defender" } });
    });
    expect(getStack(state, "a0").count).toBeLessThan(10);
    expect(getStack(state, "a0").hex).toEqual(at(6, 5));
  });

  it("from the centre hex: 3 hexes along the row toward the enemy; Launch Ramp gives Lucky", () => {
    const s = patchStack(horde(["launch-ramp"]), "a0", { hex: at(6, 8) });
    const { state } = withFx(s, (fx) => {
      fx.harm("a0", 30, { area: { centre: at(6, 8), side: "attacker" } });
    });
    expect(getStack(state, "a0").hex).toEqual(at(9, 8));
    expect(kinds(state, "a0")).toEqual(["lucky"]);
  });

  it("the Launch Ramp makes a Horde army's natives Launched", () => {
    const army = (specials: string[]) =>
      engineSetupFromGame({
        seed: 1,
        terrain: "grass",
        attacker: {
          owner: 0,
          hero: null,
          faction: "goblins",
          stacks: [{ creature: "goblin", count: 10 }],
          defenseBonus: 0,
          specials,
        },
        defender: {
          owner: null,
          hero: null,
          stacks: [{ creature: "goblin", count: 10 }],
          defenseBonus: 0,
        },
        battle: { kind: "monster", objectId: "m", heroId: "h" },
      });
    const abilities = (specials: string[]) => {
      const s = army(specials);
      return [s.attacker, s.defender].map(
        (side) => side.stacks[0]?.creature.abilities,
      );
    };
    expect(abilities([])).toEqual([["dirty-fighting"], ["dirty-fighting"]]);
    expect(abilities(["launch-ramp"])).toEqual([
      ["dirty-fighting", "launched"],
      ["dirty-fighting"],
    ]);
    expect(army([]).attacker.birthright).toBe("gang-up");
  });

  it("an enemy push sets off Cannonball (Follow Through on Goblins)", () => {
    let s = battle(
      { stacks: [unit("knight", 2, at(1, 5), { extra: ["follow-through"] })] },
      {
        stacks: [
          unit("goblin", 20, at(7, 5), { extra: ["cannonball"] }),
          unit("orc-brute", 1, at(8, 4)),
          unit("squire", 5, at(9, 5)),
        ],
      },
    );
    // The Squires are the Goblins' enemy only after a Turned: use a guard
    // of the knight's side instead.
    s = patchStack(s, "d2", { owner: "attacker", side: "attacker" });
    const { events } = play(s, {
      type: "attack",
      stackId: "a0",
      targetId: "d0",
      from: at(6, 5),
    });
    // Pushed 1 hex into (8,5), beside the Squires: Cannonball +25%.
    expect(strikes(events)).toContainEqual([
      "d0",
      "d2",
      "special",
      expect.any(Number),
      expect.any(Number),
    ]);
  });
});
