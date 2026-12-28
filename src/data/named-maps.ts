/**
 * The shipped named maps (bead bzc.18). Each is a generator seed and
 * options plus a short list of reviewed hand edits; the builder is in
 * src/core/map/named.ts. Every edit says why it is there.
 *
 * Victory on every named map is elimination (RULES_V2 5.9): the last player
 * standing wins.
 */
import type {
  MapChart,
  MapSize,
  PlayerCount,
  WaterMode,
} from "../core/map/gen/config.ts";
import type { MapDemo, Obstacle, Terrain } from "../core/map/types.ts";
import type { MapZoneKind } from "./mapObjects.ts";
import type { ObjectTypeId } from "./objectTypes.ts";
import type { FactionId } from "./types.ts";

type XY = readonly [number, number];
type Data = Readonly<Record<string, unknown>>;

/** One hand edit applied after generation, in list order. */
export type MapEdit =
  /** A catalogue object whose entrance is `at` (footprint from the type). */
  | {
      op: "add";
      id: string;
      type: ObjectTypeId;
      at: XY;
      data?: Data;
      note: string;
    }
  /**
   * A neutral stack at `at` guarding the listed object ids. Most are stated
   * by `tier` and `count` and take a creature of the tier when a game is
   * created (bead bzc.184: `count` creatures of the tier's median strength);
   * a thematic guard names its `creature` and keeps it.
   */
  | ({
      op: "guard";
      id: string;
      at: XY;
      count: number;
      value: number;
      guards: readonly string[];
      note: string;
    } & (
      | { creature: string; tier?: undefined }
      | { tier: number; creature?: undefined }
    ))
  /** Removes a generated object, which must stand at `at`. */
  | { op: "remove"; id: string; at: XY; note: string }
  /**
   * Merges data into a generated object, which must stand at `at`. On a
   * neutral stack, `data.tier` states it by tier and count (as "guard").
   */
  | { op: "set"; id: string; at: XY; data: Data; note: string }
  /** Raises or clears obstacles on land cells. */
  | { op: "ground"; cells: readonly XY[]; obstacle: Obstacle; note: string }
  /**
   * Repaints cells on a naval map (bead bzc.161): water (shallow, or deep
   * with `deep`) or land of a terrain, with an obstacle (a reef is
   * `wasteland` with `mountain` in 2x2 blocks). A cell that ends up water
   * or blocked must be free of objects.
   */
  | {
      op: "terrain";
      cells: readonly XY[];
      terrain: Terrain;
      obstacle?: Obstacle;
      deep?: boolean;
      note: string;
    }
  /**
   * A current (NAVAL 2.4, bead bzc.173) over open water, from the first
   * cell to the last, each next to the one before (naval maps).
   */
  | { op: "current"; cells: readonly XY[]; note: string };

/**
 * Bead bzc.249: a guard beside each listed site (id, the guard's cell and
 * the site's description), as the generator guards a site of its value: 9
 * tier-2 creatures over a 1500 prize, toughened for what it holds when the
 * map is built (bead bzc.244).
 */
function siteGuards(
  list: ReadonlyArray<readonly [id: string, at: XY, what: string]>,
): MapEdit[] {
  return list.map(([id, at, what]) => ({
    op: "guard",
    id: `monster-${id}`,
    at,
    tier: 2,
    count: 9,
    value: 1500,
    guards: [id],
    note: `${what}: guarded as the generator guards its like.`,
  }));
}

/** A landscape a named map can ask the generator for (bead bzc.89). */
export type NamedLandscape =
  "volcanic" | "winter" | "desert" | "candy" | "swamp";

/**
 * Generator options of a named map beyond seed, size and players (bead
 * bzc.89). A map without them is generated with no volcanic, winter or
 * desert zones and the generator's own fill, as the first named maps were.
 */
export interface NamedMapGen {
  /**
   * Zones of each landscape the map must have. The generator picks the
   * zones (deep wild zones, never a start, a neutral town or the Hold) from
   * the seed; the map's tests check that every one was placed.
   */
  landscapes?: Readonly<Partial<Record<NamedLandscape, number>>>;
  /** Neutral towns (each in its own middle zone), as the generator's range. */
  neutralTowns?: readonly [number, number];
  /** Visitable objects per 100 open cells, by zone kind (a richer fill). */
  density?: Readonly<Partial<Record<MapZoneKind, number>>>;
  /** Prizes in each guarded pocket (inclusive range). */
  pocketPrizes?: readonly [number, number];
  /** Most guarded pockets in one zone. */
  pocketsPerZone?: number;
  /**
   * The map composition (bead bzc.102, docs/design/MAP_COMPOSITION.md):
   * guarded treasure clusters in nooks (each start its own), treasure
   * clearings and ponds, on the obstacle masses and passes of the first
   * named maps.
   */
  composition?: boolean;
  /**
   * Bead bzc.129: generated on the generator's current defaults (a map
   * authored after the biomes): the map composition with its larger masses
   * and plazas, rare sites first, a way round every building, Mystery Bags
   * and every landscape's own sites (lava, candy and swamp sites too). Only
   * `landscapes`, `neutralTowns`, `middleZones`, `townsBesideStarts`,
   * `secondaryShare` and `density` apply on top; `composition` and the
   * pocket options are ignored.
   */
  current?: boolean;
  /** Middle zones (neutral towns' included), on a `current` map only. */
  middleZones?: number;
  /**
   * A neutral town beside each start first (the generator's
   * `zones.townsBesideStarts`), on a `current` map only.
   */
  townsBesideStarts?: boolean;
  /**
   * Share of each zone in its secondary ground (the generator's
   * `terrain.secondaryShare`), on a `current` map only: lower keeps each
   * landscape in one piece.
   */
  secondaryShare?: readonly [number, number];
  /**
   * The generator's water mode (bead bzc.161, NAVAL 9), on a `current` map
   * only: the map is generated with its seas and its edits may then place
   * sea objects, sea guards and reefs.
   */
  water?: WaterMode;
  /** Main ground of each start zone, in player order (`current` only). */
  startTerrains?: readonly Terrain[];
  /** Main grounds the middle zones draw from (`current` only). */
  middleTerrains?: readonly Terrain[];
  /**
   * Fill weights of the sea fill that differ from the generator's (0 leaves
   * a type out, for the edits to place by hand), `current` maps with water.
   */
  seaWeights?: Readonly<Record<string, number>>;
  /**
   * Bead bzc.173: the edits set this sea's straits and currents by hand, so
   * the generator neither seals straits nor places currents (`current` maps
   * with water).
   */
  seaByHand?: boolean;
  /**
   * Bead bzc.203: `false` keeps the sea fill bare, without the guarded sea
   * clusters, islets and drift a naval map's open water gets (`current`
   * maps with water; they get them unless this says otherwise).
   */
  seaScatter?: boolean;
  /**
   * Bead bzc.242: least days of sailing from every start for the loose
   * drift of the sea scatter (default 2, as its islets and clusters). A
   * start that reaches far more open sea than the others within three
   * days (the fairness bounds count sites there) keeps it further out.
   */
  driftAwayDays?: number;
  /**
   * Bead bzc.196: a drawn layout (gen/chart.ts) instead of random zones:
   * the coast, the isles, each zone's seed and ground and the inland lakes
   * (`current` maps with water). Its zones replace `middleZones`,
   * `neutralTowns`, `landscapes` and the ground options.
   */
  chart?: MapChart;
  /** Sea zones of each sea (inclusive range), `current` maps with water. */
  seaZones?: readonly [number, number];
  /**
   * Bead bzc.289: only the neutral stacks the edits draw stand on the map;
   * the generator's own guards, passes and bottlenecks are left open.
   */
  guardsByHand?: boolean;
}

export interface NamedMapDef {
  id: string;
  name: string;
  /** One paragraph for the setup screen. */
  intro: string;
  size: MapSize;
  players: PlayerCount;
  seed: number;
  /** Generator options (absent on the first two maps). */
  gen?: NamedMapGen;
  /** Recommended faction per player slot (slot 0 is the human). */
  factions: readonly FactionId[];
  /** One line on the recommended setup. */
  setup: string;
  edits: readonly MapEdit[];
  /**
   * A demo map (bead bzc.289): the player is alone on it, with the towns its
   * edits mark `home`, and the game has no end. `players` and `factions` then
   * only say what the generator starts from. No match is played on it, so it
   * is not in {@link MATCH_MAPS}.
   */
  demo?: MapDemo;
}

/**
 * Two players on a 48x48 map (Small+; the medium map before bead bzc.147):
 * north-west jungle against south-east meadows, the Warlord's Hold between them behind tin titans.
 */
const KEEPERS_TOLL: NamedMapDef = {
  id: "keepers-toll",
  name: "The Keepers' Toll",
  intro:
    "Two castaway lords wake on either side of a drowned crater, one in the north-west jungle and one in the south-east meadows. Between them squats the Warlord's Hold, ringed by tin titans still walking the Keepers' old patrols. Inside its walls a keymaster sells the red key that opens the toll gate at Tollbridge, and behind that gate waits the last Keepers' Vault. South of the Hold, in a cleft held by something far worse than tin, lies a Pinch of Sand from the Hourglass with No Bottom. Every valley between is crowded with mines, shrines and strays for hire. Victory: be the last lord standing.",
  size: "SM",
  players: 2,
  seed: 23,
  factions: ["humans", "undead"],
  setup:
    "You as The Realm in the north-west against The Restless (computer) in the south-east; any faction can take either seat.",
  edits: [
    {
      op: "set",
      id: "town-3",
      at: [38, 7],
      data: { faction: "undead", name: "Tollbridge" },
      note: "Name the north-east neutral town after the toll gate beside it; a Restless town, pinned as the generator's seeded pick moved when the Deepforge joined the neutral towns (bzc.135).",
    },
    {
      op: "set",
      id: "town-4",
      at: [12, 36],
      data: { faction: "humans", name: "Low Barrow" },
      note: "Name the south-west neutral town (the generator's Thornbury repeats on other maps); a Realm town, pinned as the generator's seeded pick moved when the Deepforge joined the neutral towns (bzc.135).",
    },
    // The key-and-gate puzzle: the vault's valley has one way in.
    {
      op: "add",
      id: "border-gate-red",
      type: "border-gate",
      at: [41, 6],
      data: { colour: "red" },
      note: "Close the only way into the Keepers' Vault valley with a red gate (the vault and a pylon lie behind it).",
    },
    {
      op: "ground",
      cells: [[41, 5]],
      obstacle: "forest",
      note: "A tree beside the gate, so the gate reads as set in a wall (the vault's sprite leaves its north-west cell looking open).",
    },
    {
      op: "set",
      id: "keymasters-tent-1",
      at: [18, 8],
      data: { colour: "blue" },
      note: "The generator's own key-and-gate pair turns blue, so the only red key is the one at the Hold.",
    },
    {
      op: "set",
      id: "border-gate-1",
      at: [8, 43],
      data: { colour: "blue" },
      note: "Its gate, on a loop west of Low Barrow, turns blue with it.",
    },
    {
      op: "add",
      id: "keymasters-tent-red",
      type: "keymasters-tent",
      at: [16, 22],
      data: { colour: "red" },
      note: "The red key inside the Hold's ring, past the tin titans: 2.9 days from the north-west start, 3.0 from the south-east.",
    },
    {
      op: "add",
      id: "sign-toll",
      type: "sign",
      at: [40, 7],
      data: {
        text: "KEEPERS' VAULT. Toll payable in red keys only. Keys from the keymaster at the Hold. No refunds. - The Management",
      },
      note: "Tell visitors where the red key is.",
    },
    {
      op: "set",
      id: "monster-75",
      at: [25, 16],
      data: { creature: "tin-titan", count: 10 },
      note: "The Hold's northern pass is held by tin titans, as the intro says (32 fire-eaters, 12416, to 10 titans, 11990).",
    },
    {
      op: "set",
      id: "monster-74",
      at: [18, 33],
      data: { creature: "tin-titan", count: 10 },
      note: "So is its southern pass (14 rime walruses, 12152, to 10 titans, 11990).",
    },
    // The Marvel piece in the dead-end cleft south of the Hold.
    {
      op: "remove",
      id: "loose-scroll-9",
      at: [20, 38],
      note: "The scroll at the bottom of the cleft makes way for the Marvel piece.",
    },
    {
      op: "remove",
      id: "monster-54",
      at: [20, 35],
      note: "The stat shrine in the cleft stands in the titans' zone of control: its winders go, and the titans hold it too.",
    },
    {
      op: "add",
      id: "loose-artifact-sand",
      type: "loose-artifact",
      at: [20, 38],
      data: { artifact: "a-pinch-of-sand", value: 6000 },
      note: "A Pinch of Sand in the cleft.",
    },
    {
      op: "set",
      id: "monster-52",
      at: [20, 37],
      data: {
        tier: 6,
        count: 6,
        value: 9000,
        guards: ["loose-artifact-sand", "stat-shrine-8"],
      },
      note: "A strong guard at the bottom of the cleft instead of 11 loan sharks, holding the stat shrine beside it too: tier 6, as every Marvel piece's guard (bead bzc.244; it was 9 tin titans), raised to the Legendary class.",
    },
    {
      op: "add",
      id: "sign-sand",
      type: "sign",
      at: [22, 33],
      data: {
        text: "Down the cleft something far worse than the tin men keeps a Pinch of Sand that fell out of time. It will not give it back politely.",
      },
      note: "Point at the Marvel cleft so the strong guard reads as an invitation.",
    },
    // Fair starts: equal essence-spring guards.
    {
      op: "set",
      id: "monster-5",
      at: [2, 28],
      data: { tier: 3, count: 11 },
      note: "North-west essence spring guard down to 11 tier-3 creatures (strength about 2230).",
    },
    {
      op: "set",
      id: "monster-6",
      at: [22, 41],
      data: { tier: 2, count: 21 },
      note: "South-east essence spring guard 21 tier-2 creatures (2290), level with the north-west.",
    },
    // Fair starts: the south-east reached twice the guarded prizes within
    // two days (stacks of fight value 33276 against 15941), so three
    // Wonders wait behind guards in nooks on the north-west's side, each
    // more than two and a half days from the south-east. Bead bzc.202:
    // Grand Wonders, no Legendary one so near a start (they were the
    // Bellhop's Cap, the Whetstone Pendant and Winter's Pocket Watch).
    {
      op: "add",
      id: "loose-artifact-cap",
      type: "loose-artifact",
      at: [12, 18],
      data: { artifact: "leaky-bucket", value: 4000 },
      note: "The Leaky Bucket in a nook north of the north-west's ore pit, a day out (bead bzc.202: was the Bellhop's Cap, a Legendary Wonder).",
    },
    {
      op: "guard",
      id: "monster-cap",
      at: [12, 17],
      tier: 3,
      count: 22,
      value: 6000,
      guards: ["loose-artifact-cap"],
      note: "Its guard: 22 tier-3 creatures (about 4460).",
    },
    {
      op: "add",
      id: "loose-artifact-pendant",
      type: "loose-artifact",
      at: [5, 21],
      data: { artifact: "pressed-olive-branch", value: 4000 },
      note: "A Pressed Olive Branch in a nook off the west road, a day out (bead bzc.202: was the Whetstone Pendant, a Legendary Wonder).",
    },
    {
      op: "guard",
      id: "monster-pendant",
      at: [4, 21],
      tier: 4,
      count: 11,
      value: 6000,
      guards: ["loose-artifact-pendant"],
      note: "Its guard: 11 tier-4 creatures (about 4260).",
    },
    {
      op: "add",
      id: "loose-artifact-watch",
      type: "loose-artifact",
      at: [1, 26],
      data: { artifact: "tinderbox", value: 5000 },
      note: "A Tinderbox against the west edge above the essence spring, 1.2 days out (bead bzc.202: was Winter's Pocket Watch, a Legendary Wonder).",
    },
    {
      op: "guard",
      id: "monster-watch",
      at: [2, 26],
      tier: 3,
      count: 22,
      value: 6000,
      guards: ["loose-artifact-watch"],
      note: "Its guard: 22 tier-3 creatures (about 4460).",
    },
    // Event tiles and signs near each start, mirrored.
    {
      op: "add",
      id: "event-tile-nw",
      type: "event-tile",
      at: [7, 14],
      data: {
        text: "A crate stamped by a world that sank bobs in a ditch beside the road.",
        prize: { gold: 500, wood: 5 },
        value: 1000,
      },
      note: "A first-week find beside the north-west road, 0.61 days out.",
    },
    {
      op: "add",
      id: "event-tile-se",
      type: "event-tile",
      at: [43, 38],
      data: {
        text: "A crate stamped by a world that sank lies split open in the grass.",
        prize: { gold: 500, wood: 5 },
        value: 1000,
      },
      note: "The same find east of the south-east start, 0.64 days out.",
    },
    {
      op: "add",
      id: "sign-nw",
      type: "sign",
      at: [5, 15],
      data: {
        text: "South: Low Barrow, where the dead keep shop. East: the Hold, and tin men who never sleep.",
      },
      note: "A signpost at the north-west fork.",
    },
    {
      op: "add",
      id: "sign-se",
      type: "sign",
      at: [30, 38],
      data: {
        text: "West: the Hold. North: Tollbridge and the Keepers' Vault, for those with the red key.",
      },
      note: "A signpost on the south-east road.",
    },
    // The contested middle.
    {
      op: "add",
      id: "event-tile-hold",
      type: "event-tile",
      at: [21, 27],
      data: {
        text: "A Keeper sentry, still winding itself after a thousand years, challenges you for the password.",
        prize: { gold: 1500, xp: 1000 },
        guard: [{ creature: "winder", count: 10 }],
        value: 2800,
      },
      note: "A guarded event in the Hold's ring: 10 winders (2050) for 1500 gold and 1000 experience.",
    },
    // Bead bzc.95: no road runs over a site. The builder steps one-cell
    // sites off the roads and bends the roads round the rest; these sites
    // fill the only ways the roads could bend.
    {
      op: "remove",
      id: "curse-lifters-shrine-4",
      at: [12, 42],
      note: "The south-west road bends round the Landfall Wreck through this cell.",
    },
    {
      op: "remove",
      id: "school-shrine-4",
      at: [24, 42],
      note: "The school shrine fills the gap the south road runs through.",
    },
    // Bead bzc.110: no building stands in a way. The builder moves the
    // rest aside; this one has no room to go in the home valley.
    {
      op: "remove",
      id: "oasis-2",
      at: [9, 20],
      note: "The oasis and the ore pit below it are the only way into the nook east of them; the oasis goes, so the nook keeps a way past the pit.",
    },
    // Bead bzc.202: no Legendary artifact within two days of a start. The
    // strange thing near each home was a Marvel piece; now a cursed Wonder,
    // as on a random map.
    {
      op: "set",
      id: "loose-artifact-1",
      at: [7, 27],
      data: { artifact: "iou-pad", value: 4000 },
      note: "The north-west's strange thing: the IOU Pad (was the Upper Bulb, a Legendary Marvel piece, 1.5 days out).",
    },
    {
      op: "set",
      id: "loose-artifact-2",
      at: [41, 35],
      data: { artifact: "iou-pad", value: 4000 },
      note: "The south-east's strange thing: the IOU Pad (was the Upper Bulb, 0.9 days out).",
    },
  ],
};

