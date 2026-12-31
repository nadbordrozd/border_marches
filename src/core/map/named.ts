/**
 * Named maps (bead bzc.18): a generated map plus a short, reviewed list of
 * hand edits, so a shipped map is compact data (seed, options, edits)
 * rather than a stored grid.
 *
 * {@link buildNamedMap} generates the map from the definition's seed and
 * options (every start active), then applies its edits in order. Every
 * edit that names a generated object also names where that object stands;
 * if a later generator change moved or replaced it, the build throws
 * instead of quietly editing the wrong thing (tests/core/map/named.test.ts
 * also pins key features of each map, so drift is caught early).
 *
 * The definitions live in src/data/named-maps.ts.
 */
import { LATE_TOMES } from "../../data/artifacts.ts";
import { getCreature, isCreatureId } from "../../data/creatures.ts";
import {
  NAMED_MAPS,
  type MapEdit,
  type NamedLandscape,
  type NamedMapDef,
} from "../../data/named-maps.ts";
import { OBJECT_TYPES } from "../../data/objectTypes.ts";
import { SEA_GUARD_IDS } from "../../data/sea.ts";
import { tierFightValue } from "../../data/guardPool.ts";
import { SEA_OBJECT_TYPE_IDS } from "../../data/sea-objects.ts";
import { FREE_VALUE } from "../../data/mapObjects.ts";
import { decorateMap } from "./decorate.ts";
import {
  rollGuards,
  specifyGuards,
  tierStandIn,
  toughenGuards,
  type GuardSpec,
} from "./guard-roll.ts";
import { keepWaysRound } from "./passages.ts";
import { relayRoads, roadMayCross } from "./gen/objects.ts";
import { clearDockWays } from "./gen/sea.ts";
import { LEGACY_COMPOSITION, everySize } from "./gen/config.ts";
import { openGround } from "./chokepoints.ts";
import { DAY_MP, startTownsOf, travelCosts } from "./fairness.ts";
import { fortifyObjects, strengthenGarrisons } from "./gen/fortify.ts";
import { withLootWithout } from "./gen/contents.ts";
import { spaceDwellings } from "./gen/dwellings.ts";
import { furnishMap } from "./gen/litter.ts";
import { addLava, addWaters } from "./gen/waters.ts";
import { settleGround } from "./gen/settle.ts";
import {
  DEFAULT_GEN_CONFIG,
  corridorCells,
  generateMapWithInfo,
  resolveConfig,
  type ConfigOverrides,
  type GenConfig,
} from "./generate.ts";
import {
  DIRECTIONS_8,
  cellAt,
  cellIndex,
  inBounds,
  isPassable,
  objectCells,
  validateMap,
} from "./types.ts";
import type { GameMap, MapCell, MapObject } from "./types.ts";

export type { MapEdit, NamedMapDef, SeatLock } from "../../data/named-maps.ts";
export { MATCH_MAPS, NAMED_MAPS } from "../../data/named-maps.ts";

/** The named map definition with this id, or undefined. */
export function findNamedMap(id: string): NamedMapDef | undefined {
  return NAMED_MAPS.find((m) => m.id === id);
}

/**
 * The generated map of a definition before its edits: the generator's
 * defaults, one-way waystones and Drill Yards included (the named maps
 * were re-authored on the denser generator of bead bzc.50).
 */
export function generateNamedBase(def: NamedMapDef): GameMap {
  return generateNamedBaseWithInfo(def).map;
}

/**
 * The generator configuration of the named maps: the defaults without the
 * volcanic zones of bead bzc.83. The named maps were authored before volcanic
 * ground existed and their edits name generated objects by place; volcanic
 * zones draw from their own random stream, so turning them off leaves each
 * named map's base exactly as it was authored. The same holds for the
 * desert zones of bead bzc.88 (and so for the desert's sites).
 */
