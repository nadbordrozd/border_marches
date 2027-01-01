/**
 * The painted screens' pictures (bead border_marches-bzc.322.1,
 * docs/art/classes/ui.md): lossless WebP put together from PixelLab masters
 * by `tools/art/painted-ui.mjs` (layouts in `art/ui/`). One picture pixel is
 * one CSS pixel at the scene's own size; nothing here is ever drawn at a
 * size of its own.
 *
 * Not in the manifest: they belong to one screen each, which fetches them
 * when it opens.
 */
import { assetUrl } from "./manifest.ts";
import { TOWN_ART_FACTIONS, type TownArtFaction } from "./town-buildings.ts";

/** Pixels of a painted picture. */
export interface PaintedPicture {
  readonly path: string;
  readonly w: number;
  readonly h: number;
}

const DIR = "assets/ui/hero";

function hero(name: string, w: number, h: number): PaintedPicture {
  return { path: `${DIR}/${name}.webp`, w, h };
}

/** The hero's travelling cabinet, all of its fixed parts in one picture. */
export const HERO_CABINET = hero("cabinet", 996, 744);

/** The emblems on the cabinet's four brass discs. */
export const STAT_EMBLEMS = {
  attack: hero("stat-attack", 64, 64),
  defense: hero("stat-defense", 64, 64),
  power: hero("stat-power", 64, 64),
  lore: hero("stat-lore", 64, 64),
} as const;

/** The round way out of a painted screen. */
export const SCENE_CLOSE = hero("close", 48, 48);
/** A compartment that is still shut. */
export const CABINET_DOOR = hero("door", 60, 60);
/** The sheet a picked item is described on. */
export const PARCHMENT = hero("parchment", 300, 220);
/** The scrap of parchment under a spell in the scroll case. */
export const SCROLL_SHEET = hero("scroll", 60, 60);

function sceneFaction(faction: string): TownArtFaction {
  return TOWN_ART_FACTIONS.find((f) => f === faction) ?? "humans";
}

/** Widths of the back walls: each is a stretch that repeats sideways. */
const WALL_W: Readonly<Record<TownArtFaction, number>> = {
  humans: 228,
  undead: 580,
  dwarves: 362,
  candy: 276,
  goblins: 416,
  "lost-world": 268,
};

/** The room a faction's heroes unpack in: its back wall and its two sides. */
export function sceneRoom(faction: string): {
  wall: PaintedPicture;
  left: PaintedPicture;
  right: PaintedPicture;
} {
  const f = sceneFaction(faction);
  return {
    wall: hero(`wall-${f}`, WALL_W[f], 1080),
    left: hero(`room-${f}-left`, 340, 1080),
    right: hero(`room-${f}-right`, 340, 1080),
  };
}

/** The land a faction's army stands on, along the cabinet's foot. */
export function armyLand(faction: string): PaintedPicture {
  return hero(`land-${sceneFaction(faction)}`, 768, 106);
}

/** What every hero screen is made of, whatever the faction. */
const HERO_SHARED: readonly PaintedPicture[] = [
  HERO_CABINET,
  ...Object.values(STAT_EMBLEMS),
  SCENE_CLOSE,
  CABINET_DOOR,
  PARCHMENT,
  SCROLL_SHEET,
];

/** The pictures of the hero screens of these factions. */
export function heroScenePictures(
  factions: Iterable<string>,
): PaintedPicture[] {
  return [
    ...HERO_SHARED,
    ...[...factions].flatMap((f) => [
      armyLand(f),
      ...Object.values(sceneRoom(f)),
    ]),
  ];
}

// ------------------------------------------------------------ the title

function title(name: string, w: number, h: number): PaintedPicture {
  return { path: `assets/ui/title/${name}.webp`, w, h };
}

/** The whole title scene; its parts are placed in it by pixel. */
export const TITLE_SCENE = { w: 1920, h: 1080 } as const;

/**
 * The title's scene in four parts: the middle is all that a window of
 * 1280x800 shows, so only larger windows fetch the others.
 */
export const TITLE_PARTS = [
  { x: 320, y: 280, picture: title("scene-middle", 1280, 800) },
  { x: 320, y: 0, picture: title("scene-top", 1280, 280) },
  { x: 0, y: 0, picture: title("scene-left", 320, 1080) },
  { x: 1600, y: 0, picture: title("scene-right", 320, 1080) },
] as const;