/**
 * Three players on a medium (72x72) map: the Realm in the southern
 * jungle, the Restless in the north-western meadows, the Horde on the
 * eastern steppe, and the three pieces of the Hourglass with No Bottom round the Hold.
 */
const HOURGLASS_MARCHES: NamedMapDef = {
  id: "hourglass-marches",
  name: "The Hourglass Marches",
  intro:
    "Three castaway courts land on the Marches in the same week: the Realm's knights in the southern jungle, the Restless in the north-western meadows and the Goblin Horde on the eastern steppe. The Hourglass with No Bottom landed with them and broke in three. A seer in the Hold's ring will trade the Upper Bulb for a deed done; a beanstalk giant sits on a Pinch of Sand in the cleft south of the Hold; and the Lower Bulb waits in a Keepers' Vault in the northern hills, behind blue gates whose key the keymaster sells beside the Hold. Assemble the Hourglass and time stops for your army alone. Victory: be the last court standing.",
  size: "M",
  players: 3,
  seed: 92,
  factions: ["humans", "undead", "goblins"],
  setup:
    "You as The Realm in the south, The Restless (computer) in the north-west and The Goblin Horde (computer) in the east; pick any faction and the computer takes the other two.",
  edits: [
    {
      op: "set",
      id: "town-4",
      at: [61, 50],
      data: { faction: "goblins", name: "Bangwhistle" },
      note: "Name the south-eastern goblin town; its faction is pinned, as the generator's seeded pick moved when the Candy Kingdom joined the neutral towns (bzc.117).",
    },
    {
      op: "set",
      id: "town-5",
      at: [11, 62],
      data: { faction: "humans", name: "Lantern Cross" },
      note: "The south-western neutral town becomes a Realm town, so each faction has one neutral town on the map.",
    },
    {
      op: "set",
      id: "town-6",
      at: [26, 21],
      data: { faction: "undead", name: "Sexton's Rest" },
      note: "Name the northern Restless town; its faction is pinned, as the generator's seeded pick moved when the Candy Kingdom joined the neutral towns (bzc.117).",
    },
    // The key-and-gate puzzle: the northern valley has one gate on each side.
    {
      op: "remove",
      id: "learning-stone-26",
      at: [30, 7],
      note: "The learning stone in the valley's east mouth makes way for a gate.",
    },
    {
      op: "add",
      id: "border-gate-blue-east",
      type: "border-gate",
      at: [30, 7],
      data: { colour: "blue" },
      note: "Close the valley's east mouth with a second blue gate: the valley is now entered only through blue gates.",
    },
    {
      op: "remove",
      id: "tollhouse-5",
      at: [28, 3],
      note: "The tollhouse in the valley makes room for the vault (eight on the map).",
    },
    {
      op: "remove",
      id: "stat-shrine-12",
      at: [27, 5],
      note: "So does this stat shrine before the vault's door.",
    },
    {
      op: "remove",
      id: "monster-70",
      at: [27, 4],
      note: "With its winders.",
    },
    {
      op: "remove",
      id: "stat-shrine-13",
      at: [29, 4],
      note: "And the other stat shrine.",
    },
    {
      op: "remove",
      id: "monster-72",
      at: [28, 5],
      note: "With its gumshoes.",
    },
    {
      op: "add",
      id: "keepers-vault-north",
      type: "keepers-vault",
      at: [28, 4],
      data: {
        value: 16000,
        guard: [
          { creature: "groundskeeper", count: 14 },
          { creature: "notary", count: 30 },
          { creature: "rigger", count: 14 },
        ],
        choices: [
          { artifacts: ["the-lower-bulb", "the-albatross"], gold: 5000 },
          {
            artifacts: ["a-pinch-of-sand", "winters-pocket-watch"],
            gold: 5000,
          },
          { artifacts: ["the-upper-bulb", "ball-and-chain"], gold: 5000 },
        ],
      },
      note: "A Keepers' Vault behind the blue gates (guard fight value 9524, 60% of its 16000), the Lower Bulb among its treasures.",
    },
    {
      op: "remove",
      id: "keymasters-tent-2",
      at: [37, 69],
      note: "The generated blue tent sat at the southern start's back door: it moves.",
    },
    {
      op: "add",
      id: "keymasters-tent-blue",
      type: "keymasters-tent",
      at: [39, 43],
      data: { colour: "blue" },
      note: "The blue key beside the Hold, past the titan-sized pass guards: start, tent, gate totals 5.7, 5.6 and 5.8 days.",
    },
    {
      op: "add",
      id: "sign-vault",
      type: "sign",
      at: [32, 8],
      data: {
        text: "KEEPERS' VAULT, NORTH ANNEXE. Blue keys only. The keymaster keeps shop beside the Warlord's Hold.",
      },
      note: "Tell visitors where the blue key is.",
    },
    {
      op: "remove",
      id: "loose-scroll-8",
      at: [31, 2],
      note: "The vault walls this scroll off in the valley's north-east corner: it goes.",
    },
    {
      op: "remove",
      id: "hermit-4",
      at: [30, 3],
      note: "Likewise the hermit beside it.",
    },
    // The Marvel piece in the cleft south of the Hold.
    {
      op: "remove",
      id: "loose-artifact-10",
      at: [34, 50],
      note: "The artifact at the bottom of the cleft south of the Hold makes way for a Marvel piece.",
    },
    {
      op: "add",
      id: "loose-artifact-sand",
      type: "loose-artifact",
      at: [34, 50],
      data: { artifact: "a-pinch-of-sand", value: 6000 },
      note: "A Pinch of Sand in the cleft.",
    },
    {
      op: "set",
      id: "monster-124",
      at: [34, 49],
      data: {
        creature: "beanstalk-giant",
        count: 3,
        value: 9000,
        guards: ["loose-artifact-sand"],
      },
      note: "A strong guard over it: 3 beanstalk giants (fight value 10287) instead of 7 prize pumpkins.",
    },
    {
      op: "add",
      id: "sign-sand",
      type: "sign",
      at: [36, 44],
      data: {
        text: "South, at the bottom of the cleft: a beanstalk giant sits on a Pinch of Sand and will not move for anyone polite.",
      },
      note: "Point at the Marvel cleft.",
    },
    {
      op: "set",
      id: "seer-hut-17",
      at: [32, 32],
      data: { reward: { artifacts: ["the-upper-bulb"] }, value: 6000 },
      note: "The seer in the Hold's ring pays the Upper Bulb.",
    },
    // Fair starts.
    {
      op: "set",
      id: "haunted-mine-3",
      at: [16, 8],
      data: { resource: "gold", value: 12000 },
      note: "The north-west's nearest gold lay 2.06 days out against 1.15 for the east: the haunted sawmill north of Sexton's Rest becomes a haunted gold mine, 1.62 days out.",
    },
    {
      op: "set",
      id: "monster-34",
      at: [15, 7],
      data: { count: 22, value: 12000 },
      note: "Its sextons grow with it, 4 to 22 (fight value 1608 to 8844).",
    },
    {
      op: "remove",
      id: "monster-8",
      at: [18, 30],
      note: "The north-west essence spring's notaries stood over the road to its second sawmill: they move to the spring's other side.",
    },
    {
      op: "guard",
      id: "monster-spring-nw",
      at: [20, 31],
      tier: 2,
      count: 21,
      value: 3500,
      guards: ["mine-essence-2"],
      note: "The same 21 tier-2 guards (2290) on the spring's east side.",
    },
    {
      op: "remove",
      id: "monster-162",
      at: [14, 30],
      note: "The pass guard south of that sawmill held its door in its zone of control: it steps a cell south, still closing the pass.",
    },
    {
      op: "guard",
      id: "monster-pass-nw",
      at: [14, 31],
      tier: 2,
      count: 10,
      value: 1800,
      guards: [],
      note: "The same 10 tier-2 guards (1090).",
    },
    {
      op: "set",
      id: "monster-pass-nw",
      at: [14, 31],
      data: { pass: true },
      note: "It holds the pass, like the stack it replaces.",
    },
    // The east reached far more guarded prizes within two days (stacks of
    // fight value 90540 against 65219 and 56445): thin its guard swarms.
    {
      op: "remove",
      id: "stat-shrine-16",
      at: [63, 8],
      note: "Six guarded sites crowded the 5x5 corner north of the eastern start: this stat shrine goes.",
    },
    {
      op: "remove",
      id: "monster-116",
      at: [62, 9],
      note: "With its guard.",
    },
    {
      op: "remove",
      id: "stat-shrine-21",
      at: [64, 10],
      note: "So does the second stat shrine.",
    },
    {
      op: "remove",
      id: "monster-145",
      at: [65, 10],
      note: "With its guard.",
    },
    {
      op: "remove",
      id: "school-shrine-21",
      at: [61, 9],
      note: "And the school shrine.",
    },
    {
      op: "remove",
      id: "monster-146",
      at: [61, 10],
      note: "With its guard.",
    },
    {
      op: "remove",
      id: "stray-hut-19",
      at: [64, 11],
      note: "And the gumshoe hut (25 stray huts on the map).",
    },
    {
      op: "remove",
      id: "monster-118",
      at: [63, 12],
      note: "With its guard.",
    },
    {
      op: "remove",
      id: "tutors-hut-14",
      at: [49, 31],
      note: "One of two tutor's huts in the valley west of the eastern start goes (19 on the map).",
    },
    {
      op: "remove",
      id: "monster-103",
      at: [50, 30],
      note: "With its guard.",
    },
    {
      op: "remove",
      id: "stray-hut-16",
      at: [57, 36],
      note: "A stray hut south of the eastern start goes.",
    },
    {
      op: "remove",
      id: "monster-107",
      at: [57, 37],
      note: "With its guard.",
    },
    {
      op: "remove",
      id: "school-shrine-13",
      at: [55, 41],
      note: "And the school shrine beside it.",
    },
    {
      op: "remove",
      id: "monster-102",
      at: [56, 40],
      note: "With its guard.",
    },
    // ...and set Wonders behind guards in nooks on the north-west's and
    // the south's side, each more than two and a half days from the others.
    {
      op: "add",
      id: "loose-artifact-cap",
      type: "loose-artifact",
      at: [2, 13],
      data: { artifact: "leaky-bucket", value: 4000 },
      note: "The Leaky Bucket at the end of a dead-end west of the north-western start, a day out (bead bzc.202: was the Bellhop's Cap, a Legendary Wonder, too near a start).",
    },
    {
      op: "guard",
      id: "monster-cap",
      at: [2, 14],
      tier: 3,
      count: 22,
      value: 6000,
      guards: ["loose-artifact-cap"],
      note: "Its guard: 22 tier-3 creatures (about 4460).",
    },
    {
      op: "add",
      id: "loose-artifact-pendant",
      type: "loose-artifact",
      at: [26, 27],
      data: { artifact: "pressed-olive-branch", value: 4000 },
      note: "A Pressed Olive Branch in a nook south-east of Sexton's Rest, 1.5 days from the north-western start (bead bzc.202: was the Whetstone Pendant, a Legendary Wonder).",
    },
    {
      op: "guard",
      id: "monster-pendant",
      at: [27, 26],
      tier: 4,
      count: 11,
      value: 6000,
      guards: ["loose-artifact-pendant"],
      note: "Its guard: 11 tier-4 creatures (about 4260).",
    },
    {
      op: "add",
      id: "loose-artifact-ring",
      type: "loose-artifact",
      at: [23, 15],
      data: { artifact: "bloodstone-ring", value: 5000 },
      note: "A Bloodstone Ring north-east of Sexton's Rest, 1.75 days out.",
    },
    {
      op: "guard",
      id: "monster-ring",
      at: [24, 15],
      tier: 3,
      count: 18,
      value: 5000,
      guards: ["loose-artifact-ring"],
      note: "Its guard: 18 tier-3 creatures (about 3650).",
    },
    {
      op: "add",
      id: "loose-artifact-tinderbox",
      type: "loose-artifact",
      at: [0, 19],
      data: { artifact: "tinderbox", value: 5000 },
      note: "A Tinderbox against the west edge, a day from the north-western start.",
    },
    {
      op: "guard",
      id: "monster-tinderbox",
      at: [1, 19],
      tier: 3,
      count: 18,
      value: 5000,
      guards: ["loose-artifact-tinderbox"],
      note: "Its guard: 18 tier-3 creatures (about 3650).",
    },
    {
      op: "add",
      id: "loose-artifact-vest",
      type: "loose-artifact",
      at: [6, 58],
      data: { artifact: "thornmail-vest", value: 5000 },
      note: "A Thornmail Vest in a nook west of Lantern Cross, 1.7 days from the southern start.",
    },
    {
      op: "guard",
      id: "monster-vest",
      at: [6, 59],
      tier: 3,
      count: 18,
      value: 5000,
      guards: ["loose-artifact-vest"],
      note: "Its guard: 18 tier-3 creatures (about 3650).",
    },
    {
      op: "add",
      id: "loose-artifact-seal",
      type: "loose-artifact",
      at: [35, 69],
      data: { artifact: "notarys-seal", value: 5000 },
      note: "A Notary's Seal at the end of a dead-end south-east of the southern start, a day out.",
    },
    {
      op: "guard",
      id: "monster-seal",
      at: [36, 69],
      tier: 3,
      count: 18,
      value: 5000,
      guards: ["loose-artifact-seal"],
      note: "Its guard: 18 tier-3 creatures (about 3650).",
    },
    // Free loot: the south picked up 5550 within two days, the north-west
    // 7500 and the east 8800.
    {
      op: "add",
      id: "chest-south-a",
      type: "treasure-chest",
      at: [24, 66],
      data: { resource: "gold", amount: 1000, chest: true, xp: 1000 },
      note: "A chest in a nook west of the southern start, 0.6 days out.",
    },
    {
      op: "add",
      id: "chest-south-b",
      type: "treasure-chest",
      at: [39, 59],
      data: { resource: "gold", amount: 1000, chest: true, xp: 1000 },
      note: "A chest beside the eastern road out of the southern start, 0.6 days out.",
    },
    {
      op: "add",
      id: "chest-south-c",
      type: "treasure-chest",
      at: [24, 51],
      data: { resource: "gold", amount: 1000, chest: true, xp: 1000 },
      note: "A chest at the north end of the southern start's land, 0.8 days out.",
    },
    {
      op: "add",
      id: "chest-northwest",
      type: "treasure-chest",
      at: [20, 27],
      data: { resource: "gold", amount: 1000, chest: true, xp: 1000 },
      note: "A chest south-east of the north-western start, 0.7 days out.",
    },
    // A find beside each start's road, the same for all three.
    {
      op: "add",
      id: "event-tile-south",
      type: "event-tile",
      at: [38, 61],
      data: {
        text: "A cart from some ended world lies tipped in the ditch, its mule long gone.",
        prize: { gold: 750, ore: 5 },
        value: 1500,
      },
      note: "First-week find beside the southern road, 0.44 days out.",
    },
    {
      op: "add",
      id: "event-tile-northwest",
      type: "event-tile",
      at: [16, 26],
      data: {
        text: "A cart from some ended world lies tipped in the ditch, its mule long gone.",
        prize: { gold: 750, ore: 5 },
        value: 1500,
      },
      note: "The same find beside the north-western road, 0.43 days out.",
    },
    {
      op: "add",
      id: "event-tile-east",
      type: "event-tile",
      at: [58, 21],
      data: {
        text: "A cart from some ended world lies tipped in the ditch, its mule long gone.",
        prize: { gold: 750, ore: 5 },
        value: 1500,
      },
      note: "The same find west of the eastern start, 0.42 days out.",
    },
    {
      op: "add",
      id: "sign-south",
      type: "sign",
      at: [25, 58],
      data: {
        text: "West: Lantern Cross, where the Realm keeps a lamp lit. North: the Hold, and three pieces of a broken hourglass.",
      },
      note: "A signpost on the southern road.",
    },
    {
      op: "add",
      id: "sign-northwest",
      type: "sign",
      at: [15, 25],
      data: {
        text: "East: Sexton's Rest. South: the red gate; its key hangs in a keymaster's tent out by Bangwhistle.",
      },
      note: "A signpost on the north-western road, pointing at the generated red key puzzle.",
    },
    {
      op: "add",
      id: "sign-east",
      type: "sign",
      at: [68, 24],
      data: {
        text: "South: Bangwhistle, loudest town on the Marches. West: the Hold, whose gates are never left unwatched.",
      },
      note: "A signpost on the eastern road.",
    },
    // The contested middle.
    {
      op: "add",
      id: "event-tile-sentry",
      type: "event-tile",
      at: [39, 38],
      data: {
        text: "A Keeper sentry, still winding itself after a thousand years, challenges you for the password.",
        prize: { gold: 2000, xp: 1500 },
        guard: [{ creature: "winder", count: 14 }],
        value: 3950,
      },
      note: "A guarded event beside the Hold: 14 winders (2870) for 2000 gold and 1500 experience.",
    },
    {
      op: "ground",
      cells: [[21, 24]],
      obstacle: "forest",
      note: "A tree down across the north-western road to the Hold, so the north-west start steps off the road on its way there.",
    },
    {
      op: "add",
      id: "sign-fallen-tree",
      type: "sign",
      at: [22, 23],
      data: {
        text: "ROAD CLOSED by order of nobody. The tree fell in a storm from another world. Mind the wasteland.",
      },
      note: "Explain the tree on the road.",
    },
    // Bead bzc.95: no road runs over a site. The builder steps one-cell
    // sites off the roads and bends the roads round the rest; these sites
    // fill the only way the road could bend.
    {
      op: "remove",
      id: "learning-stone-27",
      at: [54, 62],
      note: "The south-eastern road bends round the Quiet Yard through this cell...",
    },
    {
      op: "remove",
      id: "learning-stone-13",
      at: [55, 63],
      note: "...and this one.",
    },
    // Bead bzc.249: every guard has a floor (bzc.244), so the first fights
    // follow the number of guards within two days: the southern start
    // had 48 of them against 38 and 38. Shrines, wells and stones by the
    // other two get a guard of their own.
    ...siteGuards([
      [
        "stat-shrine-6",
        [1, 16],
        "A stat shrine west of the north-western start",
      ],
      ["stat-shrine-4", [3, 3], "Another in the north-west corner"],
      ["school-shrine-2", [9, 4], "A school shrine on the northern steppe"],
      ["school-shrine-7", [12, 36], "A school shrine in the badlands"],
      ["mana-well-10", [21, 10], "A mana well on the northern steppe"],
      ["learning-stone-21", [23, 13], "A learning stone in the wastes"],
      ["learning-stone-20", [23, 18], "Another, further south"],
      [
        "school-shrine-3",
        [55, 21],
        "A school shrine west of the north-eastern start",
      ],
      ["learning-stone-18", [52, 30], "A learning stone on the steppe"],
      ["mana-well-9", [53, 32], "A mana well beside it"],
      [
        "learning-stone-23",
        [52, 12],
        "A learning stone in the northern meadow",
      ],
      ["stray-hut-3", [68, 11], "A stray hut in the northern meadow"],
      ["seer-hut-11", [49, 19], "A seer's hut in the western badlands"],
      ["observatory-8", [60, 45], "An observatory in the southern meadow"],
    ]),
  ],
};