const NAMED_CONFIG: {
  terrain: Pick<GenConfig["terrain"], NamedLandscape>;
  objects: Pick<
    GenConfig["objects"],
    | "keepWaysOpen"
    | "density"
    | "reserveRare"
    | "waysRound"
    | "mystery"
    | "volcanicSites"
    | "candySites"
    | "swampSites"
    | "outpostsWithout"
    | "nativeGroundWithout"
    | "lootWithout"
    | "artifactTiers"
  >;
  clusters: Partial<GenConfig["clusters"]>;
  hoards: Pick<GenConfig["hoards"], "rate" | "extraChance">;
  clearings: Pick<GenConfig["clearings"], "enabled">;
  fields: Pick<GenConfig["fields"], "enabled" | "plazaRadius">;
  guards: Pick<GenConfig["guards"], "fortify" | "diversify">;
  litter: Pick<GenConfig["litter"], "enabled">;
  waters: Pick<GenConfig["waters"], "enabled">;
} = {
  // Bead bzc.181: the stronger guards, the bottleneck guards, the loose
  // things and the filled patches come after the edits (buildNamedMap), so
  // the bases stay as authored and no edit's place moves.
  // Bead bzc.184: its guards are stated and rolled after the edits too.
  guards: { fortify: false, diversify: false },
  litter: { enabled: false },
  // Bead bzc.182: lakes and streams are poured after the edits too.
  waters: { enabled: false },
  // Placed as authored (bead bzc.95): without the generator's off-road
  // rules and at the fill they were authored at (bead bzc.95 raised the
  // default to make up for the room those rules take). buildNamedMap
  // steps their sites off the roads instead.
  objects: {
    keepWaysOpen: false,
    density: { start: 26, middle: 20, town: 22, hold: 24 },
    reserveRare: false,
    // Bead bzc.110: buildNamedMap moves the buildings that stand in a way
    // aside after the edits (keepWaysRound) instead.
    waysRound: false,
    // Nor their artifacts in bags (their edits name them by id).
    mystery: { share: 0, treasureShare: 0 },
    // Nor the volcanic sites of bead bzc.125 (a map with lava adds them by
    // its edits).
    volcanicSites: false,
    // Nor the candy sites of bead bzc.124 (they roll no candy zone).
    candySites: false,
    // Nor the swamp sites of bead bzc.126.
    swampSites: false,
    // Nor Deepforge creatures in their generated outposts (bead bzc.135):
    // a new creature in the outpost pool re-rolls the outposts' tiers and
    // values, and the guards and fill placed after them, so the Ninefold
    // Landfall would move 530 objects its edits name by place. The maps
    // were authored on the four factions' outposts; the Deepforge comes to
    // them as neutral towns, heroes and the Pocket Boiler in the loot, and
    // an edit may add a Deepforge outpost by hand. (Nor, so, do Deepforge
    // outposts seek the Ninefold Landfall's lava, gen/native-ground.ts.)
    outpostsWithout: ["dwarves"],
    // Bead bzc.217: the Lost World's creatures were in the outpost pool
    // from the MVP, so the maps were authored with Lost World outposts and
    // keep them, where they stood: those outposts do not seek the jungle
    // the faction joined NATIVE_GROUND with (gen/native-ground.ts), which
    // moved objects the edits of five maps name by place. (The Lost World
    // needs no `outpostsWithout` entry: leaving it out would re-roll the
    // outposts the maps were authored with.)
    nativeGroundWithout: ["lost-world"],
    // Nor the Pocket Boiler in their generated loot (bead bzc.135): on the
    // Cartographer's Folly, authored on today's generator, the new Wonder
    // re-rolled the loot and moved 64 objects (guards and fill after it).
    // Nor the wonders and tomes of bead bzc.307, for the same reason (an edit may
    // place one by hand; mystery boxes and later loot do hold them).
    lootWithout: [
      "pocket-boiler",
      "the-town-bell",
      "money-tree-in-a-pot",
      "quartermasters-wagon-wheel",
      "bottomless-teapot",
      "recruiting-poster",
      "opera-glasses",
      "the-royal-hymnal",
      ...LATE_TOMES,
    ],
    // Nor the tier draws of bead bzc.202: a base keeps the loot its edits
    // were written on (its guards follow their artifacts' tiers after the
    // edits, fortifyObjects).
    artifactTiers: false,
  },
  // Bead bzc.96 (map composition): the named maps keep the obstacle
  // clusters, fill and pockets they were authored on, with no treasure
  // clusters, clearings, ponds or plazas, so their edits find every
  // generated object where they expect it.
  clusters: LEGACY_COMPOSITION.clusters,
  hoards: { ...LEGACY_COMPOSITION.hoards, extraChance: 0 },
  clearings: LEGACY_COMPOSITION.clearings,
  fields: LEGACY_COMPOSITION.fields,
  terrain: {
    volcanic: {
      ...DEFAULT_GEN_CONFIG.terrain.volcanic,
      chance: everySize(0),
    },
    // Nor the winter zones of bead bzc.87, for the same reason.
    winter: {
      ...DEFAULT_GEN_CONFIG.terrain.winter,
      chance: everySize(0),
    },
    desert: {
      ...DEFAULT_GEN_CONFIG.terrain.desert,
      chance: everySize(0),
    },
    // Nor the candy zones of bead bzc.115.
    candy: {
      ...DEFAULT_GEN_CONFIG.terrain.candy,
      chance: everySize(0),
    },
    // Nor the swamps of bead bzc.126.
    swamp: {
      ...DEFAULT_GEN_CONFIG.terrain.swamp,
      chance: everySize(0),
    },
  },
};

/**
 * The generator configuration of one named map: {@link NAMED_CONFIG} plus
 * its own options (bead bzc.89). A map without options gets NAMED_CONFIG
 * itself, so the first named maps generate exactly as they were authored.
 *
 * A landscape asked for `n` zones gets chance 2^(n-1) on every size and at
 * most `n` zones: the generator halves the chance after each zone it
 * places and a chance of 1 or more always passes, so it places all `n`
 * unless it runs out of candidate zones (the map's tests check it did not).
 */
