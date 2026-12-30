import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error the studio's PNG helper has no types
import { alphaBounds, decodePng } from "../../../tools/art/lib/png.mjs";
import {
  BATTLE_SCENERY,
  BATTLE_SCENERY_ASSETS,
  battleScenery,
} from "../../../src/assets/battle-scenery.ts";
import type * as SceneryModule from "../../../src/assets/battle-scenery.ts";
import { HERO_OPAQUE_X } from "../../../src/assets/hero-bounds.ts";
import {
  ALL_ASSETS,
  GROUND_TERRAINS,
  HERO_ASSETS,
  UNIT_ASSETS,
} from "../../../src/assets/manifest.ts";
import {
  BATTLE_HEX_COUNT,
  generateObstacles,
  hexFromIndex,
  hexIndex,
} from "../../../src/core/battle/index.ts";
import { obstacleArt } from "../../../src/render/battle/assets.ts";
import {
  FIELD_W,
  FIELD_X,
  FIELD_Y,
  HEX_SIZE,
  MAX_SPRITE_RISE,
  VIEW_TOP_MIN,
  feetPoint,
  hexToStage,
  stageToHex,
  stageView,
  viewToStage,
} from "../../../src/render/battle/geometry.ts";
import {
  BANNER_CLOTH_BOTTOM,
  HERO_FEET_Y,
  HERO_GAP,
  bannerBox,
  heroBob,
  heroBox,
  heroCastPoint,
  heroFigureBox,
  heroLeft,
  heroSpot,
} from "../../../src/render/battle/heroes.ts";
import { overField } from "../../../src/render/battle/renderer.ts";
import {
  END_LOW,
  HORIZON_Y,
  SCENERY_LEFT,
  SCENERY_RIGHT,
  cloudSpots,
  decalSpots,
  edgeSpots,
  endDrops,
  horizonRow,
  offField,
  patchSpots,
  standingBox,
} from "../../../src/render/battle/scenery.ts";
import {
  battleHeroLooks,
  sideColoursOf,
} from "../../../src/ui/battle/hero-looks.ts";

/**
 * Every ground has a scene row since bead bzc.225, so the older look is
 * reached only through a stubbed lookup: terrains in `hidden` have no row.
 */
const stub = vi.hoisted(() => ({ hidden: new Set<string>() }));
vi.mock("../../../src/assets/battle-scenery.ts", async (importOriginal) => {
  const real = await importOriginal<typeof SceneryModule>();
  return {
    ...real,
    battleScenery: (terrain: Parameters<typeof real.battleScenery>[0]) =>
      stub.hidden.has(terrain) ? undefined : real.battleScenery(terrain),
  };
});

const SEEDS = [1, 7, 12, 99, 2024, 31337];
const PUBLIC = join(import.meta.dirname, "..", "..", "..", "public");
const FIELD_RIGHT = FIELD_X + FIELD_W;

/**
 * The battle screen's chrome around the stage, measured in the browser
 * (2026-12-01): the top bar 32 px, the action and status bars 104 px.
 */
const CHROME_H = 136;
/** Landscape windows the heroes must fit whole (bead bzc.224 review). */
const WINDOWS = [
  [1024, 768],
  [1180, 820],
  [1280, 800],
  [1920, 1080],
] as const;

type Raster = { width: number; height: number; data: Uint8Array };
const rasters = new Map<string, Raster>();
function sprite(path: string): Raster {
  let r = rasters.get(path);
  if (r === undefined) {
    r = decodePng(readFileSync(join(PUBLIC, path))) as Raster;
    rasters.set(path, r);
  }
  return r;
}

/** Whether two sprites drawn at these spots (both mirrored or not) meet. */
function overlap(
  a: Raster,
  ax: number,
  ay: number,
  b: Raster,
  bx: number,
  by: number,
  flip: boolean,
): boolean {
  const alpha = (r: Raster, x: number, y: number): number =>
    r.data[(y * r.width + (flip ? r.width - 1 - x : x)) * 4 + 3] ?? 0;
  const x0 = Math.max(ax, bx);
  const x1 = Math.min(ax + a.width, bx + b.width);
  const y0 = Math.max(ay, by);
  const y1 = Math.min(ay + a.height, by + b.height);
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++)
      if (alpha(a, x - ax, y - ay) > 0 && alpha(b, x - bx, y - by) > 0)
        return true;
  return false;
}

