import { describe, expect, it } from "vitest";
import {
  BATTLE_PIECE_ASSETS,
  NAVAL_SCENE,
  NAVAL_SCENE_ASSETS,
} from "../../../src/assets/battle-pieces.ts";
import { BATTLE_SCENERY } from "../../../src/assets/battle-scenery.ts";
import {
  BATTLE_HEIGHT,
  BATTLE_WIDTH,
  fieldZones,
  hexIndex,
  layoutGround,
} from "../../../src/core/battle/index.ts";
import type {
  BattleLayout,
  BattleState,
  Hex,
} from "../../../src/core/battle/index.ts";
import {
  FIELD_X,
  FIELD_Y,
  hexToStage,
  stageToHex,
} from "../../../src/render/battle/geometry.ts";
import { heroBox } from "../../../src/render/battle/heroes.ts";
import {
  BULWARK_FOOT,
  SEA_HORIZON_Y,
  bayLayout,
  bulwarkRuns,
  clutterSpots,
  deckDecalSpots,
  hatchSpots,
  islandSpots,
  sailSpot,
} from "../../../src/render/battle/naval-scene.ts";
import {
  latticeHex,
  navalArtFor,
  pixelKind,
} from "../../../src/render/battle/naval.ts";
import type { NavalArt } from "../../../src/render/battle/naval.ts";
import { offField, standingBox } from "../../../src/render/battle/scenery.ts";

const SEA_LAYOUTS: readonly BattleLayout[] = [
  "deck",
  "open-water",
  "pier-deck",
  "pier-water",
];

function navalOf(layout: BattleLayout, seed: number): NavalArt {
  const ground = layoutGround(layout, seed);
  const art = navalArtFor(
    {
      layout,
      ground: ground as unknown as BattleState["ground"],
      scheduled: [],
    },
    [],
  );
  if (art === null) throw new Error(layout);
  return art;
}

/** The blocking pieces (masts, crates, reefs) of a layout, by hex index. */
function blockedOf(layout: BattleLayout, seed: number): Set<number> {
  return new Set(
    layoutGround(layout, seed)
      .filter((g) => g.kind !== "sea")
      .map((g) => hexIndex(g.hex)),
  );
}

const sizes = NAVAL_SCENE.clutter.map((a) => ({ w: a.w, h: a.h }));

