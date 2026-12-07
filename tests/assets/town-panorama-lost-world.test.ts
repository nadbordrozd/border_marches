import { describe, expect, it } from "vitest";
import {
  PANORAMA_ASSETS,
  panoramaLayout,
  panoramaScene,
} from "../../src/assets/town-panorama";

/**
 * Bead bzc.271: the Lost World's town panorama. The checks every layout
 * gets are in town-panorama.test.ts; these are the Lost World's own.
 */
describe("Lost World town panorama", () => {
  const lw = panoramaLayout("lost-world")!;

  it("exists, with its landscape in the manifest", () => {
    expect(lw).toBeDefined();
    expect(PANORAMA_ASSETS.map((a) => a.key)).toContain(
      "panorama-lost-world-panorama",
    );
  });

  it("draws every building with its own panorama sprite", () => {
    for (const slot of lw.slots)
      for (const stage of slot.stages)
        expect({ b: stage.building, sprite: stage.sprite }).not.toEqual({
          b: stage.building,
          sprite: null,
        });
  });

  it("grows the totem-pole guild a head taller every level", () => {
    const hs = [1, 2, 3, 4].map((n) => lw.sprites[`magic-guild-${n}`]![1]);
    expect(hs).toEqual([53, 82, 106, 128]);
  });

  it("grows the fort from the log palisade to Thunder Rock", () => {
    const pieces = (built: string[]) =>
      panoramaScene(lw, built).map((p) => p.key);
    expect(pieces(["fort-1"])).toEqual(["panorama-lost-world-log-palisade"]);
    expect(pieces(["fort-1", "fort-2"])).toEqual([
      "panorama-lost-world-boulder-wall",
    ]);
    expect(pieces(["fort-1", "fort-2", "fort-3"])).toEqual([
      "panorama-lost-world-thunder-rock",
    ]);
  });

  it("draws the start town: the Village Hall, the Cave and the Tavern", () => {
    const pieces = panoramaScene(lw, ["village-hall", "cave", "tavern"]);
    expect(pieces.map((p) => p.key).sort()).toEqual([
      "panorama-lost-world-cave",
      "panorama-lost-world-tavern",
      "panorama-lost-world-village-hall",
    ]);
  });

  it("puts the harbour on the stream only in a coastal town", () => {
    const harbour = ["shipyard", "lighthouse", "admiralty"];
    expect(panoramaScene(lw, harbour)).toEqual([]);
    expect(
      panoramaScene(lw, harbour, { coastal: true })
        .map((p) => p.building)
        .sort(),
    ).toEqual(["admiralty", "lighthouse", "shipyard"]);
  });
});