export function namedConfig(def: NamedMapDef): ConfigOverrides {
  const gen = def.gen;
  if (gen === undefined) return NAMED_CONFIG;
  const biome = (key: NamedLandscape): GenConfig["terrain"][NamedLandscape] => {
    const n = gen.landscapes?.[key] ?? 0;
    if (n <= 0) return NAMED_CONFIG.terrain[key];
    const chance = 2 ** (n - 1);
    return {
      ...DEFAULT_GEN_CONFIG.terrain[key],
      chance: everySize(chance),
      maxZones: everySize(n),
    };
  };
  const base = DEFAULT_GEN_CONFIG.objects;
  const towns = gen.neutralTowns;
  const terrain = {
    volcanic: biome("volcanic"),
    winter: biome("winter"),
    desert: biome("desert"),
    candy: biome("candy"),
    swamp: biome("swamp"),
  };
  if (gen.current === true) {
    // Bead bzc.129: a map authored on today's generator keeps all of it
    // (its plazas, rare sites first, ways round buildings, Mystery Bags and
    // every landscape's sites); only its landscapes and zones are its own.
    const middle = gen.middleZones;
    // Bead bzc.161: the showcase of the seas sets its starts' and middle
    // zones' grounds and leaves some sea objects to its edits.
    const ground = DEFAULT_GEN_CONFIG.terrain;
    const sea = {
      // Bead bzc.203: the clusters, islets and drift of a random map's
      // open water, kept off every place an edit uses, unless the map
      // keeps its sea fill bare.
      ...(gen.water === undefined || gen.water === "none"
        ? {}
        : {
            scatter:
              gen.seaScatter === false
                ? NAMED_SEA_SCATTER
                : namedScatter(def, gen.seaWeights ?? {}),
          }),
      ...(gen.seaWeights !== undefined
        ? {
            weights: {
              ...DEFAULT_GEN_CONFIG.sea.weights,
              ...gen.seaWeights,
            },
          }
        : {}),
      ...(gen.seaByHand === true
        ? { sealStraits: false, placeCurrents: false }
        : {}),
      ...(gen.seaZones !== undefined
        ? {
            inland: {
              ...DEFAULT_GEN_CONFIG.sea.inland,
              seaZones: everySize(gen.seaZones),
            },
          }
        : {}),
    };
    // Bead bzc.196: a drawn layout has its own sea and lakes.
    const drawn =
      gen.chart !== undefined
        ? {
            chart: gen.chart,
            // Its zones keep near their drawn places: a gentler warp,
            // unless the chart asks for its own (bead bzc.246).
            zones: {
              ...DEFAULT_GEN_CONFIG.zones,
              warp: gen.chart.warp ?? DRAWN_WARP,
            },
            water: {
              ...DEFAULT_GEN_CONFIG.water,
              lakes: everySize([0, 0] as const),
            },
          }
        : {};
    return {
      ...drawn,
      ...(Object.keys(sea).length > 0 ? { sea } : {}),
      ...(towns !== undefined ? { neutralTowns: everySize(towns) } : {}),
      ...(middle !== undefined
        ? {
            middleZones: {
              ...DEFAULT_GEN_CONFIG.middleZones,
              [def.size]: {
                2: [middle, middle],
                3: [middle, middle],
                4: [middle, middle],
              },
            },
          }
        : {}),
      ...(gen.townsBesideStarts === true
        ? { zones: { townsBesideStarts: true } }
        : {}),
      terrain: {
        ...terrain,
        ...(gen.secondaryShare !== undefined
          ? { secondaryShare: gen.secondaryShare }
          : {}),
        ...(gen.startTerrains !== undefined
          ? { start: { ...ground.start, main: gen.startTerrains } }
          : {}),
        ...(gen.middleTerrains !== undefined
          ? { middle: { ...ground.middle, main: gen.middleTerrains } }
          : {}),
      },
      objects: {
        ...(gen.density !== undefined
          ? { density: { ...base.density, ...gen.density } }
          : {}),
        // Authored on the four factions' outposts too (bead bzc.135): see
        // NAMED_CONFIG's `outpostsWithout`.
        outpostsWithout: NAMED_CONFIG.objects.outpostsWithout,
        nativeGroundWithout: NAMED_CONFIG.objects.nativeGroundWithout,
        lootWithout: NAMED_CONFIG.objects.lootWithout,
        artifactTiers: NAMED_CONFIG.objects.artifactTiers,
      },
      // Bead bzc.181: no extras in its clusters, and guards and
      // furnishing after the edits (see NAMED_CONFIG).
      hoards: { extraChance: 0, ...NAMED_HOARD_LOOT },
      guards: NAMED_CONFIG.guards,
      litter: NAMED_CONFIG.litter,
      waters: NAMED_CONFIG.waters,
    };
  }
  return {
    ...(towns !== undefined ? { neutralTowns: everySize(towns) } : {}),
    clusters: NAMED_CONFIG.clusters,
    // Bead bzc.102: a map authored on the map composition gets its guarded
    // treasure clusters (the starts' own too), treasure clearings and
    // ponds; it keeps the obstacle masses it was drawn on and has no
    // plazas, so its passes and the ways between its starts stay as drawn.
    ...(gen.composition === true
      ? {
          hoards: {
            rate: DEFAULT_GEN_CONFIG.hoards.rate,
            awayFromStarts: NAMED_AWAY_FROM_STARTS,
            extraChance: 0,
            ...NAMED_HOARD_LOOT,
          },
          clearings: { enabled: true },
          fields: { enabled: true, plazaRadius: 0 },
        }
      : {
          hoards: NAMED_CONFIG.hoards,
          clearings: NAMED_CONFIG.clearings,
          fields: NAMED_CONFIG.fields,
        }),
    terrain,
    guards: NAMED_CONFIG.guards,
    litter: NAMED_CONFIG.litter,
    waters: NAMED_CONFIG.waters,
    objects: {
      ...NAMED_CONFIG.objects,
      density: { ...NAMED_CONFIG.objects.density, ...gen.density },
      pocketPrizes: gen.pocketPrizes ?? base.pocketPrizes,
      pocketsPerZone: gen.pocketsPerZone ?? base.pocketsPerZone,
    },
  };
}

/**
 * The treasure clusters' artifact chances the named maps were drawn on
 * (bead bzc.202 raised the generator's), so their bases stay as authored.
 */
