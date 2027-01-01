/**
 * Content icons (bead border_marches-bzc.17, docs/art/classes/icons.md):
 * 32x32 symbols for spells, artifacts, skills, feats, vows, conditions,
 * ground, primary stats and school emblems, and 16x16 condition variants for
 * battle overlays. Every file is an `outputs[]` entry of a studio set
 * `art/sets/icons-*`, generated at its native size (never downscaled or
 * mirrored). Artifacts, spells, skills, feats and vows are redrawn at
 * 64x64 in the map-pickup style ({@link ICONS_64}, sets `art/sets/icons-64*`,
 * beads bzc.233-238); bead bzc.241 dropped their 32 px symbols, so those
 * kinds have 64 px files only (and a 32 px fallback for unknown ids).
 *
 * Look icons up by content id with {@link iconFor}; ids are the catalogue
 * names in kebab case ({@link contentId}). An id without its own icon gets
 * its kind's fallback, so callers never need a placeholder of their own.
 * Frames are drawn by code (src/ui/icons.ts) from {@link IconFrame}, never
 * baked into the art.
 */
import catalogueJson from "./icon-catalogue.json";
import type { ImageAsset } from "./manifest";

export type IconKind =
  | "spell"
  | "artifact"
  | "condition"
  | "ground"
  | "skill"
  | "feat"
  | "vow"
  | "stat"
  | "school";

export const ICON_KINDS: readonly IconKind[] = [
  "spell",
  "artifact",
  "condition",
  "ground",
  "skill",
  "feat",
  "vow",
  "stat",
  "school",
];

export type SchoolId = "bloom" | "accord" | "clock" | "hush" | "storm";
export type ArtifactGrade =
  "trinket" | "wonder" | "cursed" | "piece" | "marvel" | "consumable";
export type FrameId = SchoolId | ArtifactGrade | "skill" | "feat" | "vow";

/** A frame drawn around a 32 px icon: 2 px border, 1 px bevel lit bottom-left. */
export interface IconFrame {
  readonly id: FrameId;
  readonly colour: string;
  readonly shadow: string;
  readonly light: string;
}

const frame = (
  id: FrameId,
  colour: string,
  shadow: string,
  light: string,
): IconFrame => ({ id, colour, shadow, light });

/** Frame colours; the table in docs/art/classes/icons.md is the same. */
export const ICON_FRAMES: Readonly<Record<FrameId, IconFrame>> = {
  bloom: frame("bloom", "#4caf50", "#2e7d32", "#a5d6a7"),
  accord: frame("accord", "#3f7fd9", "#24508f", "#a9c8f5"),
  clock: frame("clock", "#d4a017", "#8a6508", "#f5dc7a"),
  hush: frame("hush", "#8a63b8", "#4e3270", "#cdb4ea"),
  storm: frame("storm", "#d9472b", "#8e2414", "#f5a08f"),
  trinket: frame("trinket", "#b07a45", "#6e4522", "#e0b98c"),
  wonder: frame("wonder", "#aab4c2", "#5d6878", "#e6ebf2"),
  cursed: frame("cursed", "#7d9a2c", "#3d4d12", "#c7dd7a"),
  piece: frame("piece", "#e8b923", "#9a7208", "#fff0a8"),
  marvel: frame("marvel", "#ff9f1a", "#a8520a", "#ffd9a0"),
  consumable: frame("consumable", "#c9b38a", "#7d6a45", "#efe3c4"),
  skill: frame("skill", "#8c96a6", "#4a5260", "#d3d9e2"),
  feat: frame("feat", "#2fa39a", "#17605a", "#a3e3dc"),
  vow: frame("vow", "#5a6273", "#2b303b", "#a9b1c2"),
};

/** One catalogue entry (src/assets/icon-catalogue.json, built from docs/design). */
export interface IconContent {
  readonly name: string;
  readonly frame: FrameId | null;
  readonly school?: SchoolId | null;
  readonly grade?: ArtifactGrade;
}

const CATALOGUE = catalogueJson as unknown as Readonly<
  Record<IconKind, Readonly<Record<string, IconContent>>>
>;

/** Every content id of a kind, in catalogue order. */
export function iconIds(kind: IconKind): readonly string[] {
  return Object.keys(CATALOGUE[kind]);
}

