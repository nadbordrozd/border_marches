/**
 * Rumours and bottles speak of places (bead bzc.325.2): every word is
 * checked against the map by reading the map again, not with places.ts.
 */
import { describe, expect, it } from "vitest";
import {
  describeObject,
  digHere,
  markedCells,
  moveHeroAlong,
  newGame,
  openLeads,
  placeWords,
  puzzleCells,
  treasureSpot,
  useSite,
  whereIs,
  type GameState,
  type MapArea,
} from "../../../src/core/game/index.ts";
import { addLead, digInVain } from "../../../src/core/game/leads.ts";
import { compassWord, isLandmark } from "../../../src/core/game/places.ts";
import { revealDisc } from "../../../src/core/game/state.ts";
import { buildNamedMap, NAMED_MAPS } from "../../../src/core/map/named.ts";
import type { MapObject } from "../../../src/core/map/types.ts";
import { OBJECT_TYPES } from "../../../src/data/objectTypes.ts";
import { field, gameOn, ok } from "./helpers.ts";

const MAPS = [
  "keepers-toll",
  "hourglass-marches",
  "cartographers-folly",
  "saltglass-isles",
];

const built = new Map<string, GameState>();

/** A new game on a named map; each test gets a copy of its own. */
function gameNamed(id: string): GameState {
  const game = built.get(id) ?? newNamedGame(id);
  built.set(id, game);
  return structuredClone(game);
}

function newNamedGame(id: string): GameState {
  const def = NAMED_MAPS.find((d) => d.id === id);
  if (def === undefined) throw new Error(`no map ${id}`);
  return newGame(buildNamedMap(def), {
    seed: 11,
    players: def.factions.map((faction, i) => ({
      kind: i === 0 ? ("human" as const) : ("ai" as const),
      faction,
    })),
  });
}

const cellsOf = (o: MapObject): Array<readonly [number, number]> => [
  [o.x, o.y],
  ...o.blocked,
];

/** The angle between where the word points and where the place is. */
function offBy(word: string, dx: number, dy: number): number {
  const points: Record<string, [number, number]> = {
    north: [0, -1],
    "north-east": [1, -1],
    east: [1, 0],
    "south-east": [1, 1],
    south: [0, 1],
    "south-west": [-1, 1],
    west: [-1, 0],
    "north-west": [-1, -1],
  };
  const p = points[word];
  if (p === undefined) throw new Error(`no such way: ${word}`);
  const cos = (p[0] * dx + p[1] * dy) / (Math.hypot(...p) * Math.hypot(dx, dy));
  return (Math.acos(Math.min(1, cos)) * 180) / Math.PI;
}

/** Fails unless `words` are true of `area`, and name only what is seen. */
function expectTrue(s: GameState, area: MapArea, words: string): void {
  const { map } = s;
  const seen = s.players[0]!.explored;
  const [where, what] = words.split(", ") as [string, string];
  const mx = area.x + (area.w - 1) / 2;
  const my = area.y + (area.h - 1) / 2;
  const said =
    /^(just |far to the |)((?:north|south|east|west)(?:-(?:east|west))?) of (.+)$/.exec(
      where,
    );
  if (said !== null) {
    const [, step, way, name] = said as unknown as string[];
    const o = map.objects.find((t) => s.towns[t.id]?.name === name);
    expect(o, words).toBeDefined();
    const known =
      s.towns[o!.id]!.owner === 0 ||
      cellsOf(o!).some(([x, y]) => seen[y * map.width + x]);
    expect(known, `${words}: the player knows the town`).toBe(true);
    const cells = cellsOf(o!);
    const tx = cells.reduce((n, c) => n + c[0], 0) / cells.length;
    const ty = cells.reduce((n, c) => n + c[1], 0) / cells.length;
    expect(offBy(way!, mx - tx, my - ty), words).toBeLessThanOrEqual(22.51);
    const away = Math.hypot(mx - tx, my - ty);
    if (step === "just ") expect(away, words).toBeLessThanOrEqual(9);
    else if (step === "") expect(away, words).toBeLessThanOrEqual(26);
    else expect(away, words).toBeGreaterThan(26);
  } else {
    expect(where).toMatch(/^(right beside |in the far |in the middle of )/);
  }
  // What it says lies there does, in the area or on the cells round it.
  const near: number[] = [];
  for (let y = area.y - 1; y <= area.y + area.h; y++)
    for (let x = area.x - 1; x <= area.x + area.w; x++)
      if (x >= 0 && y >= 0 && x < map.width && y < map.height)
        near.push(y * map.width + x);
  const shown = near.filter((i) => seen[i]).map((i) => map.cells[i]!);
  const count = (f: (c: (typeof shown)[number]) => boolean): number =>
    shown.filter(f).length;
  const landmark = /^near the (.+)$/.exec(what);
  if (landmark !== null) {
    const there = map.objects.filter(
      (o) =>
        isLandmark(o) &&
        cellsOf(o).some(([x, y]) => {
          const i = y * map.width + x;
          return near.includes(i) && seen[i];
        }),
    );
    expect(
      there.map(
        (o) =>
          OBJECT_TYPES[o.data["type"] as keyof typeof OBJECT_TYPES]?.name ??
          o.kind,
      ),
      words,
    ).toContain(landmark[1]);
  } else if (/^by the (sea|lake|pond)$/.test(what))
    expect(
      count((c) => c.terrain === "water"),
      words,
    ).toBeGreaterThan(0);
  else if (/stream$/.test(what))
    expect(
      count((c) => c.stream === true),
      words,
    ).toBeGreaterThan(0);
  else if (/mountains$/.test(what))
    expect(
      count((c) => c.obstacle === "mountain"),
      words,
    ).toBeGreaterThan(3);
  else if (/woods$/.test(what))
    expect(
      count((c) => c.obstacle === "forest"),
      words,
    ).toBeGreaterThan(3);
  else if (what === "by the burning lava")
    expect(
      count((c) => c.obstacle === "lava"),
      words,
    ).toBeGreaterThan(3);
  else if (what === "by the road")
    expect(
      count((c) => c.road),
      words,
    ).toBeGreaterThan(0);
  else expect(what, words).toMatch(/^(in|on|out on) the /);
}

