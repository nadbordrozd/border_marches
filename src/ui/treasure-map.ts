/**
 * The treasure map (bead bzc.325.2): a torn painted sheet that shows the
 * real land round the buried Keystone, in ink, one piece per obelisk. A new
 * piece falls into place scrap by scrap; when the map is whole a red cross
 * is struck through the middle. It opens at the obelisk and again with P.
 *
 * {@link treasureModel} is pure (unit-tested); the window is one painted
 * thing over the map (docs/art/classes/ui.md, "Small windows").
 */
import { CELL_PX } from "../assets/manifest.ts";
import { TREASURE_MAP } from "../assets/painted-ui.ts";
import {
  isLandmark,
  obeliskCount,
  obelisksVisited,
  puzzleCells,
  treasureArea,
  treasureGone,
  type GameState,
  type MapArea,
} from "../core/game/index.ts";
import type { MapObject } from "../core/map/types.ts";
import { playSound } from "../audio/sound.ts";
import type { Surface } from "../render/map/assets.ts";
import { dialog, type DialogButton } from "./dialog.ts";
import { el } from "./dom.ts";
import {
  inkLand,
  scraps,
  tornGrid,
  tornPieces,
  type TornGrid,
} from "./ink-map.ts";
import { reducedMotion } from "./motion.ts";
import { displayObjects } from "./objects.ts";
import { painted, stageScale } from "./painted-scene.ts";
import "./treasure-map.css";

/** Cells per side, pixels per cell, room round them for ragged edges. */
export const LAND_CELLS = 7;
const CELL = CELL_PX;
const PAD = 14;
const TORN_SALT = 0x7ea5;

export interface TreasureModel {
  readonly area: MapArea;
  /** The found cells by index (row by row) and the piece each came with. */
  readonly pieces: ReadonlyMap<number, number>;
  /** The cells that came with the last obelisk, still to fall into place. */
  readonly fresh: readonly number[];
  readonly found: number;
  readonly of: number;
  readonly whole: boolean;
  readonly gone: boolean;
  readonly heading: string;
  readonly words: string;
}

/** What `player`'s map shows, or null while it has no piece of one. */
export function treasureModel(
  state: GameState,
  player: number,
  fresh = false,
): TreasureModel | null {
  const area = treasureArea(state);
  const found = obelisksVisited(state, player);
  if (area === null || found === 0) return null;
  const of = obeliskCount(state);
  const pieces = new Map<number, number>();
  for (let share = 1; share <= found; share++)
    for (const [x, y] of puzzleCells(state, player, share)) {
      const cell = (y - area.y) * LAND_CELLS + (x - area.x);
      if (!pieces.has(cell)) pieces.set(cell, share);
    }
  const whole = found >= of;
  const gone = treasureGone(state);
  return {
    area,
    pieces,
    fresh: fresh
      ? [...pieces].filter(([, share]) => share === found).map(([c]) => c)
      : [],
    found,
    of,
    whole,
    gone,
    heading: whole ? "The map is whole" : `Piece ${found} of ${of}`,
    words: gone
      ? "The Keystone is gone: somebody has dug it up."
      : whole
        ? "The Keystone lies under the cross. Ride there and dig."
        : "The Keystone lies buried in the middle. Know the place? Ride there and dig.",
  };
}

/** What is drawn on the map's land: what a mapmaker would, and no secrets. */
export function mapmakersObjects(state: GameState): MapObject[] {
  return displayObjects(state).filter(
    (o) => o.kind === "town" || isLandmark(o),
  );
}

// ------------------------------------------------------------ the picture

type Pixels = Uint8ClampedArray<ArrayBuffer>;

function canvasOf(pixels: Pixels, side: number, cut?: MapArea): HTMLElement {
  const box = cut ?? { x: 0, y: 0, w: side, h: side };
  const canvas = el("canvas");
  canvas.width = box.w;
  canvas.height = box.h;
  canvas
    .getContext("2d")
    ?.putImageData(new ImageData(pixels, side, side), -box.x, -box.y);
  canvas.style.left = `${box.x - PAD}px`;
  canvas.style.top = `${box.y - PAD}px`;
  return canvas;
}

/** The box round a scrap's cells, with its ragged edge, in grid pixels. */
function scrapBox(cells: readonly number[], side: number): MapArea {
  const xs = cells.map((c) => c % LAND_CELLS);
  const ys = cells.map((c) => Math.floor(c / LAND_CELLS));
  const x = Math.min(...xs) * CELL;
  const y = Math.min(...ys) * CELL;
  const to = (v: number[]): number =>
    Math.min(side, (Math.max(...v) + 1) * CELL + 2 * PAD);
  return { x, y, w: to(xs) - x, h: to(ys) - y };
}

