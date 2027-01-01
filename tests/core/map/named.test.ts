/**
 * The shipped named maps (bead bzc.18): they build deterministically from
 * seed, options and edits, their generated base has not drifted, they are
 * dense, guarded in proportion, fair to every start, and their puzzles
 * (a key-and-gate valley, a Marvel piece behind a strong guard) hold.
 */
import { describe, expect, it } from "vitest";
import { HEAVY_TIMEOUT } from "../../timeouts.ts";
import { wornDef } from "../../../src/data/artifacts.ts";
import { getCreature, isCreatureId } from "../../../src/data/creatures.ts";
import { guardStrength } from "../../../src/data/guardPool.ts";
import { isPickup } from "../../../src/core/game/site-state.ts";
import {
  isObjectTypeId,
  type ObjectTypeId,
} from "../../../src/data/objectTypes.ts";
import { mapDensity } from "../../../src/core/map/density.ts";
import {
  DAY_MP,
  startFairness,
  startTownsOf,
  travelCosts,
} from "../../../src/core/map/fairness.ts";
import {
  // Balance and content sweeps: a demo map is no match (bead bzc.289).
  MATCH_MAPS,
  NAMED_MAPS,
  buildNamedMap,
  findNamedMap,
  generateNamedBase,
  mapFingerprint,
  namedConfig,
} from "../../../src/core/map/named.ts";
import type { NamedMapDef } from "../../../src/core/map/named.ts";
import type { GameMap, MapObject } from "../../../src/core/map/types.ts";
import {
  DIRECTIONS_8,
  TERRAINS,
  cellAt,
  inBounds,
  validateMap,
} from "../../../src/core/map/types.ts";
import { generateMapWithInfo } from "../../../src/core/map/generate.ts";
import { isMystery } from "../../../src/core/map/mystery.ts";
import { tierClassOf } from "../../../src/core/map/artifact-tiers.ts";
import { guardHolding, toughenedFv } from "../../../src/core/map/guard-roll.ts";
import { CANDY_SITES } from "../../../src/core/map/gen/candy.ts";
import { CHEST, RICH_CHEST } from "../../../src/data/economy.ts";
import { WINTER_SITES } from "../../../src/core/map/gen/objects.ts";
import { SWAMP_SITES } from "../../../src/core/map/gen/swamp.ts";
import { VOLCANIC_SITES } from "../../../src/core/map/gen/volcanic.ts";
import { moveCosts, walkable } from "./map-helpers.ts";
import { everySize } from "../../../src/core/map/gen/config.ts";
import {
  BANK_GUARD_CLASSES,
  PASS_GUARD_CLASSES,
  PRIZE_GUARD_CLASSES,
  classFightValue,
  guardClassOf,
} from "../../../src/data/guardClasses.ts";

const built = new Map<string, GameMap>();
function mapOf(id: string): GameMap {
  let map = built.get(id);
  if (map === undefined) {
    map = buildNamedMap(id);
    built.set(id, map);
  }
  return map;
}
const def = (id: string): NamedMapDef => {
  const d = findNamedMap(id);
  if (d === undefined) throw new Error(`no map ${id}`);
  return d;
};
const obj = (map: GameMap, id: string): MapObject => {
  const o = map.objects.find((x) => x.id === id);
  if (o === undefined) throw new Error(`no object ${id}`);
  return o;
};
const costAt = (d: Float64Array, map: GameMap, o: MapObject): number =>
  d[o.y * map.width + o.x] ?? Infinity;

/** Object families of the catalogue (CONTENT_MAP_OBJECTS section 3). */
const FAMILIES: Record<string, readonly ObjectTypeId[]> = {
  producers: [
    "sawmill",
    "ore-pit",
    "essence-spring",
    "gold-mine",
    "haunted-mine",
    "windmill",
    "water-wheel",
    "orchard",
  ],
  dwellings: ["faction-outpost", "stray-hut", "caretaker-lodge"],
  buildings: [
    "stat-shrine",
    "learning-stone",
    "arena",
    "library",
    "tree-of-knowledge",
    "academy",
    "tutors-hut",
    "school-shrine",
    "hermit",
    "rally-camp",
    "wishing-well",
    "oasis",
    "school-temple",
    "mana-well",
    "stables",
    "sanctuary",
    "observatory",
    "scholar",
  ],
  banks: [
    "overgrown-greenhouse",
    "sealed-registry",
    "stopped-belfry",
    "quiet-yard",
    "thunderstruck-pylon-yard",
    "landfall-wreck",
    "keepers-vault",
  ],
  treasure: [
    "resource-pile",
    "treasure-chest",
    "campfire",
    "loose-artifact",
    "loose-scroll",
    "fallen-adventurer",
  ],
  hidden: ["obelisk", "buried-keystone", "buried-cache"],
  quests: [
    "keymasters-tent",
    "border-gate",
    "seer-hut",
    "quest-gate",
    "prison",
  ],
  services: [
    "trading-post",
    "tollhouse",
    "drill-yard",
    "curse-lifters-shrine",
    "roadside-inn",
    "altar-of-sacrifice",
  ],
  teleports: ["two-way-waystone", "one-way-waystone", "pylon"],
  events: ["event-tile", "sealed-box", "sign"],
};

/**
 * Key features of each map, pinned so a generator change that would move
 * what the edits rely on fails here first. If this fails after a generator
 * change: re-check the map (posters, `npm run map:poster -- --named ID`),
 * re-tune its edits in src/data/named-maps.ts, and update these numbers.
 */
const SNAPSHOT: Record<
  string,
  {
    base: string;
    built: string;
    objects: number;
    towns: Array<[string, number, number, string | null]>;
  }
