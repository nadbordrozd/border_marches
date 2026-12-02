/**
 * Town battles (bead bzc.228, docs/design/BATTLE_SCENE.md 6 (c)): the
 * defending town's wall, landmark and buildings stand off the field, are
 * placed deterministically, and every family has its look.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error the studio's PNG helper has no types
import { decodePng } from "../../../tools/art/lib/png.mjs";
import {
  BATTLE_TOWNS,
  BATTLE_TOWN_ASSETS,
  battleTownLook,
} from "../../../src/assets/battle-towns.ts";
import { ALL_ASSETS, TOWN_3X2_ASSETS } from "../../../src/assets/manifest.ts";
import {
  BATTLE_HEX_COUNT,
  hexFromIndex,
} from "../../../src/core/battle/index.ts";
import {
  townInsideArt,
  townLookArt,
} from "../../../src/render/battle/assets.ts";
import {
  FIELD_H,
  FIELD_W,
  FIELD_X,
  FIELD_Y,
  HEX_SIZE,
  hexToStage,
  stageView,
  viewToStage,
} from "../../../src/render/battle/geometry.ts";
import { heroBox } from "../../../src/render/battle/heroes.ts";
import {
  HORIZON_Y,
  SCENERY_RIGHT,
  edgeSpots,
  standingBox,
} from "../../../src/render/battle/scenery.ts";
import {
  TOWN_INSIDE_LEFT,
  TOWN_LANDMARK_X,
  TOWN_WALL_LEFT,
  TOWN_WALL_X,
  pieceLeft,
  townBuildingSpots,
  townClearBox,
  townWallSpots,
} from "../../../src/render/battle/town.ts";
import { debugTown } from "../../../src/ui/battle/debug.ts";

const SEEDS = [1, 7, 12, 99, 2024, 31337];
const PUBLIC = join(import.meta.dirname, "..", "..", "..", "public");
const FIELD_RIGHT = FIELD_X + FIELD_W;
const FAMILIES = [...new Set(TOWN_3X2_ASSETS.map((t) => t.faction))];
const CHROME_H = 136;
const WINDOWS = [
  [1024, 768],
  [1180, 820],
  [1280, 800],
  [1920, 1080],
] as const;

describe("town battle art (set battle-towns)", () => {
  it("every map town family has a fort and a camp look", () => {
    for (const family of FAMILIES) {
      for (const stage of ["fort", "camp"] as const) {
        const look = BATTLE_TOWNS[family]?.[stage];
        expect(look, `${family} ${stage}`).toBeDefined();
        expect(look!.towers.length).toBeGreaterThanOrEqual(1);
        expect(look!.walls.length).toBeGreaterThanOrEqual(1);
        expect(look!.gates.length).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("lists every file once, registered, at its recorded size", () => {
    const keys = new Set(ALL_ASSETS.map((a) => a.key));
    const own = BATTLE_TOWN_ASSETS.map((a) => a.key);
    expect(new Set(own).size).toBe(own.length);
    for (const a of BATTLE_TOWN_ASSETS) {
      expect(keys.has(a.key), a.key).toBe(true);
      const file = join(PUBLIC, a.path);
      expect(existsSync(file), a.path).toBe(true);
      const png = decodePng(readFileSync(file)) as {
        width: number;
        height: number;
      };
      expect([png.width, png.height], a.path).toEqual([a.w, a.h]);
    }
  });

  it("pieces fit the strip beside the field; landmarks fit the band", () => {
    for (const row of Object.values(BATTLE_TOWNS))
      for (const look of Object.values(row)) {
        for (const a of [...look.towers, ...look.walls, ...look.gates]) {
          expect(a.w, a.key).toBeLessThanOrEqual(84);
          expect(a.h, a.key).toBeLessThanOrEqual(112);
        }
        expect(look.landmark.w).toBeLessThanOrEqual(192);
        expect(look.landmark.h).toBeLessThanOrEqual(112);
      }
  });

  it("follows the map: stage by fort level, the Hold as the Horde's fort", () => {
    const realm = (fortLevel: number) =>
      townLookArt({ faction: "humans", fortLevel });
    expect(realm(0)).toBe(BATTLE_TOWNS.humans?.camp);
    expect(realm(1)).toBe(BATTLE_TOWNS.humans?.camp);
    expect(realm(2)).toBe(BATTLE_TOWNS.humans?.fort);
    expect(realm(3)).toBe(BATTLE_TOWNS.humans?.fort);
    for (const fortLevel of [0, 3])
      expect(townLookArt({ faction: "neutral", fortLevel })).toBe(
        BATTLE_TOWNS.goblin?.fort,
      );
    expect(townLookArt({ faction: "lost-world", fortLevel: 0 })).toBe(
      BATTLE_TOWNS.dinosaur?.camp,
    );
    expect(battleTownLook("humans", "camp")).toBe(BATTLE_TOWNS.humans?.camp);
  });

  it("the town behind the wall is the faction's own buildings, no fort or harbour", () => {
    const realm = townInsideArt({ faction: "humans", fortLevel: 3 }).map(
      (a) => a.path,
    );
    expect(realm.length).toBeGreaterThan(8);
    expect(realm.every((p) => p.includes("/buildings/humans/"))).toBe(true);
    for (const id of ["palisade", "keep", "royal-castle", "shipyard"])
      expect(realm.some((p) => p.endsWith(`/${id}.png`))).toBe(false);
    const hold = townInsideArt({ faction: "neutral", fortLevel: 0 });
    expect(hold.every((a) => a.path.includes("/buildings/goblins/"))).toBe(
      true,
    );
  });
});

describe("town battle layout", () => {
  const kinds = { towers: 2, walls: 3, gates: 1 };

  it("the wall runs down the defender's edge: towers at the ends, one gate mid-field", () => {
    for (const seed of SEEDS) {
      const wall = townWallSpots(seed, kinds);
      expect(wall.length).toBeGreaterThanOrEqual(10);
      expect(wall[0]!.kind).toBe("tower");
      expect(wall[wall.length - 1]!.kind).toBe("tower");
      const gates = wall.filter((p) => p.kind === "gate");
      expect(gates).toHaveLength(1);
      const mid = FIELD_Y + FIELD_H / 2;
      expect(Math.abs(gates[0]!.y - mid)).toBeLessThan(80);
      for (let i = 1; i < wall.length; i++) {
        expect(wall[i]!.y).toBeGreaterThan(wall[i - 1]!.y);
        if (wall[i]!.kind === "wall" && wall[i - 1]!.kind === "wall")
          expect(wall[i]!.index).not.toBe(wall[i - 1]!.index);
      }
      expect(wall[0]!.y).toBeGreaterThan(HORIZON_Y);
      expect(wall[wall.length - 1]!.y).toBeGreaterThan(FIELD_Y + FIELD_H);
      expect(townWallSpots(seed, kinds)).toEqual(wall);
    }
  });

  it("a kind without art is skipped, never drawn missing", () => {
    const wall = townWallSpots(7, { towers: 0, walls: 1, gates: 0 });
    expect(wall.every((p) => p.kind === "wall" && p.index === 0)).toBe(true);
    expect(townWallSpots(7, { towers: 0, walls: 0, gates: 0 })).toEqual([]);
  });

  it("no piece touches a hex", () => {
    for (const w of [40, 66, 80, 84]) {
      const x0 = pieceLeft(TOWN_WALL_X, w);
      expect(x0).toBeGreaterThanOrEqual(TOWN_WALL_LEFT);
      for (let i = 0; i < BATTLE_HEX_COUNT; i++) {
        const c = hexToStage(hexFromIndex(i));
        expect(x0).toBeGreaterThan(c.x + HEX_SIZE * 0.87);
      }
    }
    expect(TOWN_WALL_LEFT).toBeGreaterThan(FIELD_RIGHT);
  });

  it("the wall stands in the strip every landscape window shows", () => {
    for (const [W, H] of WINDOWS)
      for (const dpr of [1, 2]) {
        const v = stageView(W, H - CHROME_H, dpr);
        const right = viewToStage({ x: W, y: 0 }, v).x;
        // At least the column's middle and the gate's left half show.
        expect(TOWN_WALL_X, `${W}x${H}@${dpr}`).toBeLessThan(right);
      }
  });

  it("the landmark stands behind the defender's corner", () => {
    expect(TOWN_LANDMARK_X).toBeLessThan(FIELD_RIGHT);
    expect(TOWN_LANDMARK_X + 96).toBeGreaterThan(FIELD_RIGHT);
  });

  it("the buildings stand behind the wall, back to front", () => {
    for (const seed of SEEDS)
      for (const camp of [false, true]) {
        const spots = townBuildingSpots(seed, 12, camp, SCENERY_RIGHT - 40);
        expect(spots.length).toBeGreaterThan(10);
        for (const s of spots) {
          expect(s.x - 32).toBeGreaterThan(TOWN_WALL_X);
          expect(s.index).toBeGreaterThanOrEqual(0);
          expect(s.index).toBeLessThan(12);
        }
        for (let i = 1; i < spots.length; i++)
          expect(spots[i]!.y).toBeGreaterThanOrEqual(spots[i - 1]!.y);
        expect(townBuildingSpots(seed, 12, camp, SCENERY_RIGHT - 40)).toEqual(
          spots,
        );
      }
    expect(TOWN_INSIDE_LEFT).toBeGreaterThan(TOWN_WALL_X + 42);
    expect(townBuildingSpots(1, 0, false, SCENERY_RIGHT)).toEqual([]);
  });

  it("side scenery keeps out of the town, still clear of the heroes", () => {
    const sizes = [
      { w: 58, h: 50 },
      { w: 56, h: 49 },
      { w: 26, h: 30 },
    ];
    const clear = townClearBox();
    for (const seed of SEEDS) {
      const spots = edgeSpots(seed, sizes, [clear]);
      expect(spots.length).toBeGreaterThan(3);
      for (const s of spots) {
        const size = sizes[s.index]!;
        const box = standingBox(s.x, s.y, size.w, size.h);
        expect(box.x1 <= clear.x0 || box.y1 <= clear.y0).toBe(true);
        const hb = heroBox("attacker");
        expect(
          box.x0 < hb.x1 && hb.x0 < box.x1 && box.y0 < hb.y1 && hb.y0 < box.y1,
        ).toBe(false);
      }
    }
  });
});

describe("the debug view's town", () => {
  it("parses ?town= and ?fort=", () => {
    expect(debugTown(null, null)).toBeNull();
    expect(debugTown("nowhere", null)).toBeNull();
    expect(debugTown("realm", null)).toEqual({
      faction: "humans",
      fortLevel: 3,
      isHold: false,
    });
    expect(debugTown("deepforge", "0")?.faction).toBe("dwarves");
    expect(debugTown("deepforge", "0")?.fortLevel).toBe(0);
    expect(debugTown("hold", "9")).toEqual({
      faction: "neutral",
      fortLevel: 3,
      isHold: true,
    });
    expect(debugTown("Lost-World", "1")?.faction).toBe("lost-world");
  });
});
