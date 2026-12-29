/**
 * Battle effects beyond shots and spells (bead bzc.208): the blow of each
 * melee style, area attacks drawn over their hexes, the rising buff and
 * sinking debuff, heals, the faction traits (Shield Wall, Gang Up, Sticky,
 * Stoke), the creatures' activated abilities and the Lost World's (bead
 * bzc.217: Spear Toss, Blinding Spit, Running Start, Roar, War Paint;
 * Pounce is the heavy claw twice, Gore the thrust and the push). Pure
 * decoration in an
 * {@link FxField}; callers skip it under reduced motion and when instant.
 * The catalogue (who uses what) is docs/art/classes/effects.md.
 */
import type { FxClock, FxField } from "./field.ts";
import { fxRandom } from "./field.ts";
import { PALETTES, SCHOOL_PALETTES } from "./pixels.ts";
import type { Palette, ShapeId } from "./pixels.ts";
import type { Pt } from "./emit.ts";

let seed = 23;
function rng(): () => number {
  seed = (seed * 1103515245 + 12345) >>> 0;
  return fxRandom(seed);
}

/** Restarts the seeds (frame strips repeat exactly). */
export function resetStrikeSeed(s = 23): void {
  seed = s;
}

function between(r: () => number, a: number, b: number): number {
  return a + (b - a) * r();
}

// ------------------------------------------------------------- melee

/**
 * How a creature's blow looks: a blade's crescent, a spear's thrust, a
 * club's shock, claw marks or closing jaws.
 */
export type MeleeStyle = "slash" | "thrust" | "bash" | "claw" | "bite";

export const MELEE_STYLES: readonly MeleeStyle[] = [
  "slash",
  "thrust",
  "bash",
  "claw",
  "bite",
];

/** Every creature's blow (a test keeps the roster covered). */
export const CREATURE_MELEE: Readonly<Record<string, MeleeStyle>> = {
  // Lost World
  caveman: "bash",
  spitter: "bite",
  raptor: "claw",
  shaman: "bash",
  triceratops: "thrust",
  "t-rex": "bite",
  // Neutrals of the first map
  goblin: "slash",
  skeleton: "slash",
  "bomb-chucker": "bash",
  "wolf-rider": "bite",
  "orc-brute": "bash",
  troll: "bash",
  ogre: "bash",
  "orc-warboss": "slash",
  // Realm
  squire: "slash",
  longbowman: "slash",
  "man-at-arms": "thrust",
  friar: "bash",
  knight: "thrust",
  dragonslayer: "slash",
  // Restless
  ghoul: "claw",
  banshee: "claw",
  gravecaller: "bash",
  vampire: "bite",
  "late-king": "slash",
  boomshaman: "bash",
  // Candy
  "gingerbread-man": "bash",
  "peppermint-archer": "slash",
  "taffy-wrangler": "bash",
  sugarplum: "bash",
  "gummy-bear": "claw",
  "rock-candy-dragon": "bite",
  // Dwarves
  tinker: "bash",
  "rivet-gunner": "bash",
  gyrocopter: "slash",
  mortar: "bash",
  "steam-tank": "bash",
  ironclad: "bash",
  // Strays
  bellhop: "bash",
  "whipping-boy": "bash",
  gremlin: "claw",
  lamplighter: "thrust",
  newsie: "bash",
  notary: "bash",
  crooner: "bash",
  "bog-leech": "bite",
  "loan-shark": "bite",
  winder: "bash",
  groundskeeper: "slash",
  rigger: "bash",
  gumshoe: "bash",
  "deep-sea-diver": "bash",
  sexton: "slash",
  "lagoon-lurker": "claw",
  "fire-eater": "bash",
  "rime-walrus": "thrust",
  "tin-titan": "bash",
  "prize-pumpkin": "bash",
  "beanstalk-giant": "bash",
  // Sea
  jellyfish: "claw",
  "drowned-sailor": "slash",
  "giant-crab": "bite",
  corsair: "slash",
  siren: "claw",
  hammerhead: "bite",
  "sea-serpent": "bite",
  kraken: "bash",
  // Summons
  seedling: "bash",
  shade: "claw",
  "hermit-crab": "bite",
};

