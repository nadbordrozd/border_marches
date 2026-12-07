import { describe, expect, it } from "vitest";
import {
  PANORAMA_ASSETS,
  panoramaLayout,
  panoramaScene,
} from "../../src/assets/town-panorama";

/**
 * Bead bzc.267: the Restless's town panorama. The checks every layout
 * must pass are in town-panorama.test.ts; these are the Restless's own.
 */
describe("Restless town panorama", () => {
  const restless = panoramaLayout("undead")!;

  it("exists, with its landscape in the manifest", () => {
    expect(restless).toBeDefined();
    expect(PANORAMA_ASSETS.map((a) => a.key)).toContain(
      "panorama-undead-panorama",
    );
  });

  it("draws every Restless building with its own panorama sprite", () => {
    for (const slot of restless.slots)
      for (const stage of slot.stages)
        expect({ b: stage.building, sprite: stage.sprite }).not.toEqual({
          b: stage.building,
          sprite: null,
        });
  });

  it("grows the Magic Guild through five levels, each taller", () => {
    const hs = [1, 2, 3, 4, 5].map(
      (n) => restless.sprites[`magic-guild-${n}`]![1],
    );
    for (let i = 1; i < hs.length; i += 1)
      expect(hs[i]!).toBeGreaterThan(hs[i - 1]!);
  });

  it("shows the start town: hall, tavern and the Potter's Field", () => {
    const pieces = panoramaScene(restless, [
      "village-hall",
      "tavern",
      "potters-field",
    ]);
    expect(pieces.map((p) => p.key).sort()).toEqual([
      "panorama-undead-potters-field",
      "panorama-undead-tavern",
      "panorama-undead-village-hall",
    ]);
  });
});