export const TITLE_KNIGHT = title("knight", 220, 296);
export const TITLE_CLOUD = title("cloud", 304, 88);
/** The signpost's boards: pointing to the left and to the right. */
export const TITLE_BOARDS = {
  left: title("board-left", 250, 48),
  right: title("board-right", 272, 58),
} as const;

// ------------------------------------------------------------ the war table

function war(name: string, w: number, h: number): PaintedPicture {
  return { path: `assets/ui/war-table/${name}.webp`, w, h };
}

export const WAR_TABLE = {
  wood: war("wood", 384, 360),
  cloth: war("cloth", 980, 212),
  sheet: war("sheet", 384, 384),
  /** What lies on the sheet's middle, over the map: weight, dagger, folds. */
  sheetOver: war("sheet-over", 288, 288),
  scrap: war("scrap", 92, 92),
  scroll: war("scroll", 300, 384),
  start: war("start", 272, 88),
  wheel: war("wheel", 104, 104),
  dice: war("dice", 64, 40),
  quill: war("quill", 64, 64),
} as const;

/** The computer players' difficulty as chess pieces. */
export const WAR_LEVELS = {
  easy: war("easy", 64, 80),
  normal: war("normal", 64, 80),
  hard: war("hard", 64, 80),
} as const;

export const WAR_SIZES = {
  S: war("size-s", 64, 64),
  M: war("size-m", 64, 64),
  L: war("size-l", 64, 64),
} as const;

export const WAR_WATERS = {
  none: war("water-none", 64, 64),
  coast: war("water-coast", 64, 64),
  inland: war("water-inland", 64, 64),
  islands: war("water-islands", 64, 64),
} as const;

/** A faction's land as a small painting. */
export function factionPainting(faction: string): PaintedPicture {
  return war(`land-${sceneFaction(faction)}`, 128, 74);
}

/** Everything the New game screen is made of. */
export const WAR_TABLE_PICTURES: readonly PaintedPicture[] = [
  ...Object.values(WAR_TABLE),
  ...Object.values(WAR_LEVELS),
  ...Object.values(WAR_SIZES),
  ...Object.values(WAR_WATERS),
  ...TOWN_ART_FACTIONS.map(factionPainting),
  SCENE_CLOSE,
];

// ------------------------------------------------------- the open book

function book(name: string, w: number, h: number): PaintedPicture {
  return { path: `assets/ui/spellbook/${name}.webp`, w, h };
}

/** The open spellbook: whole on its lectern, and low for the battlefield. */
export const OPEN_BOOK = {
  full: book("open", 956, 602),
  low: book("open-low", 956, 326),
} as const;
/** The strip of paper the pointed spell is read on. */
export const BOOK_SLIP = book("slip", 880, 96);
/** The drawing on a page without spells. */
export const BOOK_CHART = book("chart", 264, 300);
/** The folded corners that turn the page. */
export const BOOK_CORNERS = {
  back: book("corner-back", 36, 32),
  next: book("corner-next", 36, 32),
} as const;

/** The silk bookmarks: a school's, every school's, the wheel's, a half's. */
export const BOOK_RIBBONS = {
  all: book("ribbon-all", 70, 34),
  bloom: book("ribbon-bloom", 70, 34),
  accord: book("ribbon-accord", 70, 34),
  clock: book("ribbon-clock", 70, 34),
  hush: book("ribbon-hush", 70, 34),
  storm: book("ribbon-storm", 70, 34),
  wheel: book("ribbon-wheel", 70, 34),
  tab: book("ribbon-tab", 70, 34),
} as const;

/** The foot of the lectern a faction's book lies on. */
export function lecternLedge(faction: string): PaintedPicture {
  return book(`ledge-${sceneFaction(faction)}`, 996, 144);
}

/** The pictures of the spellbooks and guilds of these factions. */
export function bookPictures(factions: Iterable<string>): PaintedPicture[] {
  return [
    ...Object.values(OPEN_BOOK),
    BOOK_SLIP,
    BOOK_CHART,
    ...Object.values(BOOK_CORNERS),
    ...Object.values(BOOK_RIBBONS),
    ...[...factions].map(lecternLedge),
  ];
}

// ------------------------------------------------------------ the tavern

function tavern(name: string, w: number, h: number): PaintedPicture {
  return { path: `assets/ui/tavern/${name}.webp`, w, h };
}

/** The tavern: a hearth between two booths, and what stands in them. */
export const TAVERN = {
  room: tavern("room", 996, 744),
  /** The gilded frame of a hero for hire, 162 x 194 inside at (32, 32). */
  frame: tavern("frame", 225, 258),
  contract: tavern("contract", 312, 190),
  /** What the innkeeper says, on the chimney breast. */
  speech: tavern("speech", 300, 268),
  host: tavern("host", 152, 232),
  hire: tavern("hire", 252, 64),
} as const;