export function meleeStyle(creatureId: string): MeleeStyle {
  return CREATURE_MELEE[creatureId] ?? "slash";
}

const BLADE: Palette = ["#ffffff", "#e8f0ff", "#9cb0d0", "#2a3448"];

/**
 * The blow landing on a stack (body centre `at`), struck from the side
 * `dir` points away from (+1: the striker stands to the left). A heavy
 * blow strikes twice over.
 */
export function meleeBlow(
  f: FxField,
  c: FxClock,
  style: MeleeStyle,
  at: Pt,
  dir: number,
  heavy: boolean,
): void {
  const r = rng();
  const d = dir === 0 ? 1 : dir;
  // Angles mirrored for a blow from the right.
  const ang = (a: number): number => (d > 0 ? a : Math.PI - a);
  switch (style) {
    case "slash": {
      const sweep = (delay: number, tilt: number): void =>
        f.add(
          c,
          {
            kind: "slash",
            x: at.x - d * 14,
            y: at.y - 2,
            r: 26,
            a0: ang(-1.15 + tilt),
            a1: ang(0.95 + tilt),
            pal: BLADE,
            width: heavy ? 6 : 5,
          },
          220,
          delay,
        );
      sweep(0, 0);
      if (heavy) sweep(70, 0.6);
      return;
    }
    case "thrust": {
      for (let i = 0; i < (heavy ? 2 : 1); i++)
        f.add(
          c,
          {
            kind: "missile",
            x0: at.x - d * 40,
            y0: at.y + (i === 0 ? 2 : -8),
            x1: at.x + d * 14,
            y1: at.y + (i === 0 ? -2 : -10),
            arc: 0,
            shape: "streak",
            pal: BLADE,
            trail: 0,
            len: 26,
          },
          120,
          i * 70,
        );
      // The point bursts through.
      f.add(
        c,
        { kind: "star", x: at.x + d * 10, y: at.y, r: 12, pal: BLADE, rays: 4 },
        180,
        90,
      );
      return;
    }
    case "bash": {
      f.add(
        c,
        {
          kind: "ring",
          x: at.x,
          y: at.y,
          r0: 4,
          r1: heavy ? 30 : 24,
          pal: PALETTES.impact,
          size: 3,
        },
        220,
      );
      f.add(
        c,
        {
          kind: "star",
          x: at.x,
          y: at.y,
          r: heavy ? 20 : 16,
          pal: PALETTES.impact,
          rays: 6,
        },
        200,
      );
      for (let i = 0; i < (heavy ? 6 : 4); i++)
        f.add(
          c,
          {
            kind: "p",
            shape: "px2",
            pal: PALETTES.dust,
            x: at.x + between(r, -6, 6),
            y: at.y + 22,
            vx: between(r, -60, 60),
            vy: -between(r, 20, 50),
            ay: 200,
            fade: "out",
          },
          between(r, 220, 300),
        );
      return;
    }
    case "claw":
      f.add(
        c,
        {
          kind: "rake",
          x: at.x,
          y: at.y,
          len: heavy ? 36 : 30,
          angle: ang(1.05),
          n: heavy ? 4 : 3,
          gap: 7,
          pal: ["#ffffff", "#ffd0c0", "#c86050", "#3a1410"],
        },
        240,
      );
      return;
    case "bite": {
      // Jaws: an upper and a lower crescent closing on the body.
      const jaw = (upper: boolean, delay: number): void =>
        f.add(
          c,
          {
            kind: "slash",
            x: at.x,
            y: at.y + (upper ? 10 : -10),
            r: heavy ? 22 : 19,
            a0: upper ? Math.PI + 0.45 : 0.45,
            a1: upper ? 2 * Math.PI - 0.45 : Math.PI - 0.45,
            pal: ["#ffffff", "#fff4e0", "#c8b8a0", "#2a2018"],
            width: 5,
          },
          220,
          delay,
        );
      jaw(true, 0);
      jaw(false, 0);
      return;
    }
  }
}

// ------------------------------------------------------------- areas

/** How an area attack shows its hexes. */
export type AreaStyle =
  "blast" | "ripple" | "sweep" | "shock" | "breath-fire" | "breath-crystal";

