/**
 * The moving parts of a painted town (bead border_marches-bzc.283): water
 * that glitters, smoke from the chimneys, fires, mist, a volcano's plume and
 * a few birds or bats. A layout says where (`life`), this file draws a frame.
 *
 * All of it is pure pixels, a function of the frame number alone, so the
 * town screen (src/ui/town-life.ts) and the strip tool
 * (tools/art/town-life-strip.mjs) show the same thing. Everything moves in
 * whole land pixels and takes its colours from the town's own painting: the
 * water is found by its painted colours, a fire by the sprite's own. The
 * numbers are frames of LIFE_FPS.
 */

/** Frames a second: slow, stepped motion, as on the painted map. */
export const LIFE_FPS = 7;

export type Box = readonly [x: number, y: number, w: number, h: number];
type Point = readonly [x: number, y: number];

/** An image's pixels, RGBA. */
export interface LifePixels {
  readonly w: number;
  readonly h: number;
  readonly data: Uint8Array | Uint8ClampedArray;
}

/** Draws a run of `w` pixels at (x, y), in the layer's own space. */
export type Put = (
  x: number,
  y: number,
  w: number,
  colour: string,
  alpha: number,
) => void;

/** One moving layer: the box it keeps to, and a frame of it. */
export interface LifeLayer {
  readonly box: Box;
  /** `since`: the frame a new building's chimneys begin to smoke. */
  readonly draw: (tick: number, put: Put, since?: number) => void;
}

/** Painted water: the pixels of its colours inside its boxes. */
export interface WaterLife {
  readonly boxes: readonly Box[];
  /** The water's own colours, the widest first, and its glints' colours. */
  readonly body: readonly string[];
  readonly glint: readonly [bright: string, dim: string];
  /** What shows where broad foam breaks for a moment (else the dim tone). */
  readonly foam?: string;
  /** How far a glint drifts in a frame. */
  readonly flow: Point;
  /** New glints alive at a time. */
  readonly glints: number;
  /** Painted glints that blink (at most so many). */
  readonly blinks: number;
  /** Falling water: the glints are upright streaks. */
  readonly falls?: boolean;
}

/** Painted smoke that rolls inside its own outline. */
export interface PlumeLife {
  readonly box: Box;
  /** Its colours, dark to light. */
  readonly tones: readonly string[];
  /** The way it rises. */
  readonly path: readonly Point[];
}

/** Low banks of mist, each an ellipse, drifting a little to and fro. */
export interface MistLife {
  readonly colour: string;
  readonly banks: readonly (readonly [
    cx: number,
    cy: number,
    rx: number,
    ry: number,
  ])[];
}

/** Birds or bats that cross the sky now and then, behind the buildings. */
export interface FlockLife {
  readonly shape: "bird" | "bat";
  readonly colour: string;
  /** The strip of sky they cross. */
  readonly box: Box;
  readonly count: number;
  /** Pixels a frame, and frames of empty sky between two crossings. */
  readonly speed: number;
  readonly rest: number;
}

/** The moving parts of one building sprite, in its own pixels. */
export interface SpriteLife {
  /** Chimney mouths: the middle of the opening, and how thick the smoke. */
  readonly smoke?: readonly (readonly [x: number, y: number, size: number])[];
  /** Smoke painted on the sprite, taken off while the real one rises. */
  readonly stillSmoke?: readonly Box[];
  /** Flames that lick, and embers or lit furnaces that only glow. */
  readonly flames?: readonly Box[];
  readonly glows?: readonly Box[];
  /**
   * A creature in the air, floating a pixel or two: a box round it. It must
   * touch nothing else in the box.
   */
  readonly floats?: Box;
  /** Its rotors, mirrored every other frame (the pale blades only). */
  readonly rotors?: readonly Box[];
}

export interface TownLife {
  readonly water?: readonly WaterLife[];
  readonly plume?: PlumeLife;
  readonly mist?: MistLife;
  readonly flock?: FlockLife;
  /** The chimney smoke's colours, light to dark, and its lean (px). */
  readonly smoke?: {
    readonly tones: readonly [string, string, string];
    readonly lean: number;
  };
  /** The dust of a new building, light and dark. */
  readonly dust: readonly [string, string];
  readonly sprites: Readonly<Record<string, SpriteLife>>;
}

