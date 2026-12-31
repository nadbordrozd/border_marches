/**
 * The Candy Kingdom's own spells (docs/design/MAGIC_V3.md), each on a
 * hand-built field at Power 2, and the battle AI casting each when it is
 * good. The field: faction-fixtures.ts.
 */

import { describe, expect, it } from "vitest";
import {
  actionError,
  applyAction,
  battleResult,
  effectiveSpeed,
  turnOrder,
} from "../../../src/core/battle/index.ts";
import { harmed } from "../../../src/core/magic/helpers.ts";
import { factionSpells } from "../../../src/core/magic/index.ts";
import {
  BOW,
  H,
  S,
  battle,
  cast,
  castAction,
  hpLost,
  kinds,
  stack,
  withConditions,
} from "./helpers.ts";
import {
  THEIRS,
  casts,
  clash,
  defendRounds,
  field,
  patch,
  skipped,
  strike,
} from "./faction-fixtures.ts";

describe("the Candy Kingdom's book", () => {
  it("is eight spells: 2, 2, 2, 1, 1", () => {
    expect(
      factionSpells("candy").map((s) => [s.id, s.tier, s.school, s.mana]),
    ).toEqual([
      ["sugar-rush", 1, "clock", 4],
      ["sticky-toffee", 1, "clock", 4],
      ["slice-of-cake", 2, "accord", 7],
      ["gingerbread-guard", 2, "accord", 7],
      ["brain-freeze", 3, "clock", 10],
      ["gumball-hail", 3, "clock", 10],
      ["sugar-crash", 4, "clock", 14],
      ["nap-time", 5, "clock", 20],
    ]);
  });

  it("says it plainly, with real numbers", () => {
    expect(factionSpells("candy").map((s) => s.text(3))).toEqual([
      "One of your stacks moves 3 hexes further, gets +4 Attack and acts first for 3 rounds.",
      "One enemy stack cannot walk for 3 rounds.",
      "Heals one of your stacks for 125 HP, brings back its dead and ends every harmful effect on it.",
      "Bakes 16 Gingerbread Men on an empty hex to fight for you this battle.",
      "Deals 42 damage to one enemy stack, however big, and it misses its next turn.",
      "Deals 20 damage to every enemy stack.",
      "For 3 rounds every enemy stack acts last, moves 2 hexes less and deals 40% less damage.",
      "Every enemy stack falls asleep and misses its next turn; nothing wakes them.",
    ]);
  });
});

describe("each spell", () => {
  it("Sugar Rush: 3 hexes further, +4 Attack, first in the next round", () => {
    const s0 = field();
    const s1 = cast(s0, "sugar-rush", [S("a1")]).state;
    expect(effectiveSpeed(stack(s1, "a1"))).toBe(8);
    expect(stack(s1, "a1").conditions).toMatchObject([
      { kind: "quickened", size: 3, clock: 3 },
      { kind: "fired-up", size: 4, clock: 3 },
      { kind: "hastened", clock: 3 },
    ]);
    // Before the leader (Speed 9) when the next round starts.
    expect(turnOrder(defendRounds(s1, 1).state)[0]).toBe("a1");
    expect(() => cast(s0, "sugar-rush", [S("d0")])).toThrow();
  });

  it("Sticky Toffee: no walking, but still a blow at what is beside it", () => {
    const s0 = field([
      { hex: { col: 1, row: 5 } },
      { hex: { col: 7, row: 5 } },
    ]);
    const s1 = cast(s0, "sticky-toffee", [S("d0")]).state;
    const at = { ...s1, activeStackId: "d0" };
    const walk = (s: typeof at) =>
      actionError(s, { type: "move", stackId: "d0", to: { col: 9, row: 5 } });
    expect(walk({ ...s0, activeStackId: "d0" })).toBeNull();
    expect(walk(at)).not.toBeNull();
    expect(strike(s1, "d0", "a1").hp).toBeGreaterThan(0);
    expect(() => cast(s0, "sticky-toffee", [S("a1")])).toThrow();
    // "for 3 rounds": this one and the next two.
    expect(stack(s1, "d0").conditions[0]?.clock).toBe(3);
    // Or until it spends a turn on pulling free.
    expect(kinds(defendRounds(s1, 1).state, "d0")).toEqual(["loose"]);
  });

  it("Slice of Cake: heals, brings back the dead, ends what harms", () => {
    const s0 = withConditions(
      patch(
        field([
          { hex: { col: 1, row: 5 } },
          { hex: { col: 1, row: 6 }, count: 20 },
        ]),
        "a1",
        { count: 2 },
      ),
      "a1",
      [
        { kind: "burning", size: 5, clock: 3 },
        { kind: "stuck", clock: 2 },
        { kind: "shielded", size: 2, clock: 3 },
      ],
    );
    const s1 = cast(s0, "slice-of-cake", [S("a1")]).state;
    // 50 + 25 x 2 = 100 HP on 2 Pikemen of 10 HP.
    expect(stack(s1, "a1")).toMatchObject({ count: 12, topHp: 10 });
    expect(kinds(s1, "a1")).toEqual(["shielded"]);
  });

  it("Gingerbread Guard: 60 + 30 P HP of them, gone after the battle", () => {
    const s1 = cast(field(), "gingerbread-guard", [H(4, 4)]).state;
    // 120 HP at 9 a head.
    expect(
      s1.stacks.filter((s) => s.creature.id === "gingerbread-man"),
    ).toMatchObject([{ count: 13, summoned: true, side: "attacker" }]);
    expect(battleResult(s1, "eliminated").stacks).toHaveLength(4);
  });

  it("Gumball Hail: 5 + 5 P to every enemy, none to you", () => {
    const s0 = field();
    const s1 = cast(s0, "gumball-hail", []).state;
    expect(["a0", "a1", "d0", "d1"].map((id) => hpLost(s0, s1, id))).toEqual([
      0, 0, 15, 15,
    ]);
  });

  it("Sugar Crash: every enemy acts last, is slower and hits softer", () => {
    // d0 (Speed 5) would act before a1 (Speed 4).
    const s0 = field(
      [
        { hex: { col: 1, row: 5 } },
        { creature: BOW, hex: { col: 7, row: 5 }, count: 40 },
      ],
      [{ hex: { col: 8, row: 5 }, count: 40 }, THEIRS[1]!],
    );
    expect(turnOrder(s0)).toEqual(["a0", "d0", "d1", "a1"]);
    const plain = strike(s0, "d0", "a1").hp;
    const s1 = cast(s0, "sugar-crash", []).state;
    expect(turnOrder(s1)).toEqual(["a0", "a1", "d0", "d1"]);
    expect(effectiveSpeed(stack(s1, "d0"))).toBe(3);
    expect(strike(s1, "d0", "a1").hp).toBe(Math.round(plain * 0.6));
    expect(kinds(s1, "a1")).toEqual([]);
  });
});

