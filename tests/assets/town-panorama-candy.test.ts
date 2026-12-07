import { describe, expect, it } from "vitest";
import {
  PANORAMA_ASSETS,
  panoramaLayout,
  panoramaScene,
} from "../../src/assets/town-panorama";

/**
 * Bead bzc.269: the Candy Kingdom's town panorama. The checks every layout
 * gets are in town-panorama.test.ts; these are the Kingdom's own.
 */
describe("Candy Kingdom town panorama", () => {
  const candy = panoramaLayout("candy")!;

  it("exists, with its landscape in the manifest", () => {
    expect(candy).toBeDefined();
    expect(PANORAMA_ASSETS.map((a) => a.key)).toContain(
      "panorama-candy-panorama",
    );
  });

  it("draws every building with its own panorama sprite", () => {
    for (const slot of candy.slots)
      for (const stage of slot.stages)
        expect({ b: stage.building, sprite: stage.sprite }).not.toEqual({
          b: stage.building,
          sprite: null,
        });
  });

  it("grows the macaron guild taller every level", () => {
    const hs = [1, 2, 3, 4].map((n) => candy.sprites[`magic-guild-${n}`]![1]);
    expect(hs).toEqual([74, 100, 128, 156]);
  });

  it("grows the fort from the fence to the sugar-glass keep", () => {
    const pieces = (built: string[]) =>
      panoramaScene(candy, built).map((p) => p.key);
    expect(pieces(["fort-1"])).toEqual(["panorama-candy-candy-cane-fence"]);
    expect(pieces(["fort-1", "fort-2"])).toEqual([
      "panorama-candy-gingerbread-wall",
    ]);
    expect(pieces(["fort-1", "fort-2", "fort-3"])).toEqual([
      "panorama-candy-sugar-glass-keep",
    ]);
  });

  it("draws the start town: the Village Hall, the Tavern and the Gingerbread House", () => {
    const pieces = panoramaScene(candy, [
      "village-hall",
      "tavern",
      "gingerbread-house",
    ]);
    expect(pieces.map((p) => p.key).sort()).toEqual([
      "panorama-candy-gingerbread-house",
      "panorama-candy-tavern",
      "panorama-candy-village-hall",
    ]);
  });
});
