/**
 * The Deepforge's own spells (docs/design/MAGIC_V3.md), each on a hand-built
 * field at Power 2, and the battle AI casting each when it is good. The
 * field: faction-fixtures.ts.
 */

import { describe, expect, it } from "vitest";
import {
  actionError,
  applyAction,
  getStack,
  battleResult,
  chooseAiAction,
  groundAt,
  hexDistance,
  hexIndex,
  isAlive,
  reachableHexes,
} from "../../../src/core/battle/index.ts";
import type { BattleState } from "../../../src/core/battle/index.ts";
import { touchedStacks } from "../../../src/core/battle/magic.ts";
import { act } from "../../../src/core/battle/registry.ts";
import { factionSpells } from "../../../src/core/magic/index.ts";
import {
  BOW,
  H,
  OGRE,
  PIKE,
  S,
  battle,
  cast,
  castAction,
  hpLost,
  kinds,
  stack,
} from "./helpers.ts";
import {
  THEIRS,
  casts,
  clash,
  defendRounds,
  field,
  patch,
  strike,
} from "./faction-fixtures.ts";

describe("the Deepforge's book", () => {
  it("is eight spells: 2, 2, 2, 1, 1", () => {
    expect(
      factionSpells("dwarves").map((s) => [s.id, s.tier, s.school, s.mana]),
    ).toEqual([
      ["chain-spark", 1, "storm", 4],
      ["plate-up", 1, "hush", 4],
      ["clockwork-gunners", 2, "clock", 7],
      ["overheat", 2, "storm", 7],
      ["cannon-shot", 3, "storm", 10],
      ["iron-wall", 3, "hush", 10],
      ["thunderhead", 4, "storm", 14],
      ["the-big-red-button", 5, "storm", 20],
    ]);
  });

  it("says it plainly, with real numbers, its own cost included", () => {
    expect(factionSpells("dwarves").map((s) => s.text(3))).toEqual([
      "Deals 40 damage to one enemy stack and 20 to one enemy stack next to it.",
      "One of your stacks gets +4 Defense for 3 rounds.",
      "Calls 6 Rivet Gunners to an empty hex to fight for you this battle.",
      "One of your stacks deals 50% more damage for 3 rounds, but takes 15 damage at each of its turns.",
      "Deals 126 damage to every stack in one row, friend or foe.",
      "Puts up a wall on 3 empty hexes in a line for 3 rounds; nobody can walk through it.",
      "Lightning deals 39 damage to each of the four strongest enemy stacks and soaks them for 3 rounds.",
      "Deals 62 damage to every enemy stack and 15 to each of your own.",
    ]);
  });
});