describe("naval battle scene (bead bzc.229)", () => {
  it("registers its art with the battle pieces and borrows the grass cloud", () => {
    for (const a of NAVAL_SCENE_ASSETS)
      expect(BATTLE_PIECE_ASSETS).toContain(a);
    expect(new Set(NAVAL_SCENE_ASSETS.map((a) => a.key)).size).toBe(
      NAVAL_SCENE_ASSETS.length,
    );
    expect(NAVAL_SCENE.clouds).toEqual(BATTLE_SCENERY.grass?.clouds);
    // One bay height, posts narrower than a bay.
    const heights = new Set(NAVAL_SCENE.bulwark.map((b) => b.h));
    expect(heights.size).toBe(1);
    for (const b of NAVAL_SCENE.bulwark)
      expect(NAVAL_SCENE.bulwarkPost).toBeLessThan(b.w / 2);
    // Flat decals stay small; the horizon is low enough for the band.
    for (const d of NAVAL_SCENE.decals)
      expect(Math.max(d.w, d.h)).toBeLessThanOrEqual(32);
    for (const h of [...NAVAL_SCENE.horizon, ...NAVAL_SCENE.sails])
      expect(h.h).toBeLessThanOrEqual(40);
  });

  it("continues the field's lattice past its edges", () => {
    for (let row = 0; row < BATTLE_HEIGHT; row++)
      for (let col = 0; col < BATTLE_WIDTH; col++) {
        const c = hexToStage({ col, row });
        expect(latticeHex(c)).toEqual(stageToHex(c));
      }
    const above = hexToStage({ col: 3, row: -1 });
    expect(latticeHex(above)).toEqual({ col: 3, row: -1 });
    const left = hexToStage({ col: -2, row: 13 });
    expect(latticeHex(left)).toEqual({ col: -2, row: 13 });
  });

  it("runs a bulwark along the top of every deck, none along a pier's land", () => {
    const sides = (l: BattleLayout): string[] =>
      bulwarkRuns(fieldZones(l)).map((r) => r.side);
    expect(sides("deck")).toEqual(["attacker", "defender"]);
    expect(sides("open-water")).toEqual(["attacker"]);
    expect(sides("pier-deck")).toEqual(["defender"]);
    expect(sides("pier-water")).toEqual([]);
    expect(bulwarkRuns(fieldZones("land"))).toEqual([]);
    for (const l of SEA_LAYOUTS) {
      const naval = navalOf(l, 7);
      for (const run of bulwarkRuns(fieldZones(l))) {
        // Deck under the bulwark's foot just inside its sea end.
        const inner = run.seaEnd === "right" ? run.x1 - 30 : run.x0 + 30;
        expect(pixelKind(naval, inner, BULWARK_FOOT - 2).kind).toBe("deck");
      }
    }
  });

  it("tiles the bays from the sea end outward without gaps", () => {
    const [bay] = NAVAL_SCENE.bulwark;
    const w = bay?.w ?? 0;
    const post = NAVAL_SCENE.bulwarkPost;
    for (const run of bulwarkRuns(fieldZones("deck"))) {
      const bays = bayLayout(run, [w], post, 7);
      expect(bays.length).toBeGreaterThan(3);
      const xs = bays.map((b) => b.x).sort((a, b) => a - b);
      for (let i = 1; i < xs.length; i++)
        expect((xs[i] ?? 0) - (xs[i - 1] ?? 0)).toBe(w - post);
      if (run.seaEnd === "right") expect(bays[0]?.x).toBe(run.x1 - w);
      else expect(bays[0]?.x).toBe(run.x0);
      // The whole run is covered.
      expect(xs[0] ?? 0).toBeLessThanOrEqual(run.x0);
      expect((xs[xs.length - 1] ?? 0) + w).toBeGreaterThanOrEqual(run.x1);
      for (const b of bays) expect(b.y).toBe(BULWARK_FOOT);
    }
  });

  it("stands the clutter on deck, off the field, clear of the heroes", () => {
    for (const l of SEA_LAYOUTS)
      for (const seed of [1, 7, 23, 99]) {
        const naval = navalOf(l, seed);
        const spots = clutterSpots(seed, naval, sizes);
        expect(clutterSpots(seed, naval, sizes)).toEqual(spots);
        if (l !== "pier-water") expect(spots.length).toBeGreaterThan(8);
        else expect(spots).toEqual([]);
        const uses = new Map<number, number>();
        for (const s of spots) {
          uses.set(s.index, (uses.get(s.index) ?? 0) + 1);
          const size = sizes[s.index] ?? { w: 0, h: 0 };
          const box = standingBox(s.x, s.y, size.w, size.h);
          expect(offField(box)).toBe(true);
          expect(pixelKind(naval, s.x, s.y - 2).kind).toBe("deck");
          expect(box.y1).toBeGreaterThan(BULWARK_FOOT + 10);
          for (const side of ["attacker", "defender"] as const) {
            const h = heroBox(side);
            const clear =
              box.x1 <= h.x0 ||
              box.x0 >= h.x1 ||
              box.y1 <= h.y0 ||
              box.y0 >= h.y1;
            expect(clear).toBe(true);
          }
        }
        for (const n of uses.values()) expect(n).toBeLessThanOrEqual(2);
      }
  });

  it("lays decals and hatches on the deck, never on a blocking piece", () => {
    for (const l of SEA_LAYOUTS)
      for (const seed of [1, 7, 23]) {
        const naval = navalOf(l, seed);
        const blocked = blockedOf(l, seed);
        const decals = deckDecalSpots(seed, naval, 13, blocked);
        if (l !== "pier-water") expect(decals.length).toBeGreaterThan(5);
        for (const d of decals) {
          expect(pixelKind(naval, d.x, d.y).kind).toBe("deck");
          expect(blocked.has(hexIndex(pixelKind(naval, d.x, d.y).hex))).toBe(
            false,
          );
          expect(d.y).toBeGreaterThan(BULWARK_FOOT + 20);
        }
        const hatches = hatchSpots(seed, naval, 2, blocked);
        const decks = bulwarkRuns(fieldZones(l)).length;
        expect(hatches.length).toBeLessThanOrEqual(decks);
        for (const h of hatches) {
          const hex = stageToHex({ x: h.x, y: h.y }) as Hex;
          expect(naval.kinds[hexIndex(hex)]).toBe("deck");
          expect(blocked.has(hexIndex(hex))).toBe(false);
          // Never in a deployment column.
          expect(hex.col).toBeGreaterThan(0);
          expect(hex.col).toBeLessThan(BATTLE_WIDTH - 1);
        }
      }
  });

  it("spreads the islands and keeps the sail in open water", () => {
    const widths = NAVAL_SCENE.horizon.map((a) => a.w);
    for (const seed of [1, 7, 23, 99]) {
      const isles = islandSpots(seed, widths);
      for (let i = 1; i < isles.length; i++) {
        const a = isles[i - 1];
        const b = isles[i];
        if (!a || !b) continue;
        expect(b.index).not.toBe(a.index);
        expect(b.x - (a.x + (widths[a.index] ?? 0))).toBeGreaterThanOrEqual(80);
      }
      for (const s of isles) expect(s.y).toBe(SEA_HORIZON_Y);
      const boxes = isles.map((s) => ({ x: s.x, w: widths[s.index] ?? 0 }));
      const sail = sailSpot(seed, 1, 40, boxes);
      expect(sail).not.toBeNull();
      const x = sail?.x ?? 0;
      for (const b of boxes) {
        const clear = x + 20 < b.x || x - 20 > b.x + b.w;
        expect(clear).toBe(true);
      }
      expect(x).toBeGreaterThan(FIELD_X);
    }
    expect(sailSpot(1, 0, 40)).toBeNull();
    expect(SEA_HORIZON_Y).toBeLessThan(FIELD_Y);
  });
});
