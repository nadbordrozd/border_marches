/**
 * The hunt for a rumour's treasure (bead bzc.325.3): a hole in vain tells
 * how near the thing is, the ring shrinks to the places that still fit, and
 * three digs always find it with good play. The proof over all cases does
 * not use bestDig: it only takes the bands of `nearness`.
 */
import { describe, expect, it } from "vitest";
import { AdventureAi } from "../../../src/core/ai/index.ts";
import {
  aiStep,
  bestDig,
  digHere,
  digTargets,
  dugHoles,
  leadCells,
  markedCells,
  openLeads,
  siteOptions,
  useSite,
  type GameState,
} from "../../../src/core/game/index.ts";
import { addLead, nearness, taleArea } from "../../../src/core/game/leads.ts";
import { createRng } from "../../../src/core/rng.ts";
import type { MapObject } from "../../../src/core/map/types.ts";
import { errorOf, field, gameOn, monster, ok } from "./helpers.ts";

const SIDE = 5;
const CELLS = SIDE * SIDE;

/** By cell of the area and answer: the cells that give it, as bits. */
function answerTable(answer: (dx: number, dy: number) => number, of: number) {
  const table = new Int32Array(CELLS * of);
  for (let at = 0; at < CELLS; at++)
    for (let c = 0; c < CELLS; c++) {
      if (c === at) continue;
      const dx = (c % SIDE) - (at % SIDE);
      const dy = Math.floor(c / SIDE) - Math.floor(at / SIDE);
      const slot = at * of + answer(dx, dy);
      table[slot] = (table[slot] ?? 0) | (1 << c);
    }
  /** Whether `digs` digs, all at places still possible, are enough. */
  const enough = (places: number, digs: number): boolean => {
    if ((places & (places - 1)) === 0) return true;
    if (digs < 2) return false;
    for (let left = places; left !== 0; left &= left - 1) {
      const row = (31 - Math.clz32(left & -left)) * of;
      let all = true;
      for (let k = row; all && k < row + of; k++)
        all = enough(places & (table[k] ?? 0), digs - 1);
      if (all) return true;
    }
    return false;
  };
  return enough;
}

const BANDS = 6;
const ALL = 2 ** CELLS - 1;

describe("three digs are enough", () => {
  it("whatever part of the 5x5 area cannot be dug", () => {
    const enough = answerTable(nearness, BANDS);
    // Water, things and the map's edge leave any of these 2^25 - 1 shapes.
    let failed = 0;
    for (let places = 1; places <= ALL; places++)
      if (!enough(places, 3)) failed++;
    expect(failed).toBe(0);
  });

  it("not two, and not with cold, warm and hot alone", () => {
    expect(answerTable(nearness, BANDS)(ALL, 2)).toBe(false);
    const words = (dx: number, dy: number): number =>
      Math.floor(nearness(dx, dy) / 2);
    expect(answerTable(words, 3)(ALL, 3)).toBe(false);
  });
});

const cache = (x: number, y: number): MapObject => ({
  id: "cache",
  kind: "buried",
  x,
  y,
  footprint: { w: 1, h: 1 },
  blocked: [],
  data: { type: "buried-cache", buried: true, prize: { gold: 2000 } },
});

/** The hero digs at (x, y) with a whole day's movement. */
function dig(s: GameState, x: number, y: number) {
  const h = s.heroes[0]!;
  h.x = x;
  h.y = y;
  h.mp = h.maxMp;
  return ok(digHere(s, h.id));
}

const LANDS: Record<string, { rows: string[]; at: [number, number] }> = {
  "an open field": { rows: field(9, 9), at: [2, 2] },
  "the map's corner": { rows: field(9, 9), at: [-2, -1] },
  "a shore with woods": {
    rows: [
      "ggggggggg",
      "ggggggggg",
      "gg~~~gggg",
      "gg~~gFFgg",
      "ggg~ggggg",
      "gggggMggg",
      "ggFggggFg",
      "ggggggggg",
      "ggggggggg",
    ],
    at: [2, 2],
  },
};

describe.each(Object.entries(LANDS))("a hunt in %s", (_, { rows, at }) => {
  const lead = { objectId: "cache", x: at[0], y: at[1], w: 5, h: 5 };
  const start = (x: number, y: number): GameState => {
    const s = gameOn(rows, [cache(x, y), monster("guard", 4, 5)]);
    addLead(s, 0, "cache", lead);
    return s;
  };
  const places = leadCells(start(6, 2), lead).filter(
    ([x, y]) => x > 0 || y > 0,
  );

  it("is over after three digs, wherever the treasure lies", () => {
    expect(places.length).toBeGreaterThan(9);
    for (const [x, y] of places) {
      let s = start(x, y);
      let digs = 0;
      while (!s.collected.includes("cache")) {
        digs++;
        expect(digs, `treasure at ${x},${y}`).toBeLessThanOrEqual(3);
        const before = leadCells(s, s.players[0]!.leads![0]!);
        expect(before).toContainEqual([x, y]);
        const [next] = digTargets(s, 0);
        const r = dig(s, next![0], next![1]);
        s = r.state;
        const e = r.events.find((c) => c.type === "dug");
        if (e?.type !== "dug") throw new Error("no dig");
        if (e.found !== null) continue;
        // The hole tells the truth, and the ring gets smaller.
        expect(e.near).toBe(nearness(x - next![0], y - next![1]));
        const after = leadCells(s, s.players[0]!.leads![0]!);
        expect(e.left).toBe(after.length);
        expect(after.length).toBeLessThan(before.length);
        expect(before).toEqual(expect.arrayContaining(after));
      }
      // Every hole stays, the treasure's pit too.
      expect(dugHoles(s, 0)).toHaveLength(digs);
      expect(openLeads(s, 0)).toHaveLength(0);
    }
  });

  it("marks only ground that can be dug", () => {
    for (const [x, y] of leadCells(start(6, 2), lead)) {
      expect(rows[y]?.[x]).toBe("g");
      expect([x, y]).not.toEqual([4, 5]);
    }
  });
});

