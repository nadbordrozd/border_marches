/**
 * Creature pictures stand in their native landscape (bead
 * border_marches-bzc.248): the hero sheet's, the town's and the meeting's
 * army slots, the recruit dialog's stage and the town's dwelling cards
 * show the creature's home land (src/assets/creature-homes.ts) behind it,
 * cut from the battle scenery of that terrain (src/assets/battle-scenery.ts):
 * its sky bands, the far horizon in two rows, its ground with a few decals
 * and small pieces at the sides. The sea's creatures get the naval scene's
 * sky and open sea.
 *
 * Each land is painted once, 1:1 (no scaling, no smoothing), into a
 * {@link BACKDROP_W} x {@link BACKDROP_H} canvas whose ground line matches
 * the army slot's (ARMY_GROUND_Y, 104 px): the horizon at
 * {@link BACKDROP_HORIZON}, the creature's feet well into the ground. The
 * picture becomes a root CSS variable (`--home-<land>`), so slots built
 * before it is painted pick it up when it is.
 */
import { BATTLE_SCENERY } from "../assets/battle-scenery.ts";
import type { BattleSceneryArt } from "../assets/battle-scenery.ts";
import { NAVAL_SCENE } from "../assets/battle-pieces.ts";
import { creatureHome } from "../assets/creature-homes.ts";
import type { HomeLand } from "../assets/creature-homes.ts";
import { GROUND_TEXTURES } from "../assets/manifest.ts";
import type { ImageAsset } from "../assets/manifest.ts";
import { unitArt } from "../assets/unit-art.ts";
import { hashInts } from "../core/rng.ts";
import { calmed, loadImage } from "../render/battle/assets.ts";
import { hazed, horizonRow } from "../render/battle/scenery.ts";
import { img } from "./dom.ts";

/** The painted picture's size: wider than any slot, the hero sheet's height. */
export const BACKDROP_W = 384;
export const BACKDROP_H = 118;
/** The foot of the horizon's front row; the ground runs from here down. */
export const BACKDROP_HORIZON = 68;
/** The back row stands this much higher. */
const BACK_RISE = 10;
/** How much of the sky the back row takes. */
const BACK_HAZE = 0.35;
/** Upright side pieces taller than this would hide the horizon. */
const SIDE_MAX_H = 52;
/** The whole picture is darkened this much so the creature stands out. */
const DIM = 0.16;
const DIM_COLOUR = "#0c0906";

/** A 0..1 value from a seed and labels. */
function unit(seed: number, ...labels: number[]): number {
  return (hashInts(seed, ...labels) >>> 0) / 4294967296;
}

/** A land's fixed seed: one picture per land, the same every time. */
function seedOf(land: HomeLand): number {
  let h = 248;
  for (let i = 0; i < land.length; i++) h = hashInts(h, land.charCodeAt(i));
  return h;
}

/** Where a piece stands in the picture: `x` its centre, `y` its foot. */
export interface BackdropSpot {
  readonly index: number;
  readonly x: number;
  readonly y: number;
}

/**
 * Flat decals on the ground (flowers, pebbles): spread across the width,
 * from just under the horizon to the bottom, at least 14 px apart.
 */
export function backdropDecals(seed: number, kinds: number): BackdropSpot[] {
  if (kinds === 0) return [];
  const out: BackdropSpot[] = [];
  for (let k = 0; k < 40 && out.length < 12; k++) {
    const x = Math.round(8 + unit(seed, 1, k) * (BACKDROP_W - 16));
    const y = Math.round(
      BACKDROP_HORIZON +
        10 +
        unit(seed, 2, k) * (BACKDROP_H - BACKDROP_HORIZON - 14),
    );
    if (out.some((o) => Math.abs(o.x - x) < 14 && Math.abs(o.y - y) < 10))
      continue;
    out.push({ index: Math.floor(unit(seed, 3, k) * kinds), x, y });
  }
  return out.sort((a, b) => a.y - b.y);
}

/**
 * Small upright pieces (bushes, rocks, low trees) standing just under the
 * horizon, away from the middle where the creature stands: they show in
 * the wide slots and frame it. `heights` are the pieces' heights; only
 * those up to {@link SIDE_MAX_H} are used.
 */
export function backdropSides(
  seed: number,
  heights: readonly number[],
): BackdropSpot[] {
  const fit = heights.flatMap((h, i) => (h <= SIDE_MAX_H ? [i] : []));
  if (fit.length === 0) return [];
  const mid = BACKDROP_W / 2;
  const xs = [mid - 150, mid - 96, mid + 92, mid + 146];
  return xs
    .map((x0, k) => ({
      index: fit[Math.floor(unit(seed, 10, k) * fit.length)] as number,
      x: Math.round(x0 + (unit(seed, 11, k) - 0.5) * 20),
      y: BACKDROP_HORIZON + 6 + Math.floor(unit(seed, 12, k) * 8),
    }))
    .sort((a, b) => a.y - b.y);
}