describe("Brain Freeze and Nap Time: one missed turn, never two in a row", () => {
  /** a0 casts first in the round (everyone else still to act). */
  const early = () => field();
  /** The enemy has acted: the leader is the slow one. */
  const late = () => {
    const fast = { ...BOW, speed: 9, shots: 0 };
    const slow = { ...BOW, id: "slow", speed: 1, shots: 0 };
    let s = field(
      [{ creature: slow, hex: { col: 1, row: 5 } }],
      THEIRS.map((u) => ({ ...u, creature: fast })),
    );
    while (s.activeStackId !== "a0")
      s = applyAction(s, {
        type: "defend",
        stackId: s.activeStackId as string,
      }).state;
    return s;
  };

  it("Brain Freeze: this round's turn when it is still to come", () => {
    const s1 = cast(early(), "brain-freeze", [S("d0")]).state;
    expect(skipped(defendRounds(s1, 4).events)).toEqual(["d0"]);
  });

  it("Brain Freeze: the next round's turn when it has acted", () => {
    const s1 = cast(late(), "brain-freeze", [S("d0")]).state;
    const { events } = defendRounds(s1, 5);
    const next = events.findIndex((e) => e.type === "roundStart");
    expect(skipped(events.slice(0, next))).toEqual([]);
    expect(skipped(events)).toEqual(["d0"]);
    // The very next round's, not a later one's.
    const after = events.findIndex(
      (e, i) => i > next && e.type === "roundStart",
    );
    expect(skipped(events.slice(next, after))).toEqual(["d0"]);
  });

  it("Brain Freeze: 15 + 9 P damage as well, doubled by Fuel", () => {
    const s0 = early();
    const s1 = cast(s0, "brain-freeze", [S("d0")]).state;
    expect(hpLost(s0, s1, "d0")).toBe(33);
    expect(hpLost(s0, s1, "d1")).toBe(0);
    const fuel = factionSpells("candy").find((s) => s.id === "brain-freeze");
    expect(fuel?.fuel?.(2, 2)).toEqual(harmed(66));
  });

  it("Brain Freeze takes a stack of any size, which still strikes back", () => {
    const s0 = field(
      [{ hex: { col: 7, row: 5 } }],
      [{ hex: { col: 8, row: 5 }, count: 900 }],
    );
    const s1 = cast(s0, "brain-freeze", [S("d0")]).state;
    expect(kinds(s1, "d0")).toEqual(["dazed"]);
    const events = strike(s1, "a0", "d0").events;
    expect(events.some((e) => e.type === "retaliation")).toBe(true);
  });

  it("Nap Time: the whole enemy side misses one turn, early or late", () => {
    for (const s0 of [early(), late()]) {
      const s1 = cast(s0, "nap-time", []).state;
      expect(kinds(s1, "d0")).toEqual(["napping"]);
      expect(kinds(s1, "a0")).toEqual([]);
      const { events, state } = defendRounds(s1, 5);
      expect(skipped(events).sort()).toEqual(["d0", "d1"]);
      expect(kinds(state, "d0")).toEqual([]);
    }
  });

  it("nothing wakes a napping stack: hit, it neither strikes back nor acts", () => {
    const s0 = field(
      [{ hex: { col: 7, row: 5 } }, { hex: { col: 1, row: 6 } }],
      [{ hex: { col: 8, row: 5 }, count: 40 }, THEIRS[1]!],
    );
    const s1 = cast(s0, "nap-time", []).state;
    const hit = strike(s1, "a0", "d0");
    expect(hit.events.some((e) => e.type === "retaliation")).toBe(false);
    expect(kinds(hit.state, "d0")).toEqual(["napping"]);
    expect(skipped(defendRounds(hit.state, 1).events)).toContain("d0");
    // Lullaby's sleep still ends with any damage.
    const light = withConditions(s0, "d0", [{ kind: "asleep", clock: 1 }]);
    expect(kinds(strike(light, "a0", "d0").state, "d0")).toEqual([]);
  });

  it("a battle saved while Nap Time still put to sleep loads and plays on", () => {
    // Before bead bzc.319 the spell left Asleep, which any damage ends.
    let old = field(
      [{ hex: { col: 7, row: 5 } }, { hex: { col: 1, row: 6 } }],
      [{ hex: { col: 8, row: 5 }, count: 40 }, THEIRS[1]!],
    );
    for (const id of ["d0", "d1"])
      old = withConditions(old, id, [{ kind: "asleep", clock: 1 }]);
    const loaded = JSON.parse(JSON.stringify(old)) as typeof old;
    expect(loaded).toEqual(old);
    const hit = strike(loaded, "a0", "d0").state;
    expect(kinds(hit, "d0")).toEqual([]);
    expect(kinds(hit, "d1")).toEqual(["asleep"]);
    const { events, state } = defendRounds(hit, 3);
    expect(skipped(events)).toEqual(["d1"]);
    expect(kinds(state, "d1")).toEqual([]);
    expect(state.round).toBeGreaterThan(loaded.round);
  });

  it("neither holds a stack that has just missed a turn", () => {
    for (const [first, second] of [
      ["nap-time", "brain-freeze"],
      ["brain-freeze", "nap-time"],
    ] as const) {
      const on = (spell: string) => (spell === "nap-time" ? [] : [S("d0")]);
      for (const s0 of [early(), late()]) {
        const s1 = cast(s0, first, on(first)).state;
        // Each later round: the second spell, cast before anyone acts.
        let s = s1;
        const turns: string[] = [];
        for (let k = 0; k < 4; k++) {
          if (s.sides.attacker.castRound !== s.round && k > 0) {
            const act = castAction(s, second, on(second));
            if (stack(s, s.activeStackId as string).side === "attacker")
              if (actionError(s, act) === null) s = applyAction(s, act).state;
          }
          const round = defendRounds(s, 1);
          turns.push(skipped(round.events).includes("d0") ? "missed" : "acted");
          s = round.state;
        }
        expect(turns.join(" ")).not.toContain("missed missed");
      }
    }
  });
});

describe("the battle AI casts each when it is good", () => {
  for (const spell of [
    "sugar-rush",
    "gingerbread-guard",
    "brain-freeze",
    "gumball-hail",
    "sugar-crash",
    "nap-time",
  ])
    it(spell, () => {
      expect(casts(clash(spell), spell)).toBe(true);
    });

  it("slice-of-cake, on a wounded army and not on a whole one", () => {
    const s = clash("slice-of-cake");
    expect(casts(patch(s, "a0", { count: 6 }), "slice-of-cake")).toBe(true);
    expect(casts(s, "slice-of-cake")).toBe(false);
  });

  it("sticky-toffee, on a stack about to reach its shooters", () => {
    const s = battle({
      mine: [{ creature: BOW, count: 60, hex: { col: 1, row: 5 } }],
      theirs: [{ count: 60, hex: { col: 6, row: 5 } }],
      magic: { pages: ["sticky-toffee"], power: 5 },
    });
    const first = { ...s, activeStackId: "a0", queue: ["d0"] };
    expect(casts(first, "sticky-toffee")).toBe(true);
  });
});