describe("placeWords", () => {
  it.each(MAPS)("tells the truth all over %s", (id) => {
    const s = gameNamed(id);
    const start = [...s.players[0]!.explored];
    let told = 0;
    const kinds = new Set<string>();
    for (let y = 2; y < s.map.height - 6; y += 7)
      for (let x = 2; x < s.map.width - 6; x += 7) {
        // As the rumour does: it uncovers the land it speaks of.
        s.players[0]!.explored = [...start];
        revealDisc(s.map, s.players[0]!.explored, x + 2, y + 2, 3);
        const area = { x, y, w: 5, h: 5 };
        const words = placeWords(s, 0, area);
        expect(words).not.toMatch(/\d|undefined/);
        expectTrue(s, area, words);
        kinds.add(words.split(", ")[1]!);
        told++;
      }
    expect(told).toBeGreaterThan(20);
    expect(kinds.size).toBeGreaterThan(4);
  });

  it("points by eighths of the compass, south being down", () => {
    expect(compassWord(0, 3)).toBe("south");
    expect(compassWord(3, -3)).toBe("north-east");
    expect(compassWord(-5, 1)).toBe("west");
  });
});

describe.each(MAPS)("a rumour on %s", (id) => {
  it("is true, holds the cache, and does not give its cell away", () => {
    const s = gameNamed(id);
    const h = s.heroes.find((x) => x.owner === 0 && x.alive)!;
    s.players[0]!.resources.gold = 9000;
    s.map.objects.push({
      id: "t-inn",
      kind: "site",
      x: h.x,
      y: h.y,
      footprint: { w: 1, h: 1 },
      blocked: [],
      data: { type: "roadside-inn" },
    });
    const { state, events } = ok(useSite(s, h.id, "t-inn", "rumour"));
    const said = events.find((e) => e.type === "site");
    if (said?.type !== "site" || said.area === undefined)
      throw new Error("no rumour");
    const words = /^Rumour: a cache lies buried (.+)\.$/.exec(said.text);
    expect(words, said.text).not.toBeNull();
    expectTrue(state, said.area, words![1]!);
    const lead = openLeads(state, 0);
    expect(lead).toHaveLength(1);
    const cache = state.map.objects.find((o) => o.id === lead[0]!.objectId)!;
    const { x, y, w, h: high } = lead[0]!;
    expect(cache.x >= x && cache.x < x + w).toBe(true);
    expect(cache.y >= y && cache.y < y + high).toBe(true);
  });
});

describe.each(MAPS)("the words of %s", (id) => {
  it("name no map coordinates, and quests tell the truth", () => {
    const s = gameNamed(id);
    const told = (state: GameState): string[] =>
      state.map.objects
        .filter((o) => o.data["type"] !== undefined)
        .flatMap((o) => describeObject(state, 0, o));
    const all = structuredClone(s);
    all.players[0]!.explored.fill(true);
    for (const text of [...told(s), ...told(all)])
      expect(text).not.toMatch(/\(\d+, ?\d+\)/);
    let asked = 0;
    for (const o of all.map.objects) {
      const q = o.data["quest"] as Record<string, unknown> | undefined;
      const goal = all.map.objects.find(
        (t) => t.id === (q?.["monster"] ?? q?.["object"]),
      );
      if (goal === undefined) continue;
      asked++;
      const where = whereIs(all, 0, goal);
      expect(describeObject(all, 0, o).join(" ")).toContain(where);
      expectTrue(all, { x: goal.x, y: goal.y, w: 1, h: 1 }, where);
    }
    if (id === "hourglass-marches") expect(asked).toBeGreaterThan(0);
  });
});

