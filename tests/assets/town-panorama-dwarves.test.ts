import { describe, expect, it } from "vitest";
import {
  PANORAMA_ASSETS,
  panoramaLayout,
  panoramaScene,
} from "../../src/assets/town-panorama";

/**
 * Bead bzc.270: the Deepforge's town panorama. The checks every layout
 * shares are in town-panorama.test.ts; these are the Deepforge's own.
 */
describe("Deepforge town panorama", () => {
  const forge = panoramaLayout("dwarves")!;

  it("exists for the Deepforge, with its landscape in the manifest", () => {
    expect(forge).toBeDefined();
    expect(PANORAMA_ASSETS.map((a) => a.key)).toContain(
      "panorama-dwarves-panorama",
    );
  });

  it("draws every Deepforge building with its own panorama sprite", () => {
    for (const slot of forge.slots)
      for (const stage of slot.stages)
        expect({ b: stage.building, sprite: stage.sprite }).not.toEqual({
          b: stage.building,
          sprite: null,
        });
  });

  it("grows the guild a storey a level, the fort and the hall", () => {
    const h = (s: string) => forge.sprites[s]![1];
    expect([1, 2, 3, 4].map((n) => h(`magic-guild-${n}`))).toEqual([
      70, 112, 143, 179,
    ]);
    expect(["riveted-palisade", "ironbound-wall", "gun-keep"].map(h)).toEqual([
      54, 71, 125,
    ]);
    expect(["village-hall", "town-hall", "city-hall"].map(h)).toEqual([
      80, 117, 126,
    ]);
  });

  it("starts with the hall, the Tinkers' Workshop and the Tavern", () => {
    const pieces = panoramaScene(forge, [
      "village-hall",
      "tinkers-workshop",
      "tavern",
    ]);
    expect(pieces.map((p) => p.key).sort()).toEqual([
      "panorama-dwarves-tavern",
      "panorama-dwarves-tinkers-workshop",
      "panorama-dwarves-village-hall",
    ]);
  });

  it("stands each Drill beside its dwelling", () => {
    const pieces = panoramaScene(forge, [
      "tinkers-workshop",
      "scrap-heap",
      "rivet-range",
      "rivet-forge",
      "mortar-yard",
      "powder-magazine",
    ]);
    const at = (b: string) => pieces.find((p) => p.building === b)!;
    for (const [drill, home] of [
      ["scrap-heap", "tinkers-workshop"],
      ["rivet-forge", "rivet-range"],
      ["powder-magazine", "mortar-yard"],
    ] as const)
      expect(Math.abs(at(drill).x - at(home).x), drill).toBeLessThan(110);
  });
});
