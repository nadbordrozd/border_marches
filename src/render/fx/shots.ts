/**
 * What each shooter throws or fires (beads bzc.26, bzc.208): one projectile
 * per shooting creature, with its flight (arc, weave, spin, trail), what
 * happens at the muzzle as it leaves, and the splash where it lands. The
 * catalogue is in docs/art/classes/effects.md; a test keeps every creature
 * with shots mapped here.
 */
import type { ShotKind } from "../../audio/fx.ts";
import type { FxClock, FxField, MissileShape } from "./field.ts";
import { fxRandom } from "./field.ts";
import { PALETTES, SCHOOL_PALETTES } from "./pixels.ts";
import type { Palette, ShapeId } from "./pixels.ts";
import type { Pt } from "./emit.ts";

/** Every shooting creature's projectile. */
export const SHOOTER_SHOTS: Readonly<Record<string, ShotKind>> = {
  longbowman: "arrow",
  "peppermint-archer": "peppermint",
  spitter: "spit",
  // The MVP Shaman's drum orb: an old battle save's Shamans still shoot.
  shaman: "orb",
  banshee: "wail",
  "bomb-chucker": "bomb",
  "rivet-gunner": "rivet",
  mortar: "shell",
  ironclad: "cannonball",
  newsie: "newspaper",
  crooner: "notes",
  rigger: "spanner",
  gumshoe: "bullet",
};

/** The projectile of a shooter; anything unlisted throws a rock. */
export function shotKind(creatureId: string): ShotKind {
  return SHOOTER_SHOTS[creatureId] ?? "rock";
}

/** What happens at the muzzle as the shot leaves. */
export type Muzzle = "none" | "flash" | "smoke" | "ring" | "fuse";

/** The splash where a shot lands. */
export type ShotImpact =
  | "splinter"
  | "splat"
  | "sparkle"
  | "ripple"
  | "blast"
  | "bigblast"
  | "crash"
  | "sparks"
  | "scraps"
  | "notes"
  | "clang"
  | "chips"
  | "candy";

export interface ShotLook {
  /** In words, for the catalogue. */
  readonly name: string;
  readonly shape: MissileShape;
  readonly pal: Palette;
  /** Rise at mid-flight, px: a lob is high, a bullet flat. */
  readonly arc: number;
  readonly trail: number;
  readonly trailPal?: Palette;
  /** Alternating sprites: a tumble or a flickering fuse. */
  readonly frames?: readonly ShapeId[];
  readonly len?: number;
  readonly stripe?: boolean;
  readonly wave?: number;
  /** Flight time in ms at speed 1 (the shot's beat; under 400). */
  readonly flight: number;
  readonly muzzle: Muzzle;
  readonly impact: ShotImpact;
}