describe("land nobody has seen", () => {
  it("is placed, but nothing is said of what lies there", () => {
    const s = gameOn(field(30, 9), []);
    s.players[0]!.explored.fill(false);
    expect(placeWords(s, 0, { x: 28, y: 4, w: 1, h: 1 })).toMatch(
      /^[a-z -]+(of [A-Z]\w+)?$/,
    );
  });

  it("a thing is not told to be near itself", () => {
    const mill = {
      id: "mill",
      kind: "site" as const,
      x: 5,
      y: 4,
      footprint: { w: 1, h: 1 },
      blocked: [],
      data: { type: "windmill" },
    };
    const s = gameOn(field(12, 9), [mill]);
    s.players[0]!.explored.fill(true);
    expect(whereIs(s, 0, mill)).not.toMatch(/Windmill/);
    expect(placeWords(s, 0, { x: 5, y: 4, w: 1, h: 1 })).toMatch(/Windmill/);
  });
});

describe("leads", () => {
  const buried = (x: number, y: number): MapObject => ({
    id: "cache",
    kind: "buried",
    x,
    y,
    footprint: { w: 1, h: 1 },
    blocked: [],
    data: { type: "buried-cache", buried: true },
  });

  it("two tales of one thing leave the land both speak of", () => {
    const s = gameOn(field(12, 9), [buried(5, 4)]);
    addLead(s, 0, "cache", { x: 3, y: 2, w: 5, h: 5 });
    addLead(s, 0, "cache", { x: 5, y: 3, w: 5, h: 5 });
    expect(openLeads(s, 0)).toEqual([
      { objectId: "cache", x: 5, y: 3, w: 3, h: 4 },
    ]);
  });

  it("remembers a hole once, and only inside a tale", () => {
    const s = gameOn(field(12, 9), [buried(5, 4)]);
    addLead(s, 0, "cache", { x: 3, y: 2, w: 5, h: 5 });
    digInVain(s, 0, 4, 4);
    digInVain(s, 0, 4, 4);
    digInVain(s, 0, 0, 0);
    // Beside the thing: burning hot (digging.test.ts).
    expect(openLeads(s, 0)[0]!.holes).toEqual([[4, 4, 0]]);
  });

  it("goes away once the thing is dug up", () => {
    const s = gameOn(field(12, 9), [buried(5, 4)]);
    const h = s.heroes[0]!;
    const o = s.map.objects.find((c) => c.id === "cache")!;
    o.x = h.x;
    o.y = h.y;
    addLead(s, 0, "cache", { x: 0, y: 0, w: 5, h: 5 });
    expect(openLeads(s, 0)).toHaveLength(1);
    expect(openLeads(ok(digHere(s, h.id)).state, 0)).toHaveLength(0);
  });

  it("gives way to a cross on the very cell", () => {
    const s = gameOn(field(12, 9), [buried(5, 4)]);
    addLead(s, 0, "cache", { x: 3, y: 2, w: 5, h: 5 });
    s.magic = {
      ...s.magic,
      marks: { "0": [[5, 4]] },
    } as unknown as NonNullable<GameState["magic"]>;
    expect(openLeads(s, 0)).toHaveLength(0);
  });
});

describe("the whole treasure map", () => {
  it("shows the real land only once it is whole", () => {
    const thing = (id: string, type: string, x: number, y: number) => ({
      id,
      kind: OBJECT_TYPES[type as keyof typeof OBJECT_TYPES].kind,
      x,
      y,
      footprint: { w: 1, h: 1 },
      blocked: [],
      data: { type, buried: true },
    });
    const s = gameOn(field(24, 9), [
      thing("o1", "obelisk", 1, 0),
      thing("o2", "obelisk", 2, 0),
      thing("ks", "buried-keystone", 19, 4),
    ]);
    s.players[0]!.explored = s.players[0]!.explored.map(() => false);
    const lifted = (g: GameState): number =>
      g.players[0]!.explored.filter((e, i) => e && i % 24 >= 16).length;
    const one = ok(moveHeroAlong(s, "hero-0", [{ x: 1, y: 0 }])).state;
    expect(puzzleCells(one, 0)).toHaveLength(24);
    expect(lifted(one)).toBe(0);
    const two = ok(moveHeroAlong(one, "hero-0", [{ x: 2, y: 0 }])).state;
    expect(lifted(two)).toBe(49);
  });

  it("lifts the fog and marks the Keystone only with the last piece", () => {
    const s = gameNamed("keepers-toll");
    const obelisks = s.map.objects.filter((o) => o.data["type"] === "obelisk");
    const seen = { players: [0], seen: [0] };
    for (const o of obelisks.slice(1)) s.sites[o.id] = structuredClone(seen);
    expect(treasureSpot(s, 0)).toBeNull();
    expect(markedCells(s, 0)).toHaveLength(0);
    s.sites[obelisks[0]!.id] = structuredClone(seen);
    const key = s.map.objects.find(
      (o) => o.data["type"] === "buried-keystone",
    )!;
    expect(treasureSpot(s, 0)).toEqual([key.x, key.y]);
    expect(markedCells(s, 0)).toEqual([[key.x, key.y]]);
  });
});