/**
 * The area attacks: the ability, its look and where its area is centred
 * (the target, or the attacker itself).
 */
export const AREA_ATTACKS: Readonly<
  Record<
    string,
    { readonly style: AreaStyle; readonly around: "target" | "self" }
  >
> = {
  "splash-bomb": { style: "blast", around: "target" },
  bomb: { style: "blast", around: "target" },
  shellburst: { style: "blast", around: "target" },
  lob: { style: "blast", around: "target" },
  wail: { style: "ripple", around: "target" },
  cleave: { style: "sweep", around: "self" },
  "many-arms": { style: "sweep", around: "self" },
  stomp: { style: "shock", around: "self" },
  "giant-stomp": { style: "shock", around: "target" },
  "crystal-breath": { style: "breath-crystal", around: "target" },
  "fire-breath": { style: "breath-fire", around: "target" },
};

const AREA_PAL: Readonly<Record<AreaStyle, Palette>> = {
  blast: PALETTES.fire,
  ripple: SCHOOL_PALETTES.hush,
  sweep: BLADE,
  shock: PALETTES.dust,
  "breath-fire": PALETTES.fire,
  "breath-crystal": PALETTES.crystal,
};

/** Half the size of a hex's lit outline (the hex is 32 px to a corner). */
const HEX_R = 28;

/**
 * An area attack: every hex of the area lights up (stage hex centres
 * `hexes`), and the style's motion crosses it: a blast on each hex,
 * ripples from the centre, a sweep round the attacker, a shock along the
 * ground, or a breath from the attacker's mouth (`from`) through the area.
 */
export function areaAttack(
  f: FxField,
  c: FxClock,
  style: AreaStyle,
  centre: Pt,
  hexes: readonly Pt[],
  from: Pt,
): void {
  const r = rng();
  const pal = AREA_PAL[style];
  const far = Math.max(
    24,
    ...hexes.map((h) => Math.hypot(h.x - centre.x, h.y - centre.y)),
  );
  for (const h of hexes) {
    const dist = Math.hypot(h.x - centre.x, h.y - centre.y);
    f.add(
      c,
      { kind: "hex", x: h.x, y: h.y, r: HEX_R, pal },
      360,
      style.startsWith("breath")
        ? Math.hypot(h.x - from.x, h.y - from.y) * 1.2
        : dist * 0.8,
    );
  }
  switch (style) {
    case "blast":
      for (const h of hexes) {
        const delay = Math.hypot(h.x - centre.x, h.y - centre.y) * 0.8;
        f.add(
          c,
          { kind: "star", x: h.x, y: h.y - 8, r: 12, pal, rays: 8 },
          220,
          delay,
        );
        f.add(
          c,
          {
            kind: "p",
            shape: "puff",
            pal: PALETTES.smoke,
            x: h.x + between(r, -6, 6),
            y: h.y - 10,
            vy: -24,
            fade: "in-out",
            scale: 2,
          },
          380,
          delay + 60,
        );
      }
      return;
    case "ripple":
      for (let i = 0; i < 3; i++)
        f.add(
          c,
          {
            kind: "ring",
            x: centre.x,
            y: centre.y,
            r0: 6,
            r1: far + 16,
            pal,
            flat: 0.55,
            size: 2,
          },
          360,
          i * 80,
        );
      return;
    case "sweep":
      // A full turn of the blade round the attacker, along the ground.
      f.add(
        c,
        {
          kind: "slash",
          x: centre.x,
          y: centre.y,
          r: Math.max(36, far * 0.9),
          a0: -Math.PI / 2,
          a1: (Math.PI * 3) / 2 - 0.3,
          pal,
          width: 4,
          flat: 0.55,
        },
        300,
      );
      return;
    case "shock":
      for (let i = 0; i < 2; i++)
        f.add(
          c,
          {
            kind: "ring",
            x: centre.x,
            y: centre.y + 10,
            r0: 8,
            r1: far + 18,
            pal,
            flat: 0.5,
            size: 3,
          },
          320,
          i * 90,
        );
      for (const h of hexes)
        for (let i = 0; i < 3; i++)
          f.add(
            c,
            {
              kind: "p",
              shape: "px2",
              pal,
              x: h.x + between(r, -10, 10),
              y: h.y + 8,
              vx: between(r, -30, 30),
              vy: -between(r, 40, 80),
              ay: 260,
              fade: "out",
            },
            between(r, 260, 340),
            Math.hypot(h.x - centre.x, h.y - centre.y) * 0.8,
          );
      return;
    case "breath-fire":
    case "breath-crystal": {
      // A cone of motes from the mouth through every hex of the area.
      const shape: ShapeId = style === "breath-fire" ? "flame" : "shard";
      const ends = hexes.length > 0 ? hexes : [centre];
      for (const end of ends)
        for (let i = 0; i < 6; i++)
          f.add(
            c,
            {
              kind: "missile",
              x0: from.x,
              y0: from.y,
              x1: end.x + between(r, -10, 10),
              y1: end.y - 8 + between(r, -8, 8),
              arc: between(r, -6, 10),
              shape: i % 3 === 2 ? "ember" : shape,
              pal,
              trail: 2,
            },
            between(r, 160, 220),
            i * 26,
          );
      return;
    }
  }
}

