import { describe, expect, it } from "vitest";
import { applyAction, legalActions } from "../../../src/core/battle/index.ts";
import {
  QUEUE_MAX,
  QUEUE_MOST,
  queueCount,
  queueLap,
  queueSlots,
  turnQueue,
} from "../../../src/ui/battle/queue.ts";
import type { QueueEntry } from "../../../src/ui/battle/queue.ts";
import { at, battle, unit } from "./helpers.ts";

/** "a0*", "d1", "|2", "a0:next": the queue in short. */
function short(q: readonly QueueEntry[]): string[] {
  return q.map((e) =>
    e.kind === "divider"
      ? `|${e.round}`
      : e.kind === "event"
        ? `e:${e.key}`
        : `${e.key}${e.now ? "*" : ""}`,
  );
}

const six = () =>
  battle(
    [
      unit("raptor", 7, at(1, 1)),
      unit("caveman", 20, at(1, 4)),
      unit("triceratops", 2, at(1, 7)),
    ],
    [
      unit("goblin", 30, at(13, 1)),
      unit("ogre", 3, at(13, 4)),
      unit("troll", 2, at(13, 7)),
    ],
  );

describe("turnQueue", () => {
  it("shows the active stack first, this round, a divider and next round, eight tiles", () => {
    const s = six();
    const q = turnQueue(s);
    const tiles = q.filter((e) => e.kind !== "divider");
    expect(tiles).toHaveLength(QUEUE_MAX);
    const first = q[0];
    expect(first?.kind).toBe("stack");
    if (first?.kind !== "stack") return;
    expect(first.id).toBe(s.activeStackId);
    expect(first.now).toBe(true);
    expect(first.round).toBe(1);
    // Six stacks this round, then "Round 2" and the first two of round 2.
    expect(q[6]).toEqual({ kind: "divider", key: "divider", round: 2 });
    expect(q.slice(7).every((e) => e.kind === "stack" && e.round === 2)).toBe(
      true,
    );
    expect(q.slice(7).every((e) => e.key.endsWith(":next"))).toBe(true);
    // Only the first tile is the active one; keys are unique (FLIP).
    expect(q.filter((e) => e.kind === "stack" && e.now)).toHaveLength(1);
    expect(new Set(q.map((e) => e.key)).size).toBe(q.length);
  });

  it("shows a stack twice when A Pinch of Sand gives it an extra turn (bzc.312)", () => {
    const s0 = battle(
      [unit("raptor", 7, at(1, 1)), unit("caveman", 20, at(1, 4))],
      [unit("ogre", 3, at(13, 4))],
      { attack: 0, defense: 0, itemActs: ["a-pinch-of-sand"] },
    );
    expect(s0.activeStackId).toBe("a0");
    const s1 = applyAction(s0, {
      type: "heroAct",
      stackId: "a0",
      act: "a-pinch-of-sand",
      targets: [{ stack: "a1" }],
    }).state;
    const tiles = (s: typeof s1) =>
      turnQueue(s).flatMap((e) =>
        e.kind === "stack" && e.round === 1 && e.id === "a1"
          ? [[e.key, e.extra === true, e.now, e.note]]
          : [],
      );
    expect(tiles(s1)).toEqual([
      ["a1:extra", true, false, "extra turn"],
      ["a1", false, false, ""],
    ]);
    // Taking it, the active tile keeps the "+" and its own turn stays.
    const s2 = applyAction(s1, { type: "defend", stackId: "a0" }).state;
    expect(tiles(s2)).toEqual([
      ["a1:extra", true, true, "extra turn"],
      ["a1", false, false, ""],
    ]);
  });

  it("shows every living stack of a full battle, however late it acts (bzc.321.6)", () => {
    const seven = (col: number) =>
      [0, 1, 3, 4, 6, 7, 9].map((row, i) =>
        unit("goblin", 5 + i, at(col, row)),
      );
    let s = battle(seven(1), seven(13));
    for (let turn = 0; turn < 16; turn++) {
      const q = turnQueue(s);
      const shown = new Set(q.flatMap((e) => (e.kind === "stack" ? e.id : [])));
      expect([...shown].sort()).toEqual(s.stacks.map((x) => x.id).sort());
      expect(q.filter((e) => e.kind !== "divider").length).toBeLessThanOrEqual(
        QUEUE_MOST,
      );
      s = applyAction(s, {
        type: "defend",
        stackId: s.activeStackId!,
      }).state;
    }
  });

  it("carries side, portrait, count and plural name", () => {
    const s = six();
    const gob = turnQueue(s).find(
      (e) => e.kind === "stack" && e.creatureId === "goblin",
    );
    expect(gob).toMatchObject({
      kind: "stack",
      side: "defender",
      count: 30,
      name: "Goblins",
    });
  });

  it("shows fewer tiles when fewer fit, and no divider without a tile after it", () => {
    const s = six();
    const three = turnQueue(s, 3);
    expect(three).toHaveLength(3);
    expect(three.some((e) => e.kind === "divider")).toBe(false);
    const all = short(turnQueue(s));
    expect(short(three)).toEqual(all.slice(0, 3));
    // Exactly this round's six: still no divider.
    expect(turnQueue(s, 6).some((e) => e.kind === "divider")).toBe(false);
    expect(short(turnQueue(s, 7)).at(-2)).toBe("|2");
  });

  it("moves on as turns are taken", () => {
    const s = six();
    const before = short(turnQueue(s));
    const defend = legalActions(s).find((a) => a.type === "defend");
    expect(defend).toBeDefined();
    if (!defend) return;
    const next = applyAction(s, defend).state;
    const after = short(turnQueue(next));
    // The second stack of the round now acts; the first is gone from round 1.
    expect(after[0]).toBe(`${before[1]?.replace("*", "")}*`);
    expect(after.slice(0, 5)).not.toContain(before[0]?.replace("*", ""));
  });

  it("draws Afters as the Dragons' second slot at the end of the round (bzc.117)", () => {
    // Afters is cut from the Dragons (CREATURES_V3); old battle saves have it.
    const dragons = unit("rock-candy-dragon", 2, at(3, 5));
    const s = battle(
      [
        {
          ...dragons,
          creature: { ...dragons.creature, abilities: ["afters"] },
        },
      ],
      [unit("orc-brute", 10, at(12, 5))],
    );
    // The Dragons act, the Brutes act, then the Dragons' Afters; round 2.
    expect(short(turnQueue(s))).toEqual([
      "a0*",
      "d0",
      "a0:afters",
      "|2",
      "a0:next",
      "d0:next",
    ]);
    const afters = turnQueue(s)[2];
    expect(afters).toMatchObject({
      kind: "stack",
      id: "a0",
      afters: true,
      now: false,
      round: 1,
      note: "Afters",
    });
    // Once the Dragons' own turn is done the slot stays at the end.
    const defend = (x: typeof s): typeof s => {
      const a = legalActions(x).find((y) => y.type === "defend");
      if (!a) throw new Error("no defend");
      return applyAction(x, a).state;
    };
    const t = defend(s);
    expect(short(turnQueue(t)).slice(0, 3)).toEqual(["d0*", "a0:afters", "|2"]);
    // During the Afters turn itself it is the active tile, with no second.
    const u = defend(t);
    expect(u.activeStackId).toBe("a0");
    expect(short(turnQueue(u)).slice(0, 2)).toEqual(["a0*", "|2"]);
    expect(turnQueue(u)[0]).toMatchObject({ now: true, afters: true });
    expect(turnQueue(s)[0]).toMatchObject({ now: true, afters: false });
    // A finished battle shows no Afters.
    const over = turnQueue({ ...s, winner: "attacker" as const });
    expect(over.some((e) => e.kind === "stack" && e.afters)).toBe(false);
  });

  it("a finished battle has no active tile and no next round", () => {
    const s = { ...six(), winner: "attacker" as const };
    const q = turnQueue(s);
    expect(q.some((e) => e.kind === "divider")).toBe(false);
    expect(q.some((e) => e.kind === "stack" && e.now)).toBe(false);
  });
});