const LOOKS: Readonly<Record<ShotKind, ShotLook>> = {
  arrow: {
    name: "an arrow on a shallow arc",
    shape: "arrow",
    pal: ["#f0f0f0", "#e8dcc0", "#8a6a3a", "#2a1a0a"],
    arc: 22,
    trail: 0,
    len: 11,
    flight: 240,
    muzzle: "none",
    impact: "splinter",
  },
  peppermint: {
    name: "a red-and-white striped arrow with mint fletching",
    shape: "arrow",
    pal: PALETTES.peppermint,
    arc: 20,
    trail: 2,
    trailPal: PALETTES.candy,
    len: 12,
    stripe: true,
    flight: 240,
    muzzle: "none",
    impact: "candy",
  },
  spit: {
    name: "a gob of green venom",
    shape: "drop",
    pal: PALETTES.spit,
    arc: 30,
    trail: 5,
    flight: 260,
    muzzle: "none",
    impact: "splat",
  },
  orb: {
    name: "a flickering drum-magic orb",
    shape: "dot",
    pal: ["#ffffff", "#c88cff", "#6b45b0", "#24163f"],
    arc: 14,
    trail: 6,
    frames: ["dot", "spark"],
    flight: 260,
    muzzle: "ring",
    impact: "sparkle",
  },
  wail: {
    name: "a wailing wisp that weaves as it flies",
    shape: "wisp",
    pal: SCHOOL_PALETTES.hush,
    arc: 6,
    trail: 6,
    wave: 5,
    flight: 280,
    muzzle: "ring",
    impact: "ripple",
  },
  bomb: {
    name: "a lit bomb on a high lob, trailing smoke",
    shape: "bomb",
    pal: PALETTES.iron,
    arc: 70,
    trail: 4,
    trailPal: PALETTES.smoke,
    frames: ["bomb", "bomb2"],
    flight: 320,
    muzzle: "fuse",
    impact: "blast",
  },
  rock: {
    name: "a thrown rock",
    shape: "px2",
    pal: PALETTES.dust,
    arc: 34,
    trail: 2,
    flight: 260,
    muzzle: "none",
    impact: "chips",
  },
  rivet: {
    name: "a red-hot rivet, flat and fast",
    shape: "streak",
    pal: PALETTES.rivet,
    arc: 4,
    trail: 3,
    trailPal: PALETTES.fire,
    len: 9,
    flight: 180,
    muzzle: "flash",
    impact: "sparks",
  },
  shell: {
    name: "a mortar shell on a very high lob, trailing smoke",
    shape: "shell",
    pal: PALETTES.iron,
    arc: 110,
    trail: 5,
    trailPal: PALETTES.smoke,
    frames: ["shell", "shell2"],
    flight: 360,
    muzzle: "smoke",
    impact: "bigblast",
  },
  cannonball: {
    name: "a cannonball on a low arc",
    shape: "ball",
    pal: PALETTES.iron,
    arc: 12,
    trail: 4,
    trailPal: PALETTES.smoke,
    flight: 220,
    muzzle: "smoke",
    impact: "crash",
  },
  newspaper: {
    name: "a folded newspaper, tumbling",
    shape: "news",
    pal: PALETTES.paper,
    arc: 28,
    trail: 0,
    frames: ["news", "news2"],
    flight: 280,
    muzzle: "none",
    impact: "scraps",
  },
  notes: {
    name: "a sung note that weaves to its target",
    shape: "note",
    pal: PALETTES.notes,
    arc: 10,
    trail: 4,
    wave: 6,
    flight: 300,
    muzzle: "ring",
    impact: "notes",
  },
  spanner: {
    name: "a spanner thrown end over end",
    shape: "spanner",
    pal: PALETTES.steel,
    arc: 30,
    trail: 0,
    frames: ["spanner", "spanner2"],
    flight: 260,
    muzzle: "none",
    impact: "clang",
  },
  bullet: {
    name: "a pistol bullet: a muzzle flash and a straight streak",
    shape: "streak",
    pal: PALETTES.bullet,
    arc: 0,
    trail: 0,
    len: 12,
    flight: 150,
    muzzle: "flash",
    impact: "sparks",
  },
};

export function shotLook(kind: ShotKind): ShotLook {
  return LOOKS[kind];
}

/** Puts a shot in flight; `life` is its flight time in ms. */
export function launchShot(
  f: FxField,
  c: FxClock,
  kind: ShotKind,
  from: Pt,
  to: Pt,
  life: number = LOOKS[kind].flight,
): void {
  const look = LOOKS[kind];
  f.add(
    c,
    {
      kind: "missile",
      x0: from.x,
      y0: from.y,
      x1: to.x,
      y1: to.y,
      arc: look.arc,
      shape: look.shape,
      pal: look.pal,
      trail: look.trail,
      frames: look.frames,
      len: look.len,
      stripe: look.stripe,
      wave: look.wave,
      trailPal: look.trailPal,
    },
    life,
  );
}

let muzzleSeed = 11;
function rng(): () => number {
  muzzleSeed = (muzzleSeed * 1103515245 + 12345) >>> 0;
  return fxRandom(muzzleSeed);
}

/** Restarts the shot seeds (frame strips repeat exactly). */
export function resetShotSeed(seed = 11): void {
  muzzleSeed = seed;
}

function between(r: () => number, a: number, b: number): number {
  return a + (b - a) * r();
}

