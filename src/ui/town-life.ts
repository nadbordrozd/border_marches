/**
 * The clock of a painted town's moving parts (bead border_marches-bzc.283):
 * draws the layers of src/assets/panorama-life.ts on small canvases over
 * the panorama, LIFE_FPS times a second.
 *
 * It obeys the settings the adventure map's water obeys ("Animated terrain"
 * and Motion, src/ui/motion.ts), and stands still while a dialog is open,
 * while the tab is hidden and once the town is left. A town at rest by
 * setting is the painting itself, as if nothing ever moved.
 */
import {
  DUST_FRAMES,
  LIFE_FPS,
  type LifeLayer,
  type LifePixels,
} from "../assets/panorama-life.ts";
import { frameLoop } from "../render/frames.ts";
import { modalOpen, onModalChange } from "./dialog.ts";
import { onMotionChange, reducedMotion, terrainAnimated } from "./motion.ts";

/** What the last frame cost, for the checks (tests/ui/town-check.mjs). */
export const lifeStats = { frames: 0, lastMs: 0, totalMs: 0 };

/** Frames a raised building falls before its dust flies (town-panorama.css). */
const LANDING = 2;

/** The frame number: it goes on where it was when a town is drawn again. */
let clock = 0;

/** A layer and the canvas it is drawn on. */
export interface LifeCanvas {
  readonly layer: LifeLayer;
  readonly node: HTMLCanvasElement;
  /** Smoke of the building just raised: its first puff follows the landing. */
  readonly fresh?: boolean;
}

export interface TownLifeOptions {
  /** The view: the clock stops for good once it has left the page. */
  readonly view: HTMLElement;
  /** Its layers, in any order; they may grow as images load. */
  readonly layers: readonly LifeCanvas[];
  /** The dust of the building just raised, played once. */
  readonly dust?: LifeCanvas | null;
  /** Whole pixels a land pixel is drawn at. */
  readonly zoom: () => number;
  /** Repaints the living sprites of a frame, or the painted ones (null). */
  readonly sprites: (tick: number | null) => void;
}

/** Draws one frame of a layer; an empty one leaves the canvas blank. */
function drawLayer(
  { layer, node }: LifeCanvas,
  tick: number,
  zoom: number,
  since?: number,
): void {
  const ctx = node.getContext("2d");
  if (ctx === null) return;
  const [w, h] = [layer.box[2] * zoom, layer.box[3] * zoom];
  if (node.width !== w || node.height !== h) {
    node.width = w;
    node.height = h;
  } else ctx.clearRect(0, 0, w, h);
  layer.draw(
    tick,
    (x, y, run, colour, alpha) => {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = colour;
      ctx.fillRect(x * zoom, y * zoom, run * zoom, zoom);
    },
    since,
  );
}

const blank = ({ node }: LifeCanvas): void => {
  node.getContext("2d")?.clearRect(0, 0, node.width, node.height);
};

/**
 * Starts the clock of a town view. The returned `redraw` draws the current
 * frame again (the view was resized).
 */
export function startTownLife(opts: TownLifeOptions): {
  readonly redraw: () => void;
} {
  if (typeof requestAnimationFrame !== "function")
    return { redraw: () => undefined };
  const { view } = opts;
  let dust = opts.dust ?? null;
  let landed: number | null = null;
  let last = 0;
  /** Ends the loop under way; null while nothing moves. */
  let loop: (() => void) | null = null;
  /** Whether the canvases show a frame. */
  let shown = false;

  const draw = (): void => {
    const zoom = opts.zoom();
    landed ??= clock + LANDING;
    if (terrainAnimated()) {
      shown = true;
      for (const l of opts.layers)
        drawLayer(l, clock, zoom, l.fresh === true ? landed : undefined);
      opts.sprites(clock);
    }
    if (dust === null) return;
    if (clock - landed < DUST_FRAMES) drawLayer(dust, clock - landed, zoom);
    else endDust();
  };
  const endDust = (): void => {
    dust?.node.remove();
    dust = null;
  };
  /** Nothing moves by setting: the painting as it is. */
  const rest = (): void => {
    if (!shown) return;
    shown = false;
    opts.layers.forEach(blank);
    opts.sprites(null);
  };
  const runs = (): boolean =>
    !modalOpen() &&
    !document.hidden &&
    (terrainAnimated() || (dust !== null && !reducedMotion()));

  const halt = (): void => {
    loop?.();
    loop = null;
  };
  // A frame that fails to draw is reported and the next one drawn all the
  // same (bead bzc.315).
  const start = (): void => {
    loop ??= frameLoop("The town's moving parts", step);
  };
  const step = (now: number): void => {
    if (!view.isConnected) {
      stop();
      return;
    }
    if (!runs()) {
      halt();
      // Drawn again behind a dialog: one frame, standing still.
      if (!shown) draw();
      return;
    }
    if (now - last >= 1000 / LIFE_FPS - 1) {
      last = now;
      const from = performance.now();
      clock += 1;
      draw();
      lifeStats.frames += 1;
      lifeStats.lastMs = performance.now() - from;
      lifeStats.totalMs += lifeStats.lastMs;
    }
  };
  /** Something it obeys has changed: stop, rest or go on. */
  const heed = (): void => {
    if (!view.isConnected) {
      stop();
      return;
    }
    if (!terrainAnimated()) rest();
    // Dust that a dialog covers has settled when the dialog closes.
    if (modalOpen() || reducedMotion()) endDust();
    if (runs()) start();
  };
  const off = [onMotionChange(heed), onModalChange(heed)];
  document.addEventListener("visibilitychange", heed);
  const stop = (): void => {
    halt();
    for (const f of off) f();
    document.removeEventListener("visibilitychange", heed);
  };
  // The view is built before it is put on the page: look a frame later.
  start();
  return {
    redraw: () => {
      if (shown) draw();
    },
  };
}

const read = new Map<string, LifePixels>();

/** An image's pixels, read once (null where canvas is unavailable). */
export function imagePixels(
  key: string,
  image: HTMLImageElement,
  w: number,
  h: number,
): LifePixels | null {
  const known = read.get(key);
  if (known !== undefined) return known;
  const canvas = document.createElement("canvas");
  if (typeof canvas.getContext !== "function") return null;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (ctx === null) return null;
  try {
    ctx.drawImage(image, 0, 0);
    const pixels = { w, h, data: ctx.getImageData(0, 0, w, h).data };
    read.set(key, pixels);
    return pixels;
  } catch {
    return null;
  }
}
