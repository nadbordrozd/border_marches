import { describe, expect, it } from "vitest";
import { assetByKey } from "../../src/assets/manifest";
import {
  PANORAMA_ASSETS,
  PANORAMA_H,
  PANORAMA_W,
  panoramaLayout,
  panoramaScene,
  stageKey,
} from "../../src/assets/town-panorama";
import { REALM_TREE } from "../../src/data/factionTowns";
import { townPanoramaRequested } from "../../src/ui/town-panorama";

/** Bead bzc.265: the Realm's town panorama prototype. */
describe("town panorama", () => {
  const realm = panoramaLayout("humans");

  it("exists for the Realm only", () => {
    expect(realm).toBeDefined();
    expect(panoramaLayout("undead")).toBeUndefined();
    expect(PANORAMA_ASSETS.map((a) => a.key)).toContain(
      "panorama-humans-panorama",
    );
  });

  it("gives every Realm building but the harbour a slot, once", () => {
    const slotted = realm!.slots.flatMap((s) =>
      s.stages.map((x) => x.building),
    );
    expect(new Set(slotted).size).toBe(slotted.length);
    const harbour = new Set(["shipyard", "lighthouse", "admiralty"]);
    const tree = REALM_TREE.order.filter((id) => !harbour.has(id));
    expect([...slotted].sort()).toEqual([...tree].sort());
  });

  it("draws every sprite it names, inside the panorama", () => {
    for (const slot of realm!.slots) {
      expect(slot.x).toBeGreaterThanOrEqual(0);
      expect(slot.x).toBeLessThanOrEqual(PANORAMA_W);
      expect(slot.y).toBeLessThanOrEqual(PANORAMA_H);
      for (const stage of slot.stages) {
        const key = stageKey("humans", stage);
        expect(() => assetByKey(key), key).not.toThrow();
      }
    }
  });

  it("composes nothing for an empty town", () => {
    expect(panoramaScene(realm!, [])).toEqual([]);
  });

  it("draws the highest stage built of a family, once", () => {
    const pieces = panoramaScene(realm!, [
      "magic-guild-1",
      "magic-guild-2",
      "magic-guild-3",
      "fort-1",
      "fort-2",
    ]);
    expect(pieces.map((p) => p.key).sort()).toEqual([
      "panorama-humans-keep",
      "panorama-humans-magic-guild-3",
    ]);
  });

  it("falls back to the 64 px building sprite and sorts back to front", () => {
    const pieces = panoramaScene(realm!, [
      "squires-hall",
      "village-hall",
      "tavern",
      "fort-3",
    ]);
    expect(pieces.map((p) => p.key)).toEqual([
      "panorama-humans-royal-castle",
      "panorama-humans-village-hall",
      "panorama-humans-tavern",
      "building-humans-squires-hall",
    ]);
    const ys = pieces.map((p) => p.y);
    expect(ys).toEqual([...ys].sort((a, b) => a - b));
  });

  it("is asked for by ?townpano=1", () => {
    expect(townPanoramaRequested("?townpano=1")).toBe(true);
    expect(townPanoramaRequested("?mute=1&townpano=true")).toBe(true);
    expect(townPanoramaRequested("?townpano=0")).toBe(false);
    expect(townPanoramaRequested("")).toBe(false);
  });
});