> = {
  // Bead bzc.294: chests give 1000 XP (rich 2000, Sea Chest 1500; were 750,
  // 1500, 1000), so every pin moved by those numbers alone: with the old
  // amounts put back every fingerprint is the one pinned before.
  // Bead bzc.117: the Candy Kingdom joined the outpost pool, the neutral
  // town factions and the artifact pool (the Flypaper Ribbon), so every
  // base moved: outposts' creatures, neutral town factions and loose
  // artifacts re-rolled; no object moved and the counts held. The
  // Hourglass Marches pins Bangwhistle (goblins) and Sexton's Rest
  // (undead) in its edits to keep one neutral town per faction.
  // Bead bzc.135: the named maps leave the Deepforge out of their
  // generated outposts and the Pocket Boiler out of their generated loot
  // (named.ts `outpostsWithout`, `lootWithout`): in the pools they re-rolled
  // the outposts' tiers and the loot, which moved 530 of the Ninefold
  // Landfall's objects and 64 of the Cartographer's Folly's. Only the
  // Deepforge among the neutral town factions moves a base now: the seeded
  // pick of the neutral towns the edits name. Every edit pins those
  // factions as authored (the Keepers' Toll pins Tollbridge to undead and
  // Low Barrow to humans in this bead), so every built map is unchanged.
  // Bead bzc.181: every built map moved (its base did not). After the
  // edits, guards and banks beyond two days from every start rise to their
  // classes, neutral garrisons grow, the map is furnished (bottleneck
  // guards, dead-end clusters, loose things, empty patches) and the
  // passable decorations doubled.
  // Bead bzc.184: every guard an edit did not draw by creature is stated
  // as a tier and a count (rolled per game), and the built pin covers the
  // statement, not the drawn creature (mapFingerprint). The bases and the
  // object counts held; two signs that named generated guards were reworded.
  // Bead bzc.186: every built map moved again (its base did not): after the
  // edits the ground settles into broad biomes (gen/settle.ts), which turns
  // a furnishing thing more or less on two of them.
  // Bead bzc.191 (creature stats retuned): only guard creatures, counts and
  // strengths and neutral garrisons changed; no ground or object moved.
  // Three bases moved with their banks' guard counts.
  // Bead bzc.182: every built map moved (its base did not): after the edits
  // the land maps get inland lakes (where woods stood, and some open
  // ground) and every map streams; nothing placed moved, and the loose
  // things laid afterwards changed by one to three on four maps.
  // Bead bzc.202 (artifact tiers): five built maps moved (no base did;
  // the Saltglass Isles not at all): guards rise to their artifacts' tiers
  // after the edits (not within a start's first two days), the Legendary
  // artifacts within two days of a start were swapped for Grand ones by
  // edits, and a dead-end cluster too small to hold leaves no artifact
  // behind (four maps' furnishing laid one or two things fewer).
  // Bead bzc.211: every base moved (no built map did): a player town's
  // placeholder faction is "neutral" instead of "lost-world" (the edits
  // set each start town's faction). With it mapped back, the old pins hold.
  // Bead bzc.212 (the Lost World's rebuild): every built map moved (no base
  // did): only guard counts, fight values and stated-guard counts, bank and
  // sealed-box guard counts, neutral garrisons and guard creatures drawn in
  // the classes the Raptors left changed, and the Ninefold Landfall's Odd
  // Cufflink guard is seven T-Rexes; no ground or object moved. With the
  // MVP Lost World records and four T-Rexes mapped back, the old pins hold.
  // Bead bzc.217 (the Lost World playable): every base moved (no built map
  // did): only neutral town factions, the seeded pick from six factions
  // instead of five; with each neutral town's old faction mapped back, the
  // old base pins hold. Every edit pins those towns' factions as authored.
  // The Lost World's outposts were in the pool from the MVP and keep their
  // places on the named maps (named.ts `nativeGroundWithout`), so no ground
  // or object moved.
  // Bead bzc.235 (Scapegoat to Accord tier 2, Soft Words to tier 1): every
  // base and built map moved, only in the spells drawn by tier (shrines,
  // loose scrolls, tollhouse pools, seer-hut rewards, scholar gifts); no
  // object, ground or guard moved. With the old tiers, the old pins hold.
  // Bead bzc.244 (attrition): every built map moved (no base did): after
  // the edits guards are toughened for what they hold (BALANCE.md 16), a
  // Marvel's guard is tier 6, and the Keepers' Toll's Pinch of Sand is
  // guarded by nine tier 6 creatures instead of tin men; nothing placed moved.
  // Bead bzc.252 (guards as five or six stacks): every built map moved (no
  // base did): the attrition factors and the Legendary class went up
  // (BALANCE.md 18), so only guard creatures, counts and fight values
  // changed; the object counts hold.
  // Bead bzc.253 (deeper creature tiers, BALANCE.md 17): every base and
  // built map moved, only in guard creatures and counts: the tier 5 and 6
  // strays' and sea creatures' fight values rose (59 generated guards draw
  // another creature or count) and the edits' guards of changed creatures
  // and tier 5-6 stand-ins were scaled to keep their fight value; no
  // object or ground moved and the object counts hold.
  // Bead bzc.250 (the middle guard classes re-measured, BALANCE.md 19):
  // every built map moved (no base did): the rich, valuable and great
  // classes rose to 3.8, 5.8 and 12 recruit weeks, so the classed guards
  // beyond two days of a start hold other creatures, counts and fight
  // values (6-39 guards a map); nothing placed moved, the ground and the
  // object counts hold. With the old weeks, the old pins hold. The four
  // maps bead bzc.249 gave site guards are pinned on the code with both.
  // Bead bzc.261 (guards drawn by tier and strength, and stronger,
  // BALANCE.md 21, MAP_COMPOSITION 12.3): every built map moved (no base
  // did): every guard class, the attrition factors and the cap rose, so
  // guards hold other tiers, counts and fight values, and a start-area
  // guard's statement names its start (`home`); nothing placed moved and
  // the object counts hold.
  // Bead bzc.303 (MAGIC_V3 rule 4): the five condition tools went from tier
  // 2 to 3, so shrines, scholars and scroll prizes of those tiers hold other
  // spells on every map; nothing else differs.
  // Bead bzc.307 (artifacts): the Upper Bulb is no longer cursed, whole
  // Marvels are no cursed loot and some Wonders changed value, so a few
  // artifacts drawn, with their guards, are others (1-5 objects a map on
  // six maps); nothing placed moved. The six new Wonders are left out.
  // Bead bzc.321.5 (MAP_COMPOSITION.md 20): every built map but the Grand
  // Tour moved (no base did): two small fights by each start, each a guard
  // and a pile, and the loose things furnished after them (8-16 objects
  // more a map); outposts, huts and lodges beside their like offer another
  // creature of their tier.
  // Bead bzc.325.4: again every built map but the Grand Tour (no base did):
  // three first fights by each start in sight of its gate, over gold, a
  // chest and a trinket, a few planted trees at some prizes' backs, and the
  // loose things after them (4-8 objects more a map).
  // Bead bzc.325.5: again those maps, only in a field: each first fight's
  // guard names its start's town (`firstOf`; without it the old pins hold).
  "keepers-toll": {
    base: "63d88418",
    // Bead bzc.110: buildings moved out of the ways (the oasis that had
    // no room removed by an edit).
    built: "1a5754f9",
    objects: 392,
    towns: [
      ["town-1", 7, 7, null],
      ["town-2", 35, 40, null],
      ["town-3", 38, 7, "Tollbridge"],
      ["town-4", 12, 36, "Low Barrow"],
      ["town-5", 18, 25, "Warlord's Hold"],
    ],
  },
  "hourglass-marches": {
    base: "76d091fd",
    // Bead bzc.110: buildings moved out of the ways. Bead bzc.249: fourteen
    // site guards by the two northern starts (the fill makes room).
    built: "797d1631",
    objects: 796,
    towns: [
      ["town-1", 30, 60, null],
      ["town-2", 11, 20, null],
      ["town-3", 63, 23, null],
      ["town-4", 61, 50, "Bangwhistle"],
      ["town-5", 11, 62, "Lantern Cross"],
      ["town-6", 26, 21, "Sexton's Rest"],
      ["town-7", 36, 41, "Warlord's Hold"],
    ],
  },
  // Bead bzc.102: the Ninefold Landfall is generated with the map
  // composition (treasure clusters, clearings, ponds) and re-authored.
  "ninefold-landfall": {
    base: "353de783",
    // Bead bzc.110: buildings moved out of the ways. Bead bzc.125: the
    // lava fields' own decorations and props, and an Infernal Forge, a
    // Brimstone Pit and a Shrine of Embers added by the edits in place of
    // two learning stones (the base is unchanged). Bead bzc.183: lava lakes
    // and streams on the volcanic ground (here and on the Folly). Bead
    // bzc.249: seventeen site guards by the Realm and the Restless.
    built: "cb8aa6e2",
    objects: 935,
    towns: [
      ["town-1", 62, 59, null],
      ["town-2", 14, 40, null],
      ["town-3", 40, 11, null],
      ["town-4", 28, 51, "Cinderford"],
      ["town-5", 63, 37, "Greyfold"],
      ["town-6", 64, 11, "Redcairn"],
      ["town-7", 44, 39, "Warlord's Hold"],
    ],
  },
  // Bead bzc.129: the terrain showcase, drawn on today's generator. Bead
  // bzc.135: its base moved only by the seeded faction of Compass Rose
  // (town-5, undead to humans), which its edits pin to humans.
  "cartographers-folly": {
    base: "88d44d1d",
    // Bead bzc.312: its one derived bag now names the teapot it always held.
    built: "a3b7228c",
    objects: 843,
    towns: [
      ["town-1", 59, 8, null],
      ["town-2", 9, 54, null],
      ["town-3", 8, 15, "Treacle Hollow"],
      ["town-4", 57, 24, "Margin's End"],
      ["town-5", 21, 38, "Compass Rose"],
      ["town-6", 34, 35, "Warlord's Hold"],
    ],
  },
  // Bead bzc.161: the naval showcase, drawn on today's generator with
  // Water Islands (tests/core/map/saltglass.test.ts). Bead bzc.173 adds
  // the ring current (eight current edits) and the generator records the
  // two shared first-strait watches at the value they are sized by (1800,
  // where two edits had set 3600). Bead bzc.203: the base gains the open
  // sea's islet, guarded sea clusters and drift (off the edits' places,
  // two days or more from both starts, no bottles: the edits place them).
  // Bead bzc.242: Flotsam holds wood, gold, ore or essence (new contents,
  // same places) and the drift is 2.5 times as thick and closer-set (twelve
  // objects more).
  "saltglass-isles": {
    base: "6fc66243",
    built: "49962639",
    objects: 532,
    towns: [
      ["town-1", 16, 18, null],
      ["town-2", 52, 49, null],
      ["town-3", 61, 32, "Lamp Quay"],
      ["town-4", 36, 16, "Parrotwhistle"],
      ["town-5", 31, 35, "Warlord's Hold"],
    ],
  },
  // Bead bzc.196: the showcase of every land, a drawn layout (gen/chart.ts)
  // with the sea along the bottom and both sides
  // (tests/core/map/tenfold.test.ts). Bead bzc.203: the base gains the
  // open sea's islets, guarded sea clusters and drift (off the edits'
  // places, two days or more from every start). Bead bzc.242: new Flotsam
  // contents, and the drift 2.5 times as thick, closer-set and three days
  // or more from every start (six objects more). Bead bzc.249: 21 site
  // guards by the Realm and the Candy Kingdom.
  "tenfold-shore": {
    base: "4fa4f978",
    built: "6a788f49",
    objects: 1312,
    towns: [
      ["town-1", 20, 33, null],
      ["town-2", 88, 31, null],
      ["town-3", 53, 82, null],
      ["town-4", 25, 7, "Hoarfrost"],
      ["town-5", 83, 12, "Anvil Reach"],
      ["town-6", 74, 76, "Marzipan Quay"],
      ["town-7", 56, 11, "Warlord's Hold"],
    ],
  },
  // Bead bzc.246: four lords on one continent quartered round the Hold,
  // eight isles in the gulfs (tests/core/map/quartered.test.ts); isles may
  // hold towns now (gen/chart.ts), which moves no other map. Re-pinned for
  // its ragged coast and own zone warp (MapChart.warp, opt-in), seed 37.
  // Bead bzc.249: twelve site guards, nine by the western start.
  "quartered-crown": {
    base: "8c9d0451",
    built: "67d597e1",
    objects: 1186,
    towns: [
      ["town-1", 53, 21, null],
      ["town-2", 88, 53, null],
      ["town-3", 53, 87, null],
      ["town-4", 21, 53, null],
      ["town-5", 77, 34, "Emberholm"],
      ["town-6", 78, 75, "Brittle Harbour"],
      ["town-7", 32, 78, "Fernmouth"],
      ["town-8", 29, 32, "Rimewatch"],
      ["town-9", 42, 8, "Gallowmere"],
      ["town-10", 63, 99, "Scrapjaw"],
      ["town-11", 53, 53, "Warlord's Hold"],
    ],
  },
  // The demo map (bead bzc.289), tested in tests/ui/grand-tour.test.ts.
  "grand-tour": {
    base: "30f704f2",
    built: "4037fd0e",
    objects: 150,
    towns: [
      ["town-1", 22, 34, "Oathmere"],
      ["town-2", 9, 15, "Lychgate"],
      ["town-3", 23, 19, "Grabbit"],
      ["town-4", 38, 15, "Kettlehold"],
      ["town-5", 9, 30, "Sugarloaf"],
      ["town-6", 38, 32, "Stonejaw"],
      ["town-7", 23, 6, "Warlord's Hold"],
    ],
  },
};