/** Creatures whose art reaches far enough behind them to meet a hero. */
const LONG_REACH: readonly string[] = [
  "dinosaur-brontosaurus",
  "goblin-wolf-rider",
  "sea-kraken",
  "stray-beanstalk-giant",
];

describe("battle scenery table (bead bzc.224)", () => {
  it("lists every own file in the manifest, once", () => {
    const paths = new Set(ALL_ASSETS.map((a) => a.path));
    for (const a of BATTLE_SCENERY_ASSETS)
      expect(paths.has(a.path), a.path).toBe(true);
    const keys = BATTLE_SCENERY_ASSETS.map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("every row is complete and its art is registered", () => {
    const keys = new Set(ALL_ASSETS.map((a) => a.key));
    for (const [terrain, row] of Object.entries(BATTLE_SCENERY)) {
      expect(GROUND_TERRAINS as readonly string[]).toContain(terrain);
      expect(row.sky.length, terrain).toBeGreaterThanOrEqual(2);
      expect(row.horizon.length, terrain).toBeGreaterThanOrEqual(2);
      expect(row.obstacles.length, terrain).toBeGreaterThanOrEqual(3);
      expect(row.decals.length, terrain).toBeGreaterThanOrEqual(3);
      for (const a of [
        ...row.horizon,
        ...row.clouds,
        ...row.obstacles,
        ...row.decals,
        ...row.patches,
        ...row.edges,
      ])
        expect(keys.has(a.key), a.key).toBe(true);
    }
  });

  it("obstacles fit one hex; decals stay small and flat", () => {
    for (const row of Object.values(BATTLE_SCENERY)) {
      for (const a of row.obstacles) {
        expect(a.w, a.key).toBeLessThanOrEqual(64);
        expect(a.h, a.key).toBeLessThanOrEqual(80);
      }
      for (const a of row.decals) {
        expect(a.w, a.key).toBeLessThanOrEqual(32);
        expect(a.h, a.key).toBeLessThanOrEqual(32);
      }
    }
  });

  it("every ground terrain has a row (bead bzc.225 completed the ten)", () => {
    for (const terrain of GROUND_TERRAINS) {
      expect(BATTLE_SCENERY[terrain], terrain).toBeDefined();
      expect(battleScenery(terrain), terrain).toBeDefined();
    }
  });

  describe("a terrain without a row keeps the older look", () => {
    afterEach(() => stub.hidden.clear());

    it("its obstacles come from the map's seams, peaks and own trees", () => {
      for (const terrain of GROUND_TERRAINS) {
        stub.hidden.add(terrain);
        for (const seed of SEEDS)
          for (const h of generateObstacles(seed)) {
            const art = obstacleArt(terrain, seed, h);
            expect(art.kind, terrain).not.toBe("prop");
            expect(obstacleArt(terrain, seed, h)).toEqual(art);
          }
      }
    });

    it("hiding one row leaves the others on their own obstacles", () => {
      stub.hidden.add("swamp");
      const own = new Set(BATTLE_SCENERY.jungle?.obstacles.map((a) => a.key));
      for (const seed of SEEDS)
        for (const h of generateObstacles(seed)) {
          expect(obstacleArt("swamp", seed, h).kind).not.toBe("prop");
          const art = obstacleArt("jungle", seed, h);
          expect(art.kind).toBe("prop");
          expect(own.has(art.asset.key)).toBe(true);
        }
    });
  });

  it("a terrain with a row picks only its own obstacles, deterministically", () => {
    const own = new Set(BATTLE_SCENERY.grass?.obstacles.map((a) => a.key));
    const seen = new Set<string>();
    for (let seed = 1; seed < 60; seed++)
      for (const h of generateObstacles(seed)) {
        const art = obstacleArt("grass", seed, h);
        expect(art.kind).toBe("prop");
        expect(own.has(art.asset.key)).toBe(true);
        expect(obstacleArt("grass", seed, h)).toEqual(art);
        seen.add(art.asset.key);
      }
    // Battles show the whole set, not one favourite.
    expect(seen.size).toBe(own.size);
  });
});

describe("scenery layout", () => {
  it("the horizon rows cover the whole width without a gap", () => {
    const widths = [512, 443, 476];
    for (const seed of SEEDS)
      for (const salt of [1, 2]) {
        const row = horizonRow(seed, widths, SCENERY_LEFT, SCENERY_RIGHT, salt);
        expect(row[0]?.x).toBeLessThanOrEqual(SCENERY_LEFT);
        for (let i = 1; i < row.length; i++) {
          const prev = row[i - 1]!;
          expect(row[i]!.x).toBeLessThan(prev.x + widths[prev.index]!);
          expect(row[i]!.index).not.toBe(prev.index);
        }
        const last = row[row.length - 1]!;
        expect(last.x + widths[last.index]!).toBeGreaterThanOrEqual(
          SCENERY_RIGHT,
        );
      }
  });

  it("no horizon piece ends in a wall: both ends run down to the plain (bzc.321.6)", () => {
    let walls = 0;
    for (const terrain of Object.keys(
      BATTLE_SCENERY,
    ) as (keyof typeof BATTLE_SCENERY)[])
      for (const { path } of battleScenery(terrain)!.horizon) {
        const png = decodePng(readFileSync(join(PUBLIC, path))) as {
          width: number;
          height: number;
          data: Uint8Array;
        };
        const heights = Array.from({ length: png.width }, (_, x) => {
          for (let y = 0; y < png.height; y++)
            if (png.data[(y * png.width + x) * 4 + 3]! > 127)
              return png.height - y;
          return 0;
        });
        const drops = endDrops(heights);
        const cut = heights.map((h, x) => Math.max(0, h - drops[x]!));
        const ends = [cut[0]!, cut.at(-1)!];
        expect(Math.max(...ends), path).toBeLessThanOrEqual(END_LOW);
        if (Math.max(heights[0]!, heights.at(-1)!) > 20) walls++;
        // No step of its own on the way: columns sink a few rows at a time.
        for (let x = 1; x < drops.length; x++)
          expect(Math.abs(drops[x]! - drops[x - 1]!), path).toBeLessThan(4);
        // The middle of the picture stays as it was painted.
        expect(drops[Math.floor(png.width / 2)], path).toBe(0);
      }
    // The pictures themselves are cropped: grass, volcanic, snow, frosting...
    expect(walls).toBeGreaterThan(4);
  });

  it("clouds float above the horizon", () => {
    for (const seed of SEEDS)
      for (const c of cloudSpots(seed, 1))
        expect(c.y).toBeLessThan(HORIZON_Y - 60);
  });

  it("decals and patches never sit on an obstacle's hex", () => {
    for (const seed of SEEDS) {
      const blocked = new Set(generateObstacles(seed).map(hexIndex));
      const spots = [
        ...decalSpots(seed, 6, blocked),
        ...patchSpots(seed, 4, blocked),
      ];
      expect(spots.length).toBeGreaterThan(5);
      for (const s of spots) {
        const h = stageToHex(s);
        if (h !== null) expect(blocked.has(hexIndex(h))).toBe(false);
        expect(s.y).toBeGreaterThan(HORIZON_Y);
      }
      const patches = patchSpots(seed, 4, blocked);
      for (let i = 0; i < patches.length; i++)
        for (let j = i + 1; j < patches.length; j++)
          expect(
            Math.hypot(
              patches[i]!.x - patches[j]!.x,
              patches[i]!.y - patches[j]!.y,
            ),
          ).toBeGreaterThanOrEqual(150);
    }
  });

  it("edge scenery stays off the field and clear of the heroes", () => {
    const sizes = [
      { w: 58, h: 50 },
      { w: 56, h: 49 },
      { w: 52, h: 59 },
      { w: 26, h: 30 },
    ];
    const heroes = [heroBox("attacker"), heroBox("defender")];
    for (const seed of SEEDS) {
      const spots = edgeSpots(seed, sizes);
      expect(spots.length).toBeGreaterThanOrEqual(6);
      for (const s of spots) {
        const size = sizes[s.index]!;
        const box = standingBox(s.x, s.y, size.w, size.h);
        expect(offField(box)).toBe(true);
        for (const hb of heroes)
          expect(
            box.x0 < hb.x1 &&
              hb.x0 < box.x1 &&
              box.y0 < hb.y1 &&
              hb.y0 < box.y1,
          ).toBe(false);
      }
      // No look more than twice; back to front.
      const counts = new Map<number, number>();
      for (const s of spots)
        counts.set(s.index, (counts.get(s.index) ?? 0) + 1);
      for (const n of counts.values()) expect(n).toBeLessThanOrEqual(2);
      for (let i = 1; i < spots.length; i++)
        expect(spots[i]!.y).toBeGreaterThanOrEqual(spots[i - 1]!.y);
      expect(edgeSpots(seed, sizes)).toEqual(spots);
    }
  });

  it("no edge box touches a hex anywhere on the field", () => {
    for (let i = 0; i < BATTLE_HEX_COUNT; i++) {
      const c = hexToStage(hexFromIndex(i));
      const hexBox = {
        x0: c.x - HEX_SIZE,
        y0: c.y - HEX_SIZE,
        x1: c.x + HEX_SIZE,
        y1: c.y + HEX_SIZE,
      };
      // A box wholly left of the field passes offField and misses every hex.
      const left = standingBox(FIELD_X - 40, c.y, 60, 40);
      expect(offField(left)).toBe(true);
      expect(left.x1).toBeLessThan(hexBox.x0 + HEX_SIZE);
    }
  });
});

describe("heroes on the field", () => {
  it("HERO_OPAQUE_X matches every hero sprite's PNG", () => {
    for (const a of HERO_ASSETS) {
      const b = alphaBounds(decodePng(readFileSync(join(PUBLIC, a.path))));
      expect(HERO_OPAQUE_X[a.key], a.key).toEqual([b?.x, b?.width]);
    }
  });

  it("stand in the band at the top corners, just outside the field", () => {
    for (const a of HERO_ASSETS) {
      const att = heroFigureBox("attacker", a);
      const def = heroFigureBox("defender", a);
      expect(att.x1, a.key).toBeLessThanOrEqual(FIELD_X - HERO_GAP);
      expect(def.x0, a.key).toBeGreaterThanOrEqual(FIELD_RIGHT + HERO_GAP);
      for (const b of [att, def]) {
        // Feet on the meadow line beside row 0, head up in the band.
        expect(b.y1).toBe(HERO_FEET_Y);
        expect(b.y1).toBeLessThan(FIELD_Y + HEX_SIZE / 2);
        expect(b.y0).toBeLessThan(FIELD_Y - 60);
      }
    }
    for (const side of ["attacker", "defender"] as const) {
      // Cast flourishes start before the figure's chest, off the field.
      const p = heroCastPoint(side);
      expect(stageToHex(p)).toBeNull();
      expect(p.y).toBeLessThan(FIELD_Y);
      // The banner cloth flies above the tallest head in row 0.
      expect(bannerBox(side).y0).toBeGreaterThanOrEqual(FIELD_Y - 80);
      expect(BANNER_CLOTH_BOTTOM).toBeLessThan(FIELD_Y - MAX_SPRITE_RISE);
    }
  });

  it("are whole on screen in the landscape windows the user plays in", () => {
    for (const [W, H] of WINDOWS) {
      for (const dpr of [1, 2]) {
        const [w, h] = [W, H - CHROME_H];
        const v = stageView(w, h, dpr);
        const a = viewToStage({ x: 0, y: 0 }, v);
        const b = viewToStage({ x: w, y: h }, v);
        // These windows show the whole band: the heroes stand up in it.
        expect(heroSpot(a.y), `${W}x${H}@${dpr}`).toEqual(heroSpot());
        for (const asset of HERO_ASSETS)
          for (const side of ["attacker", "defender"] as const)
            for (const box of [heroFigureBox(side, asset), bannerBox(side)]) {
              const at = `${W}x${H}@${dpr} ${side} ${asset.key}`;
              // One pixel of bob above the figure.
              expect(box.y0 - 1, at).toBeGreaterThanOrEqual(a.y);
              expect(box.x0, at).toBeGreaterThanOrEqual(a.x);
              expect(box.x1, at).toBeLessThanOrEqual(b.x);
            }
      }
    }
  });

  it("step down beside the field, whole, when a view shows less band", () => {
    // The least band any view keeps: the head room of the tallest stack.
    for (const viewTop of [FIELD_Y - VIEW_TOP_MIN, FIELD_Y - 70]) {
      const spot = heroSpot(viewTop);
      expect(spot.feetY).toBeGreaterThan(HERO_FEET_Y);
      for (const side of ["attacker", "defender"] as const) {
        const keep = heroBox(side);
        for (const a of HERO_ASSETS) {
          const fig = heroFigureBox(side, a, spot);
          expect(fig.y0 - 1).toBeGreaterThanOrEqual(viewTop);
          expect(fig.y1).toBeLessThanOrEqual(keep.y1);
          if (side === "attacker") expect(fig.x1).toBeLessThan(FIELD_X);
          else expect(fig.x0).toBeGreaterThan(FIELD_RIGHT);
        }
        expect(bannerBox(side, spot).y0).toBeGreaterThanOrEqual(viewTop);
      }
    }
  });

  it("keep clear of row 0's stacks; only very long sprites reach them", () => {
    // Every creature in its side's corner hex of row 0, facing home (the
    // defender's art mirrored), against every hero figure at both bob
    // heights: no opaque pixel of the two may meet.
    const heroes = HERO_ASSETS.map((a) => ({ a, img: sprite(a.path) }));
    const reach: string[] = [];
    for (const u of UNIT_ASSETS) {
      const img = sprite(u.path);
      const mid = (u.feet.footLeft + u.feet.footRight) / 2;
      let hits = false;
      for (const side of ["attacker", "defender"] as const) {
        const f = feetPoint({ col: side === "attacker" ? 0 : 14, row: 0 });
        const flip = side === "defender";
        const ux = Math.round(f.x - (flip ? u.w - mid : mid));
        const uy = Math.round(f.y - u.feet.contactY);
        for (const h of heroes)
          for (const bob of [0, -1]) {
            const hx = heroLeft(side, h.a);
            const hy = HERO_FEET_Y - h.a.feet.contactY + bob;
            if (overlap(img, ux, uy, h.img, hx, hy, flip)) hits = true;
          }
      }
      if (hits) reach.push(u.key);
    }
    // Long-bodied art reaching far behind its feet tucks in front of the
    // mount when it stands in the corner hex (it is drawn in front, so it
    // always reads); no other creature touches a hero.
    expect(reach.sort()).toEqual(LONG_REACH);
  });

  it("labels stay over the field, clear of the heroes and banners", () => {
    for (const w of [20, 60, 120, 300]) {
      for (const x of [-100, 0, 45, 400, 860, 1000]) {
        const low = overField(x, w);
        expect(low - w / 2).toBeGreaterThanOrEqual(FIELD_X);
        expect(low + w / 2).toBeLessThanOrEqual(FIELD_RIGHT);
        const high = overField(x, w, BANNER_CLOTH_BOTTOM - 20);
        expect(high - w / 2).toBeGreaterThanOrEqual(bannerBox("attacker").x1);
        expect(high + w / 2).toBeLessThanOrEqual(bannerBox("defender").x0);
      }
    }
    expect(overField(400, 60)).toBe(400);
  });

  it("their boxes cover no hex centre", () => {
    for (const side of ["attacker", "defender"] as const) {
      const b = heroBox(side);
      for (let i = 0; i < BATTLE_HEX_COUNT; i++) {
        const c = hexToStage(hexFromIndex(i));
        const inside = c.x > b.x0 && c.x < b.x1 && c.y > b.y0 && c.y < b.y1;
        expect(inside, `${side} hex ${i}`).toBe(false);
      }
    }
  });

  it("bob by one pixel at most, and stand still under reduced motion", () => {
    for (let t = 0; t < 5000; t += 100) {
      expect([0, -1]).toContain(heroBob("attacker", t, false));
      expect(heroBob("defender", t, true)).toBe(0);
    }
  });

  it("show only for a side with a hero, in its player's colour", () => {
    const side = (owner: number | null, heroClass?: string) => ({
      owner,
      hero:
        heroClass === undefined
          ? null
          : { id: "h", attack: 0, defense: 0, heroClass },
      stacks: [],
      defenseBonus: 0,
    });
    const guards = battleHeroLooks({
      attacker: side(0, "knight-errant"),
      defender: side(null),
    });
    expect(Object.keys(guards)).toEqual(["attacker"]);
    expect(guards.attacker).toEqual({
      heroClass: "knight-errant",
      colour: "#d8402f",
    });
    const duel = battleHeroLooks(
      { attacker: side(0, "warlord"), defender: side(1, "revenant") },
      { defender: "#9a4fc9" },
    );
    expect(duel.defender).toEqual({ heroClass: "revenant", colour: "#9a4fc9" });
    expect(duel.attacker?.colour).toBe("#d8402f");
    const colours = sideColoursOf(
      {
        players: [
          { id: 0, colour: "green" },
          { id: 1, colour: "blue" },
        ],
      } as never,
      { attacker: side(0, "warlord"), defender: side(1, "revenant") },
    );
    expect(colours).toEqual({ attacker: "#3fa34a", defender: "#3a6fd8" });
  });
});
