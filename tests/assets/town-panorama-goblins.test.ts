import { describe, expect, it } from "vitest";
import {
  PANORAMA_ASSETS,
  panoramaLayout,
  panoramaScene,
} from "../../src/assets/town-panorama";

/**
 * Bead bzc.268: the Horde's town panorama. The checks every layout shares
 * are in town-panorama.test.ts; these are the Horde's own.
 */
describe("Horde town panorama", () => {
  const horde = panoramaLayout("goblins")!;

  it("exists for the Horde, with its landscape in the manifest", () => {
    expect(horde).toBeDefined();
    expect(PANORAMA_ASSETS.map((a) => a.key)).toContain(
      "panorama-goblins-panorama",
    );
  });

  it("draws every Horde building with its own panorama sprite", () => {
    for (const slot of horde.slots)
      for (const stage of slot.stages)
        expect({ b: stage.building, sprite: stage.sprite }).not.toEqual({
          b: stage.building,
          sprite: null,
        });
  });

  it("grows the guild (capped at level 3), the fort and the hall", () => {
    const h = (s: string) => horde.sprites[s]![1];
    expect([1, 2, 3].map((n) => h(`magic-guild-${n}`))).toEqual([61, 113, 128]);
    expect(["stakes", "scrap-wall", "skull-tower"].map(h)).toEqual([
      54, 68, 128,
    ]);
    expect(["village-hall", "town-hall", "city-hall"].map(h)).toEqual([
      87, 105, 122,
    ]);
  });

  it("starts with the hall, the Goblin Holes and the Tavern", () => {
    const pieces = panoramaScene(horde, [
      "village-hall",
      "goblin-holes",
      "tavern",
    ]);
    expect(pieces.map((p) => p.key).sort()).toEqual([
      "panorama-goblins-goblin-holes",
      "panorama-goblins-tavern",
      "panorama-goblins-village-hall",
    ]);
  });
});