/**
 * The showcase (bead bzc.89): three players on a medium (72x72) map that
 * uses every landscape. The Realm starts in the south-eastern jungle, the Restless in
 * the western meadows, the Horde on the northern steppe; the generator is
 * asked for one volcanic, one winter and one desert zone (seed 4354 puts
 * the snow in the north-west, the lava in the south-west and the desert
 * round an oasis lake south of the Hold) and three neutral towns, with a
 * denser fill. Three players, not four: one start per faction, and the
 * generator's fourth start would sit on slow wasteland.
 *
 * Bead bzc.102: generated with the map composition (guarded treasure
 * clusters in nooks, two days and more from every start but each start's
 * own, treasure clearings and ponds) on the obstacle masses and passes it
 * was drawn on, and its edits re-authored on that base: the Glove's
 * pieces, the banks, Wonders and fair starts.
 */
const NINEFOLD_LANDFALL: NamedMapDef = {
  id: "ninefold-landfall",
  name: "The Ninefold Landfall",
  intro:
    "Nine worlds sank on the same night and landed here together, stitched into one patchwork shore: meadow, jungle and steppe, red badlands and grey waste, a frozen north, a field of lava, a desert round an oasis lake, and the sea. Three courts wake among them: the Realm in the south-eastern jungle, the Restless in the western meadows and the Goblin Horde on the northern steppe. One drowned world buried its giant with the Second Left Glove, and the landing tore it in three: the Thumb lies with a king in the Pyramid beside the oasis, the Lining in the Frost Giant's Barrow under the northern snow, and the Odd Cufflink under four tyrant lizards at the bottom of the lava fields. Between them wait the Sphinx and her riddles, the Sun Temple, the Aurora Spire, the walruses' rookery and more treasure than any one world ever held. Victory: be the last court standing.",
  size: "M",
  players: 3,
  seed: 4354,
  gen: {
    landscapes: { volcanic: 1, winter: 1, desert: 1 },
    neutralTowns: [3, 3],
    density: { start: 30, middle: 27, town: 28, hold: 30 },
    composition: true,
  },
  factions: ["humans", "undead", "goblins"],
  setup:
    "You as The Realm in the south-east, The Restless (computer) in the west and The Goblin Horde (computer) in the north; pick any faction and the computer takes the other two.",
  edits: [
    // Names.
    {
      op: "set",
      id: "town-4",
      at: [28, 51],
      data: { faction: "goblins", name: "Cinderford" },
      note: "Name the south-western neutral town, between the lava fields and the desert; a Horde town. Each faction has one neutral town, never the faction of the start nearest it.",
    },
    {
      op: "set",
      id: "town-5",
      at: [63, 37],
      data: { faction: "undead", name: "Greyfold" },
      note: "Name the eastern neutral town in the grey wasteland; a Restless town.",
    },
    {
      op: "set",
      id: "town-6",
      at: [64, 11],
      data: { faction: "humans", name: "Redcairn" },
      note: "Name the north-eastern neutral town in the red badlands; a Realm town.",
    },
    // The Second Left Glove, one piece in each of the three wild lands.
    {
      op: "set",
      id: "pyramid-1",
      at: [39, 50],
      data: {
        value: 21000,
        guard: [
          { creature: "late-king", count: 2 },
          { creature: "vampire", count: 5 },
          { creature: "banshee", count: 16 },
          { creature: "ghoul", count: 20 },
        ],
        prize: {
          artifacts: ["the-gloves-thumb", "bloodstone-ring"],
          spell: "whiteout",
          gold: 5000,
          essence: 5,
        },
      },
      note: "The Pyramid beside the oasis keeps the Glove's Thumb with its Bloodstone Ring and great spell; two Late Kings join its dead (guard fight value 13354, 64% of 21000).",
    },
    {
      op: "set",
      id: "frost-giants-barrow-1",
      at: [9, 16],
      data: {
        size: "large",
        value: 15000,
        guard: [{ creature: "rime-walrus", count: 8 }],
        prize: {
          artifacts: ["the-gloves-lining", "sensible-shoes"],
          gold: 5000,
          ore: 15,
        },
      },
      note: "The Frost Giant's Barrow in the frozen north becomes a large bank holding the Glove's Lining: 8 rime walruses (8488, 57% of 15000) instead of 2.",
    },
    {
      op: "add",
      id: "loose-artifact-cufflink",
      type: "loose-artifact",
      at: [7, 71],
      data: { artifact: "the-odd-cufflink", value: 6000 },
      note: "The Odd Cufflink at the bottom of the lava fields, against the south edge.",
    },
    {
      op: "guard",
      id: "monster-cufflink",
      at: [7, 70],
      creature: "t-rex",
      count: 3,
      value: 10000,
      guards: ["loose-artifact-cufflink"],
      note: "Three tyrant lizards bask on the warm rock over it (fight value 11640): the lava's dragon.",
    },
    // More banks: one more in each wild land, a second in the snow, and
    // two in the east.
    {
      op: "add",
      id: "sunken-tomb-oasis",
      type: "sunken-tomb",
      at: [42, 68],
      data: {
        size: "medium",
        value: 6500,
        guard: [
          { creature: "ghoul", count: 18 },
          { creature: "banshee", count: 10 },
        ],
        prize: { gold: 2500, artifacts: ["lucky-penny"], essence: 2 },
      },
      note: "A second Sunken Tomb half buried at the desert's southern edge: 18 ghouls and 10 banshees (3926, 60% of 6500).",
    },
    {
      op: "add",
      id: "frost-giants-barrow-north",
      type: "frost-giants-barrow",
      at: [16, 10],
      data: {
        size: "medium",
        value: 6500,
        guard: [{ creature: "rime-walrus", count: 4 }],
        prize: { artifacts: ["fob-chain"], gold: 3000, ore: 10 },
      },
      note: "The giant's brother lies in a smaller barrow east of him: 4 rime walruses (4244, 65% of 6500).",
    },
    {
      op: "add",
      id: "landfall-wreck-lava",
      type: "landfall-wreck",
      at: [5, 69],
      data: {
        size: "large",
        value: 15000,
        guard: [{ creature: "fire-eater", count: 23 }],
        prize: {
          joiners: [{ creature: "fire-eater", count: 8 }],
          artifacts: ["cider-flask"],
          gold: 3000,
        },
      },
      note: "A ship that landed on the lava beside the lizards, still burning, crewed by 23 fire-eaters (8924, 59% of 15000); eight of them join the victor.",
    },
    {
      op: "add",
      id: "quiet-yard-east",
      type: "quiet-yard",
      at: [38, 59],
      data: {
        size: "medium",
        value: 6500,
        guard: [{ creature: "sexton", count: 10 }],
        prize: { essence: 8, gold: 2500 },
      },
      note: "A quiet yard on a badlands rise west of the oasis, between the south-eastern and western starts (2.5 and 2.7 days): 10 sextons (4020, 62% of 6500).",
    },
    {
      op: "add",
      id: "overgrown-greenhouse-east",
      type: "overgrown-greenhouse",
      at: [65, 35],
      data: {
        size: "medium",
        value: 6500,
        guard: [{ creature: "groundskeeper", count: 17 }],
        prize: { wood: 20, essence: 5, gold: 2000 },
      },
      note: "An overgrown greenhouse in the meadow by Greyfold: 17 groundskeepers (3876, 60% of 6500).",
    },
    // Bead bzc.102: the clearings take the pockets that held banks, so five
    // more banks out in the wilds (the first Sealed Registry and
    // Thunderstruck Pylon Yard on this map among them), and four mines.
    {
      op: "add",
      id: "sealed-registry-hold",
      type: "sealed-registry",
      at: [36, 34],
      data: {
        size: "medium",
        value: 6500,
        guard: [{ creature: "notary", count: 38 }],
        prize: { gold: 2500, essence: 4, xp: 1500 },
      },
      note: "A registry sealed in the badlands west of the Warlord's Hold (1.9 days from the northern start, 3.1 from the south-eastern): 38 notaries (4066, 63% of 6500).",
    },
    {
      op: "add",
      id: "thunderstruck-pylon-yard-north",
      type: "thunderstruck-pylon-yard",
      at: [63, 3],
      data: {
        size: "medium",
        value: 6500,
        guard: [{ creature: "rigger", count: 18 }],
        prize: { ore: 10, gold: 2500 },
      },
      note: "A pylon yard struck in the red badlands north of Redcairn (2.2 days from the northern start): 18 riggers (4014, 62% of 6500).",
    },
    {
      op: "add",
      id: "landfall-wreck-ash",
      type: "landfall-wreck",
      at: [12, 63],
      data: {
        size: "medium",
        value: 6500,
        guard: [{ creature: "fire-eater", count: 10 }],
        prize: {
          joiners: [{ creature: "fire-eater", count: 4 }],
          gold: 2500,
        },
      },
      note: "A second ship on the lava, its crew still aboard: 10 fire-eaters (3880, 60% of 6500); four of them join the victor.",
    },
    {
      op: "add",
      id: "stopped-belfry-ridge",
      type: "stopped-belfry",
      at: [29, 28],
      data: {
        size: "medium",
        value: 6500,
        guard: [{ creature: "winder", count: 20 }],
        prize: { xp: 3000, gold: 2500 },
      },
      note: "A belfry at the end of a badlands bay south of the pond (2.2 days from the northern start, 3.1 from the western): 20 winders (4100, 63% of 6500).",
    },
    {
      op: "add",
      id: "quiet-yard-hold",
      type: "quiet-yard",
      at: [41, 44],
      data: {
        size: "medium",
        value: 6500,
        guard: [{ creature: "sexton", count: 10 }],
        prize: { essence: 8, gold: 2500 },
      },
      note: "A quiet yard below the Warlord's Hold: 10 sextons (4020, 62% of 6500).",
    },
    {
      op: "add",
      id: "overgrown-greenhouse-redcairn",
      type: "overgrown-greenhouse",
      at: [65, 14],
      data: {
        size: "medium",
        value: 6500,
        guard: [{ creature: "groundskeeper", count: 17 }],
        prize: { wood: 20, essence: 5, gold: 2000 },
      },
      note: "A greenhouse gone wild in the meadow south of Redcairn (1.6 days from the northern start): 17 groundskeepers (3876, 60% of 6500).",
    },
    {
      op: "add",
      id: "mine-ore-redcairn",
      type: "ore-pit",
      at: [69, 7],
      data: { resource: "ore" },
      note: "An ore pit in the red badlands east of Redcairn.",
    },
    {
      op: "add",
      id: "mine-essence-hold",
      type: "essence-spring",
      at: [40, 41],
      data: { resource: "essence" },
      note: "An essence spring in the grey waste below the Hold.",
    },
    {
      op: "add",
      id: "mine-ore-lava",
      type: "ore-pit",
      at: [12, 66],
      data: { resource: "ore" },
      note: "An ore pit in the lava fields beside the wreck.",
    },
    {
      op: "add",
      id: "mine-wood-lava",
      type: "sawmill",
      at: [10, 67],
      data: { resource: "wood" },
      note: "A sawmill on the last wood at the lava's edge.",
    },
    // Bead bzc.125: the hellish sites of the lava fields (the generator
    // leaves them to the named maps' edits).
    {
      op: "remove",
      id: "learning-stone-1",
      at: [8, 64],
      note: "Two learning stones make room for the Infernal Forge in the crowded lava fields...",
    },
    {
      op: "remove",
      id: "learning-stone-30",
      at: [7, 65],
      note: "...this is the second.",
    },
    {
      op: "add",
      id: "infernal-forge-lava",
      type: "infernal-forge",
      at: [6, 65],
      data: { wonder: "tinderbox", value: 2500 },
      note: "An Infernal Forge in the western nook of the lava fields, beside the pit: any Trinket and 1000 gold and 2 essence become a Tinderbox.",
    },
    {
      op: "add",
      id: "brimstone-pit-lava",
      type: "brimstone-pit",
      at: [3, 65],
      data: {
        size: "medium",
        value: 6500,
        guard: [
          { creature: "fire-eater", count: 8 },
          { creature: "gremlin", count: 21 },
        ],
        prize: { artifacts: ["knuckle-dusters"], essence: 5, gold: 2000 },
      },
      note: "A Brimstone Pit in the western nook of the lava fields: 8 fire-eaters and 21 gremlins (4091, 63% of 6500) over 5 essence, 2000 gold and the Knuckle-Dusters.",
    },
    {
      op: "add",
      id: "shrine-of-embers-lava",
      type: "shrine-of-embers",
      at: [12, 61],
      data: { value: 600 },
      note: "A Shrine of Embers in the lava's northern cleft, above the burning wreck.",
    },
    {
      op: "add",
      id: "chest-west",
      type: "treasure-chest",
      at: [5, 39],
      data: { resource: "gold", amount: 1000, chest: true, xp: 1000 },
      note: "A chest in a meadow nook west of the western start, 0.9 days out.",
    },
    // A find beside each start's road, the same for all three.
    {
      op: "add",
      id: "event-tile-southeast",
      type: "event-tile",
      at: [60, 62],
      data: {
        text: "Nine worlds fell here in one night. A crate from one of them lies split open beside the road.",
        prize: { gold: 750, wood: 5 },
        value: 1250,
      },
      note: "First-week find beside the south-eastern road.",
    },
    {
      op: "add",
      id: "event-tile-west",
      type: "event-tile",
      at: [17, 42],
      data: {
        text: "Nine worlds fell here in one night. A crate from one of them lies split open beside the road.",
        prize: { gold: 750, wood: 5 },
        value: 1250,
      },
      note: "The same find beside the western road.",
    },
    {
      op: "add",
      id: "event-tile-north",
      type: "event-tile",
      at: [37, 13],
      data: {
        text: "Nine worlds fell here in one night. A crate from one of them lies split open beside the road.",
        prize: { gold: 750, wood: 5 },
        value: 1250,
      },
      note: "The same find beside the northern road.",
    },
    {
      op: "add",
      id: "sign-southeast",
      type: "sign",
      at: [65, 58],
      data: {
        text: "West: the oasis, the Sphinx and the Pyramid, where the dead keep a thumb that is not theirs. North: Greyfold.",
      },
      note: "A signpost on the south-eastern road.",
    },
    {
      op: "add",
      id: "sign-west",
      type: "sign",
      at: [11, 42],
      data: {
        text: "South: the lava fields, and something large that likes the heat. North: the snow, and a giant's barrow.",
      },
      note: "A signpost on the western road.",
    },
    {
      op: "add",
      id: "sign-north",
      type: "sign",
      at: [42, 14],
      data: {
        text: "West: the frozen north and the Frost Giant's Barrow. South: the Warlord's Hold, and past it the desert.",
      },
      note: "A signpost on the northern road.",
    },
    {
      op: "add",
      id: "sign-sphinx",
      type: "sign",
      at: [36, 56],
      data: {
        text: "The Sphinx asks one riddle of every traveller. A wrong answer costs the day; a right one, she says, costs her nothing.",
      },
      note: "A sign on the desert road past the Sphinx.",
    },
    {
      op: "add",
      id: "sign-lava",
      type: "sign",
      at: [18, 61],
      data: {
        text: "HOT GROUND. The lizards at the bottom of the fields sit on a cufflink and will not be moved by anything polite.",
      },
      note: "Point at the lava's guarded Marvel piece.",
    },
    {
      op: "add",
      id: "sign-frost",
      type: "sign",
      at: [17, 12],
      data: {
        text: "West, under the snow: the Frost Giant's Barrow. The giant took a glove lining to his grave; his walruses kept it.",
      },
      note: "Point at the Barrow's Marvel piece.",
    },
    // The contested middle.
    {
      op: "add",
      id: "event-tile-hold",
      type: "event-tile",
      at: [44, 41],
      data: {
        text: "A herald of nine crowns, none of them real, demands that you kneel to all of them at once.",
        prize: { gold: 2000, xp: 1500 },
        guard: [{ creature: "winder", count: 14 }],
        value: 3950,
      },
      note: "A guarded event below the Hold: 14 winders (2870) for 2000 gold and 1500 experience.",
    },
    // Fair starts (bead bzc.102): gold for the west.
    {
      op: "set",
      id: "mine-wood-5",
      at: [3, 35],
      data: { resource: "gold", type: "gold-mine", value: 6000 },
      note: "The west's nearest gold lay 2.2 days out against 0.8 and 1.6: its second sawmill, north-west of the start, becomes a gold mine (its first sawmill is 0.5 days out).",
    },
    {
      op: "guard",
      id: "monster-gold-west",
      at: [4, 34],
      tier: 4,
      count: 11,
      value: 6000,
      guards: ["mine-wood-5"],
      note: "11 tier-4 creatures (about 4260) hold the new gold mine; with the ore pit's guard they shut every way to it.",
    },
    {
      op: "set",
      id: "mine-wood-8",
      at: [49, 10],
      data: { resource: "gold", type: "gold-mine", value: 6000 },
      note: "And the north's nearest gold lay 1.6 days out: its second sawmill, east of the start, becomes a gold mine, 1.1 days out (its first sawmill is 0.5 days out).",
    },
    {
      op: "set",
      id: "monster-49",
      at: [49, 11],
      data: { tier: 4, count: 11, value: 6000 },
      note: "Its guard grows with it to 11 tier-4 creatures (1044 to about 4260).",
    },
    // Fair starts (bead bzc.102): the northern start, between the snow
    // and the Hold, reached about twice the fights of the others within
    // two days (98900 fight value against 46300 and 60000); eight guarded
    // sites round it go, and the other starts get Wonders behind guards.
    {
      op: "remove",
      id: "fallen-adventurer-3",
      at: [30, 11],
      note: "A fallen adventurer north-west of the northern start goes.",
    },
    {
      op: "remove",
      id: "monster-103",
      at: [29, 12],
      note: "With its guard.",
    },
    {
      op: "remove",
      id: "caretaker-lodge-2",
      at: [27, 13],
      note: "A caretaker's lodge beside it goes.",
    },
    {
      op: "remove",
      id: "monster-47",
      at: [27, 14],
      note: "With its guard.",
    },
    {
      op: "remove",
      id: "arena-1",
      at: [26, 9],
      note: "An arena west of them goes.",
    },
    {
      op: "remove",
      id: "monster-41",
      at: [25, 9],
      note: "With its guard.",
    },
    {
      op: "remove",
      id: "sealed-box-2",
      at: [28, 8],
      note: "A sealed box beside the arena goes.",
    },
    {
      op: "remove",
      id: "monster-84",
      at: [28, 7],
      note: "With its guard.",
    },
    {
      op: "remove",
      id: "loose-artifact-21",
      at: [29, 2],
      note: "An artifact on the northern edge goes.",
    },
    {
      op: "remove",
      id: "monster-58",
      at: [28, 3],
      note: "With its guard.",
    },
    {
      op: "remove",
      id: "stray-hut-10",
      at: [25, 20],
      note: "A stray hut by the pond goes.",
    },
    {
      op: "remove",
      id: "monster-109",
      at: [26, 19],
      note: "With its guard.",
    },
    {
      op: "remove",
      id: "fallen-adventurer-5",
      at: [52, 24],
      note: "A fallen adventurer south-east of the northern start goes.",
    },
    {
      op: "remove",
      id: "monster-122",
      at: [52, 23],
      note: "With its guard.",
    },
    {
      op: "remove",
      id: "tree-of-knowledge-4",
      at: [61, 21],
      note: "A tree of knowledge east of it goes.",
    },
    {
      op: "remove",
      id: "monster-124",
      at: [60, 20],
      note: "With its guard.",
    },
    {
      op: "add",
      id: "loose-artifact-can",
      type: "loose-artifact",
      at: [65, 41],
      data: { artifact: "watering-can", value: 6000 },
      note: "A Watering Can in the meadow on the way north to Greyfold, 1.5 days from the south-eastern start.",
    },
    {
      op: "guard",
      id: "monster-can",
      at: [65, 40],
      tier: 3,
      count: 22,
      value: 6000,
      guards: ["loose-artifact-can"],
      note: "Its guard: 22 tier-3 creatures (about 4460).",
    },
    {
      op: "add",
      id: "loose-artifact-umbrella",
      type: "loose-artifact",
      at: [48, 62],
      data: { artifact: "umbrella-of-state", value: 6000 },
      note: "An Umbrella of State in a sandy nook west of the south-eastern start, 1.3 days out.",
    },
    {
      op: "guard",
      id: "monster-umbrella",
      at: [47, 62],
      tier: 4,
      count: 11,
      value: 6000,
      guards: ["loose-artifact-umbrella"],
      note: "Its guard: 11 tier-4 creatures (about 4260).",
    },
    {
      op: "add",
      id: "loose-artifact-apron",
      type: "loose-artifact",
      at: [69, 68],
      data: { artifact: "gardeners-apron", value: 6000 },
      note: "A Gardener's Apron in a jungle nook south-east of the south-eastern start, 0.9 days out.",
    },
    {
      op: "guard",
      id: "monster-apron",
      at: [69, 69],
      tier: 3,
      count: 22,
      value: 6000,
      guards: ["loose-artifact-apron"],
      note: "Its guard: 22 tier-3 creatures (about 4460).",
    },
    {
      op: "add",
      id: "loose-artifact-shears",
      type: "loose-artifact",
      at: [68, 55],
      data: { artifact: "hedge-clipper-shears", value: 6000 },
      note: "Hedge-Clipper Shears in the jungle strip along the east edge, 1.0 days from the south-eastern start.",
    },
    {
      op: "guard",
      id: "monster-shears",
      at: [69, 55],
      tier: 3,
      count: 22,
      value: 6000,
      guards: ["loose-artifact-shears"],
      note: "Its guard: 22 tier-3 creatures (about 4460).",
    },
    {
      op: "add",
      id: "loose-artifact-branch",
      type: "loose-artifact",
      at: [60, 40],
      data: { artifact: "pressed-olive-branch", value: 6000 },
      note: "A Pressed Olive Branch in a nook on the way north from the south-eastern start to Greyfold, 1.5 days out.",
    },
    {
      op: "guard",
      id: "monster-branch",
      at: [61, 39],
      tier: 2,
      count: 41,
      value: 6000,
      guards: ["loose-artifact-branch"],
      note: "Its guard: 41 tier-2 creatures (about 4470).",
    },
    {
      op: "add",
      id: "loose-artifact-slippers",
      type: "loose-artifact",
      at: [0, 38],
      data: { artifact: "felt-slippers-of-the-night-shift", value: 6000 },
      note: "Felt Slippers of the Night Shift in a nook on the west edge by the western start, 1.1 days out.",
    },
    {
      op: "guard",
      id: "monster-slippers",
      at: [0, 39],
      tier: 3,
      count: 22,
      value: 6000,
      guards: ["loose-artifact-slippers"],
      note: "Its guard: 22 tier-3 creatures (about 4460).",
    },
    {
      op: "add",
      id: "loose-artifact-greatcoat",
      type: "loose-artifact",
      at: [15, 58],
      data: { artifact: "bailiffs-greatcoat", value: 6000 },
      note: "A Bailiff's Greatcoat in a nook at the lava's edge south of the western start, 1.2 days out.",
    },
    {
      op: "guard",
      id: "monster-greatcoat",
      at: [15, 57],
      tier: 4,
      count: 11,
      value: 6000,
      guards: ["loose-artifact-greatcoat"],
      note: "Its guard: 11 tier-4 creatures (about 4260).",
    },
    {
      op: "add",
      id: "chest-southeast",
      type: "treasure-chest",
      at: [68, 57],
      data: { resource: "gold", amount: 1000, chest: true, xp: 1000 },
      note: "Free loot: a chest north-east of the south-eastern start, 0.9 days out (its Wonders' guards closed some off: it had 5000 to pick up within two days against 7100 and 7700).",
    },
    {
      op: "add",
      id: "pickup-essence-southeast",
      type: "resource-pile",
      at: [65, 66],
      data: { resource: "essence", amount: 3 },
      note: "And three essence south of the start, 0.6 days out.",
    },
    // Bead bzc.102: a pond fills the clearing west of the snow where the
    // way from the western start ran north; a gap in the wood beside it
    // keeps that way.
    {
      op: "ground",
      cells: [[22, 21]],
      obstacle: "none",
      note: "A gap in the wood north of the pond, so the western start's way north still runs past it (6 days round the map without it, 4 with).",
    },
    // Bead bzc.95: no road runs over a site. The builder steps one-cell
    // sites off the roads and bends the roads round the rest; this wood
    // fills the only way the road could bend.
    {
      op: "ground",
      cells: [[12, 44]],
      obstacle: "none",
      note: "A clearing beside the western ore pit, so the road bends round its door (still in its notaries' zone of control).",
    },
    // Bead bzc.249: every guard has a floor (bzc.244), so the first fights
    // follow the number of guards within two days: the Horde on the
    // northern steppe had 53 of them, its stat shrines, school shrines and
    // scholars guarded, against 32 by the Realm and 38 by the Restless. The
    // same kinds of site by those two get a guard of their own.
    ...siteGuards([
      ["stat-shrine-1", [64, 50], "A stat shrine north of the Realm"],
      ["scholar-1", [61, 51], "A scholar north of the Realm"],
      ["learning-stone-4", [59, 50], "A learning stone beside him"],
      ["scholar-5", [71, 54], "A scholar east of the Realm"],
      ["school-shrine-3", [69, 64], "A school shrine south-east of the Realm"],
      ["school-shrine-2", [68, 66], "Another beside it"],
      ["scholar-2", [67, 49], "A scholar in the Realm's northern jungle"],
      ["learning-stone-2", [69, 46], "A learning stone beyond him"],
      ["learning-stone-18", [60, 38], "A learning stone in the wastes"],
      ["mana-well-8", [61, 43], "A mana well in the wastes"],
      ["hermit-8", [66, 41], "A hermit in the wastes"],
      ["stray-hut-1", [55, 53], "A stray hut north-west of the Realm"],
      ["stat-shrine-4", [17, 47], "A stat shrine south of the Restless"],
      ["scholar-11", [3, 46], "A scholar west of the Restless"],
      ["school-shrine-31", [13, 29], "A school shrine in the badlands"],
      ["mana-well-10", [16, 27], "A mana well in the badlands"],
      [
        "stray-hut-13",
        [18, 59],
        "A stray hut in the wastes south of the Restless",
      ],
    ]),
  ],
};

