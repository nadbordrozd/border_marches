/**
 * A map drawn by hand (bead border_marches-bzc.322.5): the minimap's one
 * pixel a cell becomes a small parchment map with washes of colour, inked
 * coasts, hills, woods, dotted roads and little towns, for the war table.
 *
 * Pure: pixels in, pixels out, the same map for the same cells. White is
 * bare parchment; the page lays the picture over the sheet by multiplying.
 */
import {
  DEEP_WATER,
  FOREST,
  LAVA,
  LAVA_STREAM,
  MOUNTAIN,
  REEF_ROCK,
  ROAD,
  STREAM,
  TERRAIN_COLOURS,
} from "./minimap.ts";
import type { PosterPixels } from "./named-setup.ts";

type Rgb = readonly [number, number, number];

/** The painted map's side in pixels: the parchment's free middle. */
export const PAINTED_MAP = 288;

type Cell =
  | keyof typeof WASH
  | "mountain"
  | "forest"
  | "road"
  | "stream"
  | "lavaStream"
  | "reef"
  | "mark";

/** The wash of each ground, thin enough to leave the parchment showing. */
const WASH = {
  grass: [196, 212, 142],
  jungle: [146, 186, 118],
  steppe: [240, 222, 160],
  badlands: [240, 186, 134],
  wasteland: [196, 190, 182],
  volcanic: [172, 144, 136],
  snow: [238, 246, 255],
  sand: [255, 228, 156],
  frosting: [240, 178, 178],
  swamp: [184, 186, 134],
  water: [140, 194, 214],
  deep: [100, 158, 196],
  lava: [255, 140, 66],
} as const satisfies Record<string, Rgb>;

const INK: Rgb = [74, 48, 34];
const SHORE: Rgb = [92, 128, 148];
const HILL: Rgb = [188, 156, 124];
const HILL_DARK: Rgb = [132, 100, 80];
const LEAF: Rgb = [104, 148, 84];
const LEAF_DARK: Rgb = [66, 104, 62];
const WALL: Rgb = [250, 236, 206];
const ROOF: Rgb = [196, 84, 62];
const RIVER: Rgb = [92, 156, 192];

/** What each of the minimap's colours stands for. */
const CELL_OF = new Map<number, Cell>();
const packed = (r: number, g: number, b: number): number =>
  (r << 16) | (g << 8) | b;
for (const [name, c] of Object.entries(TERRAIN_COLOURS))
  CELL_OF.set(packed(...c), name as Cell);
for (const [c, name] of [
  [DEEP_WATER, "deep"],
  [MOUNTAIN, "mountain"],
  [FOREST, "forest"],
  [ROAD, "road"],
  [STREAM, "stream"],
  [LAVA, "lava"],
  [LAVA_STREAM, "lavaStream"],
  [REEF_ROCK, "reef"],
] as const)
  CELL_OF.set(packed(...c), name);

const wet = (c: Cell | undefined): boolean =>
  c === "water" || c === "deep" || c === "reef";