// ------------------------------------------------------------- conditions

/**
 * A condition landing: a buff rises from the feet in warm gold chevrons;
 * a debuff sinks onto the head in cool violet ones.
 */
export function conditionAura(
  f: FxField,
  c: FxClock,
  boon: boolean,
  at: Pt,
  feet: Pt,
): void {
  const r = rng();
  const pal = boon ? PALETTES.boon : PALETTES.bane;
  f.add(
    c,
    {
      kind: "ring",
      x: feet.x,
      y: feet.y,
      r0: boon ? 6 : 24,
      r1: boon ? 24 : 6,
      pal,
      flat: 0.45,
    },
    320,
  );
  for (let i = 0; i < 6; i++) {
    const x = at.x + between(r, -16, 16);
    f.add(
      c,
      boon
        ? {
            kind: "p",
            shape: i % 3 === 2 ? "spark" : "up",
            pal,
            x,
            y: feet.y - between(r, 2, 10),
            vy: -between(r, 60, 90),
            fade: "in-out",
          }
        : {
            kind: "p",
            shape: i % 3 === 2 ? "mote" : "down",
            pal,
            x,
            y: at.y - between(r, 30, 40),
            vy: between(r, 40, 60),
            fade: "in-out",
          },
      between(r, 360, 460),
      i * 35,
    );
  }
}

/** Healing: green crosses rising off the stack. */
export function healRise(f: FxField, c: FxClock, at: Pt, feet: Pt): void {
  const r = rng();
  f.add(
    c,
    {
      kind: "ring",
      x: feet.x,
      y: feet.y,
      r0: 6,
      r1: 22,
      pal: PALETTES.heal,
      flat: 0.45,
    },
    320,
  );
  for (let i = 0; i < 5; i++)
    f.add(
      c,
      {
        kind: "p",
        shape: i % 2 === 0 ? "plus" : "px2",
        pal: PALETTES.heal,
        x: at.x + between(r, -16, 16),
        y: at.y + between(r, -4, 14),
        vy: -between(r, 36, 60),
        fade: "in-out",
      },
      between(r, 420, 540),
      i * 45,
    );
}

// ------------------------------------------------------------- traits

/** Shield Wall: the shield flashes up and the wall's friends link to it. */
export function shieldWall(
  f: FxField,
  c: FxClock,
  at: Pt,
  friends: readonly Pt[],
): void {
  for (const p of friends)
    f.add(
      c,
      {
        kind: "beam",
        x0: p.x,
        y0: p.y,
        x1: at.x,
        y1: at.y,
        pal: PALETTES.steel,
      },
      240,
    );
  f.add(
    c,
    {
      kind: "p",
      shape: "shield",
      pal: PALETTES.steel,
      x: at.x,
      y: at.y - 6,
      vy: -10,
      scale: 2,
      fade: "blink",
    },
    360,
  );
}

