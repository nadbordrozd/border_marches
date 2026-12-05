/**
 * Siege battles drawn (bead bzc.256): the scene's siege follows the state,
 * the wall line's looks per hex, the damage looks by HP, and where the
 * catapult, its stone, a miss and the towers' archers stand.
 */
import { describe, expect, it } from "vitest";
import { siegeField } from "../../../src/core/battle/siege.ts";
import type { SiegeState } from "../../../src/core/battle/index.ts";
import {
  FIELD_X,
  hexToStage,
  stageView,
  viewToStage,
} from "../../../src/render/battle/geometry.ts";
import { heroBox } from "../../../src/render/battle/heroes.ts";
import {
  CATAPULT_HALF_W,
  CATAPULT_X,
  CATAPULT_Y,
  archerMuzzle,
  boulderAt,
  catapultCup,
  damageLevel,
  hitPoint,
  missPoint,
  pieceMiddle,
  siegeHexLooks,
  siegeView,
} from "../../../src/render/battle/siege.ts";

const SEEDS = [1, 7, 12, 99, 2024];

function state(fortLevel: number, towerHarm?: number) {
  const siege = siegeField({
    fortLevel,
    ...(towerHarm ? { towerHarm } : {}),
  }) as SiegeState;
  return { seed: 5, stacks: [], siege };
}

describe("the scene's siege", () => {
  it("copies the works from the state; none on an open field", () => {
    const v = siegeView(state(3, 50))!;
    expect(v.fortLevel).toBe(3);
    expect(v.pieces.map((p) => [p.id, p.hp, p.maxHp])).toEqual([
      ["wall-0", 3, 3],
      ["wall-1", 3, 3],
      ["gate", 3, 3],
      ["wall-2", 3, 3],
      ["wall-3", 3, 3],
    ]);
    expect(v.moat).toHaveLength(10);
    expect(v.towers.map((t) => t.id)).toEqual(["tower-top", "tower-bottom"]);
    expect(v.next).toEqual({ target: "gate", aimed: false });
    expect(v.arm).toBe(0);
    expect(siegeView({ seed: 1, stacks: [] })).toBeNull();
  });

  it("keeps the aim mode across a sync", () => {
    const pick = { pieces: ["gate" as const], hover: null };
    const prev = { ...siegeView(state(1))!, pick };
    expect(siegeView(state(1), prev)!.pick).toBe(pick);
  });
});

describe("the wall line's looks", () => {
  const kinds = { towers: 2, walls: 2, gates: 1 };

  it("a gate on row 5, towers only on the tower hexes, walls between", () => {
    for (const seed of SEEDS) {
      const looks = siegeHexLooks(seed, kinds, siegeView(state(3, 40))!);
      expect(looks).toHaveLength(11);
      expect(looks.map((l) => l.hex.row)).toEqual([
        0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
      ]);
      expect(looks.every((l) => l.hex.col === 11)).toBe(true);
      expect(
        looks.filter((l) => l.kind === "gate").map((l) => l.hex.row),
      ).toEqual([5]);
      expect(
        looks.filter((l) => l.kind === "tower").map((l) => l.hex.row),
      ).toEqual([0, 10]);
      const walls = looks.filter((l) => l.kind === "wall");
      for (let i = 1; i < walls.length; i++)
        if (walls[i]!.hex.row === walls[i - 1]!.hex.row + 1)
          expect(walls[i]!.index).not.toBe(walls[i - 1]!.index);
      expect(siegeHexLooks(seed, kinds, siegeView(state(3, 40))!)).toEqual(
        looks,
      );
    }
    // Fort 1 and 2: no towers.
    const low = siegeHexLooks(1, kinds, siegeView(state(2))!);
    expect(low.some((l) => l.kind === "tower")).toBe(false);
  });

  it("a kind without art falls back to a wall section", () => {
    const looks = siegeHexLooks(
      3,
      { towers: 0, walls: 1, gates: 0 },
      siegeView(state(3, 40))!,
    );
    expect(looks.every((l) => l.kind === "wall" && l.index === 0)).toBe(true);
  });

  it("shows hits taken: whole, damaged, badly damaged", () => {
    expect(damageLevel({ hp: 3, maxHp: 3 })).toBe(0);
    expect(damageLevel({ hp: 2, maxHp: 3 })).toBe(1);
    expect(damageLevel({ hp: 1, maxHp: 3 })).toBe(2);
    expect(damageLevel({ hp: 2, maxHp: 2 })).toBe(0);
    expect(damageLevel({ hp: 1, maxHp: 2 })).toBe(1);
  });
});

describe("the catapult, its stone and the archers", () => {
  it("stands beside the attacker's edge, off the field, in view and clear of the hero", () => {
    expect(CATAPULT_X + CATAPULT_HALF_W).toBeLessThan(FIELD_X);
    // Every landscape window shows at least 82 px beside the field.
    for (const [W, H] of [
      [1024, 768],
      [1280, 800],
      [1920, 1080],
    ] as const) {
      const v = stageView(W, H - 136, 1);
      const left = viewToStage({ x: 0, y: 0 }, v).x;
      expect(CATAPULT_X - CATAPULT_HALF_W, `${W}x${H}`).toBeGreaterThan(
        left - 1,
      );
    }
    const hb = heroBox("attacker");
    expect(CATAPULT_Y - 50).toBeGreaterThan(hb.y1);
  });

  it("throws from the cup in a high arc to the piece; a miss falls short", () => {
    const v = siegeView(state(2))!;
    const gate = v.pieces.find((p) => p.id === "gate")!;
    expect(pieceMiddle(gate)).toEqual({ col: 11, row: 5 });
    const from = catapultCup(1);
    const to = hitPoint(gate);
    expect(boulderAt(from, to, 0)).toEqual(from);
    expect(boulderAt(from, to, 1).x).toBeCloseTo(to.x);
    expect(boulderAt(from, to, 1).y).toBeCloseTo(to.y);
    expect(boulderAt(from, to, 0.5).y).toBeLessThan(
      Math.min(from.y, to.y) - 100,
    );
    // Cocked, the cup is low and behind; thrown, high and forward.
    expect(catapultCup(0).x).toBeLessThan(catapultCup(1).x);
    expect(catapultCup(0).y).toBeGreaterThan(catapultCup(1).y);
    const miss = missPoint(gate, 3);
    expect(miss.x).toBeLessThan(hexToStage({ col: 11, row: 5 }).x - 30);
    expect(missPoint(gate, 3)).toEqual(miss);
  });

  it("an archer shoots from its tower toward the attackers", () => {
    const m = archerMuzzle({ col: 11, row: 0 }, 107);
    const c = hexToStage({ col: 11, row: 0 });
    expect(m.x).toBeLessThan(c.x);
    expect(m.y).toBeLessThan(c.y);
  });
});