/** A steady random number in [0, 1) for a place. */
function noise(x: number, y: number, salt: number): number {
  let h = Math.imul(x + salt * 7919, 374761393) ^ Math.imul(y + 1, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** The same, smooth between places `step` pixels apart. */
function wobble(x: number, y: number, step: number, salt: number): number {
  const gx = Math.floor(x / step);
  const gy = Math.floor(y / step);
  const ease = (t: number): number => t * t * (3 - 2 * t);
  const fx = ease(x / step - gx);
  const fy = ease(y / step - gy);
  const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
  return mix(
    mix(noise(gx, gy, salt), noise(gx + 1, gy, salt), fx),
    mix(noise(gx, gy + 1, salt), noise(gx + 1, gy + 1, salt), fx),
    fy,
  );
}

/** Small pictures: "#" ink, "+" light, "-" dark, "r" roof, " " nothing. */
const GLYPHS = {
  hill: [
    "    ##     ",
    "   #+-#    ",
    "  #++--#   ",
    "  #++---#  ",
    " #++-+--#  ",
    " #+++----# ",
    "#+++-+----#",
  ],
  crag: ["   #    ", "  #+#   ", "  #+-#  ", " #++--# ", "#+++---#"],
  tree: ["  ##  ", " #++# ", "#++--#", "#+---#", " #--# ", "  ##  "],
  bush: [" ## ", "#+-#", "#--#", " ## "],
  town: [
    "     #     ",
    "    #r#    ",
    " #  #r#  # ",
    "#r##+++##r#",
    "#r#+++++#r#",
    "#+++###+++#",
    "#+++###+++#",
    "###########",
  ],
} as const;

/** Paints a map of one pixel a cell on a square of `size` pixels. */
export function paintMap(
  map: PosterPixels,
  size = PAINTED_MAP,
): Uint8ClampedArray<ArrayBuffer> {
  const { width: w, height: h, pixels } = map;
  const cells: Array<Cell | undefined> = Array.from(
    { length: w * h },
    (_, i) =>
      CELL_OF.get(
        packed(
          pixels[i * 4] ?? 0,
          pixels[i * 4 + 1] ?? 0,
          pixels[i * 4 + 2] ?? 0,
        ),
      ) ?? "mark",
  );
  const at = (x: number, y: number): Cell | undefined =>
    x < 0 || y < 0 || x >= w || y >= h ? undefined : cells[y * w + x];
  const ground = grounds(cells, w, h);
  const cell = size / w;

  const out = new Uint8ClampedArray(size * size * 4).fill(255);
  const put = (x: number, y: number, c: Rgb, strength = 1): void => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    for (let k = 0; k < 3; k++)
      out[i + k] =
        (out[i + k] ?? 255) * (1 - strength) + (c[k] ?? 0) * strength;
  };

  // Washes: a cell's edge wanders by up to half a cell.
  const picked: Array<keyof typeof WASH> = [];
  const reach = Math.max(3, cell * 1.1);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = (wobble(x, y, 7, 1) - 0.5) * reach;
      const dy = (wobble(x, y, 7, 2) - 0.5) * reach;
      const cx = Math.min(w - 1, Math.max(0, Math.floor((x + dx) / cell)));
      const cy = Math.min(h - 1, Math.max(0, Math.floor((y + dy) / cell)));
      const g = ground[cy * w + cx] ?? "grass";
      picked.push(g);
      // The paint stops short of the map's edge, unevenly.
      const edge = Math.min(x, y, size - 1 - x, size - 1 - y);
      if (edge < 1 + wobble(x, y, 11, 8) * (size / 40)) continue;
      // A brush's streaks: three strengths of the same wash.
      const s = wobble(x, y * 2, 18, 3);
      put(x, y, WASH[g], s < 0.36 ? 0.7 : s < 0.62 ? 0.85 : 1);
    }
  const sea = (x: number, y: number): boolean => {
    const g =
      picked[
        Math.min(size - 1, Math.max(0, y)) * size +
          Math.min(size - 1, Math.max(0, x))
      ];
    return g === "water" || g === "deep";
  };
  for (let y = 3; y < size - 3; y++)
    for (let x = 3; x < size - 3; x++) {
      if (sea(x, y)) {
        // One more line follows the shore, broken like a pen's.
        const near = (d: number): boolean =>
          !sea(x + d, y) || !sea(x - d, y) || !sea(x, y + d) || !sea(x, y - d);
        if (near(4) && !near(3) && noise(x >> 2, y >> 2, 4) > 0.3)
          put(x, y, SHORE, 0.8);
      } else if (
        sea(x + 1, y) ||
        sea(x, y + 1) ||
        sea(x - 1, y) ||
        sea(x, y - 1)
      )
        put(x, y, INK);
    }

  // Lines from cell to cell: rivers whole, roads dotted.
  const middle = (n: number): number => (n + 0.5) * cell;
  const lines = (kind: Cell, colour: Rgb, gap: number, thick: number): void => {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (at(x, y) !== kind) continue;
        for (const [ax, ay] of [
          [1, 0],
          [0, 1],
          [1, 1],
          [-1, 1],
        ] as const) {
          if (at(x + ax, y + ay) !== kind) continue;
          // A corner is cut only where neither side joins the two.
          if (
            ax !== 0 &&
            ay !== 0 &&
            (at(x + ax, y) === kind || at(x, y + ay) === kind)
          )
            continue;
          for (let t = 0; t <= cell * Math.hypot(ax, ay); t++) {
            const px = Math.round(middle(x) + (ax * t) / Math.hypot(ax, ay));
            const py = Math.round(middle(y) + (ay * t) / Math.hypot(ax, ay));
            if (gap > 0 && (px + py) % gap > 2) continue;
            for (let i = 0; i < thick; i++)
              for (let j = 0; j < thick; j++) put(px + i, py + j, colour);
          }
        }
      }
  };
  lines("stream", RIVER, 0, 2);
  lines("lavaStream", WASH.lava, 0, 2);
  lines("road", [148, 92, 58], 6, 2);

  // Hills and woods from the back to the front, on a loose grid.
  const stamp = (
    glyph: readonly string[],
    cx: number,
    foot: number,
    light: Rgb,
    dark: Rgb,
    roof: Rgb = ROOF,
  ): void => {
    const x0 = Math.round(cx - (glyph[0]?.length ?? 0) / 2);
    const y0 = Math.round(foot - glyph.length);
    glyph.forEach((row, j) => {
      [...row].forEach((ch, i) => {
        if (ch === " ") return;
        put(
          x0 + i,
          y0 + j,
          ch === "#" ? INK : ch === "+" ? light : ch === "r" ? roof : dark,
        );
      });
    });
  };
  const STEP_X = 9;
  const STEP_Y = 6;
  for (let gy = 0; gy * STEP_Y < size + STEP_Y; gy++)
    for (let gx = 0; gx * STEP_X < size + STEP_X; gx++) {
      const x = (gx + (gy % 2) / 2) * STEP_X + (noise(gx, gy, 5) - 0.5) * 4;
      const y = gy * STEP_Y + (noise(gx, gy, 6) - 0.5) * 3;
      const kind = at(Math.floor(x / cell), Math.floor(y / cell));
      const big = noise(gx, gy, 7) > 0.45;
      if (kind === "mountain")
        stamp(big ? GLYPHS.hill : GLYPHS.crag, x, y + 4, HILL, HILL_DARK);
      else if (kind === "forest")
        stamp(big ? GLYPHS.tree : GLYPHS.bush, x, y + 3, LEAF, LEAF_DARK);
      else if (kind === "reef") stamp(["##"], x, y, INK, INK);
    }
  for (const [x, y] of townPlaces(cells, w, h))
    stamp(GLYPHS.town, middle(x), middle(y) + 4, WALL, WALL);
  return out;
}