/**
 * Bead bzc.129, the user: "add another map to showcase all the terrain
 * types". Two players on a medium (72x72) map generated on today's
 * generator, every ground in a region of its own.
 */
const CARTOGRAPHERS_FOLLY: NamedMapDef = {
  id: "cartographers-folly",
  name: "The Cartographer's Folly",
  intro:
    "The Royal Cartographer was told to draw every land of the world on one sheet. Short of vellum and of time, he drew them all side by side, and the world, not daring to contradict a royal map, moved to match. The Realm wakes in the north-eastern jungle and the Goblin Horde in the south-western meadows, with every land between them: steppe and red badlands, the grey waste, a frozen west, a desert round twin oasis lakes, a field of lava, the Candy Kingdom's sugar meadow on the northern shore, a swamp in the south, and the sea. Each land keeps its own wonders: the Pyramid and the Sphinx, the Frost Giant's Barrow and the Aurora Spire, the Infernal Forge and the Brimstone Pit, the Gingerbread Cottage and the Sugar Fountain, the Drowned Temple and the Witch's Hut. Three neutral towns of the Restless, the Realm and the Candy Kingdom wait to be taken, and the Warlord's Hold sits where the ink was spilled. Victory: be the last court standing.",
  size: "M",
  players: 2,
  seed: 2853,
  gen: {
    current: true,
    landscapes: { volcanic: 1, winter: 1, desert: 1, candy: 1, swamp: 1 },
    neutralTowns: [3, 3],
    middleZones: 13,
    townsBesideStarts: true,
    secondaryShare: [0.14, 0.2],
  },
  factions: ["humans", "goblins"],
  setup:
    "You as The Realm in the north-east, The Goblin Horde (computer) in the south-west; pick any faction and the computer takes the other.",
  edits: [
    // Names: one neutral town of each faction the starts are not.
    {
      op: "set",
      id: "town-3",
      at: [8, 15],
      data: { faction: "candy", name: "Treacle Hollow" },
      note: "Name the north-western neutral town, past the snow and below the sugar meadow; a Candy Kingdom town.",
    },
    {
      op: "set",
      id: "town-4",
      at: [57, 24],
      data: { faction: "undead", name: "Margin's End" },
      note: "Name the neutral town beside the Realm's start, between the jungle and the desert; a Restless town (never the faction of the start beside it).",
    },
    {
      op: "set",
      id: "town-5",
      at: [21, 38],
      data: { faction: "humans", name: "Compass Rose" },
      note: "Name the neutral town beside the Horde's start, under the snow; a Realm town.",
    },
    // The sugar meadow's open middle: a guarded bag.
    {
      op: "add",
      id: "mystery-bag-candy",
      type: "mystery-bag",
      at: [22, 7],
      data: { grade: "wonder", value: 5000 },
      note: "A Mystery Bag holding a Wonder in the open middle of the sugar meadow, which the generator left bare.",
    },
    {
      op: "guard",
      id: "monster-candy-bag",
      at: [22, 8],
      creature: "gummy-bear",
      count: 4,
      value: 5000,
      guards: ["mystery-bag-candy"],
      note: "Four gummy bears sit on it (fight value 3268, 65% of 5000): the Candy Kingdom's own guard.",
    },
    // A find beside each start's road, the same for both.
    {
      op: "add",
      id: "event-tile-northeast",
      type: "event-tile",
      at: [57, 12],
      data: {
        text: "A page torn from the Cartographer's atlas lies by the road, pinned under a purse. On it every land in the world is drawn side by side.",
        prize: { gold: 750, wood: 5 },
        value: 1250,
      },
      note: "First-week find beside the north-eastern road, 0.3 days out.",
    },
    {
      op: "add",
      id: "event-tile-southwest",
      type: "event-tile",
      at: [12, 52],
      data: {
        text: "A page torn from the Cartographer's atlas lies by the road, pinned under a purse. On it every land in the world is drawn side by side.",
        prize: { gold: 750, wood: 5 },
        value: 1250,
      },
      note: "The same find beside the south-western road, 0.3 days out.",
    },
    // The contested middle.
    {
      op: "add",
      id: "event-tile-hold",
      type: "event-tile",
      at: [34, 37],
      data: {
        text: "The Cartographer's last surveyor still measures the Warlord's Hold and will not be interrupted. His clockwork chainmen see to that.",
        prize: { gold: 2000, xp: 1500 },
        guard: [{ creature: "winder", count: 14 }],
        value: 3950,
      },
      note: "A guarded event below the Hold: 14 winders (2870) for 2000 gold and 1500 experience.",
    },
    // Signs: one on each start's road, one at each wild land's way in.
    {
      op: "add",
      id: "sign-northeast",
      type: "sign",
      at: [58, 18],
      data: {
        text: "South-west: the desert and its twin oasis lakes, the Sphinx and the Pyramid. South, past the steppe: the lava fields and the Infernal Forge.",
      },
      note: "A signpost on the north-eastern road.",
    },
    {
      op: "add",
      id: "sign-southwest",
      type: "sign",
      at: [12, 55],
      data: {
        text: "North: Compass Rose, and past it the snow. East: the swamp, where the Witch keeps a hut and the Hag a cauldron.",
      },
      note: "A signpost on the south-western road.",
    },
    {
      op: "add",
      id: "sign-snow",
      type: "sign",
      at: [6, 43],
      data: {
        text: "THE FROZEN WEST. The Frost Giant's Barrow, the Aurora Spire and the walruses' rookery. Wrap up.",
      },
      note: "A sign on the road north into the snow.",
    },
    {
      op: "add",
      id: "sign-desert",
      type: "sign",
      at: [46, 26],
      data: {
        text: "THE DESERT. Two lakes, one oasis, one Sphinx with one riddle, and a Pyramid whose king does not take visitors.",
      },
      note: "A sign where the road enters the desert.",
    },
    {
      op: "add",
      id: "sign-swamp",
      type: "sign",
      at: [15, 64],
      data: {
        text: "THE SWAMP. Mind the leeches. The Drowned Temple is deeper in, and the Witch's Hut is on stilts for a reason.",
      },
      note: "A sign where the road enters the swamp.",
    },
    {
      op: "add",
      id: "sign-candy",
      type: "sign",
      at: [17, 16],
      data: {
        text: "North: the sugar meadow of the Candy Kingdom, its Gingerbread Cottage, its Sugar Fountain and its Sweet Shop. Do not lick the hills.",
      },
      note: "A sign on the road north towards the candy meadow.",
    },
    {
      op: "add",
      id: "sign-hold",
      type: "sign",
      at: [37, 33],
      data: {
        text: "The Warlord's Hold: the middle of the Cartographer's sheet, where he spilled the ink.",
      },
      note: "A sign beside the Hold.",
    },
    // Fair starts: the Realm's start reached more guarded things within two
    // days (71200 fight value against 58800).
    {
      op: "add",
      id: "loose-artifact-umbrella",
      type: "loose-artifact",
      at: [23, 42],
      data: { artifact: "umbrella-of-state", value: 6000 },
      note: "An Umbrella of State on the steppe east of Compass Rose, 1.5 days from the Horde's start.",
    },
    {
      op: "guard",
      id: "monster-umbrella",
      at: [23, 41],
      tier: 4,
      count: 11,
      value: 6000,
      guards: ["loose-artifact-umbrella"],
      note: "Its guard: 11 tier-4 creatures (about 4260).",
    },
    // Bead bzc.202: no Legendary artifact within two days of a start. The
    // strange thing near each home was a Marvel piece; now a cursed Wonder,
    // as on a random map.
    {
      op: "set",
      id: "loose-artifact-16",
      at: [49, 14],
      data: { artifact: "iou-pad", value: 4000 },
      note: "The Realm's strange thing: the IOU Pad (was the Torn Corner, a Legendary Marvel piece, 1.1 days out).",
    },
    {
      op: "set",
      id: "loose-artifact-17",
      at: [1, 52],
      data: { artifact: "iou-pad", value: 4000 },
      note: "The Horde's strange thing: the IOU Pad (was the Torn Corner, 0.6 days out).",
    },
  ],
};

