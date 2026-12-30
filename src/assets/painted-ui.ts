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

/** The treasure map of the obelisks (src/ui/treasure-map.ts). */
export const TREASURE_MAP = {
  sheet: { path: "assets/ui/treasure-map/sheet.webp", w: 960, h: 645 },
  cross: { path: "assets/ui/treasure-map/cross.webp", w: 64, h: 64 },
  icon: { path: "assets/ui/treasure-map/icon.webp", w: 32, h: 32 },
} as const satisfies Record<string, PaintedPicture>;

/** Every painted picture (the test checks the files). */
export const PAINTED_PICTURES: readonly PaintedPicture[] = [
  ...heroScenePictures(TOWN_ART_FACTIONS),
  ...bookPictures(TOWN_ART_FACTIONS),
  ...Object.values(TREASURE_MAP),
];

export function paintedUrl(picture: PaintedPicture, base: string): string {
  return assetUrl(picture, base);
}
