/**
 * The town panorama (beads border_marches-bzc.265 and bzc.266): one empty
 * painted landscape per faction (bead bzc.274) and separate transparent
 * building sprites in the same pixel size, placed at fixed slots and drawn back to
 * front by what the town has built, as on the town screens of Heroes of
 * Might and Magic III. It is the town screen of every faction that has a
 * layout here.
 *
 * A slot holds one building family, lowest stage first (the Magic Guild's
 * levels, Palisade, Keep and Royal Castle, the three halls); the highest
 * stage built is the one drawn. A Drill is an add-on slot anchored to its
 * dwelling's slot (`addOnTo`), so it always stands beside it. Harbour slots
 * are `coastal`: drawn only in a town with a dock.
 *
 * Studio sets `art/sets/town-painted-<faction>`; buildings without a panorama sprite
 * fall back to their 64 x 64 town-screen sprite (`building-<faction>-<id>`),
 * which shares the map towns' style. Each faction's layout is plain data in
 * `src/assets/panoramas/<faction>.ts`, registered in PANORAMA_LAYOUTS
 * below; adding a faction is data alone (docs/art/classes/towns.md, "Painted
 * panoramas"). The town screen and the mock-up script
 * (`tools/art/town-panorama-mockup.mjs`) compose the same scene. The Build
 * screen (bzc.273) shows the same sprites: `buildingSprite` finds a
 * building's, `landView` stands it on the layout's `landCrop`.
 */
import type { ImageAsset } from "./manifest";
import type { TownLife } from "./panorama-life.ts";
import type { ShadowColour } from "./panorama-shadow.ts";
import type { TownArtFaction } from "./town-buildings";
import { CANDY_PANORAMA } from "./panoramas/candy.ts";
import { DEEPFORGE_PANORAMA } from "./panoramas/dwarves.ts";
import { HORDE_PANORAMA } from "./panoramas/goblins.ts";
import { LOST_WORLD_PANORAMA } from "./panoramas/lost-world.ts";
import { REALM_PANORAMA } from "./panoramas/humans.ts";
import { RESTLESS_PANORAMA } from "./panoramas/undead.ts";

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
  /**
   * The bare earth painted for it in the landscape: its middle and half
   * sizes, in panorama pixels. Without one, `slotPlot` guesses it from the
   * widest stage.
   */
  readonly plot?: readonly [cx: number, cy: number, rx: number, ry: number];
  /**
   * The middle of its count pennant, in panorama pixels right of and above
   * its foot (x, y), where the usual place on the roof would hide the
   * building's best part (its creature, its target).
   */
  readonly badge?: readonly [dx: number, up: number];
}

/**
 * A window on a faction's empty landscape, in panorama pixels (bead
 * bzc.273): the Build screen's detail pane shows the chosen building
 * standing on this patch of ground. The building's foot is at the bottom
 * centre (x + w / 2, y + h), on open ground; w x h is the view the pane
 * would like to show (a smaller crop zooms in further).
 */