const NAMED_HOARD_LOOT = {
  artifacts: [0.45, 0.25],
  rich: {
    middle: { piles: [3, 4], artifacts: [0.6, 0.3] },
    hold: { piles: [3, 4], artifacts: [0.75, 0.4] },
  },
} as const satisfies Partial<GenConfig["hoards"]>;

/**
 * A naval named map's scatter (bead bzc.203): the random maps' rates, kept
 * off its edits' places, and without the sea types its `seaWeights` leave
 * to the edits (a map that places its bottles by hand gets no more).
 */
function namedScatter(
  def: NamedMapDef,
  seaWeights: Readonly<Record<string, number>>,
): GenConfig["sea"]["scatter"] {
  const base = DEFAULT_GEN_CONFIG.sea.scatter;
  const keep = (weights: Readonly<Record<string, number>>) =>
    Object.fromEntries(
      Object.entries(weights).filter(([t]) => seaWeights[t] !== 0),
    );
  return {
    ...base,
    driftWeights: keep(base.driftWeights),
    clusterWeights: keep(base.clusterWeights),
    avoid: editCells(def),
    // A start's first two days stay as the map was balanced (MAP_COMPOSITION
    // 17.3; the named-map fairness bounds).
    awayDays: NAMED_AWAY_FROM_STARTS,
    // Bead bzc.242: a map may keep its drift further out than that.
    driftAwayDays: def.gen?.driftAwayDays ?? NAMED_AWAY_FROM_STARTS,
  };
}

/** Every cell a map's edits name: where they add, guard, paint or flow. */
function editCells(def: NamedMapDef): Array<readonly [number, number]> {
  return def.edits.flatMap((e): Array<readonly [number, number]> => {
    switch (e.op) {
      case "add":
      case "guard":
      case "remove":
      case "set":
        return [e.at];
      case "ground":
      case "terrain":
      case "current":
        return [...e.cells];
      default:
        return [];
    }
  });
}

/**
 * The open water a naval named map was drawn on when it keeps its sea bare
 * (`seaScatter: false`, bead bzc.203): no sea clusters, islets or drift.
 */
const NAMED_SEA_SCATTER = {
  ...DEFAULT_GEN_CONFIG.sea.scatter,
  drift: 0,
  islets: 0,
  clusters: 0,
} as const satisfies GenConfig["sea"]["scatter"];

/**
 * Days (before roads) a named map's treasure clusters keep from every start
 * but the starts' own (bead bzc.102): what a start reaches in its first
 * days stays as the map was balanced.
 */
const NAMED_AWAY_FROM_STARTS = 2;

/** The zone warp of a drawn layout (bead bzc.196; random maps 0.42). */
const DRAWN_WARP = 0.24;

/**
 * The base, its corridors, the starts' own guards and the zones'
 * roles; decorations come after the edits.
 */
function generateNamedBaseWithInfo(def: NamedMapDef): {
  map: GameMap;
  corridors: number[];
  /** Whether an object is a start's own (never raised, bead bzc.181). */
  own(o: MapObject): boolean;
  /** The zone's free value at a cell (loose things stay below it). */
  freeBelow(cell: number): number;
  /** The strait reefs of a naval base. */
  reefs: readonly number[];
  /** Its islets and sea clusters' rocks (bead bzc.203). */
  islets: readonly number[];
} {
  const { map, info } = generateMapWithInfo(def.seed, {
    size: def.size,
    players: def.players,
    activePlayers: def.players,
    decorations: false,
    // The ground settles after the edits (buildNamedMap, bead bzc.186).
    settle: false,
    config: namedConfig(def),
    ...(def.gen?.water !== undefined ? { water: def.gen.water } : {}),
  });
  const home = new Set(info.homeGuards);
  const role = (i: number) => info.zones[info.zoneOf[i] ?? 0]?.role ?? "middle";
  const own = (o: MapObject): boolean =>
    home.has(o.id) || role(o.y * map.width + o.x) === "start";
  const freeBelow = (i: number): number => FREE_VALUE[role(i)];
  const reefs = info.sea?.reefs ?? [];
  const islets = info.sea?.islets ?? [];
  return {
    map,
    corridors: corridorCells(info),
    own,
    freeBelow,
    reefs,
    islets,
  };
}

/**
 * A short hash of a map's ground and objects (FNV-1a, hex): terrain,
 * obstacle and road per cell, and every object's id, kind, cells and data.
 * Tests pin the fingerprint of each named map's generated base, so any
 * generator change that would move what the edits rely on is caught.
 */
export function mapFingerprint(map: GameMap): string {
  let h = 0x811c9dc5;
  const feed = (text: string): void => {
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
  };
  for (const c of map.cells) {
    feed(`${c.terrain[0] ?? ""}${c.obstacle[0] ?? ""}${c.road ? 1 : 0}`);
  }
  for (const o of map.objects) {
    feed(`|${o.id}:${o.kind}@${o.x},${o.y}:${JSON.stringify(o.blocked)}`);
    feed(JSON.stringify(pinnedData(o.data)));
  }
  // Streams (bead bzc.182): likewise.
  for (const s of map.streams ?? []) feed(`=${JSON.stringify(s.cells)}`);
  // Currents (bead bzc.173): only maps that have them feed anything.
  for (const c of map.currents ?? []) feed(`~${JSON.stringify(c.cells)}`);
  // Decorations (bead bzc.72): absent on a base, so its hash is unchanged.
  for (const d of map.decorations ?? [])
    feed(`|${d.id}@${d.x},${d.y}:${d.variant}`);
  return h.toString(16).padStart(8, "0");
}