/**
 * The naval showcase (bead bzc.161, docs/design/NAVAL.md section 9).
 */
const SALTGLASS_ISLES: NamedMapDef = {
  id: "saltglass-isles",
  name: "The Saltglass Isles",
  intro:
    "A bright sea strewn with sea glass, and eight islands round a ninth. The Realm wakes in the north-west and the Candy Kingdom in the south-east, each with a harbour and a boat at the dock. Round them lie a pirate island, a reef island where sirens sing, a jungle, a lighthouse town with a shipwright, a snowy islet with walruses and a swamp with a ferry of its own. A current runs clockwise round the islands, and three wrecks rot in the south-western graveyard. In the middle sits the Warlord's Hold, reached by ship only past a Kraken, or on lily pads from the swamp. Victory: be the last lord standing.",
  size: "M",
  players: 2,
  seed: 3174,
  gen: {
    current: true,
    water: "islands",
    middleZones: 6,
    neutralTowns: [2, 2],
    townsBesideStarts: true,
    landscapes: { winter: 1, swamp: 1 },
    startTerrains: ["grass", "frosting"],
    middleTerrains: ["jungle", "grass", "steppe", "badlands", "wasteland"],
    // The edits close the straits by hand and lay the ring's currents.
    seaByHand: true,
    seaWeights: {
      "pirate-cove": 0,
      "fishing-village": 0,
      "siren-grotto": 0,
      "coral-grotto": 0,
      shipwreck: 0,
      "shrine-of-the-tides": 0,
      "message-in-a-bottle": 0,
    },
  },
  factions: ["humans", "candy"],
  setup:
    "A sea map: you as The Realm in the north-west against the Candy Kingdom (computer) in the south-east; any faction can take either seat.",
  edits: [
    // The ring's two neutral towns.
    {
      op: "set",
      id: "town-3",
      at: [61, 32],
      data: { faction: "dwarves", name: "Lamp Quay" },
      note: "The lighthouse island's town in the east, a Deepforge port.",
    },
    {
      op: "set",
      id: "town-4",
      at: [36, 16],
      data: { faction: "goblins", name: "Parrotwhistle" },
      note: "The jungle island's town in the north, a Goblin one.",
    },
    // The Hold's island has one way in by ship: the generator's other
    // straits into its waters become reef.
    {
      op: "remove",
      id: "monster-69",
      at: [29, 48],
      note: "The southern strait into the Hold's waters closes.",
    },
    {
      op: "remove",
      id: "monster-70",
      at: [38, 44],
      note: "The south-eastern strait closes.",
    },
    {
      op: "remove",
      id: "monster-71",
      at: [23, 29],
      note: "The north-western strait closes.",
    },
    {
      op: "remove",
      id: "monster-77",
      at: [31, 61],
      note: "The long southern arm of the water does not reach the Hold: no guard needed at its mouth.",
    },
    {
      op: "remove",
      id: "whirlpool-1",
      at: [34, 42],
      note: "A whirlpool inside the Hold's waters was a back door past the strait.",
    },
    {
      op: "remove",
      id: "whirlpool-2",
      at: [19, 41],
      note: "Its twin goes with it; a new pair is placed north and south.",
    },
    {
      op: "terrain",
      terrain: "wasteland",
      obstacle: "mountain",
      cells: [
        [28, 47],
        [29, 47],
        [28, 48],
        [29, 48],
        [28, 49],
        [29, 49],
        [37, 43],
        [38, 43],
        [37, 44],
        [38, 44],
        [37, 45],
        [38, 45],
        [23, 29],
        [24, 29],
        [27, 25],
        [28, 25],
        [29, 25],
        [27, 26],
        [28, 26],
        [29, 26],
        [44, 29],
        [25, 41],
      ],
      note: "Reef rock in the closed channels, across the northern strait that also opened into the Hold's waters, and squaring off the rocks beside the new channel and the lagoon.",
    },
    // The Kraken's strait, north-east of the Hold, as far from both docks.
    {
      op: "terrain",
      terrain: "water",
      cells: [
        [42, 26],
        [43, 26],
        [42, 27],
        [43, 27],
        [44, 27],
      ],
      note: "The one channel into the Hold's waters, cut through the north-eastern reef.",
    },
    {
      op: "guard",
      id: "monster-kraken-strait",
      at: [42, 26],
      creature: "kraken",
      count: 5,
      value: 14000,
      guards: [],
      note: "5 krakens (14630) fill the channel: the strongest guard on the sea.",
    },
    {
      op: "set",
      id: "monster-kraken-strait",
      at: [42, 26],
      data: { strait: true, holdStrait: true, ring: 1 },
      note: "Marked as the strait into the Hold's waters, as the generator marks them.",
    },
    {
      op: "add",
      id: "krakens-deep-saltglass",
      type: "krakens-deep",
      at: [45, 24],
      data: {
        guard: [
          { creature: "kraken", count: 1 },
          { creature: "hammerhead", count: 7 },
          { creature: "hammerhead", count: 7 },
        ],
        prize: {
          artifacts: ["the-gloves-lining", "conch-of-the-deep"],
          gold: 5000,
        },
      },
      note: "The Kraken's Deep just outside the strait: 2 krakens and 14 hammerheads for a Marvel piece, the Conch of the Deep and 5000 gold.",
    },
    // The Lily Road lagoon on the Hold's far side, from the swamp.
    {
      op: "ground",
      cells: [
        [19, 49],
        [19, 50],
        [19, 51],
        [19, 52],
      ],
      obstacle: "none",
      note: "A path through the wood joins the swamp island's north-eastern arm (the lagoon's side) to the rest of it.",
    },
    {
      op: "terrain",
      terrain: "swamp",
      cells: [
        [23, 45],
        [23, 44],
        [24, 44],
        [24, 43],
        [25, 43],
        [26, 43],
      ],
      note: "A tongue of swamp reaches north-east from the swamp island into the reef.",
    },
    {
      op: "terrain",
      terrain: "water",
      cells: [
        [26, 41],
        [27, 41],
        // (25, 41) above is reef.
        [28, 41],
        [26, 42],
        [27, 42],
        [28, 42],
        [29, 42],
        [27, 43],
        [28, 43],
        [29, 43],
        [27, 44],
        [28, 44],
        [29, 44],
        [27, 45],
        [28, 45],
        [29, 45],
      ],
      note: "Shallow water between the spit and the Hold's island: three lily pads for a Bloom hero (600 movement points).",
    },
    // The pirate island (west).
    {
      op: "remove",
      id: "shipwright-1",
      at: [17, 37],
      note: "The Shipwright moves to the lighthouse island.",
    },
    {
      op: "add",
      id: "pirate-cove-saltglass",
      type: "pirate-cove",
      at: [18, 34],
      data: { creature: "corsair", guardCreature: "corsair" },
      note: "The pirate island's Pirate Cove.",
    },
    {
      op: "guard",
      id: "monster-pirate-cove",
      at: [17, 35],
      creature: "corsair",
      count: 10,
      value: 3000,
      guards: ["pirate-cove-saltglass"],
      note: "10 corsairs (1920) keep watch beside it.",
    },
    {
      op: "add",
      id: "fishing-village-saltglass",
      type: "fishing-village",
      at: [6, 30],
      data: { resource: "gold" },
      note: "A Fishing Village on the pirate island's north shore (500 gold a day).",
    },
    {
      op: "guard",
      id: "monster-fishing-village",
      at: [5, 31],
      creature: "corsair",
      count: 12,
      value: 4000,
      guards: ["fishing-village-saltglass"],
      note: "12 corsairs (2304) hold the village.",
    },
    // The reef island (south).
    {
      op: "add",
      id: "coral-grotto-saltglass",
      type: "coral-grotto",
      at: [32, 55],
      data: {
        size: "medium",
        value: 6500,
        guard: [
          { creature: "giant-crab", count: 18 },
          { creature: "siren", count: 11 },
        ],
        prize: { essence: 6, ore: 10, gold: 2000 },
      },
      note: "A medium Coral Grotto off the reef island: 18 giant crabs and 11 sirens (3939).",
    },
    {
      op: "add",
      id: "siren-grotto-saltglass",
      type: "siren-grotto",
      at: [22, 70],
      data: { creature: "siren" },
      note: "A Siren Grotto south of the reef island.",
    },
    {
      op: "guard",
      id: "monster-siren-grotto",
      at: [21, 70],
      creature: "siren",
      count: 11,
      value: 3000,
      guards: ["siren-grotto-saltglass"],
      note: "11 sirens (1815) sing before it.",
    },
    {
      op: "add",
      id: "mermaid-rock-saltglass",
      type: "mermaid-rock",
      at: [36, 63],
      note: "A Mermaid Rock off the reef island.",
    },
    // The lighthouse island (east): the Shipwright and a Lighthouse.
    {
      op: "add",
      id: "shipwright-saltglass",
      type: "shipwright",
      at: [64, 26],
      data: { dock: [64, 24] },
      note: "The lighthouse island's Shipwright, its dock on the north shore.",
    },
    {
      op: "remove",
      id: "monster-81",
      at: [45, 20],
      note: "The northern lighthouse and its watch move east (by the Kraken's Deep now).",
    },
    {
      op: "remove",
      id: "lighthouse-4",
      at: [44, 21],
      note: "Moved to the lighthouse island.",
    },
    {
      op: "add",
      id: "lighthouse-saltglass",
      type: "lighthouse",
      at: [67, 22],
      note: "The lighthouse off the lighthouse island's north-eastern point.",
    },
    {
      op: "guard",
      id: "monster-lighthouse-saltglass",
      at: [66, 22],
      tier: 3,
      count: 6,
      value: 1500,
      guards: ["lighthouse-saltglass"],
      note: "6 tier-3 sea creatures (about 1220) keep it.",
    },
    // The snowy islet (north-east).
    {
      op: "add",
      id: "walrus-rookery-saltglass",
      type: "walrus-rookery",
      at: [55, 6],
      data: {
        creature: "rime-walrus",
        weekly: 2,
        hire: 1300,
        guardCreature: "rime-walrus",
      },
      note: "The sea's cold corner: a Walrus Rookery.",
    },
    {
      op: "guard",
      id: "monster-walrus",
      at: [54, 7],
      creature: "rime-walrus",
      count: 2,
      value: 4500,
      guards: ["walrus-rookery-saltglass"],
      note: "2 rime walruses (2122) keep watch beside it.",
    },
    // The swamp island's Ferry Landing to the reef island.
    {
      op: "add",
      id: "ferry-landing-swamp",
      type: "ferry-landing",
      at: [17, 56],
      data: { pair: "ferry-saltglass" },
      note: "The swamp island's end of the ferry to the reef island.",
    },
    {
      op: "add",
      id: "ferry-landing-reef",
      type: "ferry-landing",
      at: [23, 60],
      data: { pair: "ferry-saltglass" },
      note: "The reef island's end.",
    },
    // The Shipwreck Graveyard in the south-western waters.
    {
      op: "remove",
      id: "monster-88",
      at: [8, 47],
      note: "The pearl bed in the graveyard moves to the north-eastern waters.",
    },
    {
      op: "remove",
      id: "pearl-bed-1",
      at: [9, 48],
      note: "The pearl bed in the graveyard moves away.",
    },
    {
      op: "add",
      id: "shipwreck-small",
      type: "shipwreck",
      at: [4, 47],
      data: {
        size: "small",
        value: 2500,
        guard: [
          { creature: "drowned-sailor", count: 10 },
          { creature: "jellyfish", count: 10 },
        ],
        prize: { gold: 2000, wood: 5 },
      },
      note: "The graveyard's small wreck.",
    },
    {
      op: "add",
      id: "shipwreck-medium",
      type: "shipwreck",
      at: [13, 47],
      data: {
        size: "medium",
        value: 6500,
        guard: [
          { creature: "drowned-sailor", count: 19 },
          { creature: "drowned-sailor", count: 19 },
        ],
        prize: { artifacts: ["brass-sextant"], gold: 3500, wood: 10 },
      },
      note: "Its medium wreck, with the Brass Sextant.",
    },
    {
      op: "add",
      id: "shipwreck-large",
      type: "shipwreck",
      at: [7, 50],
      data: {
        size: "large",
        value: 15000,
        guard: [
          { creature: "drowned-sailor", count: 43 },
          { creature: "hammerhead", count: 10 },
        ],
        prize: {
          artifacts: ["ships-anchor", "captains-tricorne"],
          gold: 6000,
          wood: 20,
        },
      },
      note: "Its large wreck, with the Ship's Anchor and the Captain's Tricorne.",
    },
    {
      op: "guard",
      id: "monster-wreck-small",
      at: [3, 48],
      creature: "drowned-sailor",
      count: 12,
      value: 2500,
      guards: ["shipwreck-small"],
      note: "Drowned sailors keep watch over the small wreck (1248).",
    },
    {
      op: "guard",
      id: "monster-wreck-medium",
      at: [12, 48],
      creature: "drowned-sailor",
      count: 30,
      value: 6500,
      guards: ["shipwreck-medium"],
      note: "And over the medium one (3120).",
    },
    {
      op: "guard",
      id: "monster-wreck-large",
      at: [6, 51],
      creature: "drowned-sailor",
      count: 45,
      value: 9000,
      guards: ["shipwreck-large"],
      note: "And over the large one (4680).",
    },
    {
      op: "terrain",
      terrain: "wasteland",
      obstacle: "mountain",
      cells: [
        [0, 49],
        [1, 49],
        [0, 50],
        [1, 50],
        [9, 44],
        [10, 44],
        [9, 45],
        [10, 45],
        [16, 49],
        [17, 49],
        [16, 50],
        [17, 50],
      ],
      note: "Reefs among the wrecks.",
    },
    {
      op: "add",
      id: "pearl-bed-saltglass",
      type: "pearl-bed",
      at: [69, 30],
      data: { resource: "essence" },
      note: "The pearl bed moved to the eastern waters.",
    },
    {
      op: "guard",
      id: "monster-pearl-bed",
      at: [68, 31],
      tier: 3,
      count: 24,
      value: 5000,
      guards: ["pearl-bed-saltglass"],
      note: "24 tier-3 sea creatures (about 4860), as the pearl bed it replaces had.",
    },
    // One whirlpool pair, north to south.
    {
      op: "add",
      id: "whirlpool-north",
      type: "whirlpool",
      at: [28, 1],
      data: { pair: "whirlpool-saltglass" },
      note: "The northern whirlpool.",
    },
    {
      op: "add",
      id: "whirlpool-south",
      type: "whirlpool",
      at: [42, 70],
      data: { pair: "whirlpool-saltglass" },
      note: "Its twin in the south.",
    },
    // A Shrine of the Tides and a Message in a Bottle on each half.
    {
      op: "add",
      id: "shrine-of-the-tides-north-west",
      type: "shrine-of-the-tides",
      at: [10, 26],
      data: { spell: "lily-road" },
      note: "The Realm half's sea shrine teaches Lily Road, for the lagoon.",
    },
    {
      op: "guard",
      id: "monster-shrine-north-west",
      at: [11, 26],
      tier: 2,
      count: 8,
      value: 1500,
      guards: ["shrine-of-the-tides-north-west"],
      note: "8 tier-2 sea creatures (about 870).",
    },
    {
      op: "add",
      id: "shrine-of-the-tides-south-east",
      type: "shrine-of-the-tides",
      at: [62, 45],
      data: { spell: "lily-road" },
      note: "The Candy half's sea shrine, the same spell.",
    },
    {
      op: "guard",
      id: "monster-shrine-south-east",
      at: [61, 45],
      tier: 2,
      count: 8,
      value: 1500,
      guards: ["shrine-of-the-tides-south-east"],
      note: "8 tier-2 sea creatures (about 870).",
    },
    {
      op: "add",
      id: "message-in-a-bottle-north-west",
      type: "message-in-a-bottle",
      at: [27, 8],
      note: "A bottle in the north-western waters, pointing at a buried cache.",
    },
    {
      op: "add",
      id: "message-in-a-bottle-south-east",
      type: "message-in-a-bottle",
      at: [45, 63],
      note: "And one in the south-eastern waters.",
    },
    // Signs at each start's dock, the graveyard and the lagoon.
    {
      op: "add",
      id: "sign-dock-realm",
      type: "sign",
      at: [18, 20],
      data: {
        text: "REALM HARBOUR. Your boat is at the dock. Pirates west, jungle and Parrotwhistle east, the Kraken beyond the north-eastern reef.",
      },
      note: "A sign by the Realm's dock.",
    },
    {
      op: "add",
      id: "sign-dock-candy",
      type: "sign",
      at: [50, 51],
      data: {
        text: "SUGAR HARBOUR. Your boat is at the dock. Lamp Quay and its lighthouse north-east, the reef island west. Do not feed the Kraken.",
      },
      note: "A sign by the Candy Kingdom's dock.",
    },
    {
      op: "add",
      id: "sign-graveyard",
      type: "sign",
      at: [7, 41],
      data: {
        text: "SOUTH: the Shipwreck Graveyard. Three wrecks, plenty of salvage, and a crew that has not been told it sank.",
      },
      note: "A sign on the pirate island's south shore, over the graveyard.",
    },
    {
      op: "add",
      id: "sign-lagoon",
      type: "sign",
      at: [19, 46],
      data: {
        text: "THE LILY LAGOON. Shallow all the way to the Hold, for anyone who can walk on lily pads. The rest of you: there is a Kraken in front.",
      },
      note: "A sign by the swamp's spit.",
    },
    // Finds: one near each start, one guarded at the Hold.
    {
      op: "add",
      id: "event-tile-realm",
      type: "event-tile",
      at: [13, 21],
      data: {
        text: "A drift of green glass and a sailor's chest, washed up by the Saltglass tide.",
        prize: { gold: 750, wood: 5 },
        value: 1250,
      },
      note: "A small find by the Realm's start.",
    },
    {
      op: "add",
      id: "event-tile-candy",
      type: "event-tile",
      at: [55, 48],
      data: {
        text: "A drift of green glass and a sailor's chest, washed up by the Saltglass tide.",
        prize: { gold: 750, wood: 5 },
        value: 1250,
      },
      note: "The same find by the Candy Kingdom's start.",
    },
    {
      op: "add",
      id: "event-tile-hold",
      type: "event-tile",
      at: [29, 37],
      data: {
        text: "The Hold's harbour master keeps the old tide tables under lock and key, and his clockwork stevedores keep him.",
        prize: { gold: 2000, xp: 1500 },
        guard: [{ creature: "winder", count: 14 }],
        value: 3950,
      },
      note: "A guarded event on the Hold's island: 14 winders (2870).",
    },
    // Fair starts: the Realm's start had 4650 free gold-equivalent within
    // two days against 3650 for the Candy Kingdom's.
    {
      op: "add",
      id: "pickup-gold-sugar-harbour",
      type: "resource-pile",
      at: [58, 50],
      data: { resource: "gold", amount: 800, value: 800 },
      note: "A pile of 800 gold by the Candy Kingdom's start.",
    },
    // The ring current (bead bzc.173): eight stretches clockwise along the
    // outer waters, round all the islands.
    {
      op: "current",
      cells: [
        [8, 0],
        [9, 0],
        [10, 0],
        [11, 0],
        [12, 0],
        [13, 0],
        [14, 0],
        [15, 0],
        [16, 0],
        [17, 0],
        [18, 0],
        [19, 0],
      ],
      note: "The ring current along the north-western waters, eastward.",
    },
    {
      op: "current",
      cells: [
        [49, 2],
        [50, 2],
        [51, 2],
        [52, 2],
        [53, 2],
        [54, 2],
        [55, 2],
        [56, 2],
        [57, 2],
        [58, 2],
        [59, 2],
        [60, 2],
      ],
      note: "And on along the north-eastern waters.",
    },
    {
      op: "current",
      cells: [
        [70, 6],
        [70, 7],
        [70, 8],
        [70, 9],
        [70, 10],
        [70, 11],
        [70, 12],
        [70, 13],
        [70, 14],
        [70, 15],
        [70, 16],
        [70, 17],
      ],
      note: "Down the eastern edge, southward, past the snowy islet.",
    },
    {
      op: "current",
      cells: [
        [70, 33],
        [70, 34],
        [70, 35],
        [70, 36],
        [70, 37],
        [70, 38],
        [70, 39],
        [70, 40],
        [70, 41],
        [70, 42],
        [70, 43],
        [70, 44],
      ],
      note: "And on south past the lighthouse island.",
    },
    {
      op: "current",
      cells: [
        [63, 71],
        [62, 71],
        [61, 71],
        [60, 71],
        [59, 71],
        [58, 71],
        [57, 71],
        [56, 71],
        [55, 71],
        [54, 71],
        [53, 71],
        [52, 71],
      ],
      note: "Back westward along the south-eastern edge.",
    },
    {
      op: "current",
      cells: [
        [19, 71],
        [18, 71],
        [17, 71],
        [16, 71],
        [15, 71],
        [14, 71],
        [13, 71],
        [12, 71],
        [11, 71],
        [10, 71],
        [9, 71],
        [8, 71],
      ],
      note: "And on through the south-western waters.",
    },
    {
      op: "current",
      cells: [
        [1, 65],
        [1, 64],
        [1, 63],
        [1, 62],
        [1, 61],
        [1, 60],
        [1, 59],
        [1, 58],
        [1, 57],
        [1, 56],
        [1, 55],
        [1, 54],
      ],
      note: "North again up the western edge, past the swamp island.",
    },
    {
      op: "current",
      cells: [
        [0, 19],
        [0, 18],
        [0, 17],
        [0, 16],
        [0, 15],
        [0, 14],
        [0, 13],
        [0, 12],
        [0, 11],
        [0, 10],
        [0, 9],
        [0, 8],
      ],
      note: "And on north past the Realm's western shore, closing the ring.",
    },
  ],
};