/** Each map's puzzles: the gated vault valley and the Marvel cleft. */
const PUZZLES: Record<
  string,
  {
    gate: string[];
    tent: string;
    behindGate: string[];
    piece: string;
    pieceGuard: string;
  }
> = {
  "keepers-toll": {
    gate: ["border-gate-red"],
    tent: "keymasters-tent-red",
    behindGate: [
      "keepers-vault-1",
      "curse-lifters-shrine-1",
      "school-shrine-6",
      "loose-artifact-3",
      "pickup-essence-3",
      "obelisk-6",
      "monster-26",
      "monster-28",
    ],
    piece: "loose-artifact-sand",
    pieceGuard: "monster-52",
  },
  "hourglass-marches": {
    gate: ["border-gate-2", "border-gate-blue-east"],
    tent: "keymasters-tent-blue",
    behindGate: ["trading-post-5", "keepers-vault-north"],
    piece: "loose-artifact-sand",
    pieceGuard: "monster-124",
  },
};

describe("named maps", { timeout: HEAVY_TIMEOUT }, () => {
  it("ships three two-player, three three-player and one four-player map, and a demo", () => {
    expect(NAMED_MAPS.map((m) => [m.id, m.players, m.size])).toEqual([
      ["keepers-toll", 2, "SM"],
      ["hourglass-marches", 3, "M"],
      ["ninefold-landfall", 3, "M"],
      ["cartographers-folly", 2, "M"],
      ["saltglass-isles", 2, "M"],
      ["tenfold-shore", 3, "L"],
      ["quartered-crown", 4, "L"],
      ["grand-tour", 2, "SM"],
    ]);
    for (const id of ["hourglass-marches", "ninefold-landfall"]) {
      expect(def(id).factions).toEqual(["humans", "undead", "goblins"]);
    }
    for (const m of NAMED_MAPS) {
      expect(m.name.length).toBeGreaterThan(0);
      expect(m.intro.length).toBeGreaterThan(200);
      // Whole beside its poster at 1024x768 (bead bzc.300); a demo's story
      // stands under it, the full width.
      if (m.demo === undefined)
        expect(m.intro.length, m.id).toBeLessThanOrEqual(330);
      expect(m.factions).toHaveLength(m.players);
      for (const e of m.edits) expect(e.note.length).toBeGreaterThan(10);
    }
  });

  it("builds valid maps, the same every time", () => {
    for (const m of NAMED_MAPS) {
      const map = mapOf(m.id);
      expect(validateMap(map), m.id).toEqual([]);
      expect(JSON.stringify(buildNamedMap(m.id))).toBe(JSON.stringify(map));
      expect(startTownsOf(map)).toHaveLength(m.players);
    }
  });

  it("draws each start town in its seat's recommended faction", () => {
    for (const m of NAMED_MAPS) {
      expect(
        startTownsOf(mapOf(m.id)).map((t) => t.data["faction"]),
        m.id,
      ).toEqual(m.factions);
    }
  });

  it("has not drifted: the generated base and key features are pinned", () => {
    for (const m of NAMED_MAPS) {
      const want = SNAPSHOT[m.id];
      const map = mapOf(m.id);
      expect(mapFingerprint(generateNamedBase(m)), `${m.id} base`).toBe(
        want?.base,
      );
      expect(mapFingerprint(map), `${m.id} built`).toBe(want?.built);
      expect(map.objects).toHaveLength(want?.objects ?? -1);
      expect(
        map.objects
          .filter((o) => o.kind === "town")
          .map((o) => [o.id, o.x, o.y, o.data["name"] ?? null]),
      ).toEqual(want?.towns);
    }
  });

  it("pins no chest's experience but an ordinary or a rich one's (bzc.294)", () => {
    for (const m of NAMED_MAPS) {
      for (const o of mapOf(m.id).objects) {
        if (o.data["chest"] !== true || o.data["xp"] === undefined) continue;
        expect([CHEST.xp, RICH_CHEST.xp], `${m.id} ${o.id}`).toContain(
          o.data["xp"],
        );
      }
    }
  });

  it("refuses an edit whose generated object has moved", () => {
    const m = def("keepers-toll");
    const moved: NamedMapDef = {
      ...m,
      edits: [{ op: "remove", id: "tollhouse-2", at: [0, 0], note: "drift" }],
    };
    expect(() => buildNamedMap(moved)).toThrow(/tollhouse-2 is at/);
    const taken: NamedMapDef = {
      ...m,
      edits: [
        { op: "add", id: "sign-x", type: "sign", at: [7, 7], note: "taken" },
      ],
    };
    expect(() => buildNamedMap(taken)).toThrow(/taken by town-1/);
  });

  it("is dense: several of every object family and 20 visitable per 100 cells", () => {
    for (const m of MATCH_MAPS) {
      const map = mapOf(m.id);
      for (const [family, types] of Object.entries(FAMILIES)) {
        const n = map.objects.filter((o) =>
          types.includes(o.data["type"] as ObjectTypeId),
        ).length;
        expect(n, `${m.id} ${family}`).toBeGreaterThanOrEqual(3);
      }
      // Bead bzc.50: about twice the 11.2 and 10.3 of the first versions.
      expect(mapDensity(map).visitable, m.id).toBeGreaterThanOrEqual(20);
    }
  });

  it("places map-authored events and signs with text", () => {
    for (const m of MATCH_MAPS) {
      const map = mapOf(m.id);
      const events = map.objects.filter((o) => o.data["type"] === "event-tile");
      const signs = map.objects.filter((o) => o.data["type"] === "sign");
      expect(events.length, m.id).toBeGreaterThanOrEqual(m.players + 1);
      expect(signs.length, m.id).toBeGreaterThanOrEqual(m.players + 2);
      for (const o of [...events, ...signs]) {
        expect(String(o.data["text"]).length, o.id).toBeGreaterThan(20);
      }
      // At least one event is a fight for its prize.
      expect(events.some((o) => Array.isArray(o.data["guard"]))).toBe(true);
    }
  });

  it("sizes every guard in proportion to its prize", () => {
    const fv = (stacks: Array<{ creature: string; count: number }>): number =>
      stacks.reduce(
        (n, s) =>
          n +
          (isCreatureId(s.creature)
            ? s.count * getCreature(s.creature).fightValue
            : NaN),
        0,
      );
    for (const m of NAMED_MAPS) {
      const map = mapOf(m.id);
      const byId = new Map(map.objects.map((x) => [x.id, x]));
      for (const o of map.objects) {
        let stacks: Array<{ creature: string; count: number }> | null = null;
        if (o.kind === "monster") {
          stacks = [
            {
              creature: String(o.data["creature"]),
              count: Number(o.data["count"]),
            },
          ];
        } else if (Array.isArray(o.data["guard"])) {
          stacks = o.data["guard"] as Array<{
            creature: string;
            count: number;
          }>;
        }
        if (stacks === null) continue;
        const value = Number(o.data["value"]);
        // Bead bzc.181: up to its class's strength (guardClasses.ts).
        const table =
          o.kind !== "monster"
            ? BANK_GUARD_CLASSES
            : o.data["pass"] === true || o.data["strait"] === true
              ? PASS_GUARD_CLASSES
              : PRIZE_GUARD_CLASSES;
        const cls = guardClassOf(table, value);
        // Bead bzc.202: or up to the class its strongest artifact's tier
        // asks for.
        const tier =
          o.kind === "monster" ? tierClassOf(map, o, byId) : undefined;
        // Bead bzc.244: or that toughened for what it holds (a bank:
        // treasure).
        const holding =
          o.kind === "monster" ? guardHolding(map, o, byId) : "treasure";
        const most = Math.max(
          1.3 * value,
          cls === undefined ? 0 : 1.25 * classFightValue(cls, 3),
          tier === undefined ? 0 : 1.25 * classFightValue(tier, 3),
          // 1.3: a guard stated by tier and count (bead bzc.184) that the
          // bzc.252 factors push past 60 moves up a tier, and the
          // creature drawn there may stand above its tier's mean.
          1.3 * toughenedFv(holding, 1.3 * value, 3),
        );
        // A shooting guard is three quarters of its strength (bzc.190).
        const strength = stacks.reduce(
          (n, s) => n + guardStrength(getCreature(s.creature), s.count),
          0,
        );
        expect(strength / value, `${m.id} ${o.id}`).toBeGreaterThanOrEqual(
          0.45,
        );
        expect(fv(stacks), `${m.id} ${o.id}`).toBeLessThanOrEqual(most);
      }
    }
  });

  it("gives every start a fair share: towns, mines, loot, sites and fights", () => {
    for (const m of MATCH_MAPS) {
      const report = startFairness(mapOf(m.id));
      const spread = (xs: number[]): number =>
        Math.max(...xs) - Math.min(...xs);
      const ratio = (xs: number[]): number => Math.min(...xs) / Math.max(...xs);
      const s = report.starts;
      expect(s).toHaveLength(m.players);
      const who = (k: string): string => `${m.id}: ${k}`;
      // Nearest neutral town and nearest mine of each resource, in days.
      for (const x of s) expect(x.neutralTown, who("town")).toBeLessThan(2);
      expect(spread(s.map((x) => x.neutralTown)), who("town")).toBeLessThan(
        0.75,
      );
      for (const r of ["wood", "ore", "gold", "essence"] as const) {
        for (const x of s) expect(x.mine[r], who(r)).toBeLessThan(3);
        expect(spread(s.map((x) => x.mine[r])), who(r)).toBeLessThan(0.75);
      }
      for (const x of s) {
        expect(x.mine.wood, who("wood")).toBeLessThan(1);
        expect(x.mine.ore, who("ore")).toBeLessThan(1);
      }
      // Free loot and mines near home, things to do, first fights.
      expect(ratio(s.map((x) => x.freeLoot)), who("loot")).toBeGreaterThan(
        0.85,
      );
      expect(spread(s.map((x) => x.freeMines)), who("free mines")).toBe(0);
      expect(ratio(s.map((x) => x.nearSites)), who("sites")).toBeGreaterThan(
        0.75,
      );
      // Bead bzc.244: every guard has a floor now, so the strength follows
      // the number of stacks within two days; bead bzc.249 evened the
      // stacks with guards on like sites (the Tenfold Shore 0.71 to 0.93,
      // the Ninefold Landfall 0.71 to 0.92, the Hourglass Marches 0.79 to
      // 0.89, the Quartered Crown 0.71 to 0.90; the lowest now 0.89).
      expect(ratio(s.map((x) => x.nearGuards)), who("guards")).toBeGreaterThan(
        0.85,
      );
      // Start to start: every pair within 20% of the others.
      const pairs = report.pairs.map((p) => p[2]);
      expect(pairs).toHaveLength((m.players * (m.players - 1)) / 2);
      for (const d of pairs) expect(d, who("pairs")).toBeGreaterThan(3);
      expect(
        Math.max(...pairs) / Math.min(...pairs),
        who("pairs"),
      ).toBeLessThan(1.2);
      // Naval maps (NAVAL 8.4, bead bzc.161; measured over land and sea):
      // open sea within half a day, the first strait's guard within 25%.
      if (mapOf(m.id).naval !== true) continue;
      expect(spread(s.map((x) => x.openSea!)), who("open sea")).toBeLessThan(
        0.5,
      );
      expect(
        ratio(s.map((x) => x.firstStrait!)),
        who("strait"),
      ).toBeGreaterThan(0.75);
    }
  });

  it("uses a broad mix: 55 or more of the 62 catalogue types", () => {
    for (const m of MATCH_MAPS) {
      const types = new Set(
        mapOf(m.id)
          .objects.map((o) => o.data["type"])
          .filter((t) => isObjectTypeId(t)),
      );
      expect(types.size, m.id).toBeGreaterThanOrEqual(55);
    }
  });

  it("never seals a way with a pickup taken from beside it", () => {
    for (const m of NAMED_MAPS) {
      const map = mapOf(m.id);
      const w = map.width;
      // One-time pickups (the game's rule) as walls.
      const walls = new Set(
        map.objects.filter((o) => isPickup(o)).map((o) => o.y * w + o.x),
      );
      for (const t of startTownsOf(map)) {
        // A naval map (the Saltglass Isles) is crossed by sea too.
        const d = travelCosts(map, t.x, t.y, {
          gatesOpen: true,
          avoid: walls,
          sail: true,
        });
        for (const o of map.objects) {
          const cells = walls.has(o.y * w + o.x)
            ? DIRECTIONS_8.map(([dx, dy]) => [o.x + dx, o.y + dy] as const)
            : [[o.x, o.y] as const];
          const reached = cells.some(
            ([x, y]) =>
              inBounds(map, x, y) && Number.isFinite(d[y * w + x] ?? Infinity),
          );
          expect(reached, `${m.id} ${o.id} from ${t.id}`).toBe(true);
        }
      }
    }
  });

  it("lets every start reach every object (gates open)", () => {
    for (const m of NAMED_MAPS) {
      const map = mapOf(m.id);
      for (const t of startTownsOf(map)) {
        const d = travelCosts(map, t.x, t.y, { gatesOpen: true, sail: true });
        const lost = map.objects.filter(
          (o) => !Number.isFinite(costAt(d, map, o)),
        );
        expect(
          lost.map((o) => o.id),
          `${m.id} from ${t.id}`,
        ).toEqual([]);
      }
    }
  });

  it("gives the first two maps their key-and-gate and Marvel puzzles", () => {
    // The Ninefold Landfall spreads its Marvel over its three wild lands
    // instead (tested with that map below).
    expect(Object.keys(PUZZLES)).toEqual(["keepers-toll", "hourglass-marches"]);
  });

  it("locks the vault valley behind gates whose key is in reach of all", () => {
    for (const [id, p] of Object.entries(PUZZLES)) {
      const m = def(id);
      const map = mapOf(m.id);
      const tent = obj(map, p.tent);
      for (const g of p.gate) {
        expect(obj(map, g).data["colour"]).toBe(tent.data["colour"]);
      }
      const totals: number[] = [];
      for (const t of startTownsOf(map)) {
        const shut = travelCosts(map, t.x, t.y);
        const lost = map.objects
          .filter((o) => o.kind !== "gate")
          .filter((o) => !Number.isFinite(costAt(shut, map, o)))
          .map((o) => o.id);
        // Exactly the valley is shut, and the key is outside it.
        expect(lost.sort(), `${m.id} from ${t.id}`).toEqual(
          [...p.behindGate].sort(),
        );
        const toTent = costAt(shut, map, tent);
        expect(Number.isFinite(toTent)).toBe(true);
        // From the tent to the nearest gate.
        const fromTent = travelCosts(map, tent.x, tent.y, { gatesOpen: true });
        const toGate = Math.min(
          ...p.gate.map((g) => costAt(fromTent, map, obj(map, g))),
        );
        totals.push((toTent + toGate) / DAY_MP);
      }
      // Start, tent, gate: no start more than half a day behind.
      expect(Math.max(...totals) - Math.min(...totals), m.id).toBeLessThan(
        0.75,
      );
      const vault = map.objects.find(
        (o) =>
          p.behindGate.includes(o.id) && o.data["type"] === "keepers-vault",
      );
      expect(vault, m.id).toBeDefined();
    }
  });

  it("forces n zones of a landscape with a chance that never fails", () => {
    const m = def("ninefold-landfall");
    const two = namedConfig({ ...m, gen: { landscapes: { winter: 2 } } });
    expect(two.terrain?.winter?.chance).toEqual(everySize(2));
    expect(two.terrain?.winter?.maxZones).toEqual(everySize(2));
    // Landscapes not asked for stay off, as on the first two maps.
    expect(two.terrain?.volcanic?.chance).toEqual(everySize(0));
    expect(namedConfig(def("keepers-toll"))).toBe(
      namedConfig(def("hourglass-marches")),
    );
  });

  it("keeps the first two maps free of forced landscapes and extra fill", () => {
    // Their bases are pinned above; this says why they stay put. Bead
    // bzc.102: they keep the composition they were authored on too (their
    // key-and-gate valleys and Marvel clefts are drawn on it); the
    // Ninefold Landfall has the map composition.
    for (const id of ["keepers-toll", "hourglass-marches"]) {
      expect(def(id).gen, id).toBeUndefined();
    }
    expect(def("ninefold-landfall").gen?.composition).toBe(true);
  });

  it("keeps a Marvel piece in a pocket behind a strong guard", () => {
    for (const [id, p] of Object.entries(PUZZLES)) {
      const m = def(id);
      const map = mapOf(m.id);
      const piece = obj(map, p.piece);
      expect(wornDef(String(piece.data["artifact"]))?.pieceOf).toBe(
        "the-hourglass-with-no-bottom",
      );
      const guard = obj(map, p.pieceGuard);
      expect(guard.data["guards"]).toContain(p.piece);
      expect(Number(guard.data["fv"]), m.id).toBeGreaterThanOrEqual(7500);
      // The guard's zone of control (bar the piece's own cell) seals it.
      const zoc = new Set<number>();
      for (const [dx, dy] of [[0, 0], ...DIRECTIONS_8] as const) {
        if (inBounds(map, guard.x + dx, guard.y + dy)) {
          zoc.add((guard.y + dy) * map.width + guard.x + dx);
        }
      }
      zoc.delete(piece.y * map.width + piece.x);
      for (const t of startTownsOf(map)) {
        const avoid = travelCosts(map, t.x, t.y, {
          gatesOpen: true,
          avoid: zoc,
        });
        expect(costAt(avoid, map, piece), `${m.id} ${t.id}`).toBe(Infinity);
      }
    }
  });
});