/**
 * An object's data without what a new game rolls (bead bzc.184): a stated
 * guard is pinned by its tier and count, not by the creature drawn for it.
 */
function pinnedData(data: MapObject["data"]): Record<string, unknown> {
  const out: Record<string, unknown> = { ...data };
  if (out["roll"] !== undefined) {
    delete out["creature"];
    delete out["count"];
    delete out["fv"];
  }
  for (const [stacks, rolls] of [
    ["guard", "guardRoll"],
    ["garrison", "garrisonRoll"],
  ] as const) {
    const specs = out[rolls] as Array<GuardSpec | null> | undefined;
    if (specs === undefined) continue;
    out[stacks] = (out[stacks] as unknown[]).map((s, i) =>
      specs[i] === null ? s : null,
    );
  }
  return out;
}

/** Cells of a catalogue object whose entrance is (x, y). */
function footprintAt(
  w: number,
  h: number,
  x: number,
  y: number,
): { blocked: Array<[number, number]>; footprint: { w: number; h: number } } {
  const ex = Math.floor((w - 1) / 2);
  const ey = h - 1;
  const blocked: Array<[number, number]> = [];
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      if (dx === ex && dy === ey) continue;
      blocked.push([x - ex + dx, y - ey + dy]);
    }
  }
  return { blocked, footprint: { w, h } };
}

function fightValue(creature: string, count: number): number {
  return isCreatureId(creature)
    ? Math.round(count * getCreature(creature).fightValue)
    : 0;
}

/**
 * Applies one edit in place. Throws with the edit's index and a reason when
 * the map does not look the way the edit expects (generator drift).
 */
function applyEdit(map: GameMap, edit: MapEdit, k: number): void {
  const fail = (why: string): never => {
    throw new Error(`named map edit ${k} (${edit.op}): ${why}`);
  };
  const occupied = (except?: string): Map<number, string> => {
    const out = new Map<number, string>();
    for (const o of map.objects) {
      if (o.id === except) continue;
      for (const [x, y] of objectCells(o)) {
        out.set(cellIndex(map, x, y), o.id);
      }
    }
    return out;
  };
  const isWater = (x: number, y: number): boolean =>
    cellAt(map, x, y)?.terrain === "water";
  /** Every cell on the map, open (or `wet` water) and free of objects. */
  const free = (
    cells: ReadonlyArray<[number, number]>,
    wet: (x: number, y: number) => boolean = () => false,
  ): void => {
    const taken = occupied();
    for (const [x, y] of cells) {
      const cell = cellAt(map, x, y);
      if (cell === undefined) fail(`(${x},${y}) is off the map`);
      else if (!isPassable(cell) && !wet(x, y))
        fail(`(${x},${y}) is not open ${isWater(x, y) ? "water" : "ground"}`);
      const other = taken.get(cellIndex(map, x, y));
      if (other !== undefined) fail(`(${x},${y}) is taken by ${other}`);
    }
  };
  const ids = new Set(map.objects.map((o) => o.id));
  const named = (id: string, at: readonly [number, number]): MapObject => {
    const obj = map.objects.find((o) => o.id === id);
    if (obj === undefined) return fail(`no object ${id}`);
    if (obj.x !== at[0] || obj.y !== at[1]) {
      fail(`${id} is at (${obj.x},${obj.y}), expected (${at[0]},${at[1]})`);
    }
    return obj;
  };
  switch (edit.op) {
    case "add": {
      if (ids.has(edit.id)) fail(`id ${edit.id} is taken`);
      const def = OBJECT_TYPES[edit.type];
      const [x, y] = edit.at;
      const { blocked, footprint } = footprintAt(def.w, def.h, x, y);
      // Bead bzc.161: on a naval map a sea object stands on the water, a
      // coastal one with its door on land and its back to the sea or not.
      const sea =
        map.naval === true &&
        (SEA_OBJECT_TYPE_IDS as readonly string[]).includes(edit.type);
      if (sea && !COASTAL_TYPES.has(edit.type)) {
        for (const [cx, cy] of [[x, y] as [number, number], ...blocked])
          if (!isWater(cx, cy)) fail(`(${cx},${cy}) is not open water`);
        free([[x, y], ...blocked], isWater);
      } else {
        free([[x, y]]);
        free(blocked, sea ? isWater : undefined);
      }
      map.objects.push({
        id: edit.id,
        kind: def.kind,
        x,
        y,
        footprint,
        blocked,
        data: { type: edit.type, value: def.value, ...edit.data },
      });
      return;
    }
    case "guard": {
      if (ids.has(edit.id)) fail(`id ${edit.id} is taken`);
      const [x, y] = edit.at;
      const atSea = map.naval === true && isWater(x, y);
      // A stated guard (bead bzc.184) stands in for its tier until rolled.
      const creature =
        edit.tier !== undefined
          ? tierStandIn(edit.tier, atSea).id
          : edit.creature;
      if (!isCreatureId(creature)) fail(`unknown ${creature}`);
      for (const g of edit.guards) if (!ids.has(g)) fail(`no object ${g}`);
      // A sea guardian keeps watch on the water (NAVAL 2.7).
      if (atSea) {
        if (!(SEA_GUARD_IDS as readonly string[]).includes(creature))
          fail(`${creature} cannot stand on water`);
        free([[x, y]], isWater);
      } else free([[x, y]]);
      map.objects.push({
        id: edit.id,
        kind: "monster",
        x,
        y,
        footprint: { w: 1, h: 1 },
        blocked: [],
        data: {
          creature,
          count: edit.count,
          fv:
            edit.tier !== undefined
              ? Math.round(edit.count * tierFightValue(edit.tier))
              : fightValue(creature, edit.count),
          value: edit.value,
          guards: [...edit.guards],
        },
      });
      return;
    }
    case "remove": {
      const obj = named(edit.id, edit.at);
      map.objects = map.objects.filter((o) => o !== obj);
      for (const o of map.objects) {
        const guards = o.data["guards"];
        if (Array.isArray(guards) && guards.includes(edit.id)) {
          o.data["guards"] = guards.filter((g) => g !== edit.id);
        }
      }
      return;
    }
    case "set": {
      const obj = named(edit.id, edit.at);
      const { tier, ...data } = edit.data;
      obj.data = { ...obj.data, ...data };
      if (obj.kind === "monster") {
        if (typeof tier === "number") {
          const sea = map.naval === true && isWater(obj.x, obj.y);
          obj.data["creature"] = tierStandIn(tier, sea).id;
        }
        const creature = String(obj.data["creature"]);
        if (!isCreatureId(creature)) fail(`unknown ${creature}`);
        obj.data["fv"] =
          typeof tier === "number"
            ? Math.round(Number(obj.data["count"]) * tierFightValue(tier))
            : fightValue(creature, Number(obj.data["count"]));
      }
      return;
    }
    case "ground": {
      const taken = occupied();
      for (const [x, y] of edit.cells) {
        if (!inBounds(map, x, y)) fail(`(${x},${y}) is off the map`);
        const i = cellIndex(map, x, y);
        const cell = map.cells[i];
        if (cell === undefined || cell.terrain === "water") {
          fail(`(${x},${y}) is water`);
          return;
        }
        if (edit.obstacle !== "none" && taken.has(i)) {
          fail(`(${x},${y}) is taken by ${String(taken.get(i))}`);
        }
        map.cells[i] = {
          ...cell,
          obstacle: edit.obstacle,
          road: edit.obstacle === "none" ? cell.road : false,
        };
      }
      return;
    }
    case "terrain": {
      if (map.naval !== true) fail("only on a naval map");
      const taken = occupied();
      const obstacle = edit.obstacle ?? "none";
      const water = edit.terrain === "water";
      for (const [x, y] of edit.cells) {
        if (!inBounds(map, x, y)) fail(`(${x},${y}) is off the map`);
        const i = cellIndex(map, x, y);
        const cell = map.cells[i];
        if (cell === undefined) return;
        if ((water || obstacle !== "none") && taken.has(i))
          fail(`(${x},${y}) is taken by ${String(taken.get(i))}`);
        const next: MapCell = {
          terrain: edit.terrain,
          obstacle: water ? "none" : obstacle,
          road: !water && obstacle === "none" && cell.road,
        };
        if (water && edit.deep === true) next.deep = true;
        map.cells[i] = next;
      }
      return;
    }
    case "current": {
      if (map.naval !== true) fail("only on a naval map");
      const taken = occupied();
      const used = new Set(
        (map.currents ?? []).flatMap((c) =>
          c.cells.map(([x, y]) => cellIndex(map, x, y)),
        ),
      );
      edit.cells.forEach(([x, y], n) => {
        const i = cellIndex(map, x, y);
        if (!isWater(x, y) || taken.has(i) || used.has(i))
          fail(`(${x},${y}) is not open water free of currents`);
        used.add(i);
        const prev = edit.cells[n - 1];
        if (
          prev !== undefined &&
          Math.max(Math.abs(prev[0] - x), Math.abs(prev[1] - y)) !== 1
        )
          fail(`(${x},${y}) does not follow (${prev.join(",")})`);
      });
      map.currents = [
        ...(map.currents ?? []),
        { cells: edit.cells.map(([x, y]): [number, number] => [x, y]) },
      ];
      return;
    }
  }
}

