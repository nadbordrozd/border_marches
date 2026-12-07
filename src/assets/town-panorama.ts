/**
 * The town panorama (bead border_marches-bzc.265, feasibility on the
 * Realm): one empty 640 x 320 landscape per faction and separate
 * transparent building sprites in the same pixel size, placed at fixed
 * slots and drawn back to front by what the town has built, as on the town
 * screens of Heroes of Might and Magic III. A slot holds one building
 * family, lowest stage first (the Magic Guild's levels, Keep then Royal
 * Castle, the three halls); the highest stage built is the one drawn. A
 * dwelling shows its creature beside it.
 *
 * Studio set `art/sets/town-panorama` (an exploration set); buildings
 * without a panorama sprite yet fall back to their 64 x 64 town-screen
 * sprite (`building-<faction>-<id>`), which shares the map towns' style.
 * Pure data and one pure function, so the town screen and the mock-up
 * script (`tools/art/town-panorama-mockup.mjs`) compose the same scene.
 */
import type { ImageAsset } from "./manifest";
import type { TownArtFaction } from "./town-buildings";

/** Native size of a panorama; the screen shows it scaled up, crisp. */
export const PANORAMA_W = 640;
export const PANORAMA_H = 320;

export interface PanoramaAsset extends ImageAsset {
  readonly category: "town-panorama";
  readonly faction: TownArtFaction;
  /** "panorama" for the landscape, else the sprite's name. */
  readonly name: string;
}

/** One stage of a slot: a building id and the sprite drawn for it. */
export interface PanoramaStage {
  readonly building: string;
  /** A panorama sprite name, or null for the 64 px town-screen sprite. */
  readonly sprite: string | null;
  /** The town-screen sprite's id when it differs ("fort-1" is a Palisade). */
  readonly art?: string;
}

/** The asset key of a stage's sprite. */
export function stageKey(
  faction: TownArtFaction,
  stage: PanoramaStage,
): string {
  return stage.sprite === null
    ? `building-${faction}-${stage.art ?? stage.building}`
    : `panorama-${faction}-${stage.sprite}`;
}

/** A place in the panorama; x is the sprite's centre, y its bottom row. */
export interface PanoramaSlot {
  readonly id: string;
  readonly stages: readonly PanoramaStage[];
  readonly x: number;
  readonly y: number;
  /** The creature's unit sprite key and its bottom-centre offset. */
  readonly creature?: {
    readonly unit: string;
    readonly dx: number;
    readonly dy: number;
  };
}

export interface PanoramaLayout {
  readonly faction: TownArtFaction;
  /** Panorama sprites and their sizes (the derived files). */
  readonly sprites: Readonly<Record<string, readonly [number, number]>>;
  readonly slots: readonly PanoramaSlot[];
}

const one = (
  building: string,
  sprite: string | null = null,
): PanoramaStage[] => [{ building, sprite }];

/** The Realm: the keep on the hill, the town spread on the meadow below. */
const REALM: PanoramaLayout = {
  faction: "humans",
  sprites: {
    keep: [76, 114],
    "royal-castle": [128, 128],
    "magic-guild-1": [52, 66],
    "magic-guild-2": [50, 101],
    "magic-guild-3": [62, 128],
    "magic-guild-4": [62, 128],
    "slayers-lodge": [110, 126],
    stables: [121, 114],
    "archery-range": [121, 79],
    marketplace: [94, 65],
    tavern: [90, 83],
    "village-hall": [96, 105],
    "town-hall": [106, 126],
    "city-hall": [114, 127],
  },
  slots: [
    {
      id: "castle",
      stages: [
        { building: "fort-1", sprite: null, art: "palisade" },
        { building: "fort-2", sprite: "keep" },
        { building: "fort-3", sprite: "royal-castle" },
      ],
      x: 330,
      y: 142,
    },
    { id: "round-table", stages: one("round-table"), x: 238, y: 146 },
    { id: "chapel", stages: one("chapel-of-oaths"), x: 420, y: 148 },
    {
      id: "guild",
      stages: [1, 2, 3, 4].map((n) => ({
        building: `magic-guild-${n}`,
        sprite: `magic-guild-${n}`,
      })),
      x: 490,
      y: 172,
    },
    {
      id: "hall",
      stages: [
        { building: "village-hall", sprite: "village-hall" },
        { building: "town-hall", sprite: "town-hall" },
        { building: "city-hall", sprite: "city-hall" },
      ],
      x: 168,
      y: 182,
    },
    { id: "friary", stages: one("friary"), x: 290, y: 192 },
    { id: "tavern", stages: one("tavern", "tavern"), x: 232, y: 226 },
    {
      id: "marketplace",
      stages: one("marketplace", "marketplace"),
      x: 92,
      y: 230,
    },
    { id: "silo", stages: one("resource-silo"), x: 36, y: 262 },
    {
      id: "slayers-lodge",
      stages: one("slayers-lodge", "slayers-lodge"),
      x: 434,
      y: 244,
    },
    { id: "stables", stages: one("stables", "stables"), x: 560, y: 238 },
    { id: "tiltyard", stages: one("tiltyard"), x: 620, y: 262 },
    { id: "tithe-barn", stages: one("tithe-barn"), x: 262, y: 276 },
    { id: "guardroom", stages: one("guardroom"), x: 514, y: 292 },
    { id: "barracks", stages: one("barracks"), x: 454, y: 294 },
    { id: "squires-hall", stages: one("squires-hall"), x: 384, y: 302 },
    {
      id: "archery-range",
      stages: one("archery-range", "archery-range"),
      x: 166,
      y: 310,
    },
    { id: "butts", stages: one("butts"), x: 48, y: 314 },
  ],
};