/** Gang Up: the goblins next to the target pile in on it. */
export function gangUp(
  f: FxField,
  c: FxClock,
  target: Pt,
  friends: readonly Pt[],
): void {
  const pal: Palette = ["#fff0c0", "#ff9a40", "#c84a1a", "#3a1408"];
  for (const p of friends) {
    f.add(
      c,
      {
        kind: "missile",
        x0: p.x,
        y0: p.y,
        x1: target.x,
        y1: target.y,
        arc: 8,
        shape: "spark",
        pal,
        trail: 4,
      },
      160,
    );
  }
  f.add(
    c,
    { kind: "star", x: target.x, y: target.y, r: 14, pal, rays: 8 },
    200,
    150,
  );
}

/** Sticky: taffy goo splats round the feet. */
export function stickyGoo(f: FxField, c: FxClock, feet: Pt): void {
  const r = rng();
  f.add(
    c,
    {
      kind: "ring",
      x: feet.x,
      y: feet.y,
      r0: 4,
      r1: 18,
      pal: PALETTES.taffy,
      flat: 0.4,
      size: 3,
    },
    360,
  );
  for (let i = 0; i < 4; i++)
    f.add(
      c,
      {
        kind: "p",
        shape: "goo",
        pal: PALETTES.taffy,
        x: feet.x + between(r, -14, 14),
        y: feet.y - between(r, 20, 34),
        vy: 80,
        ay: 200,
        fade: "out",
      },
      300,
      i * 40,
    );
}

/** Stoke: puffs of steam blow off the stack. */
export function steamPuffs(f: FxField, c: FxClock, at: Pt): void {
  const r = rng();
  for (let i = 0; i < 6; i++)
    f.add(
      c,
      {
        kind: "p",
        shape: "puff",
        pal: PALETTES.steam,
        x: at.x + between(r, -14, 14),
        y: at.y - between(r, 0, 12),
        vx: between(r, -24, 24),
        vy: -between(r, 40, 70),
        fade: "in-out",
        scale: i % 2 === 0 ? 2 : 1,
      },
      between(r, 380, 500),
      i * 35,
    );
}

// ------------------------------------------------------------- abilities

/** How a creature's activated ability looks. */
export type AbilityStyle =
  | "touch"
  | "beam"
  | "chain"
  | "rope"
  | "spiral"
  | "gears"
  | "candy"
  | "song"
  | "stamp"
  | "frost"
  | "clock"
  | "heave"
  | "shout"
  | "breath";

export interface AbilityLook {
  readonly style: AbilityStyle;
  readonly pal: Palette;
}

/** Every activated ability act (a test keeps the acts covered). */
export const ABILITY_FX: Readonly<Record<string, AbilityLook>> = {
  hurl: { style: "heave", pal: PALETTES.dust },
  "candy:sugar-rush": { style: "candy", pal: PALETTES.candy },
  "reel-in": { style: "rope", pal: PALETTES.taffy },
  mesmerise: { style: "spiral", pal: SCHOOL_PALETTES.hush },
  attend: { style: "touch", pal: PALETTES.boon },
  "patch-up": { style: "gears", pal: PALETTES.steel },
  "sea:siren-song": { style: "song", pal: PALETTES.notes },
  "stray:stamp": { style: "stamp", pal: SCHOOL_PALETTES.accord },
  "stray:cold-front": { style: "frost", pal: PALETTES.frost },
  "stray:wind-up": { style: "clock", pal: SCHOOL_PALETTES.clock },
  "stray:extra": { style: "shout", pal: PALETTES.paper },
  "stray:takes-the-blame": { style: "chain", pal: SCHOOL_PALETTES.accord },
  "stray:advance": { style: "touch", pal: PALETTES.gold },
  "stray:tend": { style: "touch", pal: SCHOOL_PALETTES.bloom },
  "stray:tow": { style: "rope", pal: PALETTES.steel },
  "stray:carry": { style: "beam", pal: PALETTES.gold },
  "stray:breath": { style: "breath", pal: PALETTES.fire },
};

/** An unlisted ability: a beam at an enemy, a touch on a friend. */
export function abilityLook(id: string): AbilityLook {
  return ABILITY_FX[id] ?? { style: "beam", pal: PALETTES.gold };
}

