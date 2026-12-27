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
 * Beads bzc.267 and bzc.277: the Restless's town panorama, painted. The checks every layout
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

  it("keeps every building clear of the edges the screen may cut", () => {
    const { w, h } = panoramaSize(restless);
    for (const slot of restless.slots) {
      const { x, y } = slotAnchor(restless, slot);
      expect(y, slot.id).toBeLessThanOrEqual(h - 20);
      for (const stage of slot.stages) {
        const [sw, sh] = restless.sprites[stage.sprite ?? ""]!;
        expect(x - sw / 2, stage.building).toBeGreaterThanOrEqual(12);
        expect(x + sw / 2, stage.building).toBeLessThanOrEqual(w - 12);
        expect(y - sh, stage.building).toBeGreaterThanOrEqual(6);
      }
    }
  });

  it("stands each inland building on the plot painted for it", () => {
    for (const slot of restless.slots) {
      if (slot.coastal === true) continue;
      expect(slot.plot, slot.id).toBeDefined();
      const { x, y } = slotAnchor(restless, slot);
      const p = slotPlot(restless, slot);
      expect(Math.abs(x - p.cx), slot.id).toBeLessThanOrEqual(4);
      expect(y, slot.id).toBeGreaterThan(p.cy);
      expect(y, slot.id).toBeLessThanOrEqual(p.cy + p.ry + 8);
    }
  });

  it("hides no building by more than a third in a full town", () => {
    const pieces = panoramaScene(
      restless,
      restless.slots.flatMap((s) => s.stages.map((x) => x.building)),
      { coastal: true },
    ).map((p) => {
      const { w, h } = assetByKey(p.key);
      return { ...p, w, h, left: p.x - w / 2, top: p.y - h };
    });
    // By boxes, so the true share hidden is smaller.
    pieces.forEach((back, i) => {
      const fronts = pieces.slice(i + 1);
      let hidden = 0;
      for (let y = back.top; y < back.top + back.h; y += 1)
        for (let x = back.left; x < back.left + back.w; x += 1)
          if (
            fronts.some(
              (f) =>
                x >= f.left &&
                x < f.left + f.w &&
                y >= f.top &&
                y < f.top + f.h,
            )
          )
            hidden += 1;
      expect(hidden / (back.w * back.h), back.building).toBeLessThan(1 / 3);
    });
  });
});