/**
 * The showcase map (bead bzc.89): every landscape, every winter and desert
 * site, the Second Left Glove spread over the three wild lands, and more
 * artifacts and banks than the other named maps.
 */
describe("The Ninefold Landfall", { timeout: HEAVY_TIMEOUT }, () => {
  const ID = "ninefold-landfall";
  const count = (map: GameMap, test: (o: MapObject) => boolean): number =>
    map.objects.filter(test).length;
  const ofType = (map: GameMap, type: string): MapObject[] =>
    map.objects.filter((o) => o.data["type"] === type);

  it("asks the generator for one zone of each new landscape and three neutral towns", () => {
    expect(def(ID).gen?.landscapes).toEqual({
      volcanic: 1,
      winter: 1,
      desert: 1,
    });
    const towns = mapOf(ID).objects.filter(
      (o) =>
        o.kind === "town" &&
        o.data["hold"] === false &&
        typeof o.data["start"] !== "number",
    );
    expect(towns.map((t) => t.data["name"])).toEqual([
      "Cinderford",
      "Greyfold",
      "Redcairn",
    ]);
  });

  it("is composed: many guarded treasure clusters, clearings and ponds; each start's own alike", () => {
    // Bead bzc.102 (docs/design/MAP_COMPOSITION.md).
    const m = def(ID);
    const { map, info } = generateMapWithInfo(m.seed, {
      size: m.size,
      players: m.players,
      activePlayers: m.players,
      decorations: false,
      config: namedConfig(m),
    });
    expect(info.hoards.length).toBeGreaterThanOrEqual(20);
    expect(info.clearings.length).toBeGreaterThanOrEqual(2);
    expect(info.fields.ponds).toBeGreaterThanOrEqual(1);
    const W = map.width;
    const at = new Map(map.objects.map((o) => [o.y * W + o.x, o]));
    const starts = startTownsOf(map);
    const own = info.hoards.filter((h) =>
      starts.some((t) => info.zoneOf[h.guard] === info.zoneOf[t.y * W + t.x]),
    );
    expect(own).toHaveLength(starts.length);
    // The same loot behind the same guard for every start.
    const loot = (h: { loot: number[] }): string =>
      h.loot
        .map((c) => {
          const o = at.get(c);
          return `${String(o?.data["resource"])}${String(o?.data["amount"])}`;
        })
        .join(",");
    const guard = (h: { guard: number }): string => {
      const g = at.get(h.guard);
      return `${String(g?.data["creature"])}x${String(g?.data["count"])}`;
    };
    for (const h of own) {
      expect(loot(h)).toBe(loot(own[0] ?? h));
      expect(guard(h)).toBe(guard(own[0] ?? h));
    }
  });

  it("has every landscape: the five grounds, lava, snow, sand and water", () => {
    const map = mapOf(ID);
    const cells: Record<string, number> = {};
    for (const c of map.cells) cells[c.terrain] = (cells[c.terrain] ?? 0) + 1;
    for (const t of [
      "grass",
      "jungle",
      "steppe",
      "badlands",
      "wasteland",
      "volcanic",
      "snow",
      "sand",
      "water",
    ]) {
      // A landscape is a region, not a patch: about two screens at least.
      expect(cells[t] ?? 0, t).toBeGreaterThanOrEqual(50);
    }
    for (const t of ["volcanic", "snow", "sand"]) {
      expect(cells[t] ?? 0, t).toBeGreaterThanOrEqual(250);
    }
    // Every landscape carries its own decorations.
    const decorated = new Set(
      (map.decorations ?? []).map((d) => cellAt(map, d.x, d.y)?.terrain),
    );
    for (const t of ["volcanic", "snow", "sand", "jungle", "grass"]) {
      expect(decorated.has(t as never), t).toBe(true);
    }
  });

  it("has every winter and desert site, and the old families besides", () => {
    const map = mapOf(ID);
    const ground = (o: MapObject): string | undefined =>
      cellAt(map, o.x, o.y)?.terrain;
    for (const type of [
      "pyramid",
      "sphinx",
      "sun-temple",
      "sunken-tomb",
      "oasis",
    ]) {
      expect(ofType(map, type).length, type).toBeGreaterThanOrEqual(1);
    }
    for (const type of [
      "frost-giants-barrow",
      "aurora-spire",
      "hunters-lodge",
      "walrus-rookery",
    ]) {
      const sites = ofType(map, type);
      expect(sites.length, type).toBeGreaterThanOrEqual(1);
      for (const o of sites) expect(ground(o), o.id).toBe("snow");
    }
    // Bead bzc.125: the lava's three hellish sites, added by the edits.
    for (const type of [
      "infernal-forge",
      "brimstone-pit",
      "shrine-of-embers",
    ]) {
      const sites = ofType(map, type);
      expect(sites.length, type).toBe(1);
      for (const o of sites) expect(ground(o), o.id).toBe("volcanic");
    }
    for (const o of ofType(map, "pyramid")) expect(ground(o)).toBe("sand");
    expect(ofType(map, "pyramid")).toHaveLength(1);
    expect(ofType(map, "sunken-tomb").length).toBeGreaterThanOrEqual(2);
    expect(ofType(map, "frost-giants-barrow")).toHaveLength(2);
    // The old families, in numbers.
    expect(count(map, (o) => o.kind === "mine")).toBeGreaterThanOrEqual(30);
    expect(count(map, (o) => o.kind === "dwelling")).toBeGreaterThanOrEqual(20);
    expect(
      ofType(map, "stat-shrine").length + ofType(map, "school-shrine").length,
    ).toBeGreaterThanOrEqual(40);
    expect(count(map, (o) => o.kind === "town")).toBe(7);
  });

  it("is rich: 35 or more artifacts, 24 guarded banks, 175 guards, more than the others", () => {
    const map = mapOf(ID);
    const artifacts = (m: GameMap): number =>
      count(m, (o) => o.kind === "artifact");
    const banks = (m: GameMap): number =>
      count(
        m,
        (o) =>
          o.kind === "bank" &&
          Array.isArray(o.data["guard"]) &&
          (o.data["guard"] as unknown[]).length > 0,
      );
    const guards = (m: GameMap): number =>
      count(m, (o) => o.kind === "monster");
    expect(artifacts(map)).toBeGreaterThanOrEqual(35);
    expect(banks(map)).toBeGreaterThanOrEqual(24);
    expect(guards(map)).toBeGreaterThanOrEqual(175);
    expect(
      count(map, (o) => o.kind === "pickup" || o.kind === "artifact"),
    ).toBeGreaterThanOrEqual(110);
    for (const other of ["keepers-toll", "hourglass-marches"]) {
      const m = mapOf(other);
      expect(artifacts(map), other).toBeGreaterThan(artifacts(m));
      expect(banks(map), other).toBeGreaterThan(banks(m));
      expect(guards(map), other).toBeGreaterThan(guards(m));
    }
  });

  it("spreads the Second Left Glove over the desert, the snow and the lava", () => {
    const map = mapOf(ID);
    const prizeHas = (o: MapObject, artifact: string): boolean => {
      const prize = o.data["prize"] as { artifacts?: string[] } | undefined;
      return prize?.artifacts?.includes(artifact) ?? false;
    };
    const pyramid = obj(map, "pyramid-1");
    expect(prizeHas(pyramid, "the-gloves-thumb")).toBe(true);
    const barrow = obj(map, "frost-giants-barrow-1");
    expect(prizeHas(barrow, "the-gloves-lining")).toBe(true);
    expect(barrow.data["size"]).toBe("large");
    const cufflink = obj(map, "loose-artifact-cufflink");
    expect(cufflink.data["artifact"]).toBe("the-odd-cufflink");
    expect(cellAt(map, cufflink.x, cufflink.y)?.terrain).toBe("volcanic");
    for (const piece of [
      "the-gloves-thumb",
      "the-gloves-lining",
      "the-odd-cufflink",
    ]) {
      expect(wornDef(piece)?.pieceOf).toBe("the-second-left-glove");
    }
    // Each piece behind a strong fight: the banks' own guards, the lizards.
    const fv = (stacks: Array<{ creature: string; count: number }>): number =>
      stacks.reduce(
        (n, s) => n + s.count * getCreature(s.creature).fightValue,
        0,
      );
    for (const bank of [pyramid, barrow]) {
      const stacks = bank.data["guard"] as Array<{
        creature: string;
        count: number;
      }>;
      expect(fv(stacks), bank.id).toBeGreaterThanOrEqual(7500);
    }
    const lizards = obj(map, "monster-cufflink");
    expect(lizards.data["creature"]).toBe("t-rex");
    expect(lizards.data["guards"]).toEqual(["loose-artifact-cufflink"]);
    expect(Number(lizards.data["fv"])).toBeGreaterThanOrEqual(7500);
    // Each piece is at least two days from every start.
    for (const t of startTownsOf(map)) {
      const d = travelCosts(map, t.x, t.y, { gatesOpen: true });
      for (const o of [pyramid, barrow, cufflink]) {
        expect(
          costAt(d, map, o) / DAY_MP,
          `${o.id} from ${t.id}`,
        ).toBeGreaterThan(2);
      }
    }
  });

  it("lets every start reach every object and all open ground", () => {
    // The generator's many-seed rules (tests/core/map/generate.test.ts):
    // every object entrance and every walkable cell is reachable.
    const map = mapOf(ID);
    const walk = walkable(map);
    for (const t of startTownsOf(map)) {
      const cost = moveCosts(map, t.x, t.y);
      for (const o of map.objects) {
        expect(Number.isFinite(cost[o.y * map.width + o.x]), o.id).toBe(true);
      }
      for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
          if (!walk(x, y)) continue;
          expect(
            Number.isFinite(cost[y * map.width + x]),
            `pocket at (${x},${y}) from ${t.id}`,
          ).toBe(true);
        }
      }
    }
  });
});