/**
 * An activated ability: from the actor (body `from`, feet `fromFeet`) to
 * its targets (bodies `to`, feet `toFeet`).
 */
export function abilityAct(
  f: FxField,
  c: FxClock,
  look: AbilityLook,
  from: Pt,
  fromFeet: Pt,
  to: readonly Pt[],
  toFeet: readonly Pt[],
): void {
  const r = rng();
  const pal = look.pal;
  // The actor gathers itself first.
  f.add(
    c,
    {
      kind: "ring",
      x: fromFeet.x,
      y: fromFeet.y,
      r0: 6,
      r1: 22,
      pal,
      flat: 0.45,
    },
    300,
  );
  const each = (fn: (p: Pt, feet: Pt, i: number) => void): void =>
    to.forEach((p, i) => fn(p, toFeet[i] ?? p, i));
  switch (look.style) {
    case "touch":
      each((p, feet) => {
        for (let i = 0; i < 6; i++)
          f.add(
            c,
            {
              kind: "p",
              shape: i % 2 ? "spark" : "px2",
              pal,
              x: p.x + between(r, -16, 16),
              y: p.y - between(r, 30, 50),
              vy: between(r, 60, 90),
              fade: "in-out",
            },
            320,
            i * 25,
          );
        f.add(
          c,
          {
            kind: "ring",
            x: feet.x,
            y: feet.y,
            r0: 6,
            r1: 22,
            pal,
            flat: 0.45,
          },
          320,
          160,
        );
      });
      return;
    case "beam":
    case "chain":
    case "rope":
      each((p) =>
        f.add(
          c,
          {
            kind: "beam",
            x0: from.x,
            y0: from.y,
            x1: p.x,
            y1: p.y,
            pal,
            chain: look.style === "chain",
          },
          420,
        ),
      );
      if (look.style === "beam" && to.length === 2) {
        const [a, b] = to as [Pt, Pt];
        f.add(
          c,
          { kind: "beam", x0: a.x, y0: a.y, x1: b.x, y1: b.y, pal },
          420,
          120,
        );
      }
      return;
    case "spiral":
      each((p) => {
        f.add(
          c,
          { kind: "beam", x0: from.x, y0: from.y, x1: p.x, y1: p.y, pal },
          360,
        );
        for (let i = 0; i < 3; i++)
          f.add(
            c,
            { kind: "ring", x: p.x, y: p.y, r0: 26, r1: 4, pal },
            300,
            100 + i * 70,
          );
      });
      return;
    case "gears":
      each((p) => {
        for (let i = 0; i < 4; i++) {
          const a = between(r, -Math.PI, 0);
          f.add(
            c,
            {
              kind: "p",
              shape: "gear",
              pal: SCHOOL_PALETTES.clock,
              x: p.x,
              y: p.y,
              vx: Math.cos(a) * between(r, 40, 80),
              vy: Math.sin(a) * between(r, 40, 80),
              ay: 160,
              frames: ["gear", "gear2"],
              frameMs: 70,
              fade: "out",
            },
            420,
            i * 30,
          );
        }
        f.add(
          c,
          { kind: "star", x: p.x, y: p.y, r: 10, pal: PALETTES.rivet, rays: 6 },
          180,
        );
      });
      return;
    case "candy":
    case "song":
      each((p) =>
        f.add(
          c,
          {
            kind: "missile",
            x0: from.x,
            y0: from.y,
            x1: p.x,
            y1: p.y,
            arc: 20,
            shape: look.style === "candy" ? "mint" : "note",
            pal,
            trail: 4,
            wave: look.style === "song" ? 6 : undefined,
          },
          260,
        ),
      );
      each((p) => {
        for (let i = 0; i < 4; i++)
          f.add(
            c,
            {
              kind: "p",
              shape: look.style === "candy" ? "spark" : "note",
              pal,
              x: p.x + between(r, -14, 14),
              y: p.y + between(r, -10, 6),
              vy: -between(r, 20, 40),
              wob: 2,
              fade: "blink",
            },
            360,
            240 + i * 30,
          );
      });
      return;
    case "stamp":
      each((p, feet) => {
        f.add(
          c,
          {
            kind: "p",
            shape: "seal",
            pal,
            x: p.x,
            y: p.y - 40,
            vy: 200,
            scale: 2,
            fade: "none",
          },
          150,
        );
        f.add(
          c,
          {
            kind: "p",
            shape: "seal",
            pal,
            x: p.x,
            y: p.y - 10,
            scale: 2,
            fade: "blink",
          },
          320,
          150,
        );
        f.add(
          c,
          {
            kind: "ring",
            x: feet.x,
            y: feet.y,
            r0: 8,
            r1: 26,
            pal,
            flat: 0.45,
          },
          320,
          150,
        );
      });
      return;
    case "frost":
      f.add(
        c,
        {
          kind: "ring",
          x: fromFeet.x,
          y: fromFeet.y,
          r0: 10,
          r1: 70,
          pal,
          flat: 0.5,
          size: 3,
        },
        380,
      );
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        f.add(
          c,
          {
            kind: "p",
            shape: "shard",
            pal,
            x: from.x,
            y: from.y + 10,
            vx: Math.cos(a) * 110,
            vy: Math.sin(a) * 60 - 10,
            fade: "out",
          },
          380,
        );
      }
      return;
    case "clock":
      each((p) => {
        f.add(
          c,
          {
            kind: "ring",
            x: p.x,
            y: p.y - 6,
            r0: 22,
            r1: 26,
            pal,
            ticks: true,
          },
          480,
        );
        f.add(
          c,
          { kind: "hand", x: p.x, y: p.y - 6, r: 18, pal, turns: -1 },
          480,
        );
      });
      return;
    case "heave":
      each((p) => {
        for (let i = 0; i < 6; i++)
          f.add(
            c,
            {
              kind: "p",
              shape: "px2",
              pal: PALETTES.wind,
              x: from.x + between(r, -6, 6),
              y: p.y + between(r, -18, 10),
              vx: (p.x - from.x) * 3 + between(r, -20, 20),
              vy: (p.y - from.y) * 2,
              fade: "out",
            },
            240,
            i * 20,
          );
        f.add(
          c,
          {
            kind: "star",
            x: p.x,
            y: p.y,
            r: 14,
            pal: PALETTES.impact,
            rays: 8,
          },
          200,
        );
      });
      return;
    case "shout":
      for (let i = 0; i < 3; i++)
        f.add(
          c,
          { kind: "ring", x: from.x, y: from.y, r0: 8, r1: 60, pal, flat: 0.7 },
          360,
          i * 80,
        );
      for (let i = 0; i < 6; i++)
        f.add(
          c,
          {
            kind: "p",
            shape: "px2",
            pal,
            x: from.x,
            y: from.y,
            vx: between(r, -90, 90),
            vy: -between(r, 40, 90),
            ay: 140,
            wob: 3,
            fade: "out",
          },
          480,
          i * 20,
        );
      return;
    case "breath":
      each((p) => {
        for (let i = 0; i < 8; i++)
          f.add(
            c,
            {
              kind: "missile",
              x0: from.x,
              y0: from.y,
              x1: p.x + (p.x - from.x) * 1.5 + between(r, -10, 10),
              y1: p.y + (p.y - from.y) * 1.5 + between(r, -10, 10),
              arc: between(r, -6, 8),
              shape: i % 3 === 2 ? "ember" : "flame",
              pal,
              trail: 2,
            },
            between(r, 200, 280),
            i * 24,
          );
      });
      return;
  }
}