type Img = HTMLImageElement | HTMLCanvasElement;

/** Hard colour bands from `foot` up (the last fills the rest), dithered. */
function skyBands(
  ctx: CanvasRenderingContext2D,
  bands: readonly string[],
  foot: number,
): void {
  const heights = [8, 10, 12, 14];
  const order = [...bands].reverse();
  let y = foot;
  for (let i = 0; i < order.length; i++) {
    const last = i === order.length - 1;
    const h = last ? y : (heights[i] ?? 14);
    ctx.fillStyle = order[i] as string;
    ctx.fillRect(0, y - h, BACKDROP_W, h);
    const above = order[i + 1];
    if (!last && above !== undefined) {
      ctx.fillStyle = above;
      for (let r = 0; r < 2; r++)
        for (let x = r % 2; x < BACKDROP_W; x += 2)
          ctx.fillRect(x, y - h + r, 1, 1);
    }
    y -= h;
  }
}

async function loadAll(assets: readonly ImageAsset[]): Promise<Img[]> {
  const out = await Promise.all(
    assets.map((a) => loadImage(a).catch(() => null)),
  );
  return out.filter((img): img is HTMLImageElement => img !== null);
}

function canvasOf(): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const canvas = document.createElement("canvas");
  canvas.width = BACKDROP_W;
  canvas.height = BACKDROP_H;
  const ctx = canvas.getContext("2d");
  if (ctx !== null) ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
}

/** A land's picture: sky, far horizon, ground, decals and side pieces. */
async function paintLand(
  terrain: Exclude<HomeLand, "sea">,
  row: BattleSceneryArt,
): Promise<HTMLCanvasElement> {
  const [groundImg, horizon, clouds, decals, edges] = await Promise.all([
    loadImage(GROUND_TEXTURES[terrain]),
    loadAll(row.horizon),
    loadAll(row.clouds),
    loadAll(row.decals),
    loadAll(row.edges),
  ]);
  const [canvas, ctx] = canvasOf();
  if (ctx === null) return canvas;
  const seed = seedOf(terrain);
  const ground = calmed(terrain, groundImg);
  const pattern = ctx.createPattern(ground, "repeat");
  if (pattern !== null) {
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, BACKDROP_W, BACKDROP_H);
  }
  const sky = row.sky[0] ?? "#8cc6ec";
  skyBands(ctx, row.sky, BACKDROP_HORIZON - 2);
  ctx.fillStyle = row.far;
  ctx.fillRect(0, BACKDROP_HORIZON - BACK_RISE - 2, BACKDROP_W, BACK_RISE + 2);
  // One cloud high up, mostly above the picture's top.
  const cloud = clouds[Math.floor(unit(seed, 20) * clouds.length)];
  if (cloud !== undefined)
    ctx.drawImage(
      cloud,
      Math.round(unit(seed, 21) * (BACKDROP_W - cloud.width)),
      -Math.round(cloud.height * 0.55),
    );
  const widths = horizon.map((img) => img.width);
  const haze = row.sky[row.sky.length - 1] ?? sky;
  const back = horizon.map((img) => hazed(img, haze, BACK_HAZE));
  for (const s of horizonRow(seed, widths, 0, BACKDROP_W, 1)) {
    const img = back[s.index];
    if (img) ctx.drawImage(img, s.x, BACKDROP_HORIZON - BACK_RISE - img.height);
  }
  for (const s of horizonRow(seed, widths, 0, BACKDROP_W, 2)) {
    const img = horizon[s.index];
    if (img) ctx.drawImage(img, s.x, BACKDROP_HORIZON - img.height);
  }
  // The ground's ragged foot over the horizon's bottom rows.
  if (pattern !== null) {
    ctx.fillStyle = pattern;
    let r = 2;
    for (let x = 0; x < BACKDROP_W; x++) {
      const step = unit(seed, 30, x);
      if (step < 0.2) r = Math.max(0, r - 1);
      else if (step > 0.8) r = Math.min(4, r + 1);
      ctx.fillRect(x, BACKDROP_HORIZON - r, 1, r + 2);
    }
  }
  for (const d of backdropDecals(seed, decals.length)) {
    const img = decals[d.index];
    if (img)
      ctx.drawImage(
        img,
        Math.round(d.x - img.width / 2),
        Math.round(d.y - img.height / 2),
      );
  }
  for (const s of backdropSides(
    seed,
    edges.map((img) => img.height),
  )) {
    const img = edges[s.index];
    if (img)
      ctx.drawImage(img, Math.round(s.x - img.width / 2), s.y - img.height);
  }
  return canvas;
}