describe("what a hole tells", () => {
  it("is the same for all who dig, and nothing without a tale", () => {
    const s = gameOn(field(9, 9), [cache(6, 6)]);
    const none = dig(structuredClone(s), 4, 4).events;
    expect(none).toContainEqual({ type: "dug", heroId: "hero-0", found: null });
    addLead(s, 0, "cache", { x: 3, y: 3, w: 5, h: 5 });
    expect(dig(s, 5, 6).events[0]).toMatchObject({ near: 0 });
  });

  it("puts a cross on the last place that is left", () => {
    const s = gameOn(field(9, 9), [cache(6, 6)]);
    addLead(s, 0, "cache", { x: 3, y: 3, w: 5, h: 5 });
    expect(markedCells(s, 0)).toEqual([]);
    let at = s;
    while (markedCells(at, 0).length === 0) {
      const next = digTargets(at, 0)[0]!;
      at = dig(at, next[0], next[1]).state;
    }
    expect(markedCells(at, 0)).toEqual([[6, 6]]);
    expect(openLeads(at, 0)).toEqual([]);
    expect(digTargets(at, 0)).toEqual([[6, 6]]);
  });

  it("does not say where it lies before the holes do", () => {
    const at = [3, 7].map((x) => {
      const s = gameOn(field(9, 9), [cache(x, x)]);
      addLead(s, 0, "cache", { x: 3, y: 3, w: 5, h: 5 });
      return digTargets(s, 0);
    });
    expect(at[0]).toEqual(at[1]);
  });

  it("an older saved game's holes only rule out their own cell", () => {
    const s = gameOn(field(9, 9), [cache(6, 6)]);
    addLead(s, 0, "cache", { x: 3, y: 3, w: 5, h: 5 });
    s.players[0]!.leads![0]!.holes = [[4, 4]];
    expect(leadCells(s, s.players[0]!.leads![0]!)).toHaveLength(24);
  });

  it("needs one dig for one place, and none for none", () => {
    expect(bestDig([])).toBeNull();
    expect(bestDig([[1, 1]])).toEqual({ at: [1, 1], digs: 1 });
  });
});

describe("a tale's land", () => {
  it("holds the thing anywhere in it, no place likelier than another", () => {
    const rng = createRng(5);
    const seen = new Map<string, number>();
    for (let i = 0; i < 5000; i++) {
      const a = taleArea(rng, cache(20, 20));
      const key = `${20 - a.x},${20 - a.y}`;
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
    expect(seen.size).toBe(CELLS);
    expect(Math.min(...seen.values())).toBeGreaterThan(120);
    expect(Math.max(...seen.values())).toBeLessThan(280);
  });
});

describe("a Roadside Inn", () => {
  const inn: MapObject = {
    id: "inn",
    kind: "site",
    x: 1,
    y: 1,
    footprint: { w: 1, h: 1 },
    blocked: [],
    data: { type: "roadside-inn" },
  };
  const at = (objects: MapObject[]): GameState => {
    const s = gameOn(field(9, 9), [inn, ...objects]);
    s.heroes[0]!.x = 1;
    s.heroes[0]!.y = 1;
    s.players[0]!.resources.gold = 1000;
    return s;
  };
  const offer = (s: GameState) =>
    siteOptions(s, s.heroes[0]!, inn).find((o) => o.id === "rumour");

  it("takes no gold when there is nothing to tell", () => {
    const s = at([]);
    expect(offer(s)?.disabled).toMatch(/no news/);
    expect(errorOf(useSite(s, "hero-0", "inn", "rumour"))).toBe("bad-choice");
    expect(s.players[0]!.resources.gold).toBe(1000);
  });

  it("sells a tale once, and then has no more to say of that cache", () => {
    const s = at([cache(6, 6)]);
    expect(offer(s)?.disabled).toBeUndefined();
    const told = ok(useSite(s, "hero-0", "inn", "rumour")).state;
    expect(told.players[0]!.resources.gold).toBe(750);
    expect(openLeads(told, 0)).toHaveLength(1);
    told.day += 7;
    expect(offer(told)?.disabled).toMatch(/no news/);
  });
});

describe("the computer player", () => {
  it("goes where a good digger digs, waits for the morning and digs", () => {
    const s = gameOn(field(9, 9), [cache(6, 6)]);
    addLead(s, 0, "cache", { x: 3, y: 3, w: 5, h: 5 });
    const [x, y] = digTargets(s, 0)[0]!;
    s.heroes[0]!.x = x;
    s.heroes[0]!.y = y;
    const ai = new AdventureAi({ resolver: null });
    const step = aiStep(
      s,
      () => ai,
      () => {
        throw new Error("no fight here");
      },
    );
    expect(step.action).toEqual({ type: "dig", heroId: "hero-0" });
    expect(dugHoles(step.state, 0)).toHaveLength(1);
  });
});