/** The sea objects whose door is on land (NAVAL 5). */
const COASTAL_TYPES: ReadonlySet<string> = new Set([
  "fishing-village",
  "pirate-cove",
  "shipwright",
  "ferry-landing",
]);

/**
 * Bead bzc.161: after the edits repainted the shores of a naval map, water
 * that now touches land is shallow again (gen/water.ts: deep water has no
 * land among its eight neighbours).
 */
function shoalShores(map: GameMap): void {
  map.cells.forEach((cell, i) => {
    if (cell.deep !== true) return;
    const x = i % map.width;
    const y = (i - x) / map.width;
    const shore = DIRECTIONS_8.some(([dx, dy]) => {
      const next = cellAt(map, x + dx, y + dy);
      return next !== undefined && next.terrain !== "water";
    });
    if (shore) delete cell.deep;
  });
}

/** How far (Chebyshev) a one-cell site steps off a road (bead bzc.95). */
const STEP_OFF = 5;

/**
 * Bead bzc.95: no road runs over a site. The named maps keep their roads
 * as authored (their balance is measured along them), so each one-cell
 * site that stands on a road (generated there before the rule, or put
 * there by an edit) steps off it to the nearest open cell beside the
 * road: still next to its guard if it has one, never into another
 * guard's zone of control, and never onto a waystone's exit. A site
 * entrance is open ground, so no way opens or closes. Bigger objects
 * (and any site with no such cell) are left to relayRoads.
 */