describe("each spell", () => {
  it("Chain Spark: half as much to the strongest enemy beside it", () => {
    const s0 = field(
      [{ hex: { col: 1, row: 5 } }, { hex: { col: 7, row: 5 } }],
      [
        { hex: { col: 8, row: 5 } },
        { hex: { col: 9, row: 5 }, count: 5 },
        { hex: { col: 8, row: 6 }, count: 20 },
        { hex: { col: 12, row: 5 }, count: 90 },
      ],
    );
    const s1 = cast(s0, "chain-spark", [S("d0")]).state;
    const lost = ["d0", "d1", "d2", "d3", "a1"].map((id) => hpLost(s0, s1, id));
    expect(lost).toEqual([30, 0, 15, 0, 0]);
    // Echo and Fuel count both stacks.
    expect(touchedStacks(s0, act("chain-spark"), "a0", [S("d0")])).toEqual([
      "d0",
      "d2",
    ]);
  });

  it("Chain Spark: leaps on from a stack it kills; alone, it does not", () => {
    const s0 = patch(field(), "d0", { count: 1 });
    const s1 = cast(s0, "chain-spark", [S("d0")]).state;
    expect(isAlive(stack(s1, "d0"))).toBe(false);
    expect(hpLost(s0, s1, "d1")).toBe(15);
    const one = field(undefined, [THEIRS[0]!]);
    expect(hpLost(one, cast(one, "chain-spark", [S("d0")]).state, "d0")).toBe(
      30,
    );
  });

  it("Plate Up: +4 Defense for 3 rounds", () => {
    const s1 = cast(field(), "plate-up", [S("a1")]).state;
    expect(stack(s1, "a1").conditions).toMatchObject([
      { kind: "shielded", size: 4, clock: 3 },
    ]);
  });

  it("Clockwork Gunners: 40 + 20 P HP of them, gone after the battle", () => {
    const s1 = cast(field(), "clockwork-gunners", [H(4, 4)]).state;
    // 80 HP at 15 a head.
    expect(
      s1.stacks.filter((s) => s.creature.id === "rivet-gunner"),
    ).toMatchObject([{ count: 5, summoned: true, side: "attacker" }]);
    expect(battleResult(s1, "eliminated").stacks).toHaveLength(4);
  });

  it("Overheat: 50% more damage, and 6 + 3 P at each of its turns", () => {
    const s0 = field([
      { hex: { col: 1, row: 5 } },
      { hex: { col: 7, row: 5 }, count: 40 },
    ]);
    const plain = strike(s0, "a1", "d0").hp;
    const s1 = cast(s0, "overheat", [S("a1")]).state;
    expect(strike(s1, "a1", "d0").hp).toBe(Math.round(plain * 1.5));
    expect(stack(s1, "a1").conditions).toMatchObject([
      { kind: "enraged", size: 50, clock: 3 },
      { kind: "burning", size: 12, clock: 3 },
    ]);
    const { state, events } = defendRounds(s1, 5);
    const burns = events.filter((e) => e.type === "harm");
    expect(burns).toMatchObject([
      { targetId: "a1", harm: 12 },
      { targetId: "a1", harm: 12 },
      { targetId: "a1", harm: 12 },
    ]);
    expect(kinds(state, "a1")).toEqual([]);
  });

  it("Cannon Shot: 60 + 22 P to the whole row, friend or foe", () => {
    const s0 = field(
      [
        { hex: { col: 1, row: 5 }, count: 20 },
        { hex: { col: 1, row: 6 }, count: 20 },
      ],
      [
        { hex: { col: 8, row: 5 }, count: 20 },
        { hex: { col: 8, row: 6 }, count: 20 },
      ],
    );
    const s1 = cast(s0, "cannon-shot", [H(4, 5)]).state;
    expect(["a0", "a1", "d0", "d1"].map((id) => hpLost(s0, s1, id))).toEqual([
      104, 0, 104, 0,
    ]);
  });

  it("Thunderhead: the four strongest enemies, no more", () => {
    const counts = [30, 20, 50, 40, 10, 60];
    const s0 = field(
      undefined,
      counts.map((count, i) => ({ count, hex: { col: 10, row: i + 1 } })),
    );
    const s1 = cast(s0, "thunderhead", []).state;
    expect(counts.map((_, i) => hpLost(s0, s1, `d${i}`))).toEqual([
      31, 0, 31, 31, 0, 31,
    ]);
    // Its rain soaks those it strikes.
    expect(
      counts.map(
        (_, i) =>
          getStack(s1, `d${i}`).conditions.find((c) => c.kind === "drenched")
            ?.size ?? 0,
      ),
    ).toEqual([40, 0, 40, 40, 0, 40]);
  });

  it("The Big Red Button: every enemy, and a quarter to your own", () => {
    const big = (col: number) =>
      [5, 6].map((row) => ({ hex: { col, row }, count: 40 }));
    const s0 = field(big(1), big(8));
    const s1 = cast(s0, "the-big-red-button", []).state;
    expect(["a0", "a1", "d0", "d1"].map((id) => hpLost(s0, s1, id))).toEqual([
      12, 12, 48, 48,
    ]);
    expect(touchedStacks(s0, act("the-big-red-button"), "a0", [])).toHaveLength(
      4,
    );
  });
});

describe("Iron Wall", () => {
  const LINE = [H(3, 5), H(4, 5), H(5, 5)];

  it("stands on 3 empty hexes for 3 rounds, then goes", () => {
    const s0 = field();
    const s1 = cast(s0, "iron-wall", LINE).state;
    const up = (s: BattleState) =>
      s.ground.filter((g) => g.kind === "iron-wall" && g.class === "blocking")
        .length;
    expect(up(s1)).toBe(3);
    expect(up(defendRounds(s1, 2).state)).toBe(3);
    expect(up(defendRounds(s1, 3).state)).toBe(0);
  });

  it("only on free hexes: no stack, rock or remains under it", () => {
    const row = [H(7, 5), H(8, 5), H(9, 5)];
    const s0 = field();
    expect(actionError(s0, castAction(s0, "iron-wall", row))).toMatch(/empty/);
    expect(actionError(s0, castAction(s0, "iron-wall", LINE))).toBeNull();
    // A stack that falls on the line leaves remains: no wall over them.
    const near = field([
      { hex: { col: 1, row: 5 } },
      { hex: { col: 7, row: 5 } },
    ]);
    const s1 = {
      ...strike(patch(near, "a1", { count: 1, topHp: 1 }), "d0", "a1").state,
      activeStackId: "a0",
    };
    expect(groundAt(s1, { col: 7, row: 5 })?.class).toBe("remains");
    expect(
      actionError(s1, castAction(s1, "iron-wall", [H(5, 5), H(6, 5), H(7, 5)])),
    ).toMatch(/empty/);
  });

  it("both sides walk around it", () => {
    const s0 = field(
      [{ hex: { col: 2, row: 5 } }],
      [{ hex: { col: 6, row: 5 } }],
    );
    const s1 = cast(s0, "iron-wall", LINE).state;
    const walls = s1.ground.filter((g) => g.kind === "iron-wall");
    for (const id of ["a0", "d0"]) {
      const before = reachableHexes({ ...s0, activeStackId: id }, id);
      const after = reachableHexes({ ...s1, activeStackId: id }, id);
      for (const w of walls) expect(after.has(hexIndex(w.hex))).toBe(false);
      expect(after.size).toBeLessThan(before.size);
      expect(after.size).toBeGreaterThan(0);
    }
  });

  /**
   * A field cut in two by rocks in column 7, the only gap (rows 4 to 6)
   * shut by the wall: nobody can cross until it goes.
   */
  const shut = (): BattleState => {
    const s = battle({
      mine: [{ creature: OGRE, count: 10, hex: { col: 1, row: 5 } }],
      theirs: [{ creature: PIKE, count: 40, hex: { col: 13, row: 5 } }],
    });
    const ground = [];
    for (let row = 0; row < 11; row++)
      ground.push({
        hex: { col: 7, row },
        kind: row >= 4 && row <= 6 ? "iron-wall" : "rock",
        class: "blocking" as const,
        school: null,
        size: 0,
        clock: row >= 4 && row <= 6 ? 3 : null,
        remains: null,
        source: "test",
      });
    return { ...s, ground };
  };

  it("the AI walks up to a closed wall instead of standing idle", () => {
    for (const mode of ["full", "fast"] as const)
      for (const id of ["a0", "d0"]) {
        const foe = id === "a0" ? "d0" : "a0";
        // Both must press for this: neither fears the other from afar.
        const s = { ...shut(), activeStackId: id, queue: [foe] };
        const a = chooseAiAction(s, { mode, heroActs: false });
        expect(a.type, `${mode} ${id}`).toBe("move");
        if (a.type === "move")
          expect(hexDistance(a.to, stack(s, foe).hex)).toBeLessThan(
            hexDistance(stack(s, id).hex, stack(s, foe).hex),
          );
      }
  });

  it("the AI crosses once the wall is gone", () => {
    let s = shut();
    let guard = 0;
    while (s.winner === null && s.round < 8 && guard++ < 40)
      s = applyAction(s, chooseAiAction(s, { heroActs: false })).state;
    const met =
      s.winner !== null || s.stacks.some((x) => x.count < x.initialCount);
    expect(met).toBe(true);
  });
});