/**
 * Three players on a Large map (bead bzc.196,
 * docs/design/MAP_COMPOSITION.md section 16): every land ground as one
 * broad land of its own, the sea along the bottom and both sides, and two
 * isles in it. The layout is drawn (gen/chart.ts), not rolled.
 */
const TENFOLD_SHORE: NamedMapDef = {
  id: "tenfold-shore",
  name: "The Tenfold Shore",
  intro:
    "Ten lands on one great shore, with the sea along the south and both sides: snow, ash and lava in the north, a desert crossroads in the middle, meadows, steppe, badlands, swamp, jungle and frosting round it. The Realm wakes in the western meadows, the Candy Kingdom on the eastern steppe and the Goblin Horde in the southern jungle, each with a harbour on the water. The Warlord's Hold squats in the northern wastes. Out in the southern sea lie Parrot Cay and Cinder Isle, each hoarding a sea treasure. Victory: be the last lord standing.",
  size: "L",
  players: 3,
  seed: 5007,
  gen: {
    current: true,
    water: "inland",
    // Bead bzc.242: the southern start reaches far more open sea within
    // three days than the other two (the fairness bounds count sites there).
    driftAwayDays: 3,
    secondaryShare: [0, 0],
    seaZones: [3, 3],
    chart: {
      wobble: 3,
      // Clockwise from the north-west corner; the two points above the
      // map keep its top edge land.
      land: [
        [0.17, -0.05],
        [0.84, -0.05],
        [0.84, 0.03],
        [0.81, 0.1],
        [0.87, 0.19],
        [0.85, 0.31],
        [0.87, 0.43],
        [0.8, 0.53],
        [0.86, 0.63],
        [0.84, 0.74],
        [0.73, 0.79],
        [0.64, 0.72],
        [0.55, 0.8],
        [0.45, 0.79],
        [0.37, 0.71],
        [0.29, 0.79],
        [0.18, 0.75],
        [0.14, 0.66],
        [0.16, 0.55],
        [0.22, 0.47],
        [0.15, 0.39],
        [0.14, 0.27],
        [0.2, 0.19],
        [0.15, 0.1],
        [0.17, 0.03],
      ],
      zones: [
        // 0-2: the starts, west, east and south.
        {
          at: [0.24, 0.31],
          role: "start",
          player: 0,
          ground: "grass",
          weight: 1.35,
          town: [0.19, 0.31],
        },
        {
          at: [0.76, 0.28],
          role: "start",
          player: 1,
          ground: "steppe",
          weight: 1.25,
          town: [0.82, 0.29],
        },
        {
          at: [0.49, 0.71],
          role: "start",
          player: 2,
          ground: "jungle",
          weight: 1.15,
          town: [0.5, 0.76],
        },
        // 3-5: the north, west to east.
        { at: [0.28, 0.08], role: "town", ground: "snow", town: [0.22, 0.18] },
        {
          at: [0.52, 0.1],
          role: "hold",
          ground: "wasteland",
          town: [0.52, 0.11],
        },
        {
          at: [0.77, 0.07],
          role: "town",
          ground: "volcanic",
          weight: 1.35,
          town: [0.77, 0.13],
        },
        // 6-8: the south-west, the east and the south-east.
        { at: [0.23, 0.63], role: "middle", ground: "swamp", weight: 0.85 },
        { at: [0.75, 0.52], role: "middle", ground: "badlands", weight: 1.35 },
        {
          at: [0.71, 0.68],
          role: "town",
          ground: "frosting",
          weight: 1.5,
          town: [0.69, 0.71],
        },
        // 9: the desert in the middle, the crossroads of the three.
        { at: [0.5, 0.4], role: "middle", ground: "sand", weight: 0.75 },
      ],
      links: [
        [0, 3],
        [0, 6],
        [0, 9],
        [1, 5],
        [1, 7],
        [1, 9],
        [2, 6],
        [2, 8],
        [2, 9],
        [7, 8],
        [3, 4],
        [4, 5],
        [4, 9],
      ],
      isles: [
        { at: [0.11, 0.9], radius: [8, 7], ground: "jungle" },
        { at: [0.86, 0.9], radius: [9, 7], ground: "volcanic" },
      ],
      // A tarn, a meadow lake, pools in the swamp, an oasis, a jungle
      // pool, a steppe mere and a milk pond in the frosting.
      lakes: [
        { at: [0.22, 0.17], radius: [3.5, 3] },
        { at: [0.31, 0.39], radius: [3.5, 3] },
        { at: [0.19, 0.61], radius: [3.5, 3] },
        { at: [0.31, 0.68], radius: [3, 3] },
        { at: [0.45, 0.48], radius: [3.5, 2.5] },
        { at: [0.42, 0.66], radius: [3, 3] },
        { at: [0.66, 0.21], radius: [3.5, 2.5] },
        { at: [0.75, 0.63], radius: [3, 3] },
      ],
    },
  },
  factions: ["humans", "candy", "goblins"],
  setup:
    "Three lords: you as The Realm in the west against the Candy Kingdom and the Goblin Horde (computer); any faction can take any seat.",
  edits: [
    // Reeds beside dunes read as a mistake (MAP_COMPOSITION section 8):
    // a strip of meadow parts the swamp from the desert.
    {
      op: "terrain",
      terrain: "grass",
      obstacle: "none",
      cells: [
        [40, 52],
        [41, 52],
        [40, 53],
        [41, 53],
        [40, 54],
        [41, 54],
        [40, 56],
        [44, 56],
        [40, 57],
        [40, 58],
        [45, 58],
        [46, 58],
        [46, 59],
        [46, 60],
        [47, 61],
        [43, 62],
        [47, 62],
      ],
      note: "The meadow strip between swamp and desert. Its open ground.",
    },
    {
      op: "terrain",
      terrain: "grass",
      obstacle: "forest",
      cells: [
        [41, 51],
        [42, 51],
        [42, 52],
        [40, 55],
        [41, 57],
        [44, 57],
        [45, 57],
        [41, 58],
        [44, 58],
        [42, 59],
        [43, 59],
        [44, 59],
        [45, 59],
        [42, 60],
        [43, 60],
        [44, 60],
        [45, 60],
        [42, 61],
        [43, 61],
        [44, 61],
        [45, 61],
        [46, 61],
        [44, 62],
        [45, 62],
        [46, 62],
        [43, 63],
        [44, 63],
        [45, 63],
        [46, 63],
        [43, 64],
        [44, 64],
        [45, 64],
        [46, 64],
        [44, 65],
      ],
      note: "The meadow strip between swamp and desert. Its woods, kept as woods.",
    },
    {
      op: "terrain",
      terrain: "grass",
      obstacle: "mountain",
      cells: [
        [42, 48],
        [43, 48],
        [42, 49],
        [43, 49],
        [40, 50],
        [41, 50],
        [42, 50],
        [43, 50],
        [40, 51],
        [43, 51],
        [43, 52],
        [42, 53],
        [43, 53],
        [42, 54],
        [43, 54],
        [41, 55],
        [42, 55],
        [43, 55],
        [41, 56],
        [42, 56],
        [43, 56],
        [42, 57],
        [43, 57],
        [42, 58],
        [43, 58],
        [40, 59],
        [41, 59],
        [41, 60],
        [47, 63],
        [47, 64],
        [44, 66],
      ],
      note: "The meadow strip between swamp and desert. Its rocks, kept as rocks.",
    },
    // A built Shipyard at each start (as on the Saltglass Isles).
    {
      op: "set",
      id: "town-1",
      at: [20, 33],
      data: { shipyard: true },
      note: "The Realm's harbour: a Shipyard built from the first day.",
    },
    {
      op: "set",
      id: "town-2",
      at: [88, 31],
      data: { shipyard: true },
      note: "The Candy Kingdom's harbour: a Shipyard built from the first day.",
    },
    {
      op: "set",
      id: "town-3",
      at: [53, 82],
      data: { shipyard: true },
      note: "The Goblin Horde's harbour: a Shipyard built from the first day.",
    },
    // The neutral towns: one by each start, so all five factions are here.
    {
      op: "set",
      id: "town-4",
      at: [25, 7],
      data: { faction: "undead", name: "Hoarfrost" },
      note: "The snow land's town: the Restless, north of the Realm.",
    },
    {
      op: "set",
      id: "town-5",
      at: [83, 12],
      data: { faction: "dwarves", name: "Anvil Reach" },
      note: "The lava land's town: the Deepforge on its own ground, north of the Candy Kingdom.",
    },
    {
      op: "set",
      id: "town-6",
      at: [74, 76],
      data: { faction: "candy", name: "Marzipan Quay" },
      note: "The frosting land's town: a Candy port on the south-eastern headland.",
    },
    // The isles' rewards.
    {
      op: "remove",
      id: "tutors-hut-12",
      at: [7, 100],
      note: "A tutor makes way for Parrot Cay's prize.",
    },
    {
      op: "add",
      id: "artifact-parrot-cay",
      type: "loose-artifact",
      at: [7, 100],
      data: { artifact: "corsairs-cutlass", value: 6000 },
      note: "Parrot Cay's prize, a sea Wonder: the Corsair's Cutlass.",
    },
    {
      op: "set",
      id: "monster-199",
      at: [8, 100],
      data: {
        tier: 5,
        count: 6,
        value: 6000,
        guards: ["artifact-parrot-cay"],
      },
      note: "The tutor's guard watches the cutlass instead: 6 tier-5 creatures.",
    },
    {
      op: "add",
      id: "artifact-cinder-isle",
      type: "loose-artifact",
      at: [93, 94],
      data: { artifact: "ship-in-a-bottle", value: 6000 },
      note: "Cinder Isle's prize, a sea Wonder: a Ship in a Bottle.",
    },
    {
      op: "guard",
      id: "monster-cinder-isle",
      at: [93, 93],
      tier: 5,
      count: 6,
      value: 6000,
      guards: ["artifact-cinder-isle"],
      note: "Its guard: 6 tier-5 creatures.",
    },
    {
      op: "add",
      id: "sign-parrot-cay",
      type: "sign",
      at: [5, 99],
      data: {
        text: "PARROT CAY. Three hoards, one cutlass and a cove of corsairs. Mind your ship: they will.",
      },
      note: "A sign on the western isle.",
    },
    {
      op: "add",
      id: "sign-cinder-isle",
      type: "sign",
      at: [94, 92],
      data: {
        text: "CINDER ISLE. The smoke is natural. The bottle with a ship in it is up the slope, and somebody is sitting on it.",
      },
      note: "A sign on the eastern isle.",
    },
    // Signs at each start's harbour and at the desert crossroads.
    {
      op: "add",
      id: "sign-realm",
      type: "sign",
      at: [18, 35],
      data: {
        text: "REALM HARBOUR. North: snow and Hoarfrost. East: the desert crossroads. South: the swamp. Your Shipyard is open.",
      },
      note: "A sign by the Realm's town.",
    },
    {
      op: "add",
      id: "sign-candy",
      type: "sign",
      at: [87, 33],
      data: {
        text: "SUGAR HARBOUR. North: Anvil Reach and the lava. West: the desert crossroads. South: badlands, then home cooking at Marzipan Quay.",
      },
      note: "A sign by the Candy Kingdom's town.",
    },
    {
      op: "add",
      id: "sign-horde",
      type: "sign",
      at: [51, 84],
      data: {
        text: "LOOT DOCK. Big water behind. Desert ahead. Swamp left, cake right. Isles out there have SHINY. - The Boss",
      },
      note: "A sign by the Horde's town.",
    },
    {
      op: "add",
      id: "sign-crossroads",
      type: "sign",
      at: [59, 48],
      data: {
        text: "THE CROSSROADS OF TEN LANDS. North the Warlord's Hold; west, east and south three lords who all believe the shore is theirs.",
      },
      note: "A sign in the desert, where the three ways meet.",
    },
    // A find near each start, and a guarded one at the Hold.
    {
      op: "add",
      id: "event-tile-realm",
      type: "event-tile",
      at: [23, 36],
      data: {
        text: "A cart of ten jars, each with a different sand in it, and the carter's purse beneath them.",
        prize: { gold: 750, wood: 5 },
        value: 1250,
      },
      note: "A small find by the Realm's start.",
    },
    {
      op: "add",
      id: "event-tile-candy",
      type: "event-tile",
      at: [85, 34],
      data: {
        text: "A cart of ten jars, each with a different sugar in it, and the carter's purse beneath them.",
        prize: { gold: 750, wood: 5 },
        value: 1250,
      },
      note: "The same find by the Candy Kingdom's start.",
    },
    {
      op: "add",
      id: "event-tile-horde",
      type: "event-tile",
      at: [51, 79],
      data: {
        text: "A cart of ten jars. The jars are full of dirt. The carter's purse is not.",
        prize: { gold: 750, wood: 5 },
        value: 1250,
      },
      note: "The same find by the Horde's start.",
    },
    {
      op: "add",
      id: "event-tile-hold",
      type: "event-tile",
      at: [57, 13],
      data: {
        text: "The Hold's surveyor has mapped every one of the ten lands, and his clockwork chain-men will not let you copy it.",
        prize: { gold: 2000, xp: 1500 },
        guard: [{ creature: "winder", count: 14 }],
        value: 3950,
      },
      note: "A guarded event beside the Hold: 14 winders (2870).",
    },
    // The south's only way by land ran through a keyed gate.
    {
      op: "remove",
      id: "border-gate-2",
      at: [54, 55],
      note: "The blue gate across the desert road: the Horde's start must walk to the others without a key.",
    },
    {
      op: "remove",
      id: "keymasters-tent-2",
      at: [84, 53],
      note: "Its keymaster goes with it.",
    },
    {
      op: "set",
      id: "monster-14",
      at: [41, 66],
      data: { tier: 4, count: 10 },
      note: "A swamp hoard's guard stated at 10 tier-4 creatures: grown to its class it drew a creature past the class.",
    },
    {
      op: "set",
      id: "monster-120",
      at: [37, 65],
      data: { tier: 4, count: 10 },
      note: "Another swamp guard stated at 10 tier-4 creatures, for the same reason.",
    },
    // Fair starts. The Candy Kingdom's pearls stood 0.52 days out, the
    // Horde's essence spring 1.29.
    {
      op: "remove",
      id: "monster-227",
      at: [95, 34],
      note: "The guard of the pearls off the Candy Kingdom's shore goes with them.",
    },
    {
      op: "remove",
      id: "pearl-bed-1",
      at: [95, 33],
      note: "Pearls at the Candy Kingdom's door were essence half a day out.",
    },
    // The Horde's home sawmills stand behind guards: a third, open one
    // gives it two free mines as the others have.
    {
      op: "add",
      id: "mine-wood-horde",
      type: "sawmill",
      at: [54, 79],
      data: { resource: "wood" },
      note: "An open sawmill by the Horde's town.",
    },
    // Gold was 2.46 days from the Realm and 1.69 from the Horde.
    {
      op: "add",
      id: "mine-gold-realm",
      type: "gold-mine",
      at: [42, 30],
      data: { resource: "gold" },
      note: "A gold mine in the Realm's eastern meadow, under two days out.",
    },
    {
      op: "guard",
      id: "monster-gold-realm",
      at: [41, 30],
      tier: 5,
      count: 5,
      value: 6000,
      guards: ["mine-gold-realm"],
      note: "Its guard: 5 tier-5 creatures.",
    },
    // First fights: the guards within two days of the Realm summed to
    // 32200 against 47600 and 55600.
    {
      op: "add",
      id: "artifact-realm",
      type: "loose-artifact",
      at: [37, 34],
      data: { artifact: "leaky-bucket", value: 4000 },
      note: "The Leaky Bucket in the Realm's eastern meadow (bead bzc.202: was the Bellhop's Cap, a Legendary Wonder 1.6 days out).",
    },
    {
      op: "guard",
      id: "monster-artifact-realm",
      at: [37, 33],
      tier: 5,
      count: 9,
      value: 6500,
      guards: ["artifact-realm"],
      note: "Its guard: 9 tier-5 creatures.",
    },
    {
      op: "set",
      id: "monster-41",
      at: [27, 46],
      data: { tier: 4, count: 9 },
      note: "The Realm's essence spring guard up to 9 tier-4 creatures.",
    },
    {
      op: "set",
      id: "monster-92",
      at: [41, 33],
      data: { tier: 4, count: 9 },
      note: "A Mystery Bag's guard up to 9 tier-4 creatures.",
    },
    {
      op: "set",
      id: "monster-60",
      at: [69, 64],
      data: { tier: 4, count: 9 },
      note: "The library's guard by the Horde down to 9 tier-4 creatures.",
    },
    {
      op: "set",
      id: "monster-133",
      at: [70, 65],
      data: { tier: 4, count: 7 },
      note: "The prison's guard down to 7 tier-4 creatures.",
    },
    {
      op: "set",
      id: "monster-18",
      at: [38, 70],
      data: { tier: 3, count: 12 },
      note: "A swamp hoard's guard down to 12 tier-3 creatures.",
    },
    {
      op: "set",
      id: "monster-20",
      at: [33, 78],
      data: { tier: 3, count: 12 },
      note: "Another down to 12 tier-3 creatures.",
    },
    // Free loot within two days was 8350, 7250 and 6800.
    {
      op: "add",
      id: "chest-candy",
      type: "treasure-chest",
      at: [85, 33],
      data: { resource: "gold", amount: 1000, chest: true, xp: 1000 },
      note: "A chest by the Candy Kingdom's town.",
    },
    {
      op: "add",
      id: "chest-horde",
      type: "treasure-chest",
      at: [52, 80],
      data: { resource: "gold", amount: 1000, chest: true, xp: 1000 },
      note: "A chest by the Horde's town.",
    },
    // Bead bzc.249: every guard has a floor (bzc.244), so the first fights
    // follow the number of guards within two days, and the Horde's jungle
    // had 37 of them, its stat shrines and scholars guarded, against 27
    // and 26. The same kinds of site by the Realm and the Candy Kingdom get
    // a guard of their own.
    ...siteGuards([
      ["stat-shrine-3", [28, 18], "A Realm stat shrine in the northern meadow"],
      ["stat-shrine-2", [27, 15], "the next one"],
      ["stat-shrine-4", [23, 16], "and the third, by the snow"],
      [
        "stat-shrine-6",
        [40, 29],
        "A stat shrine in the Realm's eastern meadow",
      ],
      ["school-shrine-4", [33, 27], "A school shrine east of the Realm"],
      ["learning-stone-2", [30, 30], "A learning stone east of the Realm"],
      ["school-temple-1", [36, 30], "A school temple east of the Realm"],
      ["mana-well-3", [30, 23], "A mana well north-east of the Realm"],
      ["water-wheel-2", [27, 23], "A water wheel beside it"],
      ["observatory-1", [31, 10], "An observatory on the snow"],
      ["stat-shrine-9", [86, 20], "A stat shrine north of the Candy Kingdom"],
      ["stat-shrine-10", [87, 24], "Another by the Candy Kingdom's town"],
      ["water-wheel-4", [90, 25], "A water wheel by the Candy Kingdom's town"],
      [
        "learning-stone-3",
        [84, 21],
        "A learning stone north of the Candy Kingdom",
      ],
      ["observatory-3", [74, 9], "An observatory on the lava"],
      [
        "school-shrine-8",
        [80, 22],
        "A school shrine west of the Candy Kingdom",
      ],
      ["school-shrine-19", [88, 14], "A school shrine on the lava"],
      ["learning-stone-13", [81, 41], "A learning stone in the badlands"],
      ["mana-well-7", [80, 44], "A mana well in the badlands"],
      ["stat-shrine-36", [73, 39], "A stat shrine on the western steppe"],
      ["learning-stone-20", [72, 40], "A learning stone beside it"],
    ]),
  ],
};

