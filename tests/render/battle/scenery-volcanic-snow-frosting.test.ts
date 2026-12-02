import { describe, expect, it } from "vitest";
import { battleScenery } from "../../../src/assets/battle-scenery.ts";
import type { GroundTerrain } from "../../../src/assets/manifest.ts";
import { generateObstacles } from "../../../src/core/battle/index.ts";
import { obstacleArt } from "../../../src/render/battle/assets.ts";

// Bead bzc.227: the volcanic, snow and frosting battle scenes.
const TERRAINS: readonly GroundTerrain[] = ["volcanic", "snow", "frosting"];

describe("volcanic, snow and frosting battle scenes (bead bzc.227)", () => {
  for (const terrain of TERRAINS) {
    it(`${terrain} has a full row of its own art`, () => {
      const row = battleScenery(terrain);
      expect(row).toBeDefined();
      if (row === undefined) return;
      expect(row.sky.length).toBeGreaterThanOrEqual(4);
      expect(row.horizon.length).toBe(3);
      expect(row.obstacles.length).toBeGreaterThanOrEqual(5);
      expect(row.obstacles.length).toBeLessThanOrEqual(9);
      expect(row.decals.length).toBeGreaterThanOrEqual(6);
      expect(row.patches.length).toBeGreaterThanOrEqual(3);
      expect(row.edges.length).toBeGreaterThanOrEqual(2);
      const own = [
        ...row.horizon,
        ...row.clouds,
        ...row.obstacles,
        ...row.decals,
        ...row.patches,
      ];
      for (const a of own)
        expect(a.path.startsWith(`assets/battle/${terrain}/`), a.key).toBe(
          true,
        );
      // Far pieces stay low enough to leave sky above them in the band.
      for (const a of row.horizon) expect(a.h, a.key).toBeLessThanOrEqual(76);
    });

    it(`${terrain} battles pick only its own obstacles, all of them`, () => {
      const own = new Set(battleScenery(terrain)?.obstacles.map((a) => a.key));
      const seen = new Set<string>();
      for (let seed = 1; seed < 80; seed++)
        for (const h of generateObstacles(seed)) {
          const art = obstacleArt(terrain, seed, h);
          expect(art.kind).toBe("prop");
          expect(own.has(art.asset.key)).toBe(true);
          seen.add(art.asset.key);
        }
      expect(seen.size).toBe(own.size);
    });
  }
});