export const PANORAMA_LAYOUTS: Readonly<
  Partial<Record<TownArtFaction, PanoramaLayout>>
> = { humans: REALM };

/** The panorama of a faction's town screen, or undefined (not drawn yet). */
export function panoramaLayout(faction: string): PanoramaLayout | undefined {
  return PANORAMA_LAYOUTS[faction as TownArtFaction];
}

/** Every file of the panoramas, for the asset manifest. */
export const PANORAMA_ASSETS: readonly PanoramaAsset[] = Object.values(
  PANORAMA_LAYOUTS,
).flatMap((layout): PanoramaAsset[] => [
  {
    key: `panorama-${layout.faction}-panorama`,
    path: `assets/towns/panorama/${layout.faction}/panorama.png`,
    w: PANORAMA_W,
    h: PANORAMA_H,
    category: "town-panorama",
    faction: layout.faction,
    name: "panorama",
  },
  ...Object.entries(layout.sprites).map(([name, [w, h]]): PanoramaAsset => ({
    key: `panorama-${layout.faction}-${name}`,
    path: `assets/towns/panorama/${layout.faction}/${name}.png`,
    w,
    h,
    category: "town-panorama",
    faction: layout.faction,
    name,
  })),
]);

/** One sprite to draw: its asset key and its bottom-centre anchor. */
export interface PanoramaPiece {
  readonly slot: string;
  /** The building it shows (null for a creature). */
  readonly building: string | null;
  /** The building whose dwelling the creature belongs to. */
  readonly of: string;
  readonly key: string;
  readonly x: number;
  readonly y: number;
  readonly kind: "building" | "creature";
}

/**
 * The pieces of a town's panorama, back to front: for each slot the
 * highest stage built (its panorama sprite, or the 64 px building sprite),
 * then the creature of a built dwelling. Sorted by bottom row, so a piece
 * nearer the viewer covers the ones behind it.
 */
export function panoramaScene(
  layout: PanoramaLayout,
  built: readonly string[],
): PanoramaPiece[] {
  const has = new Set(built);
  const pieces: PanoramaPiece[] = [];
  for (const slot of layout.slots) {
    const stage = [...slot.stages].reverse().find((s) => has.has(s.building));
    if (stage === undefined) continue;
    pieces.push({
      slot: slot.id,
      building: stage.building,
      of: stage.building,
      key: stageKey(layout.faction, stage),
      x: slot.x,
      y: slot.y,
      kind: "building",
    });
    if (slot.creature !== undefined)
      pieces.push({
        slot: slot.id,
        building: null,
        of: stage.building,
        key: slot.creature.unit,
        x: slot.x + slot.creature.dx,
        y: slot.y + slot.creature.dy,
        kind: "creature",
      });
  }
  return pieces
    .map((p, i) => ({ p, i }))
    .sort((a, b) => a.p.y - b.p.y || a.i - b.i)
    .map(({ p }) => p);
}
