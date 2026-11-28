/**
 * The Saltglass Isles (bead bzc.161, docs/design/NAVAL.md 9), the naval
 * showcase: two home islands with a Shipyard and a boat, a ring of themed
 * islands, the Shipwreck Graveyard, the Hold behind the Kraken's strait
 * with a Lily Road lagoon, and every intended place in reach by land, sea,
 * ferry, whirlpool or lily pad. Small hand-set states only, no turns.
 */
import { describe, expect, it } from "vitest";
import { HEAVY_TIMEOUT } from "../../timeouts.ts";
import {
  cloneState,
  findPath,
  moveContext,
  newGame,
  type GameState,
  type HeroState,
} from "../../../src/core/game/index.ts";
import { isSeaCell, seaMask, townDock } from "../../../src/core/game/naval.ts";
import {
  castAdventureSpell,
  withHeroMagic,
} from "../../../src/core/magic/index.ts";
import { ok } from "../game/helpers.ts";
import { bottleTarget } from "../../../src/core/game/sites.ts";
import { buildNamedMap } from "../../../src/core/map/named.ts";
import {
  DAY_MP,
  startTownsOf,
  travelCosts,
} from "../../../src/core/map/fairness.ts";
import type { GameMap, MapObject } from "../../../src/core/map/types.ts";
import {
  DIRECTIONS_8,
  inBounds,
  isPassable,
} from "../../../src/core/map/types.ts";
import { HARBOUR_SHIPYARD } from "../../../src/data/naval.ts";

let cached: GameMap | undefined;
const map = (): GameMap => (cached ??= buildNamedMap("saltglass-isles"));
const game = (): GameState =>
  newGame(map(), {
    players: [
      { kind: "human", faction: "humans" },
      { kind: "ai", faction: "candy" },
    ],
  });

const obj = (id: string): MapObject => {
  const o = map().objects.find((x) => x.id === id);
  if (o === undefined) throw new Error(`no object ${id}`);
  return o;
};
const ofType = (type: string): MapObject[] =>
  map().objects.filter((o) => o.data["type"] === type);
const town = (name: string): MapObject => {
  const o = map().objects.find((x) => x.data["name"] === name);
  if (o === undefined) throw new Error(`no town ${name}`);
  return o;
};
const cheb = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const ground = (o: MapObject): string | undefined =>
  map().cells[o.y * map().width + o.x]?.terrain;

/** Lagoon spit's end and the Hold's shore across it. */
const SPIT = { x: 26, y: 43 };
const HOLD_SHORE = { x: 30, y: 43 };

/**
 * Sea cells a ship reaches from (x, y): eight ways, never between two
 * coasts, never onto a footprint or a cell in `shut`.
 */
function sail(from: { x: number; y: number }, shut: ReadonlySet<number>) {
  const m = map();
  const w = m.width;
  const sea = seaMask(m);
  const walls = new Set<number>(shut);
  for (const o of m.objects)
    for (const [x, y] of o.blocked) walls.add(y * w + x);
  const seen = new Set<number>([from.y * w + from.x]);
  const queue = [from.y * w + from.x];
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k] as number;
    const x = i % w;
    const y = (i - x) / w;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= m.height) continue;
        const j = ny * w + nx;
        if (seen.has(j) || sea[j] !== 1 || walls.has(j)) continue;
        if (dx && dy && sea[y * w + nx] !== 1 && sea[ny * w + x] !== 1)
          continue;
        seen.add(j);
        queue.push(j);
      }
  }
  return seen;
}

/** A ship's guard zone: the guard's sea cells around it. */
const zone = (guards: readonly MapObject[]): Set<number> => {
  const out = new Set<number>();
  for (const g of guards)
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++)
        out.add((g.y + dy) * map().width + g.x + dx);
  return out;
};