/**
 * The terrain showcase (bead bzc.129, the user: "add another map to
 * showcase all the terrain types"): every ground in a region of its own,
 * every landscape's sites on its own ground, drawn on today's generator
 * (its composition, Mystery Bags and ways round buildings).
 */
describe("The Cartographer's Folly", { timeout: HEAVY_TIMEOUT }, () => {
  const ID = "cartographers-folly";
  const ofType = (map: GameMap, type: string): MapObject[] =>
    map.objects.filter((o) => o.data["type"] === type);
  const generated = (): ReturnType<typeof generateMapWithInfo> => {
    const m = def(ID);
    return generateMapWithInfo(m.seed, {
      size: m.size,
      players: m.players,
      activePlayers: m.players,
      decorations: false,
      config: namedConfig(m),
    });
  };

  it("asks today's generator for one zone of every landscape and a town beside each start", () => {
    const m = def(ID);
    expect(m.gen?.current).toBe(true);
    expect(m.gen?.landscapes).toEqual({
      volcanic: 1,
      winter: 1,
      desert: 1,
      candy: 1,
      swamp: 1,
    });
    const cfg = namedConfig(m);
    // The generator's own composition and sites, not the older maps'.
    expect(cfg.objects?.mystery).toBeUndefined();
    expect(cfg.objects?.swampSites).toBeUndefined();
    expect(cfg.clusters).toBeUndefined();
    // Stronger guards and furnishing come after its edits (bead bzc.181).
    expect(cfg.litter?.enabled).toBe(false);
    expect(cfg.zones?.townsBesideStarts).toBe(true);
    const { info } = generated();
    for (const main of ["volcanic", "snow", "sand", "frosting", "swamp"]) {
      expect(
        info.zones.filter((z) => z.main === main),
        main,
      ).toHaveLength(1);
    }
  });

  it("shows every ground in a region of its own, with its decorations", () => {
    const map = mapOf(ID);
    const W = map.width;
    const cells: Record<string, number> = {};
    for (const c of map.cells) cells[c.terrain] = (cells[c.terrain] ?? 0) + 1;
    for (const t of TERRAINS) {
      expect(cells[t] ?? 0, t).toBeGreaterThanOrEqual(150);
    }
    // Each landscape is one region: its largest 4-connected piece.
    const largest = (t: string): number => {
      const seen = new Uint8Array(map.cells.length);
      let best = 0;
      map.cells.forEach((c, s) => {
        if (seen[s] === 1 || c.terrain !== t) return;
        seen[s] = 1;
        const stack = [s];
        let n = 0;
        while (stack.length > 0) {
          const i = stack.pop() as number;
          n++;
          const x = i % W;
          const y = (i - x) / W;
          for (const [dx, dy] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ] as const) {
            const j = (y + dy) * W + x + dx;
            if (!inBounds(map, x + dx, y + dy) || seen[j] === 1) continue;
            if (map.cells[j]?.terrain !== t) continue;
            seen[j] = 1;
            stack.push(j);
          }
        }
        best = Math.max(best, n);
      });
      return best;
    };
    for (const t of ["volcanic", "snow", "sand", "frosting", "swamp"]) {
      expect(cells[t] ?? 0, t).toBeGreaterThanOrEqual(200);
      expect(largest(t), t).toBeGreaterThanOrEqual(180);
    }
    // Water: a sea along an edge and lakes inland.
    const edge = map.cells.some(
      (c, i) =>
        c.terrain === "water" &&
        (i % W === 0 || i % W === W - 1 || i < W || i >= W * (W - 1)),
    );
    expect(edge).toBe(true);
    expect(generated().info.fields.ponds).toBeGreaterThanOrEqual(1);
    const decorated = new Set(
      (map.decorations ?? []).map((d) => cellAt(map, d.x, d.y)?.terrain),
    );
    for (const t of TERRAINS) {
      if (t !== "water") expect(decorated.has(t), t).toBe(true);
    }
  });

  it("has every landscape's own sites, on its own ground", () => {
    const map = mapOf(ID);
    const ground = (o: MapObject): string | undefined =>
      cellAt(map, o.x, o.y)?.terrain;
    const lands: Array<[string, readonly string[]]> = [
      ["snow", WINTER_SITES],
      ["volcanic", VOLCANIC_SITES],
      ["frosting", CANDY_SITES],
      ["swamp", SWAMP_SITES],
      ["sand", ["pyramid", "sphinx", "sun-temple", "sunken-tomb"]],
    ];
    for (const [land, types] of lands) {
      for (const type of types) {
        const sites = ofType(map, type);
        expect(sites.length, type).toBeGreaterThanOrEqual(1);
        expect(
          sites.some((o) => ground(o) === land),
          type,
        ).toBe(true);
      }
    }
    expect(ofType(map, "oasis").length).toBeGreaterThanOrEqual(1);
  });

  it("is composed: guarded treasure clusters, clearings, ponds, banks, artifacts and Mystery Bags", () => {
    const { map, info } = generated();
    expect(info.hoards.length).toBeGreaterThanOrEqual(15);
    expect(info.clearings.length).toBeGreaterThanOrEqual(2);
    const W = map.width;
    const starts = startTownsOf(map);
    const own = info.hoards.filter((h) =>
      starts.some((t) => info.zoneOf[h.guard] === info.zoneOf[t.y * W + t.x]),
    );
    expect(own).toHaveLength(starts.length);
    const built = mapOf(ID);
    const count = (test: (o: MapObject) => boolean): number =>
      built.objects.filter(test).length;
    expect(count(isMystery)).toBeGreaterThanOrEqual(4);
    expect(count((o) => o.kind === "artifact")).toBeGreaterThanOrEqual(25);
    expect(count((o) => o.kind === "bank")).toBeGreaterThanOrEqual(25);
    expect(count((o) => o.kind === "monster")).toBeGreaterThanOrEqual(150);
  });

  it("has three neutral towns of the factions the starts are not, the Candy Kingdom's among them", () => {
    const towns = mapOf(ID).objects.filter(
      (o) =>
        o.kind === "town" &&
        o.data["hold"] === false &&
        typeof o.data["start"] !== "number",
    );
    expect(towns.map((t) => [t.data["name"], t.data["faction"]])).toEqual([
      ["Treacle Hollow", "candy"],
      ["Margin's End", "undead"],
      ["Compass Rose", "humans"],
    ]);
    expect(def(ID).factions).toEqual(["humans", "goblins"]);
  });

  it("lets every start reach every object and all open ground", () => {
    const map = mapOf(ID);
    const walk = walkable(map);
    for (const t of startTownsOf(map)) {
      const cost = moveCosts(map, t.x, t.y);
      for (const o of map.objects) {
        expect(Number.isFinite(cost[o.y * map.width + o.x]), o.id).toBe(true);
      }
      for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
          if (!walk(x, y)) continue;
          expect(
            Number.isFinite(cost[y * map.width + x]),
            `pocket at (${x},${y}) from ${t.id}`,
          ).toBe(true);
        }
      }
    }
  });
});