function stepOffRoads(map: GameMap): void {
  const w = map.width;
  const taken = new Set<number>();
  for (const o of map.objects) {
    for (const [x, y] of objectCells(o)) taken.add(cellIndex(map, x, y));
    const exit = o.data["exit"];
    if (Array.isArray(exit)) taken.add(cellIndex(map, exit[0], exit[1]));
  }
  const blocked = new Set<number>();
  for (const o of map.objects)
    for (const [x, y] of o.blocked) blocked.add(cellIndex(map, x, y));
  const guardOf = new Map<string, MapObject>();
  const zoc = new Set<number>();
  for (const m of map.objects) {
    if (m.kind !== "monster") continue;
    const held = m.data["guards"];
    if (Array.isArray(held)) for (const id of held) guardOf.set(String(id), m);
    for (const [dx, dy] of [[0, 0] as const, ...DIRECTIONS_8]) {
      if (inBounds(map, m.x + dx, m.y + dy))
        zoc.add(cellIndex(map, m.x + dx, m.y + dy));
    }
  }
  const passable = (x: number, y: number): boolean => {
    const c = cellAt(map, x, y);
    return c !== undefined && isPassable(c) && !blocked.has(y * w + x);
  };
  // Room for the roads to bend round the bigger sites that stay on them.
  const bend = new Set<number>();
  for (const o of map.objects) {
    if (roadMayCross(o) !== "never" || o.blocked.length === 0) continue;
    for (const [x, y] of objectCells(o)) {
      if (cellAt(map, x, y)?.road !== true) continue;
      for (const [dx, dy] of DIRECTIONS_8)
        if (inBounds(map, x + dx, y + dy))
          bend.add(cellIndex(map, x + dx, y + dy));
    }
  }
  const cheb = (a: MapObject, x: number, y: number): number =>
    Math.max(Math.abs(a.x - x), Math.abs(a.y - y));
  for (const o of map.objects) {
    if (roadMayCross(o) !== "never" || o.blocked.length > 0) continue;
    const from = cellIndex(map, o.x, o.y);
    if (map.cells[from]?.road !== true) continue;
    const guard = guardOf.get(o.id);
    let best: { x: number; y: number; s: number } | undefined;
    for (let dy = -STEP_OFF; dy <= STEP_OFF; dy++) {
      for (let dx = -STEP_OFF; dx <= STEP_OFF; dx++) {
        const x = o.x + dx;
        const y = o.y + dy;
        if (!inBounds(map, x, y) || !passable(x, y)) continue;
        const i = y * w + x;
        if (taken.has(i) || bend.has(i) || map.cells[i]?.road === true)
          continue;
        const near = guard !== undefined && cheb(guard, x, y) <= 1;
        if (zoc.has(i) && !near) continue;
        // A hero steps onto it from two cells at least.
        const ways = DIRECTIONS_8.filter(
          ([ex, ey]) =>
            passable(x + ex, y + ey) &&
            (ex === 0 ||
              ey === 0 ||
              passable(x + ex, y) ||
              passable(x, y + ey)),
        ).length;
        if (ways < 2) continue;
        const byRoad = DIRECTIONS_8.some(
          ([ex, ey]) => cellAt(map, x + ex, y + ey)?.road === true,
        );
        const s =
          Math.max(Math.abs(dx), Math.abs(dy)) * 10 +
          (byRoad ? 0 : 5) +
          (guard !== undefined && !near ? 40 : 0);
        if (best === undefined || s < best.s) best = { x, y, s };
      }
    }
    if (best === undefined) continue;
    taken.delete(from);
    taken.add(best.y * w + best.x);
    o.x = best.x;
    o.y = best.y;
  }
}

/** Ground a hero walks: passable and under no footprint. */
function openTest(map: GameMap): (i: number) => boolean {
  const open = openGround(map);
  return (i) => open[i] === 1;
}

/** The first start town's entrance. */
function startCell(map: GameMap): number {
  const town = startTownsOf(map)[0];
  return town === undefined ? 0 : town.y * map.width + town.x;
}

/** Builds a named map: generate, then apply the edits. Throws on drift. */
export function buildNamedMap(defOrId: NamedMapDef | string): GameMap {
  const def = typeof defOrId === "string" ? findNamedMap(defOrId) : defOrId;
  if (def === undefined) throw new Error(`no named map ${String(defOrId)}`);
  // What its guards and furnishing roll after the edits too.
  return withLootWithout([...LATE_TOMES], () => buildFrom(def));
}