/**
 * Four players on a Large map (bead bzc.246, docs/design/MAP_COMPOSITION.md
 * section 18): one great continent quartered among four lords, every land
 * ground on it, the sea round it and two isles in each of the four gulfs
 * between its headlands, two of them with towns. The layout is drawn
 * (gen/chart.ts) with a quarter turn's symmetry, and every land way between
 * the quarters runs through the Hold's heartland, so no two starts lie much
 * nearer than any other two. Its coast is ragged with bays and capes, and
 * its own zone warp (`MapChart.warp`) bends the borders between its lands
 * as on a random map.
 */
const QUARTERED_CROWN: NamedMapDef = {
  id: "quartered-crown",
  name: "The Quartered Crown",
  intro:
    "One great land quartered among four lords, with the sea all round it. The Realm wakes in the northern meadows, the Goblin Horde in the eastern badlands, the Lost World in the southern jungle and the Restless in the western wastes, each with a harbour on the water. Four long headlands reach out between them, with a neutral town on each: Emberholm in the lava, Brittle Harbour on the frosting, Fernmouth in the swamp and Rimewatch in the snow. Every road inland crosses steppe, meadow or jungle to the desert at the heart of the Crown, where the Warlord's Hold squats. Eight isles lie in the gulfs between the headlands, each with a prize, and two with towns of their own: Gallowmere in the north and Scrapjaw in the south. Victory: be the last lord standing.",
  size: "L",
  players: 4,
  seed: 37,
  gen: {
    current: true,
    water: "inland",
    secondaryShare: [0, 0],
    seaZones: [4, 4],
    chart: {
      wobble: 5,
      warp: 0.36,
      // An outline of seventeen points turned four times: each start's
      // shore bulges a little, a long cape runs out to each headland's
      // town, and a deep bay bites in between each headland and the next
      // start round (zones that share no road), so the coast wanders by
      // a quarter of the map. The wobble frays it further.
      land: [
        [0.5, 0.16],
        [0.545, 0.133],
        [0.572, 0.163],
        [0.605, 0.177],
        [0.656, 0.165],
        [0.711, 0.149],
        [0.783, 0.125],
        [0.841, 0.121],
        [0.881, 0.132],
        [0.868, 0.191],
        [0.832, 0.259],
        [0.783, 0.33],
        [0.752, 0.377],
        [0.747, 0.405],
        [0.774, 0.421],
        [0.814, 0.439],
        [0.843, 0.464],
        [0.84, 0.5],
        [0.867, 0.545],
        [0.837, 0.572],
        [0.823, 0.605],
        [0.835, 0.656],
        [0.851, 0.711],
        [0.875, 0.783],
        [0.879, 0.841],
        [0.868, 0.881],
        [0.809, 0.868],
        [0.741, 0.832],
        [0.67, 0.783],
        [0.623, 0.752],
        [0.595, 0.747],
        [0.579, 0.774],
        [0.561, 0.814],
        [0.536, 0.843],
        [0.5, 0.84],
        [0.455, 0.867],
        [0.428, 0.837],
        [0.395, 0.823],
        [0.344, 0.835],
        [0.289, 0.851],
        [0.217, 0.875],
        [0.159, 0.879],
        [0.119, 0.868],
        [0.132, 0.809],
        [0.168, 0.741],
        [0.217, 0.67],
        [0.248, 0.623],
        [0.253, 0.595],
        [0.226, 0.579],
        [0.186, 0.561],
        [0.157, 0.536],
        [0.16, 0.5],
        [0.133, 0.455],
        [0.163, 0.428],
        [0.177, 0.395],
        [0.165, 0.344],
        [0.149, 0.289],
        [0.125, 0.217],
        [0.121, 0.159],
        [0.132, 0.119],
        [0.191, 0.132],
        [0.259, 0.168],
        [0.33, 0.217],
        [0.377, 0.248],
        [0.405, 0.253],
        [0.421, 0.226],
        [0.439, 0.186],
        [0.464, 0.157],
      ],
      // Zones 0-3: the starts, on plain grounds (meadow, badlands, jungle,
      // wastes). 4-7: the headlands, each a landscape with a neutral town.
      // 8-11: the plain middle lands between each start and the Hold.
      // 12: the Hold in the desert. No two landscapes touch. The warp
      // above bends their borders about as much as a random map's.
      zones: [
        {
          at: [0.5, 0.27],
          role: "start",
          player: 0,
          ground: "grass",
          weight: 1.2,
          town: [0.5, 0.2],
        },
        {
          at: [0.73, 0.5],
          role: "start",
          player: 1,
          ground: "badlands",
          weight: 1.2,
          town: [0.8, 0.5],
        },
        {
          at: [0.5, 0.73],
          role: "start",
          player: 2,
          ground: "jungle",
          weight: 1.2,
          town: [0.5, 0.8],
        },
        {
          at: [0.27, 0.5],
          role: "start",
          player: 3,
          ground: "wasteland",
          weight: 1.2,
          town: [0.2, 0.5],
        },
        {
          at: [0.74, 0.26],
          role: "town",
          ground: "volcanic",
          town: [0.7, 0.27],
        },
        {
          at: [0.74, 0.74],
          role: "town",
          ground: "frosting",
          town: [0.73, 0.7],
        },
        {
          at: [0.26, 0.74],
          role: "town",
          ground: "swamp",
          town: [0.3, 0.73],
        },
        {
          at: [0.26, 0.26],
          role: "town",
          ground: "snow",
          town: [0.27, 0.3],
        },
        { at: [0.5, 0.36], role: "middle", ground: "steppe" },
        { at: [0.64, 0.5], role: "middle", ground: "grass" },
        { at: [0.5, 0.64], role: "middle", ground: "steppe" },
        { at: [0.36, 0.5], role: "middle", ground: "jungle" },
        {
          at: [0.5, 0.5],
          role: "hold",
          ground: "sand",
          weight: 1.2,
          town: [0.5, 0.5],
        },
      ],
      // Each start reaches its own headland and its own middle land; every
      // middle land reaches the Hold. No start borders another, so every
      // way by land between two starts runs through the Hold's desert.
      links: [
        [0, 4],
        [1, 5],
        [2, 6],
        [3, 7],
        [0, 8],
        [1, 9],
        [2, 10],
        [3, 11],
        [8, 12],
        [9, 12],
        [10, 12],
        [11, 12],
      ],
      // Two isles off each start's coast between the headlands, the larger
      // in the mouth of the bay beside it; the larger isles of the north
      // and south hold towns.
      isles: [
        {
          at: [0.4, 0.07],
          radius: [6, 5],
          ground: "wasteland",
          town: [0.4, 0.07],
        },
        {
          at: [0.61, 0.06],
          radius: [4, 4],
          ground: "jungle",
        },
        {
          at: [0.93, 0.4],
          radius: [5, 6],
          ground: "sand",
        },
        {
          at: [0.94, 0.61],
          radius: [4, 4],
          ground: "snow",
        },
        {
          at: [0.6, 0.93],
          radius: [6, 5],
          ground: "badlands",
          town: [0.6, 0.93],
        },
        {
          at: [0.39, 0.94],
          radius: [4, 4],
          ground: "grass",
        },
        {
          at: [0.07, 0.6],
          radius: [5, 6],
          ground: "frosting",
        },
        {
          at: [0.06, 0.39],
          radius: [4, 4],
          ground: "steppe",
        },
      ],
      lakes: [],
    },
  },
  factions: ["humans", "goblins", "lost-world", "undead"],
  setup:
    "Four lords: you as The Realm in the north against the Goblin Horde, the Lost World and the Restless (computer); any faction can take any seat.",
  edits: [
    // A built Shipyard at each start (as on the Tenfold Shore).
    {
      op: "set",
      id: "town-1",
      at: [53, 21],
      data: { shipyard: true },
      note: "The Realm's harbour: a Shipyard built from the first day.",
    },
    {
      op: "set",
      id: "town-2",
      at: [88, 53],
      data: { shipyard: true },
      note: "The Goblin Horde's harbour: a Shipyard built from the first day.",
    },
    {
      op: "set",
      id: "town-3",
      at: [53, 87],
      data: { shipyard: true },
      note: "The Lost World's harbour: a Shipyard built from the first day.",
    },
    {
      op: "set",
      id: "town-4",
      at: [21, 53],
      data: { shipyard: true },
      note: "The Restless's harbour: a Shipyard built from the first day.",
    },
    // The neutral towns, each on its own faction's ground where it has
    // one: all six factions hold a town.
    {
      op: "set",
      id: "town-5",
      at: [77, 34],
      data: { faction: "dwarves", name: "Emberholm" },
      note: "The north-eastern headland's town: the Deepforge on its own lava.",
    },
    {
      op: "set",
      id: "town-6",
      at: [78, 75],
      data: { faction: "candy", name: "Brittle Harbour" },
      note: "The south-eastern headland's town: a Candy port on its own frosting.",
    },
    {
      op: "set",
      id: "town-7",
      at: [32, 78],
      data: { faction: "lost-world", name: "Fernmouth" },
      note: "The south-western headland's town: the Lost World in the swamp beside its jungle.",
    },
    {
      op: "set",
      id: "town-8",
      at: [29, 32],
      data: { faction: "humans", name: "Rimewatch" },
      note: "The north-western headland's town: a Realm frontier fort in the snow, beside the Realm's meadows.",
    },
    {
      op: "set",
      id: "town-9",
      at: [42, 8],
      data: { faction: "undead", name: "Gallowmere" },
      note: "The northern town isle: the Restless on their own wastes, out in the sea.",
    },
    {
      op: "set",
      id: "town-10",
      at: [63, 99],
      data: { faction: "goblins", name: "Scrapjaw" },
      note: "The southern town isle: a Horde camp on its own badlands, out in the sea.",
    },
    // Fair starts. The Restless's nearest ore pit stood 1.1 days out, the
    // Realm's nearest essence 1.55 days: a guarded ore pit by the Restless
    // and a guarded essence spring in the Realm's western meadow. The Lost
    // World had two free mines within two days, the others three: an open
    // ore pit by its town.
    {
      op: "add",
      id: "mine-ore-restless",
      type: "ore-pit",
      at: [17, 56],
      data: { resource: "ore" },
      note: "An ore pit on the shore south-west of the Restless's town.",
    },
    {
      op: "guard",
      id: "monster-ore-restless",
      at: [18, 57],
      tier: 2,
      count: 20,
      value: 1500,
      guards: ["mine-ore-restless"],
      note: "Its guard: 20 tier-2 creatures.",
    },
    {
      op: "add",
      id: "mine-essence-realm",
      type: "essence-spring",
      at: [43, 29],
      data: { resource: "essence" },
      note: "An essence spring in the Realm's western meadow.",
    },
    {
      op: "guard",
      id: "monster-essence-realm",
      at: [43, 30],
      tier: 3,
      count: 17,
      value: 2500,
      guards: ["mine-essence-realm"],
      note: "Its guard: 17 tier-3 creatures.",
    },
    {
      op: "add",
      id: "mine-ore-lost-world",
      type: "ore-pit",
      at: [55, 85],
      data: { resource: "ore" },
      note: "An open ore pit east of the Lost World's town.",
    },
    // Free loot within two days: the Realm had 7350, the Restless 11800,
    // the others 9750 and 10450.
    {
      op: "add",
      id: "chest-realm-a",
      type: "treasure-chest",
      at: [50, 22],
      data: { resource: "gold", amount: 1000, chest: true, xp: 1000 },
      note: "A chest west of the Realm's town.",
    },
    {
      op: "add",
      id: "chest-realm-b",
      type: "treasure-chest",
      at: [55, 24],
      data: { resource: "gold", amount: 1000, chest: true, xp: 1000 },
      note: "A chest south-east of the Realm's town.",
    },
    {
      op: "add",
      id: "chest-realm-c",
      type: "treasure-chest",
      at: [51, 19],
      data: { resource: "gold", amount: 1000, chest: true, xp: 1000 },
      note: "A chest on the shore north-west of the Realm's town.",
    },
    {
      op: "remove",
      id: "chest-4",
      at: [27, 46],
      note: "A chest north-east of the Restless's town, the richest home of free loot.",
    },
    // The Restless's Legendary Odd Cufflink lay 1.4 days out: a Grand
    // piece instead, under a guard of its class.
    {
      op: "set",
      id: "loose-artifact-17",
      at: [5, 45],
      data: { artifact: "iou-pad", value: 4000 },
      note: "The Restless's strange thing: the IOU Pad on the steppe isle (was the Odd Cufflink, a Legendary piece 1.4 days out by sea).",
    },
    {
      op: "set",
      id: "monster-134",
      at: [5, 44],
      data: { tier: 6, count: 8, value: 6000 },
      note: "Its guard: 8 tier-6 creatures (was 37, a Legendary's guard).",
    },
    // The Horde's stables walled in the shipwright's door: they move west
    // of its town.
    {
      op: "remove",
      id: "stables-4",
      at: [89, 49],
      note: "The stables north of the Horde's town, in the shipwright's door.",
    },
    {
      op: "add",
      id: "stables-horde",
      type: "stables",
      at: [81, 52],
      data: {},
      note: "The Horde's stables, west of its town by the road.",
    },
    {
      op: "add",
      id: "chest-horde",
      type: "treasure-chest",
      at: [87, 51],
      data: { resource: "gold", amount: 1000, chest: true, xp: 1000 },
      note: "A chest north-west of the Horde's town (its free loot was the least, 8750).",
    },
    // The two isles with nothing to sail for get sea Wonders.
    {
      op: "add",
      id: "artifact-meadow-isle",
      type: "loose-artifact",
      at: [40, 104],
      data: { artifact: "corsairs-cutlass", value: 6000 },
      note: "The meadow isle in the southern sea, west of Scrapjaw: a Corsair's Cutlass.",
    },
    {
      op: "guard",
      id: "monster-meadow-isle",
      at: [39, 104],
      tier: 5,
      count: 6,
      value: 6000,
      guards: ["artifact-meadow-isle"],
      note: "Its guard: 6 tier-5 creatures.",
    },
    {
      op: "add",
      id: "artifact-jungle-isle",
      type: "loose-artifact",
      at: [64, 5],
      data: { artifact: "ship-in-a-bottle", value: 6000 },
      note: "The jungle isle in the northern sea, east of Gallowmere: a Ship in a Bottle.",
    },
    {
      op: "guard",
      id: "monster-jungle-isle",
      at: [63, 5],
      tier: 5,
      count: 6,
      value: 6000,
      guards: ["artifact-jungle-isle"],
      note: "Its guard: 6 tier-5 creatures.",
    },
    // Signs at each start, at the Hold and on the two town isles.
    {
      op: "add",
      id: "sign-realm",
      type: "sign",
      at: [55, 22],
      data: {
        text: "THE NORTH QUARTER. South: the steppe, then the desert and the Warlord's Hold. North-east: Emberholm in the lava. North-west: Rimewatch in the snow. Your Shipyard is open.",
      },
      note: "A sign by the Realm's town.",
    },
    {
      op: "add",
      id: "sign-horde",
      type: "sign",
      at: [90, 54],
      data: {
        text: "EAST QUARTER. OURS. West: grass, sand, the Hold. Down the coast: candy people. Water: boats. Boats: also ours. - The Boss",
      },
      note: "A sign by the Horde's town.",
    },
    {
      op: "add",
      id: "sign-lost-world",
      type: "sign",
      at: [51, 86],
      data: {
        text: "THE SOUTH QUARTER. North: the steppe, then the desert and the Hold. West: Fernmouth in the swamp. Out in the warm sea, a Horde camp on its own rock.",
      },
      note: "A sign by the Lost World's town.",
    },
    {
      op: "add",
      id: "sign-restless",
      type: "sign",
      at: [19, 55],
      data: {
        text: "THE WEST QUARTER. East: the jungle, then the Hold. The quick live to the north and south of you. They will not stay quick.",
      },
      note: "A sign by the Restless's town.",
    },
    {
      op: "add",
      id: "sign-crown",
      type: "sign",
      at: [50, 51],
      data: {
        text: "THE CROWN. Four roads meet in this desert and four lords want them. The Warlord's Hold keeps the middle until one of them takes it.",
      },
      note: "A sign in the desert by the Hold.",
    },
    {
      op: "add",
      id: "sign-gallowmere",
      type: "sign",
      at: [44, 6],
      data: {
        text: "GALLOWMERE. The isle of the hanged, the drowned and the merely late. All ships welcome; few leave.",
      },
      note: "A sign on the northern town isle.",
    },
    {
      op: "add",
      id: "sign-scrapjaw",
      type: "sign",
      at: [61, 99],
      data: {
        text: "SCRAPJAW. Best rock in the sea. Fish, gold, fights. Knock first. - Not The Boss",
      },
      note: "A sign on the southern town isle.",
    },
    // A find near each start, and a guarded one at the Hold.
    {
      op: "add",
      id: "event-tile-realm",
      type: "event-tile",
      at: [52, 24],
      data: {
        text: "A quartermaster's cart with one wheel off, and a purse the quartermaster will not be needing.",
        prize: { gold: 750, wood: 5 },
        value: 1250,
      },
      note: "A small find by the Realm's start.",
    },
    {
      op: "add",
      id: "event-tile-horde",
      type: "event-tile",
      at: [85, 52],
      data: {
        text: "A quartermaster's cart. No quartermaster. Still a purse. Good cart.",
        prize: { gold: 750, wood: 5 },
        value: 1250,
      },
      note: "The same find by the Horde's start.",
    },
    {
      op: "add",
      id: "event-tile-lost-world",
      type: "event-tile",
      at: [55, 89],
      data: {
        text: "A quartermaster's cart, overgrown with creepers. The purse in it has kept better than he did.",
        prize: { gold: 750, wood: 5 },
        value: 1250,
      },
      note: "The same find by the Lost World's start.",
    },
    {
      op: "add",
      id: "event-tile-restless",
      type: "event-tile",
      at: [23, 55],
      data: {
        text: "A quartermaster's cart, and the quartermaster, who is glad to hand over his purse now that he has no use for it.",
        prize: { gold: 750, wood: 5 },
        value: 1250,
      },
      note: "The same find by the Restless's start.",
    },
    {
      op: "add",
      id: "event-tile-crown",
      type: "event-tile",
      at: [55, 51],
      data: {
        text: "The old king's crown-keepers still guard the regalia of a crown that was split four ways. They will part with the coin, not the grudge.",
        prize: { gold: 2000, xp: 1500 },
        guard: [{ creature: "winder", count: 14 }],
        value: 3950,
      },
      note: "A guarded event beside the Hold: 14 winders (2870).",
    },
    // Bead bzc.249: every guard has a floor (bzc.244), so the first fights
    // follow the number of guards within two days: the western start had
    // 20 of them against 31, 33 and 34. Shrines, wells and huts by it (and
    // a few by the Horde) get a guard of their own.
    ...siteGuards([
      ["school-shrine-22", [26, 45], "A school shrine north of the Restless"],
      ["school-shrine-18", [29, 52], "A school shrine east of the Restless"],
      ["school-shrine-19", [22, 41], "A school shrine in the northern wastes"],
      ["learning-stone-4", [27, 38], "A learning stone on the snow's edge"],
      ["stray-hut-14", [28, 41], "A stray hut beside it"],
      ["seer-hut-13", [28, 35], "A seer's hut on the snow"],
      ["stray-hut-15", [32, 40], "A stray hut in the north-eastern wastes"],
      ["mana-well-7", [32, 47], "A mana well in the eastern wastes"],
      ["school-shrine-21", [22, 38], "A school shrine further north"],
      ["school-shrine-8", [77, 48], "A school shrine north-west of the Horde"],
      ["scholar-2", [69, 52], "A scholar west of the Horde"],
      ["seer-hut-4", [65, 54], "A seer's hut beyond him"],
    ]),
  ],
};