// ------------------------------------------------------------ the tools

/** 0 to 1, always the same for the same numbers. */
function chance(a: number, b: number, c = 0): number {
  let n =
    Math.imul(a | 0, 374761393) +
    Math.imul(b | 0, 668265263) +
    Math.imul(c | 0, 982451653);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** The item at a place the caller knows is there. */
function pick<T>(list: readonly T[], i: number): T {
  const item = list[i];
  if (item === undefined) throw new RangeError(`no item ${i}`);
  return item;
}

const rgbOf = (colour: string): number => parseInt(colour.slice(1), 16);

const colourAt = (p: LifePixels, x: number, y: number): number => {
  const i = (y * p.w + x) * 4;
  return (
    ((p.data[i] ?? 0) << 16) |
    ((p.data[i + 1] ?? 0) << 8) |
    (p.data[i + 2] ?? 0)
  );
};

const hex = (rgb: number): string => `#${rgb.toString(16).padStart(6, "0")}`;

/** The smallest box round some boxes. */
function around(boxes: readonly Box[]): Box {
  const x = Math.min(...boxes.map((b) => b[0]));
  const y = Math.min(...boxes.map((b) => b[1]));
  const right = Math.max(...boxes.map((b) => b[0] + b[2]));
  const foot = Math.max(...boxes.map((b) => b[1] + b[3]));
  return [x, y, right - x, foot - y];
}

/** The water of a layer: its body, its painted glints; in a shadow, more. */
const BODY = 1;
const LIT = 2;
const SHADED = 4;
/** How strongly a change shows in a building's shadow. */
const IN_SHADOW = 0.5;

/** `put` for land coordinates, kept to the kinds of water in `where`. */
function onWater(
  put: Put,
  [bx, by, bw, bh]: Box,
  water: Uint8Array,
  where: number,
): Put {
  return (x, y, w, colour, alpha) => {
    const row = y - by;
    if (row < 0 || row >= bh) return;
    runsOf(
      w,
      (i) => {
        const col = x + i - bx;
        const kind = col < 0 || col >= bw ? 0 : (water[row * bw + col] ?? 0);
        return (kind & where) === 0 ? 0 : 1 + (kind & SHADED);
      },
      (i, n, kind) =>
        put(x + i - bx, row, n, colour, kind > 1 ? alpha * IN_SHADOW : alpha),
    );
  };
}

// ------------------------------------------------------------ the water

/** Frames a new glint lives: it opens, drifts and closes. */
const GLINT = [0.3, 0.7, 1, 1, 1, 1, 0.7, 0.3] as const;
/** The longest piece of a painted highlight that blinks as one. */
const BLINK_RUN = 6;

function waterLayer(
  water: WaterLife,
  land: LifePixels,
  shaded: (x: number, y: number) => boolean,
): LifeLayer {
  const box = around(water.boxes);
  const [bx, by, bw, bh] = box;
  const [bright, dim] = water.glint;
  const body = new Set(water.body.map(rgbOf));
  const lit = rgbOf(bright);
  const kinds = new Uint8Array(bw * bh);
  /** Where a new glint may start, and the painted ones. */
  const open: Point[] = [];
  const runs: {
    x: number;
    y: number;
    w: number;
    /** What shows while it is out, and on the way there. */
    under: string;
    mid: string;
  }[] = [];
  for (const [x0, y0, w, h] of water.boxes)
    for (let y = y0; y < y0 + h; y += 1) {
      let run: (typeof runs)[number] | null = null;
      let under = water.body[0] ?? dim;
      for (let x = x0; x < x0 + w; x += 1) {
        const c = colourAt(land, x, y);
        const isLit = c === lit;
        const at = (y - by) * bw + x - bx;
        if (kinds[at] !== 0 || !(isLit || body.has(c))) {
          run = null;
          continue;
        }
        kinds[at] = (isLit ? LIT : BODY) + (shaded(x, y) ? SHADED : 0);
        if (!isLit) {
          open.push([x, y]);
          under = hex(c);
          run = null;
        } else if (run !== null && run.w < BLINK_RUN) run.w += 1;
        else {
          // The next piece of something broad is foam, not a glint.
          const foam = water.foam ?? dim;
          if (run !== null) run.under = run.mid = under = foam;
          run = { x, y, w: 1, under, mid: under === foam ? foam : dim };
          runs.push(run);
        }
      }
    }
  const every = Math.max(1, runs.length / water.blinks);
  const blinking = Array.from(
    { length: Math.min(runs.length, water.blinks) },
    (_, i) => pick(runs, Math.floor(i * every)),
  );
  const [fx, fy] = water.flow;
  const falls = water.falls === true;
  const life = GLINT.length;
  return {
    box,
    draw: (tick, put) => {
      const on = onWater(put, box, kinds, BODY | LIT);
      const between = falls ? on : onWater(put, box, kinds, BODY);
      blinking.forEach((r, i) => {
        // Lit most of the time; out for a moment, through the middle tone.
        const period = 18 + Math.floor(chance(i, 1) * 26);
        const at = (tick + Math.floor(chance(i, 2) * period)) % period;
        const out = 3 + Math.floor(chance(i, 3) * 5);
        if (at >= out) return;
        on(r.x, r.y, r.w, at === 0 || at === out - 1 ? r.mid : r.under, 1);
      });
      if (open.length === 0) return;
      for (let i = 0; i < water.glints; i += 1) {
        const period = life + Math.floor(chance(i, 4) * 6);
        const t = tick + Math.floor(chance(i, 5) * period);
        const age = t % period;
        const share = GLINT[age];
        if (share === undefined) continue;
        const turn = Math.floor(t / period);
        const start = pick(open, Math.floor(chance(i, turn, 6) * open.length));
        const full = (falls ? 6 : 3) + Math.floor(chance(i, turn, 7) * 4);
        const len = Math.max(1, Math.round(full * share));
        const x = start[0] + Math.round(fx * age);
        const y = start[1] + Math.round(fy * age);
        const colour = share < 0.5 || i % 3 === 0 ? dim : bright;
        if (falls) for (let k = 0; k < len; k += 1) on(x, y + k, 1, colour, 1);
        else between(x - (len >> 1), y, len, colour, 1);
      }
    },
  };
}

// ------------------------------------------------------------ the plume

/** Frames between two rolls of the plume, and how far one rises a frame. */
const ROLL_EVERY = 26;
const ROLL_STEP = 0.4;

function plumeLayer(plume: PlumeLife, land: LifePixels): LifeLayer {
  const [bx, by, bw, bh] = plume.box;
  const tones = plume.tones.map(rgbOf);
  /** 1 more than the painted tone, 0 outside the plume. */
  const tone = new Uint8Array(bw * bh);
  for (let y = 0; y < bh; y += 1)
    for (let x = 0; x < bw; x += 1)
      tone[y * bw + x] = tones.indexOf(colourAt(land, bx + x, by + y)) + 1;
  const legs = plume.path.slice(1).map((to, i) => {
    const from = pick(plume.path, i);
    return { from, to, long: Math.hypot(to[0] - from[0], to[1] - from[1]) };
  });
  const long = legs.reduce((sum, l) => sum + l.long, 0);
  const along = (at: number): Point => {
    let left = at;
    for (const { from, to, long: l } of legs) {
      if (left <= l)
        return [
          from[0] + ((to[0] - from[0]) * left) / l,
          from[1] + ((to[1] - from[1]) * left) / l,
        ];
      left -= l;
    }
    return pick(plume.path, plume.path.length - 1);
  };
  const shown = new Uint8Array(bw * bh);
  return {
    box: plume.box,
    draw: (tick, put) => {
      shown.fill(0);
      const life = long / ROLL_STEP;
      for (let i = Math.floor((tick - life) / ROLL_EVERY); ; i += 1) {
        const age = tick - i * ROLL_EVERY;
        if (age < 0) break;
        const at = age * ROLL_STEP;
        if (at > long) continue;
        const [cx, cy] = along(at);
        const r = 4 + (at / long) * 10;
        const x0 = Math.round(cx - bx + (chance(i, 11) - 0.5) * r);
        const y0 = Math.round(cy - by);
        for (let dy = -Math.ceil(r); dy <= r; dy += 1)
          for (let dx = -Math.ceil(r); dx <= r; dx += 1) {
            const [x, y] = [x0 + dx, y0 + dy];
            if (Math.hypot(dx, dy) > r || x < 0 || y < 0 || x >= bw || y >= bh)
              continue;
            const was = tone[y * bw + x] ?? 0;
            if (was === 0) continue;
            // Lit at its upper left, in shade along its lower right rim.
            const off = Math.hypot(dx + 0.35 * r, dy + 0.35 * r) / r;
            const step = off < 0.5 ? 1 : off > 1.12 ? -1 : 0;
            shown[y * bw + x] = Math.min(tones.length, Math.max(1, was + step));
          }
      }
      for (let y = 0; y < bh; y += 1)
        runsOf(
          bw,
          (x) => {
            const t = shown[y * bw + x] ?? 0;
            return t === tone[y * bw + x] ? 0 : t;
          },
          (x, w, t) => put(x, y, w, pick(plume.tones, t - 1), 1),
        );
    },
  };
}

/** Calls `run` for every stretch of equal, non-zero values of a row. */
function runsOf(
  w: number,
  value: (x: number) => number,
  run: (x: number, w: number, value: number) => void,
): void {
  let from = 0;
  let last = 0;
  for (let x = 0; x <= w; x += 1) {
    const v = x < w ? value(x) : 0;
    if (v === last) continue;
    if (last !== 0) run(from, x - from, last);
    from = x;
    last = v;
  }
}

// ------------------------------------------------------------- the mist

const MIST_DRIFT = 9;

function mistLayer(mist: MistLife): LifeLayer {
  const box = around(
    mist.banks.map(([cx, cy, rx, ry]): Box => [
      cx - rx - MIST_DRIFT - 4,
      cy - ry,
      2 * (rx + MIST_DRIFT + 4) + 1,
      2 * ry + 1,
    ]),
  );
  return {
    box,
    draw: (tick, put) => {
      mist.banks.forEach(([cx, cy, rx, ry], i) => {
        for (let dy = -ry; dy <= ry; dy += 1) {
          // Each row slides a little on its own: the bank curls slowly.
          const x =
            cx +
            Math.round(
              MIST_DRIFT * Math.sin(tick * 0.021 + i * 2.1) +
                4 * Math.sin(tick * 0.047 + (dy >> 1) * 1.9 + i),
            );
          const half =
            rx *
            Math.sqrt(1 - (dy / (ry + 1)) ** 2) *
            (0.75 + 0.25 * Math.sin((dy >> 1) * 2.3 + i * 1.7 + tick * 0.016));
          for (const [share, alpha] of [
            [1, 0.2],
            [0.62, 0.22],
          ] as const) {
            const w = Math.round(half * share);
            if (w > 0)
              put(x - w - box[0], cy + dy - box[1], 2 * w, mist.colour, alpha);
          }
        }
      });
    },
  };
}

// ------------------------------------------------------ birds and bats

/** The wing beats, five or seven pixels wide. */
const WINGS: Readonly<Record<FlockLife["shape"], readonly string[][]>> = {
  bird: [
    ["#...#", ".#.#.", "..#.."],
    [".....", "##.##", "..#.."],
    [".....", ".###.", "#...#"],
  ],
  bat: [
    ["#.....#", "##.#.##", ".#####.", "...#..."],
    [".......", "##.#.##", "#######", "#..#..#"],
    [".......", "..#.#..", ".#####.", "##.#.##"],
  ],
};
const BEAT: Readonly<Record<FlockLife["shape"], readonly number[]>> = {
  bird: [1, 1, 1, 1, 1, 0, 0, 2, 2, 0, 0, 2, 2],
  bat: [0, 1, 2, 1],
};

function flockLayer(flock: FlockLife): LifeLayer {
  const [, , bw, bh] = flock.box;
  const crossing = Math.ceil((bw + 90) / flock.speed);
  const period = crossing + flock.rest;
  const beat = BEAT[flock.shape];
  return {
    box: flock.box,
    draw: (tick, put) => {
      const now = tick % period;
      if (now >= crossing) return;
      const turn = Math.floor(tick / period);
      const back = chance(turn, 21) < 0.5;
      const height = bh * (0.25 + 0.4 * chance(turn, 22));
      for (let i = 0; i < flock.count; i += 1) {
        const gone = now * flock.speed - 20 - i * 13 - chance(i, turn, 23) * 7;
        const x = Math.round(back ? bw - gone : gone);
        const wave =
          flock.shape === "bat"
            ? 6 * Math.sin(now * 0.21 + i * 2) + 2 * Math.sin(now * 0.55 + i)
            : 3 * Math.sin(now * 0.045 + i * 0.6);
        const y = Math.round(height + (i % 2) * 5 - i * 2 + wave);
        const pose = pick(
          WINGS[flock.shape],
          pick(beat, (now + i * 5) % beat.length),
        );
        pose.forEach((row, dy) =>
          runsOf(
            row.length,
            (dx) => (row[dx] === "#" ? 1 : 0),
            (dx, w) => {
              const from = Math.max(0, x + dx);
              const to = Math.min(bw, x + dx + w);
              const inside = y + dy >= 0 && y + dy < bh;
              if (to > from && inside)
                put(from, y + dy, to - from, flock.colour, 1);
            },
          ),
        );
      }
    },
  };
}

/** What moves on the land itself, under every building. */
export function landLayers(
  life: TownLife,
  land: LifePixels,
  shaded: (x: number, y: number) => boolean = () => false,
): LifeLayer[] {
  return [
    ...(life.plume === undefined ? [] : [plumeLayer(life.plume, land)]),
    ...(life.flock === undefined ? [] : [flockLayer(life.flock)]),
    ...(life.water ?? []).map((w) => waterLayer(w, land, shaded)),
    ...(life.mist === undefined ? [] : [mistLayer(life.mist)]),
  ];
}

// ------------------------------------------------------- smoke and dust

const PUFF_LIFE = 34;
const PUFF_EVERY = 5;
/** Room a chimney's smoke needs: to each side, and up. */
const SMOKE_SIDE = 12;
const SMOKE_UP = 34;

/** A pixel buffer of tones and alphas, laid down as runs. */
function haze(w: number, h: number) {
  const tone = new Uint8Array(w * h);
  /** Alpha in twentieths. */
  const alpha = new Uint8Array(w * h);
  return {
    clear: (): void => {
      tone.fill(0);
      alpha.fill(0);
    },
    /** A round puff: light above on the left, dark below on the right. */
    puff: (cx: number, cy: number, r: number, a: number): void => {
      const reach = Math.ceil(r);
      for (let dy = -reach; dy <= reach; dy += 1)
        for (let dx = -reach; dx <= reach; dx += 1) {
          if (Math.hypot(dx, dy) > r + 0.2) continue;
          const [x, y] = [cx + dx, cy + dy];
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          const side = (dx + dy * 1.4) / r;
          const i = y * w + x;
          tone[i] = side < -0.25 ? 1 : side > 0.85 ? 3 : 2;
          alpha[i] = Math.max(alpha[i] ?? 0, Math.round(a * 20));
        }
    },
    lay: (put: Put, tones: readonly string[]): void => {
      for (let y = 0; y < h; y += 1)
        runsOf(
          w,
          (x) => (tone[y * w + x] ?? 0) * 32 + (alpha[y * w + x] ?? 0),
          (x, n, v) => put(x, y, n, pick(tones, (v >> 5) - 1), (v & 31) / 20),
        );
    },
  };
}

/**
 * The smoke of one building's chimneys, in the sprite's own pixels (the box
 * reaches above it), or null for a building without any.
 */
export function smokeLayer(life: TownLife, sprite: string): LifeLayer | null {
  const vents = life.sprites[sprite]?.smoke;
  const look = life.smoke;
  if (vents === undefined || look === undefined) return null;
  const box = around(
    vents.map(([x, y, size]): Box => {
      const side = Math.ceil(SMOKE_SIDE * Math.max(1, size * 0.8));
      const up = Math.ceil(SMOKE_UP * Math.max(1, size * 0.8));
      const left = x - side + Math.min(0, look.lean);
      return [left, y - up, 2 * side + Math.abs(look.lean) + 1, up + 3];
    }),
  );
  const air = haze(box[2], box[3]);
  return {
    box,
    draw: (tick, put, since = -Infinity) => {
      air.clear();
      vents.forEach(([vx, vy, size], v) => {
        // Every chimney at its own beat; old puffs behind new ones.
        const t = tick + Math.floor(chance(v, vx, vy) * 90);
        const first = Math.floor((t - PUFF_LIFE) / PUFF_EVERY) + 1;
        for (let i = first; i * PUFF_EVERY <= t; i += 1) {
          const age = t - i * PUFF_EVERY;
          if (tick - age < since) continue;
          const old = age / PUFF_LIFE;
          const sway =
            Math.sin(age * 0.2 + i * 0.9 + v) * (0.4 + old * 1.8) +
            (chance(i, v, 32) - 0.5) * 7 * old;
          const x = vx + Math.round(look.lean * old ** 1.6 + sway);
          const rise = SMOKE_UP * 0.8 * Math.max(1, size * 0.8);
          const y = vy - 1 - Math.round(rise * old ** 0.9);
          const r = size * (1.1 + 3.4 * old * (0.55 + 0.9 * chance(i, v, 31)));
          const a =
            old < 0.45 ? 0.9 : old < 0.65 ? 0.65 : old < 0.82 ? 0.4 : 0.2;
          air.puff(x - box[0], y - box[1], r, a);
        }
      });
      air.lay(put, look.tones);
    },
  };
}

/** How long a new building's dust hangs, frames. */
export const DUST_FRAMES = 9;

/** The dust round a new building's foot; `tick` counts from its landing. */
export function dustLayer(
  [light, dark]: TownLife["dust"],
  sprite: { readonly w: number; readonly h: number },
): LifeLayer {
  const side = 16;
  const up = 30;
  const box: Box = [-side, sprite.h - up, sprite.w + 2 * side, up + 6];
  const air = haze(box[2], box[3]);
  const n = Math.max(9, Math.round(sprite.w / 5));
  return {
    box,
    draw: (tick, put) => {
      if (tick < 0 || tick >= DUST_FRAMES) return;
      const old = tick / DUST_FRAMES;
      air.clear();
      for (let i = 0; i < n; i += 1) {
        // Along the near edge of the foot, which curves up at both ends;
        // thickest there, where nothing hides it, and thin in front of the
        // door. Every puff goes its own way and dies at its own time.
        const turn = ((i + chance(i, 40)) / n) * Math.PI;
        const end = Math.abs(Math.cos(turn));
        const life = 0.45 + 0.55 * chance(i, 44) * (0.4 + 0.6 * end);
        if (old >= life) continue;
        const spread = 0.46 + 0.16 * old * (0.5 + chance(i, 45));
        const x = side + sprite.w / 2 - Math.cos(turn) * sprite.w * spread;
        const foot = up - 1 - (1 - Math.sin(turn)) * Math.min(11, sprite.w / 7);
        const y = foot - 9 * old * chance(i, 41) + 3 * (chance(i, 42) - 0.5);
        const r =
          (1 + 2.6 * chance(i, 43)) * (0.45 + 0.75 * end) * (1 + 0.9 * old);
        const left = old / life;
        const a = left < 0.4 ? 0.8 : left < 0.7 ? 0.5 : 0.25;
        air.puff(Math.round(x), Math.round(y), r, a);
      }
      air.lay(put, [light, light, dark]);
    },
  };
}

// ---------------------------------------------- the sprites themselves

/** A building sprite whose fires and flying creature move. */
export interface LivingSprite {
  /** Its pixels in a frame, or null when they are those of the last one. */
  readonly frame: (tick: number) => Uint8ClampedArray<ArrayBuffer> | null;
}

/** A pixel of firelight: bright red to yellow. */
const fiery = (rgb: number): boolean => {
  const [r, g, b] = [rgb >> 16, (rgb >> 8) & 255, rgb & 255];
  return r >= 180 && r - b >= 70 && r >= g;
};
const brightness = (rgb: number): number =>
  (rgb >> 16) * 3 + ((rgb >> 8) & 255) * 6 + (rgb & 255);

/** The pale wood of a rotor's blades and rim. */
const pale = (rgb: number): boolean => brightness(rgb) > 1250;

/** Down and up again, in frames: two pixels, unhurried. */
const FLOAT = [0, 0, 0, 0, 1, 1, 2, 2, 2, 2, 2, 1, 1, 0] as const;

interface Pixel {
  readonly x: number;
  readonly y: number;
  readonly rgb: number;
}

/** The opaque pixels of a box that hang together with the most others. */
function largestPiece(p: LifePixels, [bx, by, bw, bh]: Box): Pixel[] {
  const seen = new Uint8Array(bw * bh);
  const solid = (x: number, y: number): boolean =>
    x >= 0 &&
    y >= 0 &&
    x < bw &&
    y < bh &&
    (p.data[((by + y) * p.w + bx + x) * 4 + 3] ?? 0) > 32;
  let best: Pixel[] = [];
  for (let i = 0; i < seen.length; i += 1) {
    if (seen[i] === 1 || !solid(i % bw, Math.floor(i / bw))) continue;
    const piece: Pixel[] = [];
    const todo = [i];
    seen[i] = 1;
    for (let at = todo.pop(); at !== undefined; at = todo.pop()) {
      const [x, y] = [at % bw, Math.floor(at / bw)];
      piece.push({ x: bx + x, y: by + y, rgb: colourAt(p, bx + x, by + y) });
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ] as const) {
        const next = (y + dy) * bw + x + dx;
        if (!solid(x + dx, y + dy) || seen[next] === 1) continue;
        seen[next] = 1;
        todo.push(next);
      }
    }
    if (piece.length > best.length) best = piece;
  }
  return best;
}