export const TAVERN_PICTURES: readonly PaintedPicture[] = Object.values(TAVERN);

// ------------------------------------------------------------ the yard

function muster(name: string, w: number, h: number): PaintedPicture {
  return { path: `assets/ui/muster/${name}.webp`, w, h };
}

/** Where creatures are recruited: a town's yard, and a dwelling's outside. */
export const MUSTER = {
  /** The town's: open over the yard and over the army that receives them. */
  stage: muster("stage", 996, 744),
  /** The map dwelling's: one lot of the yard. */
  hire: muster("hire", 748, 500),
  sheet: muster("sheet", 640, 148),
  sheetSmall: muster("sheet-small", 444, 148),
} as const;

/** The yard of a faction's town, under its dwellings and their creatures. */
export function musterYard(faction: string): PaintedPicture {
  return muster(`yard-${sceneFaction(faction)}`, 968, 340);
}

/** Whose yard looks like this ground: a map dwelling stands there. */
const YARD_OF_GROUND: Readonly<Record<string, string>> = {
  jungle: "lost-world",
  swamp: "lost-world",
  badlands: "goblins",
  sand: "goblins",
  volcanic: "goblins",
  wasteland: "undead",
  snow: "dwarves",
  frosting: "candy",
};

/** The yard for a dwelling on `terrain`; meadows and shores are green. */
export function groundYard(terrain: string): PaintedPicture {
  return musterYard(YARD_OF_GROUND[terrain] ?? "humans");
}

/** The pictures of the recruiting yards of these factions' towns. */
export function musterPictures(factions: Iterable<string>): PaintedPicture[] {
  return [
    MUSTER.stage,
    MUSTER.sheet,
    WAR_TABLE.start,
    ...[...factions].flatMap((f) => [musterYard(f), armyLand(f)]),
  ];
}

// ------------------------------------------------------------ the market

function market(name: string, w: number, h: number): PaintedPicture {
  return { path: `assets/ui/market/${name}.webp`, w, h };
}

/** The market stall: its shelves and counter, the trader, the scales. */
export const MARKET = {
  stall: market("stall", 996, 744),
  trader: market("trader", 200, 248),
  scales: market("scales", 262, 206),
} as const;

/** The goods on the stall's shelves. */
export const MARKET_GOODS = {
  gold: market("heap-gold", 128, 104),
  wood: market("heap-wood", 120, 100),
  ore: market("heap-ore", 120, 100),
  essence: market("heap-essence", 120, 100),
} as const;

const AWNING_H: Readonly<Record<TownArtFaction, number>> = {
  humans: 92,
  undead: 110,
  goblins: 110,
  candy: 94,
  dwarves: 98,
  "lost-world": 97,
};

/** The cloth over the stall, in the faction's own colours. */
export function marketAwning(faction: string): PaintedPicture {
  const f = sceneFaction(faction);
  return market(`awning-${f}`, 996, AWNING_H[f]);
}

/** The pictures of the market stalls of these factions' towns. */
export function marketPictures(factions: Iterable<string>): PaintedPicture[] {
  return [
    ...Object.values(MARKET),
    ...Object.values(MARKET_GOODS),
    ...[...factions].map(marketAwning),
    MUSTER.sheet,
    WAR_TABLE.start,
  ];
}

// -------------------------------------------------- the builder's table

function builder(name: string, w: number, h: number): PaintedPicture {
  return { path: `assets/ui/builder/${name}.webp`, w, h };
}

/** Where a town plans its buildings: the plan, the desk under it, a scroll. */
export const BUILDER = {
  desk: builder("desk", 996, 744),
  /** The boards the buildings' tiles hang on, in three rows. */
  board: builder("board", 968, 438),
  /** Closes the harbour's places in a town without a sea. */
  panel: builder("panel", 472, 104),
  /** The slip with a building's picture and price. */
  card: builder("card", 154, 70),
  sheet: builder("sheet", 656, 208),
} as const;

export const BUILDER_PICTURES: readonly PaintedPicture[] = [
  ...Object.values(BUILDER),
  WAR_TABLE.start,
];

// ------------------------------------------------------------ the level-up

function level(name: string, w: number, h: number): PaintedPicture {
  return { path: `assets/ui/level-up/${name}.webp`, w, h };
}