/** The sea's picture: the naval scene's sky, far islands and open sea. */
async function paintSea(): Promise<HTMLCanvasElement> {
  const art = NAVAL_SCENE;
  const [isles, clouds] = await Promise.all([
    loadAll(art.horizon),
    loadAll(art.clouds),
  ]);
  const [canvas, ctx] = canvasOf();
  if (ctx === null) return canvas;
  const seed = seedOf("sea");
  const foot = BACKDROP_HORIZON - 6;
  skyBands(ctx, art.sky, foot);
  const cloud = clouds[0];
  if (cloud !== undefined)
    ctx.drawImage(
      cloud,
      Math.round(unit(seed, 21) * (BACKDROP_W - cloud.width)),
      -Math.round(cloud.height * 0.45),
    );
  // The sea's bands from the horizon down, the last to the bottom.
  const heights = [3, 5, 8, 12];
  let y = foot;
  art.sea.forEach((c, i) => {
    const h = heights[i] ?? BACKDROP_H - y;
    ctx.fillStyle = c;
    ctx.fillRect(0, y, BACKDROP_W, h);
    const above = art.sea[i - 1];
    if (above !== undefined) {
      ctx.fillStyle = above;
      for (let r = 0; r < 2; r++)
        for (let x = r % 2; x < BACKDROP_W; x += 2)
          ctx.fillRect(x, y + r, 1, 1);
    }
    y += h;
  });
  // Glints: short pale dashes, longer nearer the viewer.
  ctx.fillStyle = "rgba(226, 243, 255, 0.5)";
  for (let k = 0; k < 70; k++) {
    const gy =
      foot + 2 + Math.floor(unit(seed, 40, k) ** 1.3 * (BACKDROP_H - foot - 3));
    const gx = Math.round(unit(seed, 41, k) * BACKDROP_W);
    const len = 2 + Math.floor(((gy - foot) / (BACKDROP_H - foot)) * 7);
    ctx.fillRect(gx, gy, len, 1);
  }
  // Far islands on the horizon, hazed.
  const haze = art.sky[art.sky.length - 1] ?? "#b0d9f2";
  const far = isles.map((img) => hazed(img, haze, 0.3));
  const spots = [
    { i: 1, x: Math.round(BACKDROP_W * 0.08) },
    { i: 0, x: Math.round(BACKDROP_W * 0.66) },
  ];
  for (const s of spots) {
    const img = far[s.i % Math.max(1, far.length)];
    if (img) ctx.drawImage(img, s.x, foot + 1 - img.height);
  }
  return canvas;
}

/** The sky's top colour of a land: what the slot shows while it paints. */
export function homeSky(land: HomeLand): string {
  const row = land === "sea" ? NAVAL_SCENE : BATTLE_SCENERY[land];
  return row?.sky[0] ?? "#8cc6ec";
}

const painted = new Map<HomeLand, Promise<void>>();

/**
 * Paints a land's picture once and sets it as the root's `--home-<land>`;
 * nothing outside a browser (the unit tier's stand-in document).
 */
export function ensureBackdrop(land: HomeLand): void {
  if (painted.has(land)) return;
  if (typeof Image === "undefined" || typeof document === "undefined") return;
  const root = document.documentElement as HTMLElement | undefined;
  if (root === undefined) return;
  const row = land === "sea" ? undefined : BATTLE_SCENERY[land];
  const job = (
    land === "sea"
      ? paintSea()
      : row === undefined
        ? Promise.resolve(null)
        : paintLand(land, row)
  )
    .then((canvas) => {
      if (canvas === null) return;
      const ctx = canvas.getContext("2d");
      if (ctx !== null) {
        ctx.globalAlpha = DIM;
        ctx.fillStyle = DIM_COLOUR;
        ctx.fillRect(0, 0, BACKDROP_W, BACKDROP_H);
      }
      root.style.setProperty(`--home-${land}`, `url(${canvas.toDataURL()})`);
    })
    .catch(() => undefined);
  painted.set(land, job);
}

/** Slots side by side shift their picture so a row does not repeat itself. */
const SHIFT = [0, -44, 38, -86, 80, -18, 58];

/**
 * Stands a creature's picture box in its home land: the `gm-home` class,
 * and the land's picture, sky colour and a sideways shift by slot as CSS
 * variables (hero.css draws them).
 */
export function standInHome(
  box: HTMLElement,
  creature: string,
  slot = 0,
): void {
  const land = creatureHome(creature);
  ensureBackdrop(land);
  box.classList.add("gm-home");
  box.dataset["home"] = land;
  box.style.setProperty("--home", `var(--home-${land}, none)`);
  box.style.setProperty("--home-sky", homeSky(land));
  box.style.setProperty("--home-x", `${SHIFT[slot % SHIFT.length] ?? 0}px`);
}

/** How far above its box's foot a standing creature's feet are. */
const FIGURE_FOOT = 5;

/**
 * The creature's map sprite at its own size, standing at the foot of a
 * picture box (its home land, {@link standInHome}).
 */
export function creatureFigure(creature: string): HTMLImageElement {
  const { key, h, anchor, feet } = unitArt(creature);
  const figure = img(key, "gm-figure");
  figure.style.left = `calc(50% - ${anchor.x}px)`;
  figure.style.bottom = `${FIGURE_FOOT + feet.contactY - h}px`;
  return figure;
}