// ------------------------------------------------------------- the Lost World

/**
 * Spear Toss's flight in ms at speed 1 (bead bzc.217): the volley is in the
 * air this long before the spears land.
 */
export const SPEAR_FLIGHT = 280;

/**
 * Spear Toss: a volley of three flint-tipped spears from the Cavemen on a
 * shallow arc, a little apart and one after another, landing on the
 * target as a dust star.
 */
export function spearVolley(f: FxField, c: FxClock, from: Pt, to: Pt): void {
  for (let i = 0; i < 3; i++) {
    const side = i - 1;
    f.add(
      c,
      {
        kind: "missile",
        x0: from.x + side * 6,
        y0: from.y + side * 6,
        x1: to.x + side * 8,
        y1: to.y + side * 4,
        arc: 30 + i * 4,
        shape: "arrow",
        pal: PALETTES.spear,
        len: 16,
      },
      SPEAR_FLIGHT - i * 40,
      i * 40,
    );
  }
  f.add(
    c,
    { kind: "star", x: to.x, y: to.y + 4, r: 18, pal: PALETTES.dust, rays: 8 },
    260,
    SPEAR_FLIGHT,
  );
  f.add(
    c,
    {
      kind: "ring",
      x: to.x,
      y: to.y + 22,
      r0: 6,
      r1: 26,
      pal: PALETTES.dust,
      flat: 0.45,
    },
    300,
    SPEAR_FLIGHT,
  );
}