/** A new level: the hero's side of the cabinet, and its three arches. */
export const LEVEL_UP = {
  cabinet: level("cabinet", 936, 594),
  skill: level("card-skill", 224, 520),
  feat: level("card-feat", 224, 520),
  vow: level("card-vow", 224, 520),
} as const;

export const LEVEL_UP_PICTURES: readonly PaintedPicture[] = [
  ...Object.values(LEVEL_UP),
  TAVERN.frame,
  ...Object.values(STAT_EMBLEMS),
];

// ------------------------------------------- the adventure map's side panel

function realm(name: string, w: number, h: number): PaintedPicture {
  return { path: `assets/ui/side-panel/${name}.webp`, w, h };
}

/** The carved piece round the adventure map: the panel and the bar. */
export const SIDE_PANEL = {
  /** Oak boards behind a gilded post, repeating downwards. */
  wood: realm("wood", 320, 346),
  rail: realm("rail", 320, 14),
  /** The bar under the map, repeating sideways. */
  bar: realm("bar", 520, 44),
  crown: realm("crown", 320, 60),
  /** A dark field in a gold line; a frame of any size (border-image 5). */
  cell: realm("cell", 42, 41),
  /** A place with no hero in it, and one with no town. */
  door: realm("door", 66, 50),
  shutters: realm("shutters", 90, 52),
  end: realm("end", 296, 72),
  next: realm("next", 32, 32),
  kingdom: realm("kingdom", 32, 32),
  spells: realm("spells", 32, 32),
  dig: realm("dig", 32, 32),
  log: realm("log", 32, 32),
  menu: realm("menu", 32, 32),
} as const;

/** The treasure map of the obelisks (src/ui/treasure-map.ts). */
export const TREASURE_MAP = {
  sheet: { path: "assets/ui/treasure-map/sheet.webp", w: 960, h: 645 },
  cross: { path: "assets/ui/treasure-map/cross.webp", w: 64, h: 64 },
  icon: { path: "assets/ui/treasure-map/icon.webp", w: 32, h: 32 },
} as const satisfies Record<string, PaintedPicture>;

// ------------------------------------------------------------ the battle

function battle(name: string, w: number, h: number): PaintedPicture {
  return { path: `assets/ui/battle/${name}.webp`, w, h };
}

/** The carved rail at the foot of a battle and the banners over it. */
export const BATTLE_RAIL = {
  /** The oak, repeating sideways. */
  rail: battle("rail", 286, 108),
  /** A hero's frame round a 96 px face. */
  frame: battle("frame", 118, 118),
  disc: battle("disc", 84, 84),
  cell: battle("cell", 42, 41),
  /** The dark plaque of the status line: ends of 43 px, a plain middle. */
  plaque: battle("plaque", 288, 46),
  /** The same for three lines. */
  plaqueTall: battle("plaque-tall", 288, 62),
  /** The parchment a chosen spell is written on. */
  slip: battle("slip", 880, 84),
  lance: battle("lance", 360, 18),
  attacker: battle("banner-attacker", 52, 62),
  defender: battle("banner-defender", 52, 62),
  wait: battle("wait", 64, 64),
  book: battle("book", 64, 64),
  catapult: battle("catapult", 64, 64),
  undo: battle("undo", 32, 32),
  /** The white flag of Retreat. */
  retreat: battle("retreat", 32, 32),
  auto: battle("auto", 32, 32),
  speed: battle("speed", 32, 32),
  log: battle("log", 32, 32),
} as const;

/** Every painted picture (the test checks the files). */
export const PAINTED_PICTURES: readonly PaintedPicture[] = [
  ...Object.values(BATTLE_RAIL),
  ...heroScenePictures(TOWN_ART_FACTIONS),
  ...TITLE_PARTS.map((p) => p.picture),
  TITLE_KNIGHT,
  TITLE_CLOUD,
  ...Object.values(TITLE_BOARDS),
  ...WAR_TABLE_PICTURES,
  ...bookPictures(TOWN_ART_FACTIONS),
  ...Object.values(TREASURE_MAP),
  ...TAVERN_PICTURES,
  ...Object.values(MUSTER),
  ...TOWN_ART_FACTIONS.map(musterYard),
  ...Object.values(MARKET),
  ...Object.values(MARKET_GOODS),
  ...TOWN_ART_FACTIONS.map(marketAwning),
  ...Object.values(BUILDER),
  ...Object.values(LEVEL_UP),
  ...Object.values(SIDE_PANEL),
];

export function paintedUrl(picture: PaintedPicture, base: string): string {
  return assetUrl(picture, base);
}