function buildFrom(def: NamedMapDef): GameMap {
  const { map, corridors, own, freeBelow, reefs, islets } =
    generateNamedBaseWithInfo(def);
  // Start towns carry their seat's recommended faction, so the map (and
  // its poster) draws each start in its faction's art; a game re-seats
  // them from the actual setup (newGame).
  for (const o of map.objects) {
    const seat = o.data["start"];
    const faction = typeof seat === "number" ? def.factions[seat] : undefined;
    if (o.kind === "town" && faction !== undefined) {
      o.data = { ...o.data, faction };
    }
  }
  def.edits.forEach((edit, k) => applyEdit(map, edit, k));
  if (map.naval === true) shoalShores(map);
  // Bead bzc.95: sites step off the roads, and the roads bend round the
  // few that cannot.
  stepOffRoads(map);
  // Bead bzc.110: and no building stands in a way.
  keepWaysRound(map);
  relayRoads(map, resolveConfig(namedConfig(def)), def.size);
  // Open ground the edits painted (a spit, bead bzc.161) stays clear, as
  // a corridor does.
  const painted = def.edits.flatMap((e) =>
    e.op === "terrain" && e.terrain !== "water" && e.obstacle === undefined
      ? e.cells.map(([x, y]) => cellIndex(map, x, y))
      : [],
  );
  const clear = [...corridors, ...painted];
  // Bead bzc.181: as on a random map, guards and banks rise to their
  // classes, neutral garrisons grow, and the map is furnished (bottleneck
  // guards, dead-end clusters, loose things, no empty patches).
  const cfg = resolveConfig();
  // Bead bzc.186: broad biomes, as on a random map; ground the edits
  // painted stays as drawn (a reef the edits opened is a reef no more).
  // Before the guards rise, so "within the first days" is measured on the
  // ground the game walks.
  const repainted = def.edits.flatMap((e) =>
    e.op === "terrain" ? e.cells.map(([x, y]) => cellIndex(map, x, y)) : [],
  );
  // Bead bzc.182: inland lakes as on a random map, keeping off the
  // ground the edits painted, before the ground settles round them.
  addWaters(map, cfg.waters, { keep: clear, lakes: true });
  settleGround(map, cfg.terrain.settle, {
    painted: repainted,
    reefs: [
      ...reefs.filter((i) => map.cells[i]?.obstacle !== "none"),
      // The islets keep their sand and rock (bead bzc.203).
      ...islets.filter((i) => map.cells[i]?.terrain !== "water"),
    ],
  });
  // What a start reaches within the first days stays as the map was
  // balanced, as do the starts' own.
  const starts = startTownsOf(map).map((t) =>
    travelCosts(map, t.x, t.y, { gatesOpen: true }),
  );
  const early = cfg.litter.nearDays * DAY_MP;
  // Guards and banks the edits drew (or redrew) by hand.
  const drawn = new Set(
    def.edits.flatMap((e) =>
      e.op === "guard" || e.op === "add" || e.op === "set" ? [e.id] : [],
    ),
  );
  const sailed =
    map.naval === true
      ? startTownsOf(map).map((t) =>
          travelCosts(map, t.x, t.y, { gatesOpen: true, sail: true }),
        )
      : [];
  const authoredBalance = (o: MapObject): boolean =>
    own(o) ||
    starts.some((d) => (d[o.y * map.width + o.x] ?? Infinity) <= early);
  fortifyObjects(map.objects, {
    seed: def.seed,
    exempt: authoredBalance,
    // Bead bzc.202: nor for their artifacts' tiers, by land or (on a naval
    // map, as its fairness is measured) by sea; no Legendary artifact lies
    // there (the edits swap them, tests/core/map/artifact-tiers.test.ts).
    keepsTier: (o) =>
      authoredBalance(o) ||
      sailed.some((d) => (d[o.y * map.width + o.x] ?? Infinity) <= early),
    terrain: (o) => cellAt(map, o.x, o.y)?.terrain ?? "grass",
    atSea: (o) => cellAt(map, o.x, o.y)?.terrain === "water",
    authored: (o) => drawn.has(o.id),
    naval: map.naval === true,
    ground: {
      width: map.width,
      height: map.height,
      open: openTest(map),
      from: startCell(map),
    },
  });
  strengthenGarrisons(map.objects);
  // Bead bzc.182: and streams, as on a random map.
  addWaters(map, cfg.waters, { keep: clear, streams: true });
  // Bead bzc.183: and lava on the volcanic ground.
  addLava(map, cfg.waters, clear);
  // Bead bzc.289: a map whose guards are all its edits' own, as drawn, and
  // so with no first fights (bead bzc.321.5).
  const byHand = def.gen?.guardsByHand === true;
  furnishMap(
    map,
    {
      ...cfg,
      litter: {
        ...cfg.litter,
        movePiles: false,
        ...(byHand ? { firstFights: [] } : {}),
      },
    },
    clear,
    freeBelow,
  );
  if (byHand)
    map.objects = map.objects.filter(
      (o) => o.kind !== "monster" || drawn.has(o.id),
    );
  // Bead bzc.184: every guard an edit did not draw by creature is stated as
  // a tier and a count; a new game rolls its creature (newGame).
  const byCreature = new Set(
    def.edits.flatMap((e) =>
      (e.op === "guard" && e.creature !== undefined) ||
      ((e.op === "set" || e.op === "add") &&
        ["creature", "guard", "garrison"].some(
          (k) => e.data?.[k] !== undefined,
        ))
        ? [e.id]
        : [],
    ),
  );
  // Bead bzc.321.5: no two dwellings of one creature side by side.
  if (!byHand) spaceDwellings(map, (o) => byCreature.has(o.id));
  // Bead bzc.244: toughened for what they hold first, as on a random map.
  if (!byHand) toughenGuards(map, { fixed: (o) => byCreature.has(o.id) });
  specifyGuards(map, { own, fixed: (o) => byCreature.has(o.id) });
  // Decorations last, seeded from the map, round the edited objects too
  // (bead bzc.72).
  decorateMap(map, { corridors: clear });
  // A naval start keeps its way to the dock (bead bzc.155).
  if (map.naval === true) clearDockWays(map);
  const problems = validateMap(map);
  if (problems.length > 0) {
    throw new Error(`named map ${def.id}: ${problems.slice(0, 3).join("; ")}`);
  }
  // The preview (setup posters, tools) shows the roll of the map's seed.
  // A new map object: the game caches a map's seas and docks by object
  // (game/naval.ts), and the generator read them before the edits.
  return {
    ...rollGuards(map, def.seed),
    ...(def.demo !== undefined ? { demo: def.demo } : {}),
  };
}