/**
 * Blinding Spit: a short swirl of green before the eyes of the stack hit
 * (Jinxed 0: it cannot retaliate this round).
 */
export function blindSwirl(f: FxField, c: FxClock, head: Pt): void {
  const r = rng();
  for (let i = 0; i < 3; i++)
    f.add(
      c,
      { kind: "ring", x: head.x, y: head.y, r0: 18, r1: 3, pal: PALETTES.spit },
      260,
      i * 70,
    );
  for (let i = 0; i < 5; i++)
    f.add(
      c,
      {
        kind: "p",
        shape: i % 2 === 0 ? "mote" : "px2",
        pal: PALETTES.spit,
        x: head.x + between(r, -14, 14),
        y: head.y + between(r, -6, 6),
        vy: between(r, -10, 10),
        wob: 4,
        wobF: 6,
        fade: "blink",
      },
      380,
      i * 40,
    );
}

/**
 * Running Start: dust kicked up behind a charging native as it runs
 * (`dir` 1 when it runs to the right, -1 to the left).
 */
export function runDust(f: FxField, c: FxClock, feet: Pt, dir: number): void {
  const r = rng();
  for (let i = 0; i < 3; i++)
    f.add(
      c,
      {
        kind: "p",
        shape: i < 2 ? "puff" : "px2",
        pal: PALETTES.dust,
        x: feet.x - dir * between(r, 8, 16),
        y: feet.y - between(r, 2, 8),
        vx: -dir * between(r, 30, 60),
        vy: -between(r, 10, 30),
        fade: "out",
        scale: i === 0 ? 2 : 1,
      },
      between(r, 320, 420),
      i * 30,
    );
}

/**
 * Roar: arcs of sound thrown out of the T-Rex's jaws the way it faces
 * (`dir`), and an orange ring round its feet, as it attacks.
 */
export function roarRings(
  f: FxField,
  c: FxClock,
  at: Pt,
  feet: Pt,
  dir: number,
): void {
  const mouth = { x: at.x + dir * 20, y: at.y - 12 };
  const a = dir > 0 ? 0 : Math.PI;
  for (let i = 0; i < 3; i++)
    f.add(
      c,
      {
        kind: "slash",
        x: mouth.x,
        y: mouth.y,
        r: 12 + i * 12,
        a0: a - 0.7,
        a1: a + 0.7,
        pal: PALETTES.crest,
        width: 3,
      },
      320,
      i * 80,
    );
  f.add(
    c,
    {
      kind: "ring",
      x: feet.x,
      y: feet.y,
      r0: 10,
      r1: 46,
      pal: PALETTES.crest,
      flat: 0.45,
    },
    380,
  );
}

/**
 * War Paint: three orange streaks rising up the painted stack (the buff
 * look, in the faction's crest orange).
 */
export function warPaint(f: FxField, c: FxClock, at: Pt, feet: Pt): void {
  for (let i = 0; i < 3; i++)
    f.add(
      c,
      {
        kind: "p",
        shape: "streak",
        pal: PALETTES.crest,
        x: at.x + (i - 1) * 14,
        y: feet.y - 8 - (i % 2) * 8,
        vy: -70,
        scale: 3,
        fade: "in-out",
      },
      520,
      i * 80,
    );
  f.add(
    c,
    {
      kind: "ring",
      x: feet.x,
      y: feet.y,
      r0: 6,
      r1: 24,
      pal: PALETTES.crest,
      flat: 0.45,
    },
    320,
  );
}