/**
 * A sprite's own moving pixels: its painted smoke is taken off, its flames
 * lick and its creature floats. Null for a sprite that only stands there.
 */
export function livingSprite(
  life: TownLife,
  sprite: string,
  pixels: LifePixels,
): LivingSprite | null {
  const own = life.sprites[sprite];
  if (
    own === undefined ||
    (own.stillSmoke ?? own.flames ?? own.glows ?? own.floats) === undefined
  )
    return null;
  const { w, h } = pixels;
  const base = new Uint8ClampedArray(pixels.data);
  const wipe = (x: number, y: number): void => {
    base[(y * w + x) * 4 + 3] = 0;
  };
  for (const [x0, y0, bw, bh] of own.stillSmoke ?? [])
    for (let y = y0; y < y0 + bh; y += 1)
      for (let x = x0; x < x0 + bw; x += 1) wipe(x, y);

  const fires = [
    ...(own.flames ?? []).map((box) => ({ box, licks: true })),
    ...(own.glows ?? []).map((box) => ({ box, licks: false })),
  ].map(({ box, licks }) => {
    const [x0, y0, bw, bh] = box;
    const hot = new Map<number, number>();
    for (let y = y0; y < y0 + bh; y += 1)
      for (let x = x0; x < x0 + bw; x += 1) {
        const rgb = colourAt(pixels, x, y);
        if ((pixels.data[(y * w + x) * 4 + 3] ?? 0) > 32 && fiery(rgb))
          hot.set(y * w + x, rgb);
      }
    /** What a flame leaves behind: the pixel left of it, or nothing. */
    const behind = new Map<number, number>();
    for (const i of hot.keys()) {
      let left = i;
      while (hot.has(left) && left % w > 0) left -= 1;
      const clear = (pixels.data[left * 4 + 3] ?? 0) <= 32;
      behind.set(i, clear ? -1 : colourAt(pixels, left % w, Math.floor(i / w)));
    }
    const ramp = [...new Set(hot.values())].sort(
      (a, b) => brightness(a) - brightness(b),
    );
    const rows = [...hot.keys()].map((i) => Math.floor(i / w));
    return {
      box,
      licks,
      hot,
      behind,
      ramp,
      step: new Map(ramp.map((c, i) => [c, i])),
      top: Math.min(...rows),
      foot: Math.max(...rows),
    };
  });
  const flyer =
    own.floats === undefined ? [] : largestPiece(pixels, own.floats);
  for (const { x, y } of flyer) wipe(x, y);
  /** The flyer with its rotors turned the other way. */
  const turned = (own.rotors ?? []).reduce<Pixel[]>((all, [rx, ry, rw, rh]) => {
    const inside = ({ x, y, rgb }: Pixel): boolean =>
      x >= rx && x < rx + rw && y >= ry && y < ry + rh && pale(rgb);
    const rest = all.filter((p) => !inside(p));
    const kept = new Set(rest.map((p) => p.y * w + p.x));
    const blades = all
      .filter(inside)
      .map((p) => ({ ...p, x: 2 * rx + rw - 1 - p.x }))
      .filter((p) => !kept.has(p.y * w + p.x));
    return [...rest, ...blades];
  }, flyer);
  const spins = turned !== flyer;

  const set = (
    data: Uint8ClampedArray,
    x: number,
    y: number,
    rgb: number,
  ): void => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = (y * w + x) * 4;
    data[i] = rgb >> 16;
    data[i + 1] = (rgb >> 8) & 255;
    data[i + 2] = rgb & 255;
    data[i + 3] = 255;
  };
  const burn = (
    data: Uint8ClampedArray,
    fire: (typeof fires)[number],
    tick: number,
  ): void => {
    if (!fire.licks) {
      // Embers: the whole glow breathes, small patches a little on their own.
      const beat = Math.floor(tick / 2);
      const swell = Math.sin(tick * 0.31 + fire.box[0]) * 0.1;
      for (const [i, rgb] of fire.hot) {
        const [x, y] = [i % w, Math.floor(i / w)];
        const own = (chance(x >> 1, y >> 1, beat) - 0.5) * 0.22;
        const heat =
          (fire.step.get(rgb) ?? 0) + (swell + own) * fire.ramp.length;
        const last = fire.ramp.length - 1;
        set(
          data,
          x,
          y,
          pick(fire.ramp, Math.min(last, Math.max(0, Math.round(heat)))),
        );
      }
      return;
    }
    // Flames: the foot stays, the tongues stretch, sink and lean.
    const [x0, , bw] = fire.box;
    const tall = Math.max(1, fire.foot - fire.top);
    for (const [i, under] of fire.behind) {
      const y = Math.floor(i / w);
      if (fire.foot - y < tall * 0.3) continue;
      if (under < 0) data[i * 4 + 3] = 0;
      else set(data, i % w, y, under);
    }
    for (let y = fire.top - 2; y <= fire.foot; y += 1) {
      const up = (fire.foot - y) / tall;
      const lean = Math.round(Math.sin(tick * 0.8 + y * 0.45) * up * 1.2);
      for (let x = x0 - 1; x <= x0 + bw; x += 1) {
        const stretch = (chance(x >> 1, tick, 51) - 0.45) * 5 * up;
        const from = (y + Math.round(stretch)) * w + x - lean;
        const rgb = fire.hot.get(from);
        if (rgb !== undefined) set(data, x, y, rgb);
      }
    }
  };

  let floated = -1;
  return {
    frame: (tick) => {
      const drop = FLOAT[tick % FLOAT.length] ?? 0;
      if (fires.length === 0 && !spins && drop === floated) return null;
      floated = drop;
      const data = new Uint8ClampedArray(base);
      for (const fire of fires) burn(data, fire, tick);
      for (const { x, y, rgb } of tick % 2 === 0 ? flyer : turned)
        set(data, x, y + drop, rgb);
      return data;
    },
  };
}