export interface LandCrop {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface PanoramaLayout {
  readonly faction: TownArtFaction;
  /** The landscape's native size. */
  readonly size: readonly [number, number];
  /** The colour of the cast shadows; SHADOW_RGB when left out. */
  readonly shadow?: ShadowColour;
  /** The Build screen detail pane's window on the landscape. */
  readonly landCrop: LandCrop;
  /** Panorama sprites and their sizes (the derived files). */
  readonly sprites: Readonly<Record<string, readonly [number, number]>>;
  readonly slots: readonly PanoramaSlot[];
  /** What moves in the picture (bead bzc.283); nothing when left out. */
  readonly life?: TownLife;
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

/** A layout's landscape size, in panorama pixels. */
export function panoramaSize(layout: Pick<PanoramaLayout, "size">): {
  readonly w: number;
  readonly h: number;
} {
  const [w, h] = layout.size;
  return { w, h };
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
    ...panoramaSize(layout),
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

/** A patch of ground: an ellipse, in panorama pixels. */
export interface PlotArea {
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
}

/** The ground a slot's building stands on (its painted plot, or a guess). */
export function slotPlot(layout: PanoramaLayout, slot: PanoramaSlot): PlotArea {
  if (slot.plot !== undefined) {
    const [cx, cy, rx, ry] = slot.plot;
    return { cx, cy, rx, ry };
  }
  const { x, y } = slotAnchor(layout, slot);
  const w = Math.max(
    ...slot.stages.map((s) =>
      s.sprite === null ? 56 : (layout.sprites[s.sprite]?.[0] ?? 56),
    ),
  );
  const ry = Math.max(9, w * 0.2);
  return { cx: x, cy: y - ry * 0.8, rx: w * 0.5, ry };
}

/**
 * The wooden sign on a plot where the town can build (bead bzc.274),
 * shared by every faction.
 */
export const PLOT_SIGN: ImageAsset & { readonly category: "town-panorama" } = {
  key: "panorama-plot-sign",
  path: "assets/towns/panorama/plot-sign.png",
  w: 26,
  h: 22,
  category: "town-panorama",
};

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

/**
 * The panorama sprite of one building of a faction (bead bzc.273), or
 * null when the faction has no panorama or the building's stage has no
 * sprite of its own (its 64 px town-screen sprite stands in). Each level
 * of a growing building is its own building id ("town-hall", "fort-2",
 * "magic-guild-3"), so the level asked for is the sprite returned; an
 * add-on (a Drill) has its own slot and sprite, not its dwelling's.
 * A Magic Guild level with no sprite yet shows the highest lower level's.
 * `layout` defaults to the faction's registered one.
 */
export function buildingSprite(
  faction: string,
  building: string,
  layout: PanoramaLayout | undefined = panoramaLayout(faction),
): PanoramaAsset | null {
  if (layout === undefined) return null;
  for (const slot of layout.slots)
    for (const stage of slot.stages)
      if (stage.building === building && stage.sprite !== null) {
        const key = `panorama-${layout.faction}-${stage.sprite}`;
        return PANORAMA_ASSETS.find((a) => a.key === key) ?? null;
      }
  const guild = /^magic-guild-(\d)$/.exec(building);
  return guild !== null && Number(guild[1]) > 1
    ? buildingSprite(faction, `magic-guild-${Number(guild[1]) - 1}`, layout)
    : null;
}

/** How a building and its patch of land fill a window, in CSS pixels. */
export interface LandView {
  /** CSS pixels per panorama pixel, for the land and the sprite alike. */
  readonly scale: number;
  /** The whole landscape's size and offset (background size, position). */
  readonly landW: number;
  readonly landH: number;
  readonly landX: number;
  readonly landY: number;
  /** The sprite's box. */
  readonly spriteX: number;
  readonly spriteY: number;
  readonly spriteW: number;
  readonly spriteH: number;
}

/** Room kept round the sprite in the window, CSS pixels. */
const VIEW_SIDE = 4;
const VIEW_TOP = 6;
const VIEW_FOOT = 6;

/**
 * Fits a building sprite (`sprite`, panorama pixels) and its land
 * (`crop`) into a `box` of CSS pixels (bead bzc.273). The land and the
 * sprite share one scale, so the building stands on its own landscape at
 * the size it has in the panorama: the scale that fills the window with
 * the crop and still fits the whole sprite, rounded down to a whole
 * number when it is 1 or more (crisp pixels), else the fraction that
 * fits. The sprite's foot stands `VIEW_FOOT` px above the window's
 * bottom, on the crop's bottom centre; the view keeps inside the
 * landscape (`land`, its native size) where it can.
 */
export function landView(
  crop: LandCrop,
  sprite: { readonly w: number; readonly h: number },
  box: { readonly w: number; readonly h: number },
  land: { readonly w: number; readonly h: number },
): LandView {
  const fit = Math.min(
    (box.w - 2 * VIEW_SIDE) / sprite.w,
    (box.h - VIEW_TOP - VIEW_FOOT) / sprite.h,
  );
  const cover = Math.max(box.w / crop.w, box.h / crop.h);
  const raw = Math.max(0.05, Math.min(fit, cover));
  const scale = raw >= 1 ? Math.floor(raw) : raw;
  const viewW = box.w / scale;
  const viewH = box.h / scale;
  const footX = crop.x + crop.w / 2;
  const footY = crop.y + crop.h;
  /**
   * The view's first column or row: `want`, kept inside the landscape
   * (`size` of it, `view` shown), in whole panorama pixels at a whole
   * scale so land and sprite line up.
   */
  const place = (want: number, view: number, size: number): number => {
    if (view >= size) return size - view;
    const whole = scale >= 1;
    const max = whole ? Math.floor(size - view) : size - view;
    return Math.min(Math.max(whole ? Math.round(want) : want, 0), max);
  };
  const left =
    viewW >= land.w
      ? (land.w - viewW) / 2
      : place(footX - viewW / 2, viewW, land.w);
  const top = place(footY + VIEW_FOOT / scale - viewH, viewH, land.h);
  const spriteW = sprite.w * scale;
  const spriteH = sprite.h * scale;
  return {
    scale,
    landW: land.w * scale,
    landH: land.h * scale,
    landX: Math.round(-left * scale),
    landY: Math.round(-top * scale),
    spriteW,
    spriteH,
    spriteX: Math.round((footX - left) * scale - spriteW / 2),
    spriteY: Math.round((footY - top) * scale - spriteH),
  };
}
