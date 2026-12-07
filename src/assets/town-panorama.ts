/**
 * The town panorama (beads border_marches-bzc.265 and bzc.266): one empty
 * 640 x 320 landscape per faction and separate transparent building
 * sprites in the same pixel size, placed at fixed slots and drawn back to
 * front by what the town has built, as on the town screens of Heroes of
 * Might and Magic III. It is the town screen of every faction that has a
 * layout here (the Realm since bzc.266); `?townpano=0` shows the old one.
 *
 * A slot holds one building family, lowest stage first (the Magic Guild's
 * levels, Palisade, Keep and Royal Castle, the three halls); the highest
 * stage built is the one drawn. A Drill is an add-on slot anchored to its
 * dwelling's slot (`addOnTo`), so it always stands beside it. Harbour slots
 * are `coastal`: drawn only in a town with a dock.
 *
 * Studio set `art/sets/town-panorama`; buildings without a panorama sprite
 * fall back to their 64 x 64 town-screen sprite (`building-<faction>-<id>`),
 * which shares the map towns' style. Each faction's layout is plain data in
 * `src/assets/panoramas/<faction>.ts`, registered in PANORAMA_LAYOUTS
 * below; adding a faction is data alone (docs/art/classes/towns.md, "Town
 * panorama"). The town screen and the mock-up script
 * (`tools/art/town-panorama-mockup.mjs`) compose the same scene.
 */
import type { ImageAsset } from "./manifest";
import type { TownArtFaction } from "./town-buildings";
import { CANDY_PANORAMA } from "./panoramas/candy.ts";
import { DEEPFORGE_PANORAMA } from "./panoramas/dwarves.ts";
import { HORDE_PANORAMA } from "./panoramas/goblins.ts";
import { LOST_WORLD_PANORAMA } from "./panoramas/lost-world.ts";
import { REALM_PANORAMA } from "./panoramas/humans.ts";
import { RESTLESS_PANORAMA } from "./panoramas/undead.ts";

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

/**
 * A place in the panorama. x is the sprite's centre and y its bottom row,
 * in panorama pixels; for an add-on (`addOnTo`) they are offsets from that
 * slot's anchor.
 */
export interface PanoramaSlot {
  readonly id: string;
  readonly stages: readonly PanoramaStage[];
  readonly x: number;
  readonly y: number;
  /** An add-on (a Drill): the slot it stands beside. */
  readonly addOnTo?: string;
  /** A harbour slot, drawn only in a town with a dock. */
  readonly coastal?: boolean;
}

export interface PanoramaLayout {
  readonly faction: TownArtFaction;
  /** Panorama sprites and their sizes (the derived files). */
  readonly sprites: Readonly<Record<string, readonly [number, number]>>;
  readonly slots: readonly PanoramaSlot[];
}

/** The factions with a panorama town screen. */
export const PANORAMA_LAYOUTS: Readonly<
  Partial<Record<TownArtFaction, PanoramaLayout>>
> = {
  candy: CANDY_PANORAMA,
  dwarves: DEEPFORGE_PANORAMA,
  goblins: HORDE_PANORAMA,
  humans: REALM_PANORAMA,
  "lost-world": LOST_WORLD_PANORAMA,
  undead: RESTLESS_PANORAMA,
};

/** The panorama of a faction's town screen, or undefined (not drawn yet). */
export function panoramaLayout(faction: string): PanoramaLayout | undefined {
  return PANORAMA_LAYOUTS[faction as TownArtFaction];
}

/** A slot's anchor in panorama pixels (an add-on's from its parent's). */
export function slotAnchor(
  layout: PanoramaLayout,
  slot: PanoramaSlot,
): { x: number; y: number } {
  if (slot.addOnTo === undefined) return { x: slot.x, y: slot.y };
  const parent = layout.slots.find((s) => s.id === slot.addOnTo);
  if (parent === undefined || parent.addOnTo !== undefined)
    throw new Error(`panorama slot ${slot.id}: no base slot ${slot.addOnTo}`);
  return { x: parent.x + slot.x, y: parent.y + slot.y };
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
  /** The building it shows. */
  readonly building: string;
  readonly key: string;
  readonly x: number;
  readonly y: number;
}

export interface PanoramaSceneOptions {
  /** The town has a dock: its harbour slots are drawn. */
  readonly coastal?: boolean;
}

/**
 * The pieces of a town's panorama, back to front: for each slot the
 * highest stage built (its panorama sprite, or the 64 px building sprite).
 * Sorted by bottom row, so a piece nearer the viewer covers the ones
 * behind it; ties keep the layout's order.
 */
export function panoramaScene(
  layout: PanoramaLayout,
  built: readonly string[],
  opts: PanoramaSceneOptions = {},
): PanoramaPiece[] {
  const has = new Set(built);
  const pieces: PanoramaPiece[] = [];
  for (const slot of layout.slots) {
    if (slot.coastal === true && opts.coastal !== true) continue;
    const stage = [...slot.stages].reverse().find((s) => has.has(s.building));
    if (stage === undefined) continue;
    const { x, y } = slotAnchor(layout, slot);
    pieces.push({
      slot: slot.id,
      building: stage.building,
      key: stageKey(layout.faction, stage),
      x,
      y,
    });
  }
  return pieces
    .map((p, i) => ({ p, i }))
    .sort((a, b) => a.p.y - b.p.y || a.i - b.i)
    .map(({ p }) => p);
}