/** Between one scrap and the next, and how long one falls (ms). */
const SCRAP_GAP_MS = 110;
const SCRAP_FALL_MS = 520;
/** The longest a player watches scraps fall, however many there are. */
const SCRAPS_MS = 1500;

/** The tears, the same on every map, worked out once. */
let grid: TornGrid | null = null;

/** The land of the map: what was there, what falls into place, the cross. */
function landView(model: TreasureModel, land: Surface): HTMLElement {
  const box = el("div.tm-land");
  const ctx = land.getContext("2d") as
    CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (ctx === null) return box;
  const { width, height } = land;
  const ink = inkLand(
    ctx.getImageData(0, 0, width, height).data,
    width,
    height,
  );
  grid ??= tornGrid(LAND_CELLS, CELL, PAD, TORN_SALT);
  const { side } = grid;
  const all = canvasOf(tornPieces(grid, ink, model.pieces), side);
  all.classList.add("tm-held");
  const cross = painted(TREASURE_MAP.cross, "tm-cross");
  const middle =
    model.whole && !model.gone
      ? el("div.tm-spot", cross)
      : model.whole
        ? null
        : el("div.tm-spot.tm-unknown", "?");
  middle?.setAttribute("aria-hidden", "true");
  if (model.fresh.length === 0 || reducedMotion()) {
    box.append(all);
    if (middle !== null) box.append(middle);
    return box;
  }
  // The old pieces lie there; the new scraps fall; then all are one sheet.
  const fresh = new Set(model.fresh);
  const old = new Map([...model.pieces].filter(([c]) => !fresh.has(c)));
  const held = canvasOf(tornPieces(grid, ink, old), side);
  held.classList.add("tm-held");
  box.append(held);
  const falling = scraps(model.fresh, LAND_CELLS);
  const gap = Math.min(SCRAP_GAP_MS, SCRAPS_MS / falling.length);
  const torn = grid;
  falling.forEach((cells, i) => {
    const cut = scrapBox(cells, side);
    const own = new Map(cells.map((c) => [c, model.found]));
    const scrap = canvasOf(tornPieces(torn, ink, own, cut), side, cut);
    scrap.classList.add("tm-scrap");
    scrap.style.animationDelay = `${250 + i * gap}ms`;
    scrap.style.setProperty("--tm-turn", `${i % 2 === 0 ? -14 : 11}deg`);
    box.append(scrap);
  });
  const done = 250 + (falling.length - 1) * gap + SCRAP_FALL_MS;
  if (middle !== null) {
    middle.style.setProperty("--tm-after", `${done + 150}ms`);
    if (model.whole) middle.classList.add("tm-strike");
    box.append(middle);
  }
  setTimeout(() => {
    if (!box.isConnected) return;
    held.replaceWith(all);
    for (const s of box.querySelectorAll(".tm-scrap")) s.remove();
    if (model.whole) playSound("site.dig");
  }, done);
  return box;
}

// ------------------------------------------------------------- the window

export type TreasureChoice = "close" | "show";

/**
 * Shows the map; resolves with "show" when the player wants to see the
 * cross on the adventure map. `land`: MapView.drawLand of the model's area.
 */
export function showTreasureMap(
  model: TreasureModel,
  land: Surface,
): Promise<TreasureChoice> {
  const buttons: DialogButton<TreasureChoice>[] = [
    { label: "Close", value: "close", primary: true },
  ];
  if (model.whole && !model.gone)
    buttons.push({ label: "Show on map", value: "show", key: "S" });
  const { sheet } = TREASURE_MAP;
  let fit = (): void => {};
  const shown = dialog<TreasureChoice>({
    title: "Treasure map",
    className: "gm-treasure",
    body: el(
      "div.tm-body",
      landView(model, land),
      el(
        "div.tm-words",
        el("div.tm-heading", model.heading),
        el("div", model.words),
      ),
    ),
    buttons,
    cancel: "close",
    onOpen: ([first]) => {
      const box = first?.closest<HTMLElement>(".gm-treasure");
      if (box == null) return;
      box.prepend(painted(sheet, "tm-sheet"));
      fit = () => {
        const scale = stageScale(
          { w: innerWidth, h: innerHeight },
          sheet,
          devicePixelRatio,
        );
        box.style.scale = String(scale);
        box.classList.toggle("tm-shrunk", scale < 1);
      };
      fit();
      window.addEventListener("resize", fit);
    },
  });
  return shown.finally(() => window.removeEventListener("resize", fit));
}

/** The button's picture for the side panel. */
export function treasureIcon(): HTMLElement {
  const icon = painted(TREASURE_MAP.icon, "gm-treasure-icon");
  icon.setAttribute("aria-hidden", "true");
  return icon;
}