function puffs(
  f: FxField,
  c: FxClock,
  r: () => number,
  at: Pt,
  n: number,
  pal: Palette,
  spread: number,
  delay = 0,
): void {
  for (let i = 0; i < n; i++)
    f.add(
      c,
      {
        kind: "p",
        shape: "puff",
        pal,
        x: at.x + between(r, -spread, spread),
        y: at.y + between(r, -spread * 0.5, spread * 0.3),
        vx: between(r, -14, 14),
        vy: -between(r, 12, 34),
        fade: "in-out",
        scale: i % 2 === 0 ? 2 : 1,
      },
      between(r, 320, 440),
      delay + i * 30,
    );
}

/**
 * At the muzzle as the shot leaves (`dir` is +1 shooting right, -1 left):
 * a flash and smoke for guns, a ring for magic and song, fuse sparks for
 * a bomb.
 */
export function shotMuzzle(
  f: FxField,
  c: FxClock,
  kind: ShotKind,
  at: Pt,
  dir: number,
): void {
  const look = LOOKS[kind];
  const r = rng();
  switch (look.muzzle) {
    case "none":
      return;
    case "flash":
      f.add(
        c,
        { kind: "star", x: at.x, y: at.y, r: 7, pal: PALETTES.fire, rays: 6 },
        120,
      );
      puffs(f, c, r, { x: at.x + dir * 2, y: at.y }, 2, PALETTES.smoke, 3);
      return;
    case "smoke":
      f.add(
        c,
        { kind: "star", x: at.x, y: at.y, r: 11, pal: PALETTES.fire, rays: 8 },
        150,
      );
      puffs(f, c, r, { x: at.x + dir * 4, y: at.y }, 4, PALETTES.smoke, 6);
      return;
    case "ring":
      f.add(
        c,
        { kind: "ring", x: at.x, y: at.y, r0: 2, r1: 10, pal: look.pal },
        200,
      );
      return;
    case "fuse":
      for (let i = 0; i < 5; i++)
        f.add(
          c,
          {
            kind: "p",
            shape: i % 2 ? "ember" : "px",
            pal: PALETTES.fire,
            x: at.x,
            y: at.y - 4,
            vx: between(r, -40, 40) + dir * 20,
            vy: -between(r, 30, 70),
            ay: 140,
            fade: "blink",
          },
          between(r, 200, 300),
          i * 20,
        );
      return;
  }
}

/** A fan of pixels thrown out of a point. */
function spray(
  f: FxField,
  c: FxClock,
  r: () => number,
  at: Pt,
  n: number,
  shape: ShapeId,
  pal: Palette,
  speed: number,
  gravity: number,
  life: number,
): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + between(r, -0.3, 0.3);
    f.add(
      c,
      {
        kind: "p",
        shape,
        pal,
        x: at.x,
        y: at.y,
        vx: Math.cos(a) * speed * between(r, 0.6, 1),
        vy: Math.sin(a) * speed * between(r, 0.5, 0.9) - speed * 0.4,
        ay: gravity,
        flip: r() < 0.5,
        fade: "out",
      },
      between(r, life * 0.75, life),
    );
  }
}