describe("The Saltglass Isles", { timeout: HEAVY_TIMEOUT }, () => {
  it("is a naval Medium map: the Realm north-west, the Candy Kingdom south-east, each with Shipyard, boat and sign", () => {
    const m = map();
    expect([m.width, m.height, m.naval]).toEqual([72, 72, true]);
    const [realm, candy] = startTownsOf(m);
    expect([realm?.data["faction"], candy?.data["faction"]]).toEqual([
      "humans",
      "candy",
    ]);
    expect(realm!.x + realm!.y).toBeLessThan(60);
    expect(candy!.x + candy!.y).toBeGreaterThan(90);
    const state = game();
    for (const t of startTownsOf(m)) {
      const dock = townDock(m, t.id);
      expect(dock, t.id).not.toBeNull();
      expect(state.towns[t.id]?.buildings, t.id).toContain(HARBOUR_SHIPYARD);
      expect(
        state.ships?.some((s) => s.x === dock?.x && s.y === dock?.y),
        t.id,
      ).toBe(true);
      expect(
        ofType("sign").some((s) => cheb(s, dock!) <= 3),
        t.id,
      ).toBe(true);
    }
    // Home islands of matching size: each start's ground zone.
    const sizes = startTownsOf(m).map((t) => {
      const z = m.zones?.[t.y * m.width + t.x];
      return m.cells.filter((c, i) => m.zones?.[i] === z && isPassable(c))
        .length;
    });
    expect(Math.min(...sizes) / Math.max(...sizes)).toBeGreaterThan(0.75);
  });

  it("rings the Hold with the themed islands of NAVAL 9", () => {
    // Pirate island: a Cove with a Corsair watch and a Fishing Village.
    const cove = obj("pirate-cove-saltglass");
    expect(obj("monster-pirate-cove").data["creature"]).toBe("corsair");
    expect(cheb(cove, obj("fishing-village-saltglass"))).toBeLessThan(16);
    // Reef island: Coral Grotto, Siren Grotto, Mermaid Rock.
    const coral = obj("coral-grotto-saltglass");
    expect(cheb(coral, obj("siren-grotto-saltglass"))).toBeLessThan(17);
    expect(cheb(coral, obj("mermaid-rock-saltglass"))).toBeLessThan(10);
    // Lighthouse island: a Shipwright and a Lighthouse by Lamp Quay.
    const quay = town("Lamp Quay");
    const wright = obj("shipwright-saltglass");
    expect(cheb(wright, quay)).toBeLessThan(8);
    expect(cheb(obj("lighthouse-saltglass"), wright)).toBeLessThan(6);
    const [dx, dy] = wright.data["dock"] as [number, number];
    expect(isSeaCell(map(), dx, dy)).toBe(true);
    expect(ofType("shipwright")).toHaveLength(1);
    // Jungle island, snowy islet with a Walrus Rookery, swamp island.
    expect(ground(town("Parrotwhistle"))).toBe("jungle");
    expect(ground(obj("walrus-rookery-saltglass"))).toBe("snow");
    const west = obj("ferry-landing-swamp");
    const east = obj("ferry-landing-reef");
    expect(ground(west)).toBe("swamp");
    expect(west.data["pair"]).toBe(east.data["pair"]);
    expect(map().zones?.[west.y * 72 + west.x]).not.toBe(
      map().zones?.[east.y * 72 + east.x],
    );
    expect(ofType("ferry-landing")).toHaveLength(2);
  });

  it("has the graveyard: a small, a medium and a large wreck close together among reefs, watched by Drowned Sailors", () => {
    const wrecks = ofType("shipwreck");
    expect(wrecks.map((w) => w.data["size"])).toEqual([
      "small",
      "medium",
      "large",
    ]);
    for (const w of wrecks) {
      for (const v of wrecks) expect(cheb(w, v)).toBeLessThan(12);
      const watch = map().objects.find(
        (o) =>
          o.kind === "monster" &&
          (o.data["guards"] as string[] | undefined)?.includes(w.id),
      );
      expect(watch?.data["creature"], w.id).toBe("drowned-sailor");
    }
    // Rock islets among them.
    const rocks = map().cells.filter((c, i) => {
      const at = { x: i % 72, y: Math.floor(i / 72) };
      return c.obstacle === "mountain" && wrecks.some((w) => cheb(at, w) <= 5);
    });
    expect(rocks.length).toBeGreaterThanOrEqual(8);
  });

  it("has a Buoy and a Shrine of the Tides on each half, two Bottles, one whirlpool pair north to south, flotsam and chests", () => {
    for (const type of ["buoy", "shrine-of-the-tides"]) {
      const sides = ofType(type).map((o) => o.x + o.y < 71);
      expect(sides, type).toContain(true);
      expect(sides, type).toContain(false);
    }
    const bottles = ofType("message-in-a-bottle");
    expect(bottles).toHaveLength(2);
    const state = game();
    for (const b of bottles) {
      const target = bottleTarget(state, b);
      expect(target?.kind, b.id).toBe("cache");
    }
    const pools = ofType("whirlpool");
    expect(pools).toHaveLength(2);
    expect(pools[0]?.data["pair"]).toBe(pools[1]?.data["pair"]);
    expect(Math.min(...pools.map((p) => p.y))).toBeLessThan(6);
    expect(Math.max(...pools.map((p) => p.y))).toBeGreaterThan(65);
    expect(ofType("flotsam").length).toBeGreaterThanOrEqual(8);
    expect(ofType("sea-chest").length).toBeGreaterThanOrEqual(4);
  });

  it("lets ships into the Hold's waters only past the Kraken, the strongest guard at sea, as near one start as the other", () => {
    const m = map();
    const kraken = obj("monster-kraken-strait");
    expect(kraken.data["creature"]).toBe("kraken");
    const seaGuards = m.objects.filter(
      (o) => o.kind === "monster" && isSeaCell(m, o.x, o.y),
    );
    for (const g of seaGuards)
      expect(Number(g.data["fv"]), g.id).toBeLessThanOrEqual(
        Number(kraken.data["fv"]),
      );
    expect(cheb(obj("krakens-deep-saltglass"), kraken)).toBeLessThanOrEqual(3);
    const hold = townDock(m, town("Warlord's Hold").id)!;
    const docks = startTownsOf(m).map((t) => townDock(m, t.id)!);
    for (const dock of docks) {
      const index = hold.y * m.width + hold.x;
      expect(sail(dock, new Set()).has(index)).toBe(true);
      expect(sail(dock, zone([kraken])).has(index)).toBe(false);
    }
    const days = startTownsOf(m).map(
      (t) =>
        travelCosts(m, t.x, t.y, { sail: true })[
          kraken.y * m.width + kraken.x
        ]! / DAY_MP,
    );
    expect(Math.abs(days[0]! - days[1]!)).toBeLessThan(0.25);
  });

  it("runs a current clockwise round the islands, clear of every guard and dock", () => {
    const m = map();
    const currents = m.currents ?? [];
    expect(currents).toHaveLength(8);
    const centre = (m.width - 1) / 2;
    const guards = m.objects.filter((o) => o.kind === "monster");
    const docks = startTownsOf(m).map((t) => townDock(m, t.id)!);
    for (const { cells } of currents) {
      expect(cells).toHaveLength(12);
      cells.forEach(([x, y], k) => {
        expect(isSeaCell(m, x, y), `${x},${y}`).toBe(true);
        for (const g of guards)
          expect(
            Math.max(Math.abs(g.x - x), Math.abs(g.y - y)),
            `${x},${y} ${g.id}`,
          ).toBeGreaterThan(1);
        for (const d of docks)
          expect(
            Math.max(Math.abs(d.x - x), Math.abs(d.y - y)),
            `${x},${y}`,
          ).toBeGreaterThan(3);
        const next = cells[k + 1];
        if (next === undefined) return;
        // Clockwise on screen: east above the middle, south right of it.
        const turn =
          (x - centre) * (next[1] - y) - (y - centre) * (next[0] - x);
        expect(turn, `${x},${y}`).toBeGreaterThan(0);
      });
    }
    // A ship sails a stretch at half price.
    const state = cloneState(game());
    const hero = state.heroes[0]!;
    const head = currents[0]!.cells[0]!;
    const tail = currents[0]!.cells[11]!;
    [hero.x, hero.y] = head;
    hero.mp = 1500;
    hero.seaMaxMp = 1500;
    state.ships = [{ id: "ship-x", x: hero.x, y: hero.y, owner: hero.owner }];
    const there = findPath(state, hero.id, tail[0], tail[1], {
      ignoreFog: true,
    });
    expect(there?.total).toBe(11 * 50);
  });

  it("keeps three or more landings on every island, and whirlpools a day from every start", () => {
    const m = map();
    const busy = new Set<number>();
    const watched = new Set<number>();
    for (const o of m.objects) {
      busy.add(o.y * m.width + o.x);
      for (const [x, y] of o.blocked) busy.add(y * m.width + x);
      if (o.kind === "monster" && !isSeaCell(m, o.x, o.y))
        for (const i of zone([o])) watched.add(i);
    }
    const landings = new Map<number, number>();
    m.cells.forEach((c, i) => {
      if (!isPassable(c) || busy.has(i) || watched.has(i)) return;
      const x = i % m.width;
      const y = (i - x) / m.width;
      const shore = DIRECTIONS_8.some(
        ([dx, dy]) =>
          inBounds(m, x + dx, y + dy) && isSeaCell(m, x + dx, y + dy),
      );
      const z = m.zones?.[i] ?? -1;
      if (shore) landings.set(z, (landings.get(z) ?? 0) + 1);
    });
    expect(landings.size).toBe(9);
    for (const [z, n] of landings) expect(n, `zone ${z}`).toBeGreaterThan(2);
    for (const t of startTownsOf(m)) {
      const d = travelCosts(m, t.x, t.y, { sail: true });
      for (const p of ofType("whirlpool"))
        expect(d[p.y * m.width + p.x]! / DAY_MP, p.id).toBeGreaterThan(1);
    }
  });

  it("leaves a way past every sea building", () => {
    const m = map();
    const sites = m.objects.filter(
      (o) =>
        isSeaCell(m, o.x, o.y) &&
        o.kind !== "monster" &&
        o.kind !== "boat" &&
        o.data["type"] !== "flotsam",
    );
    const shut = new Set(sites.map((o) => o.y * m.width + o.x));
    const dock = townDock(m, startTownsOf(m)[0]!.id)!;
    const reached = sail(dock, shut);
    const mask = seaMask(m);
    const footprints = new Set(
      m.objects.flatMap((o) => o.blocked.map(([x, y]) => y * m.width + x)),
    );
    const lost: string[] = [];
    mask.forEach((v, i) => {
      if (v !== 1 || shut.has(i) || footprints.has(i) || reached.has(i)) return;
      lost.push(`${i % m.width},${Math.floor(i / m.width)}`);
    });
    expect(lost).toEqual([]);
  });

  it("crosses the lagoon from the swamp on lily pads, and not without them", () => {
    const at = (s: GameState): HeroState => s.heroes[0]!;
    const state = cloneState(game());
    const hero = at(state);
    // The hero stands on the swamp spit with a full day's walk.
    hero.x = SPIT.x;
    hero.y = SPIT.y;
    hero.mp = DAY_MP;
    hero.maxMp = DAY_MP;
    const m = map();
    expect(m.cells[SPIT.y * m.width + SPIT.x]?.terrain).toBe("swamp");
    for (let x = SPIT.x + 1; x < HOLD_SHORE.x; x++) {
      const c = m.cells[SPIT.y * m.width + x];
      expect([c?.terrain, c?.deep]).toEqual(["water", undefined]);
    }
    const dry = findPath(state, hero.id, HOLD_SHORE.x, HOLD_SHORE.y, {
      ignoreFog: true,
    });
    expect(dry).toBeNull();
    // Lily Road cast for real: Bloom rank 2, the spell known, mana.
    const ready = cloneState(state);
    const caster = at(ready);
    caster.skills = [{ id: "greencraft", rank: 2 }];
    caster.mana = 20;
    withHeroMagic(caster, { knownSpells: ["lily-road"] });
    const lily = ok(castAdventureSpell(ready, hero.id, "lily-road")).state;
    expect(moveContext(lily, at(lily)).lily).toBeTruthy();
    const path = findPath(lily, hero.id, HOLD_SHORE.x, HOLD_SHORE.y, {
      ignoreFog: true,
    });
    expect(path).not.toBeNull();
    expect(path!.steps.every((s) => s.day === 0)).toBe(true);
    // The spit is walked to from the swamp island, the ferry's side.
    const swamp = obj("ferry-landing-swamp");
    const walk = travelCosts(m, swamp.x, swamp.y);
    expect(Number.isFinite(walk[SPIT.y * m.width + SPIT.x])).toBe(true);
  });

  it("puts every intended place in reach of both heroes by the game's own paths", () => {
    const state = game();
    const places = [
      "pirate-cove-saltglass",
      "fishing-village-saltglass",
      "coral-grotto-saltglass",
      "siren-grotto-saltglass",
      "mermaid-rock-saltglass",
      "shipwright-saltglass",
      "lighthouse-saltglass",
      "walrus-rookery-saltglass",
      "ferry-landing-swamp",
      "ferry-landing-reef",
      "shipwreck-small",
      "shipwreck-medium",
      "shipwreck-large",
      "shrine-of-the-tides-north-west",
      "shrine-of-the-tides-south-east",
      "message-in-a-bottle-north-west",
      "message-in-a-bottle-south-east",
      "whirlpool-north",
      "whirlpool-south",
      "krakens-deep-saltglass",
      "town-3",
      "town-4",
      "town-5",
    ].map(obj);
    for (const hero of state.heroes) {
      for (const place of places) {
        // A pickup is taken from beside it; findPath plans that.
        const path = findPath(state, hero.id, place.x, place.y, {
          ignoreFog: true,
          throughGuards: true,
        });
        expect(path, `${hero.id} to ${place.id}`).not.toBeNull();
      }
    }
  });
});
