import { describe, expect, it } from "vitest";
import { assetByKey } from "../../src/assets/manifest";
import {
  PANORAMA_ASSETS,
  panoramaLayout,
  panoramaScene,
  panoramaSize,
  slotAnchor,
  slotPlot,
} from "../../src/assets/town-panorama";

/**
 * Beads bzc.270 and bzc.280: the Deepforge's town panorama, painted. The
 * checks every layout shares are in town-panorama.test.ts; these are the
 * Deepforge's own.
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
    // Repainted at 0.82 of the old sprites, the fort at 0.96 (bzc.280).
    const h = (s: string) => forge.sprites[s]![1];
    expect([1, 2, 3, 4, 5].map((n) => h(`magic-guild-${n}`))).toEqual([
      55, 91, 117, 147, 160,
    ]);
    expect(["riveted-palisade", "ironbound-wall", "gun-keep"].map(h)).toEqual([
      52, 68, 120,
    ]);
    expect(["village-hall", "town-hall", "city-hall"].map(h)).toEqual([
      66, 92, 103,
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

  it("keeps every building clear of the edges the screen may cut", () => {
    const { w, h } = panoramaSize(forge);
    for (const slot of forge.slots) {
      const { x, y } = slotAnchor(forge, slot);
      expect(y, slot.id).toBeLessThanOrEqual(h - 20);
      for (const stage of slot.stages) {
        const [sw, sh] = forge.sprites[stage.sprite ?? ""]!;
        expect(x - sw / 2, stage.building).toBeGreaterThanOrEqual(12);
        expect(x + sw / 2, stage.building).toBeLessThanOrEqual(w - 12);
        expect(y - sh, stage.building).toBeGreaterThanOrEqual(24);
      }
    }
  });

  it("stands each inland building on the plot painted for it", () => {
    for (const slot of forge.slots) {
      if (slot.coastal === true) continue;
      expect(slot.plot, slot.id).toBeDefined();
      const { x, y } = slotAnchor(forge, slot);
      const p = slotPlot(forge, slot);
      expect(Math.abs(x - p.cx), slot.id).toBeLessThanOrEqual(4);
      expect(y, slot.id).toBeGreaterThan(p.cy);
      expect(y, slot.id).toBeLessThanOrEqual(p.cy + p.ry + 8);
    }
  });

  it("hides no building by more than a third in a full town", () => {
    const pieces = panoramaScene(
      forge,
      forge.slots.flatMap((s) => s.stages.map((x) => x.building)),
      { coastal: true },
    ).map((p) => {
      const { w, h } = assetByKey(p.key);
      return { ...p, w, h, left: p.x - w / 2, top: p.y - h };
    });
    // By boxes, so the true share hidden is smaller.
    pieces.forEach((back, i) => {
      let hidden = 0;
      for (let y = 0; y < back.h; y += 1)
        for (let x = 0; x < back.w; x += 1)
          if (
            pieces
              .slice(i + 1)
              .some(
                (f) =>
                  back.left + x >= f.left &&
                  back.left + x < f.left + f.w &&
                  back.top + y >= f.top &&
                  back.top + y < f.top + f.h,
              )
          )
            hidden += 1;
      expect(hidden / (back.w * back.h), back.building).toBeLessThan(1 / 3);
    });
  });
});