/** The catalogue entry of a content id, or undefined. */
export function iconContent(
  kind: IconKind,
  id: string,
): IconContent | undefined {
  const table = CATALOGUE[kind];
  return Object.hasOwn(table, id) ? table[id] : undefined;
}

/** Kebab-case content id of a catalogue name: "Ringmaster's Whip" -> "ringmasters-whip". */
export function contentId(name: string): string {
  return name
    .toLowerCase()
    .replace(/\(cursed\)/g, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export interface IconAsset extends ImageAsset {
  readonly category: "icon";
  readonly kind: IconKind | "fallback" | "marker" | "page";
  /** Content id (or, for a fallback, the kind it stands in for). */
  readonly id: string;
}

/**
 * Content ids that have no icon of their own (they resolve to their kind's
 * fallback). Kept empty when every id is covered.
 */
export const ICON_MISSING: Readonly<Record<IconKind, readonly string[]>> = {
  spell: [],
  artifact: [],
  condition: [],
  ground: [],
  skill: [],
  feat: [],
  vow: [],
  stat: [],
  school: [],
};

/**
 * Folder under public/assets/icons/ per kind; a kind with 64 px redraws
 * keeps its files under `<folder>-64/`.
 */
const FOLDER: Readonly<Record<IconKind, string>> = {
  spell: "spells",
  artifact: "artifacts",
  condition: "conditions",
  ground: "ground",
  skill: "skills",
  feat: "feats",
  vow: "vows",
  stat: "stats",
  school: "schools",
};

function iconAsset(
  kind: IconAsset["kind"],
  id: string,
  folder: string,
  size: number,
): IconAsset {
  return {
    key: `icon-${folder}-${id}`,
    path: `assets/icons/${folder}/${id}.png`,
    w: size,
    h: size,
    category: "icon",
    kind,
    id,
  };
}

/**
 * Content ids redrawn at 64 x 64 (bead bzc.233, docs/art/classes/icons.md
 * "Icons at 64 px"), files under `<folder>-64/`: every skill, feat and vow
 * (bead bzc.237, set `art/sets/icons-64-heroes`), spell (bead bzc.238, set
 * `art/sets/icons-64-spells`) and artifact (bead bzc.236, set
 * `art/sets/icons-64-artifacts`). A kind listed here has no 32 px symbols
 * (dropped in bead bzc.241); the others keep theirs in {@link ICON_ASSETS}.
 */
export const ICONS_64: Readonly<Partial<Record<IconKind, readonly string[]>>> =
  {
    artifact: [
      "tin-sabre",
      "parade-sword",
      "ringmasters-whip",
      "pot-lid",
      "tollgate-door",
      "manhole-cover",
      "reading-glasses",
      "thinking-cap",
      "second-best-breastplate",
      "star-chart-robe",
      "sprig-pendant",
      "sealing-wax-locket",
      "fob-chain",
      "mourning-brooch",
      "lightning-glass-bead",
      "four-leaf-buttonhole",
      "regimental-sash",
      "clerks-cape",
      "oilskin-of-deep-pockets",
      "knuckle-dusters",
      "signet-of-the-minor-office",
      "moneylenders-ring",
      "seven-furlong-boots",
      "sensible-shoes",
      "galoshes",
      "lucky-penny",
      "brass-bugle",
      "spyglass",
      "thermos-of-strong-tea",
      "scholars-bookmark",
      "winters-pocket-watch",
      "sextons-spade",
      "the-bellhops-cap",
      "tinderbox",
      "watering-can",
      "gardeners-apron",
      "thornmail-vest",
      "hedge-clipper-shears",
      "cider-flask",
      "notarys-seal",
      "umbrella-of-state",
      "lightning-rod",
      "pressed-olive-branch",
      "drum-majors-baton",
      "metronome-spurs",
      "bailiffs-greatcoat",
      "felt-slippers-of-the-night-shift",
      "bloodstone-ring",
      "leaky-bucket",
      "whetstone-pendant",
      "flypaper-ribbon",
      "pocket-boiler",
      "the-town-bell",
      "money-tree-in-a-pot",
      "quartermasters-wagon-wheel",
      "bottomless-teapot",
      "recruiting-poster",
      "opera-glasses",
      "the-royal-hymnal",
      "the-book-of-the-dead-tired",
      "loud-noises-volume-one",
      "grandmothers-cookbook",
      "the-owners-manual",
      "cave-paintings-portable-edition",
      "the-albatross",
      "coat-of-embers",
      "iou-pad",
      "sleeping-cap-of-the-night-watch",
      "ball-and-chain",
      "the-thirteenth-chime",
      "the-gloves-thumb",
      "the-gloves-lining",
      "the-odd-cufflink",
      "the-upper-bulb",
      "the-lower-bulb",
      "a-pinch-of-sand",
      "the-quill",
      "the-blotter",
      "the-unsigned-treaty",
      "the-torn-corner",
      "bookbinders-thread",
      "the-missing-page",
      "bottled-cheer",
      "jar-of-fair-chances",
      "blue-tonic",
      "road-cordial",
      "fire-eaters-draught",
      "witch-hazel",
      "late-harvest-cordial",
      "elixir-of-hindsight",
      "dog-eared-map",
      "letter-of-safe-conduct",
      "signal-lantern",
      "collapsible-shovel",
      "the-second-left-glove",
      "the-hourglass-with-no-bottom",
      "treaty-ink",
      "the-unspent-page",
      "keystone",
      "captains-tricorne",
      "brass-sextant",
      "mermaids-comb",
      "ship-in-a-bottle",
      "ships-anchor",
      "conch-of-the-deep",
      "corsairs-cutlass",
      "the-drowned-mans-locket",
    ],
    spell: [
      "poultice",
      "thornskin",
      "nettle",
      "feed",
      "regrow",
      "sprout",
      "bramble-row",
      "ripen",
      "orchard-day",
      "second-spring",
      "scapegoat",
      "close-ranks",
      "change-places",
      "share",
      "sign-here",
      "soft-words",
      "sanctuary-oath",
      "take-heart",
      "change-of-heart",
      "the-long-table",
      "first-bell",
      "late-bell",
      "appointment",
      "wind",
      "treacle",
      "quick-march",
      "encore",
      "forced-march",
      "deadline",
      "double-time",
      "hush-now",
      "on-credit",
      "bad-omen",
      "pass-on",
      "lullaby",
      "second-shift",
      "leech-line",
      "curtain-call",
      "pea-soup",
      "everybody-up",
      "jolt",
      "gust",
      "hothead",
      "set-off",
      "broadside",
      "cold-snap",
      "downpour",
      "wildfire",
      "whiteout",
      "the-sky-falls",
      "green-road",
      "second-helping",
      "parley",
      "read-the-seal",
      "borrowed-day",
      "saved-hour",
      "ask-the-dead",
      "dowse",
      "tow-line",
      "opening-salvo",
      "call-the-boat",
      "scuttle",
      "lily-road",
      "fair-wind",
      "tidal-wave",
    ],
    skill: [
      "greencraft",
      "covenant",
      "horology",
      "quietus",
      "stormcalling",
      "onslaught",
      "marksmanship",
      "bulwark",
      "riposte",
      "long-shadow",
      "vanguard",
      "banner",
      "lucky-streak",
      "drill-sergeant",
      "ambush",
      "wayfaring",
      "trailcraft",
      "lookout",
      "deep-wells",
      "quick-study",
      "stewardship",
      "silver-tongue",
      "packrat",
      "wayfinder",
      "seafaring",
    ],
    feat: [
      "spillover",
      "bonfire",
      "long-echo",
      "gleaner",
      "cold-hands",
      "mob-rule",
      "double-or-nothing",
      "seed-bombs",
      "field-surgeon",
      "green-thumb",
      "briar-patch",
      "burr",
      "harvest",
      "windfall",
      "shield-wall",
      "mirror-ward",
      "peace-dividend",
      "quickstep",
      "pile-on",
      "co-signer",
      "compound-interest",
      "gag-rule",
      "bloodletting",
      "thicker-than-water",
      "soaked-powder",
      "chain-lightning",
      "firewalkers",
      "blaze-of-glory",
      "scalding",
    ],
    vow: [
      "vow-of-the-grave",
      "vow-of-the-still-air",
      "vow-of-the-pyre",
      "vow-of-the-opening",
      "vow-of-the-patient",
      "vow-of-silence",
      "vow-of-the-borrowed-book",
      "vow-of-the-unlettered",
      "vow-of-empty-pockets",
      "vow-of-the-barefoot-pilgrim",
      "vow-of-bare-hands",
      "vow-of-flesh-and-blood",
    ],
  };

/**
 * Every 32 px content icon: the kinds without 64 px redraws (conditions,
 * ground, stats and school emblems).
 */
export const ICON_ASSETS: readonly IconAsset[] = ICON_KINDS.filter(
  (kind) => ICONS_64[kind] === undefined,
).flatMap((kind) =>
  iconIds(kind)
    .filter((id) => !ICON_MISSING[kind].includes(id))
    .map((id) => iconAsset(kind, id, FOLDER[kind], 32)),
);

/** Every 64 px content icon ({@link ICONS_64}). */
export const LARGE_ICON_ASSETS: readonly IconAsset[] = ICON_KINDS.flatMap(
  (kind) =>
    (ICONS_64[kind] ?? []).map((id) =>
      iconAsset(kind, id, `${FOLDER[kind]}-64`, 64),
    ),
);

/**
 * 16 px takes: the conditions for stack overlays in battle, the school
 * emblems for keyword boxes and the magic wheel's cards (bead bzc.322.2).
 */
export const SMALL_ICON_ASSETS: readonly IconAsset[] = [
  ...iconIds("condition").map((id) =>
    iconAsset("condition", id, "conditions-16", 16),
  ),
  ...iconIds("school").map((id) => iconAsset("school", id, "schools-16", 16)),
];

/**
 * The school emblems at 64 px, for places that show them that large (the
 * magic wheel, a card's head); lists and bookmarks keep the 32 px ones,
 * which are drawn for that size (bead bzc.322.2).
 */
export const EMBLEM_ICON_ASSETS: readonly IconAsset[] = iconIds("school").map(
  (id) => iconAsset("school", id, "schools-64", 64),
);

/** A battle marker that is not catalogue content (see {@link MARKER_ICONS}). */
export type MarkerId = "shell";

/**
 * Battle markers outside the content catalogue (bead bzc.131): the shell a
 * stack of Mortars lobs (FACTION_DWARVES 5, Lob), drawn on its target hex
 * and as its tile on the battle timeline; 32 px and a 16 px take of its own.
 */
export const MARKER_ICONS: Readonly<
  Record<MarkerId, Readonly<Record<16 | 32, IconAsset>>>
> = {
  shell: {
    32: iconAsset("marker", "shell", "markers", 32),
    16: iconAsset("marker", "shell", "markers-16", 16),
  },
};

/** A creature page outside the catalogue with an icon of its own. */
export interface PageIcon {
  readonly name: string;
  readonly school: SchoolId;
  /** The page's 64 px icon (bead bzc.238), file under `pages-64/`. */
  readonly asset: IconAsset;
  /** Its 32 px symbol, where it had one (War Paint, bead bzc.213). */
  readonly small?: IconAsset;
}

const pageIcon = (name: string, school: SchoolId, id: string): PageIcon => ({
  name,
  school,
  asset: iconAsset("page", id, "pages-64", 64),
});

/**
 * Creature pages outside the catalogue (RULES_V2 2.4 and 2.6), framed in
 * their school's colour; `iconFor("spell", id)` finds them. Since bead
 * bzc.238 each has its own 64 px icon: the Friars' Mend, the Boomshamans'
 * Thunderclap, the Shamans' War Paint (its 32 px take of bead bzc.213
 * stays as `small`) and Last Breath.
 */
export const CREATURE_PAGE_ICONS: Readonly<Record<string, PageIcon>> = {
  mend: pageIcon("Mend", "bloom", "mend"),
  thunderclap: pageIcon("Thunderclap", "storm", "thunderclap"),
  "war-paint": {
    ...pageIcon("War Paint", "bloom", "war-paint"),
    small: iconAsset("page", "war-paint", "pages", 32),
  },
  "last-breath": pageIcon("Last Breath", "hush", "last-breath"),
};

/** A spell of a faction's own spellbook, with its 64 px icon. */
export interface FactionSpellIcon {
  readonly name: string;
  readonly school: SchoolId;
  /** The faction whose Magic Guild always holds it. */
  readonly faction: string;
  readonly asset: IconAsset;
}

/**
 * The 45 new spells of the factions' own spellbooks (bead bzc.305, set
 * `art/sets/icons-64-magic`), by content id, framed in their school's
 * colour; `iconFor("spell", id)` finds them. The other three own spells
 * (Mend, Last Breath and War Paint) are {@link CREATURE_PAGE_ICONS}. They
 * are kept out of the catalogue, whose every spell is one the rules know.
 */
export const FACTION_SPELL_ICONS: Readonly<Record<string, FactionSpellIcon>> =
  Object.fromEntries(
    (
      [
        // Realm
        ["Hold the Line", "accord", "humans"],
        ["Charge!", "accord", "humans"],
        ["Royal Volley", "storm", "humans"],
        ["Royal Pardon", "bloom", "humans"],
        ["Reinforcements", "accord", "humans"],
        ["Shining Armour", "accord", "humans"],
        ["Miracle at Dawn", "bloom", "humans"],
        // Restless
        ["Grave Chill", "hush", "undead"],
        ["Up Again", "hush", "undead"],
        ["Blood Thirst", "hush", "undead"],
        ["Terror", "clock", "undead"],
        ["Plague", "hush", "undead"],
        ["Death's Door", "hush", "undead"],
        ["The Long Night", "hush", "undead"],
        // Goblin Horde
        ["Big Rock", "storm", "goblins"],
        ["Hurry Up!", "clock", "goblins"],
        ["Stink Bomb", "hush", "goblins"],
        ["Mob Rule", "bloom", "goblins"],
        ["Boom Barrel", "storm", "goblins"],
        ["Big Loud Horn", "storm", "goblins"],
        ["Smash Everything!", "storm", "goblins"],
        // Candy Kingdom
        ["Sugar Rush", "clock", "candy"],
        ["Sticky Toffee", "clock", "candy"],
        ["Slice of Cake", "accord", "candy"],
        ["Gingerbread Guard", "accord", "candy"],
        ["Brain Freeze", "clock", "candy"],
        ["Gumball Hail", "clock", "candy"],
        ["Sugar Crash", "clock", "candy"],
        ["Nap Time", "clock", "candy"],
        // Deepforge
        ["Chain Spark", "storm", "dwarves"],
        ["Plate Up", "hush", "dwarves"],
        ["Clockwork Gunners", "clock", "dwarves"],
        ["Overheat", "storm", "dwarves"],
        ["Cannon Shot", "storm", "dwarves"],
        ["Iron Wall", "hush", "dwarves"],
        ["Thunderhead", "storm", "dwarves"],
        ["The Big Red Button", "storm", "dwarves"],
        // Lost World
        ["Hot Rock", "storm", "lost-world"],
        ["Thick Hide", "bloom", "lost-world"],
        ["Call the Pack", "bloom", "lost-world"],
        ["Roar", "accord", "lost-world"],
        ["Blood Frenzy", "bloom", "lost-world"],
        ["Tar Pit", "accord", "lost-world"],
        ["Trample", "bloom", "lost-world"],
        ["The Big One", "storm", "lost-world"],
      ] satisfies readonly (readonly [string, SchoolId, string])[]
    ).map(([name, school, faction]) => {
      const id = contentId(name);
      const asset = iconAsset("spell", id, `${FOLDER.spell}-64`, 64);
      return [id, { name, school, faction, asset }];
    }),
  );

/** One fallback per kind, for ids without an icon of their own. */
export const FALLBACK_ICON_ASSETS: Readonly<Record<IconKind, IconAsset>> =
  Object.fromEntries(
    ICON_KINDS.map((kind) => [
      kind,
      iconAsset("fallback", kind, "fallback", 32),
    ]),
  ) as Record<IconKind, IconAsset>;

/** Every icon file, once (part of the manifest's ALL_ASSETS). */
export const ALL_ICON_ASSETS: readonly IconAsset[] = [
  ...ICON_ASSETS,
  ...LARGE_ICON_ASSETS,
  ...SMALL_ICON_ASSETS,
  ...EMBLEM_ICON_ASSETS,
  ...Object.values(MARKER_ICONS).flatMap((m) => [m[32], m[16]]),
  ...Object.values(CREATURE_PAGE_ICONS).flatMap((page) =>
    page.small === undefined ? [page.asset] : [page.asset, page.small],
  ),
  ...Object.values(FACTION_SPELL_ICONS).map((spell) => spell.asset),
  ...Object.values(FALLBACK_ICON_ASSETS),
];

const BY_KIND_ID: ReadonlyMap<string, IconAsset> = new Map(
  ICON_ASSETS.map((asset) => [`${asset.kind}:${asset.id}`, asset]),
);
const LARGE_BY_ID: ReadonlyMap<string, IconAsset> = new Map(
  LARGE_ICON_ASSETS.map((asset) => [`${asset.kind}:${asset.id}`, asset]),
);
const EMBLEM_BY_ID: ReadonlyMap<string, IconAsset> = new Map(
  EMBLEM_ICON_ASSETS.map((asset) => [`${asset.kind}:${asset.id}`, asset]),
);
const SMALL_BY_ID: ReadonlyMap<string, IconAsset> = new Map(
  SMALL_ICON_ASSETS.map((asset) => [`${asset.kind}:${asset.id}`, asset]),
);

/** A creature page that borrows a checked-in icon (SPELL_ICON_ALIASES). */
export interface SpellIconAlias {
  readonly name: string;
  readonly school: SchoolId;
  readonly kind: "spell" | "school";
  readonly id: string;
}

/**
 * Creature pages that borrow the icon of a catalogue page or a school
 * emblem, framed in their school's colour. Empty since bead bzc.238 gave
 * Mend, Thunderclap and Last Breath icons of their own
 * ({@link CREATURE_PAGE_ICONS}); kept for a page added later without art.
 */
export const SPELL_ICON_ALIASES: Readonly<Record<string, SpellIconAlias>> = {};

/**
 * Conditions of the factions' spellbooks (MAGIC_V3.md) that borrow the icon
 * of the condition nearest in meaning until they have one of their own: an
 * icon in the catalogue under the condition's id is taken first.
 */
export const CONDITION_ICON_ALIASES: Readonly<Record<string, string>> = {
  // Nap Time's sleep, which nothing ends early (bead bzc.319).
  napping: "asleep",
  // The Candy Kingdom's builds (bead bzc.323.5).
  loose: "quickened",
  uncaught: "fired-up",
};

/**
 * Mighty feats (docs/design/BUILDS.md) that borrow a picture until they have
 * one of their own.
 */
export const FEAT_ICON_ALIASES: Readonly<
  Record<string, { readonly name: string; readonly from: [IconKind, string] }>
> = {
  "whos-next": { name: "Who's Next?", from: ["artifact", "corsairs-cutlass"] },
  "two-at-a-time": { name: "Two at a Time", from: ["spell", "royal-volley"] },
  "ask-questions-later": {
    name: "Ask Questions Later",
    from: ["spell", "hold-the-line"],
  },
  "three-cheers": { name: "Three Cheers", from: ["spell", "forced-march"] },
  "and-again": { name: "And Again!", from: ["spell", "encore"] },
  "one-for-all": { name: "One for All", from: ["spell", "reinforcements"] },
  "as-i-was-saying": { name: "As I Was Saying", from: ["spell", "up-again"] },
  "seconds-please": {
    name: "Seconds, Please",
    from: ["spell", "blood-thirst"],
  },
  "joint-and-several": {
    name: "Joint and Several",
    from: ["spell", "deadline"],
  },
  "room-for-one-more": {
    name: "Room for One More",
    from: ["artifact", "sextons-spade"],
  },
  "pass-it-on": { name: "Pass It On", from: ["artifact", "lucky-penny"] },
  incoming: { name: "Incoming!", from: ["spell", "big-rock"] },
  "one-thing-led-to-another": {
    name: "One Thing Led to Another",
    from: ["spell", "boom-barrel"],
  },
  "you-cant-catch-me": {
    name: "You Can't Catch Me",
    from: ["spell", "sugar-rush"],
  },
  // The Deepforge's builds (bead bzc.323.6).
  "over-the-red-line": {
    name: "Over the Red Line",
    from: ["spell", "overheat"],
  },
  "everybody-hold-hands": {
    name: "Everybody Hold Hands",
    from: ["spell", "chain-spark"],
  },
  "one-big-bite": { name: "One Big Bite", from: ["spell", "slice-of-cake"] },
  "while-you-were-sleeping": {
    name: "While You Were Sleeping",
    from: ["spell", "nap-time"],
  },
};

export interface IconRef {
  readonly kind: IconKind;
  /** The normalised content id. */
  readonly id: string;
  /** Display name from the catalogue (the id when unknown). */
  readonly name: string;
  readonly asset: IconAsset;
  /** The frame to draw around it, or null for an unframed icon. */
  readonly frame: IconFrame | null;
  /** True when the asset is the kind's fallback, not the content's own icon. */
  readonly fallback: boolean;
}

/** The file size to ask {@link iconFor} for: the best one by default. */
export type IconSize = 16 | 32 | 64;

/**
 * The icon of a piece of content, by kind and content id or catalogue name
 * ("bramble-row" or "Bramble Row"). Unknown ids and ids without an icon
 * resolve to the kind's fallback (`fallback: true`); this never throws.
 * Each content id has one icon file: the 64 px redraw for the kinds of
 * {@link ICONS_64}, the 32 px symbol for the others. `size: 16` asks for the
 * 16 px take where one exists (conditions, schools), `size: 64` for a
 * school's 64 px emblem, `size: 16` or `32` for a creature page's 32 px take
 * where one exists (War Paint); otherwise the size is ignored.
 */
export function iconFor(
  kind: IconKind,
  idOrName: string,
  size?: IconSize,
): IconRef {
  const id = contentId(idOrName);
  const page =
    kind === "spell" && Object.hasOwn(CREATURE_PAGE_ICONS, id)
      ? CREATURE_PAGE_ICONS[id]
      : undefined;
  if (page !== undefined)
    return {
      kind,
      id,
      name: page.name,
      asset:
        size === 16 || size === 32 ? (page.small ?? page.asset) : page.asset,
      frame: ICON_FRAMES[page.school],
      fallback: false,
    };
  const factionSpell =
    kind === "spell" && Object.hasOwn(FACTION_SPELL_ICONS, id)
      ? FACTION_SPELL_ICONS[id]
      : undefined;
  if (factionSpell !== undefined)
    return {
      kind,
      id,
      name: factionSpell.name,
      asset: factionSpell.asset,
      frame: ICON_FRAMES[factionSpell.school],
      fallback: false,
    };
  const alias =
    kind === "spell" && Object.hasOwn(SPELL_ICON_ALIASES, id)
      ? SPELL_ICON_ALIASES[id]
      : undefined;
  if (alias !== undefined) {
    const borrowed = iconFor(alias.kind, alias.id, size);
    return {
      ...borrowed,
      kind,
      id,
      name: alias.name,
      frame: ICON_FRAMES[alias.school],
    };
  }
  if (kind === "feat" && Object.hasOwn(FEAT_ICON_ALIASES, id)) {
    const { name, from } = FEAT_ICON_ALIASES[id] as {
      name: string;
      from: [IconKind, string];
    };
    const frame = ICON_FRAMES.feat;
    return { ...iconFor(from[0], from[1], size), kind, id, name, frame };
  }
  const content = iconContent(kind, id);
  if (
    kind === "condition" &&
    content === undefined &&
    Object.hasOwn(CONDITION_ICON_ALIASES, id)
  ) {
    const from = CONDITION_ICON_ALIASES[id] as string;
    return {
      ...iconFor(
        Object.hasOwn(FACTION_SPELL_ICONS, from) ? "spell" : kind,
        from,
        size,
      ),
      kind,
      id,
      name: idOrName,
      frame: null,
    };
  }
  const key = `${kind}:${id}`;
  const own =
    (size === 16 ? SMALL_BY_ID.get(key) : undefined) ??
    (size === 64 ? EMBLEM_BY_ID.get(key) : undefined) ??
    LARGE_BY_ID.get(key) ??
    BY_KIND_ID.get(key);
  const frameId = content?.frame ?? null;
  return {
    kind,
    id,
    name: content?.name ?? idOrName,
    asset: own ?? FALLBACK_ICON_ASSETS[kind],
    frame: frameId === null ? null : ICON_FRAMES[frameId],
    fallback: own === undefined,
  };
}