/** Where a shot lands (body centre `at`): a splash in its own kind. */
export function shotSplash(
  f: FxField,
  c: FxClock,
  kind: ShotKind,
  at: Pt,
): void {
  const look = LOOKS[kind];
  const r = rng();
  switch (look.impact) {
    case "splinter":
      f.add(
        c,
        { kind: "star", x: at.x, y: at.y, r: 9, pal: PALETTES.impact, rays: 6 },
        160,
      );
      spray(f, c, r, at, 4, "px", look.pal, 70, 260, 260);
      return;
    case "candy":
      f.add(
        c,
        { kind: "star", x: at.x, y: at.y, r: 10, pal: PALETTES.candy, rays: 6 },
        170,
      );
      spray(f, c, r, at, 3, "mint", PALETTES.candy, 80, 280, 360);
      spray(f, c, r, at, 4, "px2", PALETTES.candy, 90, 260, 280);
      return;
    case "splat":
      f.add(
        c,
        {
          kind: "ring",
          x: at.x,
          y: at.y + 4,
          r0: 3,
          r1: 14,
          pal: look.pal,
          flat: 0.6,
        },
        220,
      );
      spray(f, c, r, at, 7, "drop", look.pal, 80, 300, 360);
      return;
    case "sparkle":
      f.add(
        c,
        { kind: "ring", x: at.x, y: at.y, r0: 4, r1: 16, pal: look.pal },
        240,
      );
      spray(f, c, r, at, 6, "spark", look.pal, 60, 40, 320);
      return;
    case "ripple":
      for (let i = 0; i < 3; i++)
        f.add(
          c,
          { kind: "ring", x: at.x, y: at.y, r0: 4, r1: 22, pal: look.pal },
          260,
          i * 70,
        );
      return;
    case "blast":
    case "bigblast": {
      const big = look.impact === "bigblast";
      f.add(
        c,
        {
          kind: "star",
          x: at.x,
          y: at.y,
          r: big ? 26 : 20,
          pal: PALETTES.fire,
          rays: big ? 12 : 10,
        },
        big ? 300 : 260,
      );
      spray(f, c, r, at, big ? 10 : 7, "ember", PALETTES.fire, 110, 160, 420);
      puffs(f, c, r, at, big ? 5 : 3, PALETTES.smoke, big ? 14 : 10, 80);
      return;
    }
    case "crash":
      f.add(
        c,
        {
          kind: "star",
          x: at.x,
          y: at.y,
          r: 16,
          pal: PALETTES.impact,
          rays: 8,
        },
        220,
      );
      spray(f, c, r, at, 8, "px2", PALETTES.dust, 110, 320, 380);
      puffs(f, c, r, at, 2, PALETTES.dust, 8, 40);
      return;
    case "sparks":
      f.add(
        c,
        { kind: "star", x: at.x, y: at.y, r: 8, pal: look.pal, rays: 6 },
        140,
      );
      spray(f, c, r, at, 6, "ember", PALETTES.fire, 120, 300, 300);
      return;
    case "scraps":
      f.add(
        c,
        { kind: "star", x: at.x, y: at.y, r: 9, pal: PALETTES.white, rays: 6 },
        150,
      );
      for (let i = 0; i < 5; i++)
        f.add(
          c,
          {
            kind: "p",
            shape: "px2",
            pal: look.pal,
            x: at.x + between(r, -6, 6),
            y: at.y + between(r, -6, 4),
            vx: between(r, -50, 50),
            vy: -between(r, 30, 70),
            ay: 120,
            wob: 3,
            wobF: 2.5,
            fade: "out",
          },
          between(r, 380, 520),
        );
      return;
    case "notes":
      for (let i = 0; i < 4; i++)
        f.add(
          c,
          {
            kind: "p",
            shape: "note",
            pal: look.pal,
            x: at.x + between(r, -12, 12),
            y: at.y + between(r, -6, 6),
            vx: between(r, -16, 16),
            vy: -between(r, 30, 50),
            wob: 3,
            wobF: 2,
            flip: r() < 0.5,
            fade: "in-out",
          },
          between(r, 420, 560),
          i * 40,
        );
      return;
    case "clang":
      f.add(
        c,
        {
          kind: "star",
          x: at.x,
          y: at.y,
          r: 12,
          pal: PALETTES.impact,
          rays: 8,
        },
        180,
      );
      // The spanner bounces off.
      f.add(
        c,
        {
          kind: "p",
          shape: "spanner",
          pal: look.pal,
          x: at.x,
          y: at.y,
          vx: between(r, -40, 40),
          vy: -90,
          ay: 420,
          frames: ["spanner", "spanner2"],
          frameMs: 60,
          fade: "out",
        },
        360,
      );
      return;
    case "chips":
      f.add(
        c,
        { kind: "star", x: at.x, y: at.y, r: 10, pal: look.pal, rays: 6 },
        160,
      );
      spray(f, c, r, at, 5, "px2", PALETTES.dust, 80, 300, 300);
      return;
  }
}