describe("the battle AI casts each when it is good", () => {
  for (const spell of [
    "chain-spark",
    "plate-up",
    "clockwork-gunners",
    "overheat",
    "thunderhead",
    "the-big-red-button",
  ])
    it(spell, () => {
      expect(casts(clash(spell), spell)).toBe(true);
    });

  it("cannon-shot, down a row of enemies; not when it costs as much", () => {
    const enemies = [7, 9, 11].map((col) => ({
      creature: OGRE,
      count: 12,
      hex: { col, row: 5 },
    }));
    const magic = { pages: ["cannon-shot"], power: 5 };
    const clear = battle({
      mine: [{ creature: BOW, count: 60, hex: { col: 1, row: 7 } }],
      theirs: enemies,
      magic,
    });
    const at = { ...clear, activeStackId: "a0" };
    expect(chooseAiAction(at)).toMatchObject({
      act: "cannon-shot",
      targets: [{ hex: { row: 5 } }],
    });
    // Ogres face to face in every row: as many of its own would fall.
    expect(casts(clash("cannon-shot"), "cannon-shot")).toBe(false);
  });

  it("iron-wall, to keep a stack off its shooters", () => {
    // One gap in the rocks between the Ogres and the Bowmen.
    const s0 = battle({
      mine: [{ creature: BOW, count: 60, hex: { col: 1, row: 5 } }],
      theirs: [
        {
          creature: { ...OGRE, speed: 6 },
          count: 12,
          hex: { col: 7, row: 5 },
        },
      ],
      magic: { pages: ["iron-wall"], power: 5 },
    });
    const rocks = [];
    for (let row = 0; row < 11; row++)
      if (row < 4 || row > 6)
        rocks.push({
          hex: { col: 5, row },
          kind: "rock",
          class: "blocking" as const,
          school: null,
          size: 0,
          clock: null,
          remains: null,
          source: "test",
        });
    const s = {
      ...s0,
      ground: rocks,
      activeStackId: "a0",
      queue: ["d0"],
    };
    for (const mode of ["full", "fast"] as const) {
      const a = chooseAiAction(s, { mode });
      expect(a, mode).toMatchObject({ type: "heroAct", act: "iron-wall" });
    }
  });

  it("weighs its own losses: no Button or Cannon that costs it more", () => {
    // Its own big stacks beside a handful of enemies.
    const s = battle({
      mine: [
        { creature: BOW, count: 60, hex: { col: 1, row: 5 } },
        { creature: BOW, count: 60, hex: { col: 3, row: 5 } },
        { creature: BOW, count: 60, hex: { col: 5, row: 5 } },
      ],
      theirs: [{ count: 3, hex: { col: 12, row: 5 } }],
      magic: { pages: ["cannon-shot", "the-big-red-button"], power: 5 },
    });
    const a = chooseAiAction({ ...s, activeStackId: "a0" });
    expect(a.type).not.toBe("heroAct");
  });
});