/**
 * The ground under every cell: what stands on it (hills, woods, roads,
 * towns) takes the ground most of its neighbours have.
 */
function grounds(
  cells: ReadonlyArray<Cell | undefined>,
  w: number,
  h: number,
): Array<keyof typeof WASH | undefined> {
  let known = cells.map((c) =>
    c === "reef"
      ? "water"
      : c !== undefined && c in WASH
        ? (c as keyof typeof WASH)
        : undefined,
  );
  for (let round = 0; round < w && known.includes(undefined); round++) {
    const before = known;
    known = before.map((g, i) => {
      if (g !== undefined) return g;
      const count = new Map<keyof typeof WASH, number>();
      const x = i % w;
      const y = Math.floor(i / w);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= h) continue;
          const n = before[(y + dy) * w + x + dx];
          // The sea does not climb the hills on its shore.
          if (n === undefined || wet(n)) continue;
          count.set(n, (count.get(n) ?? 0) + 1);
        }
      return [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
    });
    if (known.every((g, i) => g === before[i])) break;
  }
  return known;
}

/** The middles of the towns: patches of four cells or more of one owner. */
function townPlaces(
  cells: ReadonlyArray<Cell | undefined>,
  w: number,
  h: number,
): Array<readonly [number, number]> {
  const seen = new Set<number>();
  const places: Array<readonly [number, number]> = [];
  cells.forEach((c, start) => {
    if (c !== "mark" || seen.has(start)) return;
    const patch = [start];
    seen.add(start);
    for (const i of patch) {
      const x = i % w;
      const y = Math.floor(i / w);
      for (const [nx, ny] of [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ] as const) {
        const n = ny * w + nx;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        if (cells[n] !== "mark" || seen.has(n)) continue;
        seen.add(n);
        patch.push(n);
      }
    }
    if (patch.length < 4) return;
    const mean = (of: (i: number) => number): number =>
      patch.reduce((n, i) => n + of(i), 0) / patch.length;
    places.push([mean((i) => i % w), mean((i) => Math.floor(i / w))]);
  });
  return places;
}