/** Bead bzc.289: generated towns made player 0's, each of its own faction. */
function homeTowns(
  list: ReadonlyArray<
    readonly [
      id: string,
      at: XY,
      faction: FactionId,
      name: string,
      where: string,
    ]
  >,
): MapEdit[] {
  return list.map(([id, at, faction, name, where]) => ({
    op: "set",
    id,
    at,
    data: { owner: 0, home: true, faction, name },
    note: `A home town of the ${faction} ${where}.`,
  }));
}

/** Bead bzc.289: six weak creatures camping near each listed town. */
function weakBands(
  list: ReadonlyArray<readonly [town: FactionId, at: XY, creature: string]>,
): MapEdit[] {
  return list.map(([town, at, creature]) => ({
    op: "guard",
    id: `band-${town}`,
    at,
    creature,
    count: 6,
    value: 0,
    guards: [],
    note: `A weak band near the ${town} town, for a quick battle.`,
  }));
}

/**
 * The demo map (bead bzc.289): six towns, one of each faction on its own
 * ground, all the player's, ringed close by roads on one small island. No
 * rival and no goal: a map to look through every town and its screens on.
 */
const GRAND_TOUR: NamedMapDef = {
  id: "grand-tour",
  name: "The Grand Tour",
  intro:
    "A demo, not a match. Six factions share one island and all six towns are yours: Oathmere, Lychgate, Grabbit, Kettlehold, Sugarloaf and Stonejaw, each with a hero at home. The treasury pays for everything, a town may put up any number of buildings a day, and one button finishes a town at a stroke. A weak band camps near each town for a quick battle. No rivals, nothing to win.",
  size: "SM",
  // The generator's two starts are two of the six towns.
  players: 2,
  seed: 230,
  gen: {
    current: true,
    water: "inland",
    secondaryShare: [0, 0],
    guardsByHand: true,
    chart: {
      wobble: 2.5,
      // Clockwise from the north-west corner; the points above the map keep
      // its top edge land. Each side town has the sea at its back.
      land: [
        [0.13, -0.05],
        [0.87, -0.05],
        [0.9, 0.14],
        [0.87, 0.3],
        [0.89, 0.46],
        [0.87, 0.64],
        [0.89, 0.76],
        [0.76, 0.81],
        [0.63, 0.77],
        [0.5, 0.81],
        [0.37, 0.77],
        [0.24, 0.81],
        [0.11, 0.76],
        [0.13, 0.64],
        [0.11, 0.46],
        [0.13, 0.3],
        [0.1, 0.14],
      ],
      // 0-1: the generator's starts; 2-5: the other towns; 6: the Hold.
      zones: [
        {
          at: [0.5, 0.68],
          role: "start",
          player: 0,
          ground: "grass",
          town: [0.5, 0.72],
        },
        {
          at: [0.23, 0.3],
          role: "start",
          player: 1,
          ground: "wasteland",
          town: [0.19, 0.33],
        },
        { at: [0.5, 0.4], role: "town", ground: "badlands", town: [0.5, 0.41] },
        {
          at: [0.77, 0.3],
          role: "town",
          ground: "volcanic",
          town: [0.81, 0.33],
        },
        {
          at: [0.23, 0.66],
          role: "town",
          ground: "frosting",
          town: [0.19, 0.64],
        },
        {
          at: [0.77, 0.66],
          role: "town",
          ground: "jungle",
          town: [0.81, 0.64],
        },
        { at: [0.5, 0.09], role: "hold", ground: "sand", town: [0.5, 0.1] },
      ],
      links: [
        [0, 2],
        [0, 4],
        [0, 5],
        [1, 2],
        [1, 4],
        [2, 3],
        [3, 5],
        [2, 6],
      ],
      isles: [{ at: [0.68, 0.92], radius: [6, 2.5], ground: "snow" }],
      lakes: [],
    },
  },
  factions: ["humans", "undead"],
  setup:
    "pick any faction: you hold a town of each, and the game opens on your pick.",
  demo: { treasury: { gold: 900000, wood: 2000, ore: 1500, essence: 600 } },
  edits: [
    {
      op: "remove",
      id: "coral-grotto-2",
      at: [38, 42],
      note: "A grotto shut in by the snow isle's woods, out of a ship's reach.",
    },
    // Every home town brings its own hero.
    {
      op: "remove",
      id: "hero-start-0",
      at: [22, 35],
      note: "The home towns bring their own heroes.",
    },
    {
      op: "remove",
      id: "hero-start-1",
      at: [9, 16],
      note: "The home towns bring their own heroes.",
    },
    ...homeTowns([
      ["town-1", [22, 34], "humans", "Oathmere", "in the southern meadows"],
      ["town-2", [9, 15], "undead", "Lychgate", "in the western wastes"],
      [
        "town-3",
        [23, 19],
        "goblins",
        "Grabbit",
        "in the badlands, the one inland town",
      ],
      ["town-4", [38, 15], "dwarves", "Kettlehold", "beside the lava"],
      ["town-5", [9, 30], "candy", "Sugarloaf", "on the frosting"],
      ["town-6", [38, 32], "lost-world", "Stonejaw", "in the jungle"],
    ]),
    // Six tier-1 creatures each, about a quarter of a starting army, off
    // the roads: a battle for whoever wants one.
    ...weakBands([
      ["humans", [26, 36], "goblin"],
      ["undead", [9, 18], "gingerbread-man"],
      ["goblins", [24, 22], "squire"],
      ["dwarves", [41, 17], "caveman"],
      ["candy", [8, 32], "skeleton"],
      ["lost-world", [41, 34], "tinker"],
    ]),
  ],
};

export const NAMED_MAPS: readonly NamedMapDef[] = [
  KEEPERS_TOLL,
  HOURGLASS_MARCHES,
  NINEFOLD_LANDFALL,
  CARTOGRAPHERS_FOLLY,
  SALTGLASS_ISLES,
  TENFOLD_SHORE,
  QUARTERED_CROWN,
  GRAND_TOUR,
];

/** The named maps a match is played on: all but the demo maps. */
export const MATCH_MAPS: readonly NamedMapDef[] = NAMED_MAPS.filter(
  (m) => m.demo === undefined,
);