describe("queueSlots", () => {
  it("fits every stack of a full battle at 1024 wide, fewer in a narrow bar, never none", () => {
    // Was cut at eight: with twelve stacks four were on no tile (bzc.321.6).
    // The banners of bzc.322.6 have the window less the round's plaque.
    expect(queueSlots(1024 - 150)).toBeGreaterThanOrEqual(14);
    expect(queueSlots(3000)).toBe(QUEUE_MOST);
    expect(queueSlots(200)).toBeLessThan(QUEUE_MAX);
    expect(queueSlots(200)).toBeGreaterThan(1);
    expect(queueSlots(0)).toBe(1);
  });

  it("laps the banners when all stacks need more room than there is", () => {
    expect(queueLap(12, 874)).toBe(0);
    const lap = queueLap(20, 874);
    expect(lap).toBeGreaterThan(0);
    expect(62 + 32 + 19 * (54 - lap)).toBeLessThanOrEqual(874);
    // Never so far that a face is gone.
    expect(queueLap(24, 300)).toBe(27);
    expect(queueLap(1, 10)).toBe(0);
  });

  it("never asks for more width than it has", () => {
    for (let w = 150; w <= 900; w += 7) {
      const n = queueSlots(w);
      if (n === 1) continue;
      // The active tile, the divider and n - 1 plain tiles.
      expect(62 + 32 + (n - 1) * 54).toBeLessThanOrEqual(w);
    }
  });
});

describe("queueCount", () => {
  it("keeps counts short enough for a portrait", () => {
    expect(queueCount(7)).toBe("7");
    expect(queueCount(999)).toBe("999");
    expect(queueCount(1000)).toBe("1k");
    expect(queueCount(1250)).toBe("1.3k");
    expect(queueCount(12400)).toBe("12k");
  });
});
