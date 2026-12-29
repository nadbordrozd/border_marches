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
 * Bead bzc.269: the Candy Kingdom's town panorama, painted by bead bzc.279.
 * The checks every layout gets are in town-panorama.test.ts; these are the
 * Kingdom's own.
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
    const hs = [1, 2, 3, 4, 5].map(
      (n) => candy.sprites[`magic-guild-${n}`]![1],
    );
    // Repainted at 0.82 of the old sprites (bead bzc.279); level 5 is bead bzc.305.
    expect(hs).toEqual([61, 82, 105, 128, 142]);
  });

  it("keeps every building clear of the edges the screen may cut", () => {
    const { w, h } = panoramaSize(candy);
    for (const slot of candy.slots) {
      const { x, y } = slotAnchor(candy, slot);
      expect(y, slot.id).toBeLessThanOrEqual(h - 20);
      for (const stage of slot.stages) {
        const [sw, sh] = candy.sprites[stage.sprite ?? ""]!;
        expect(x - sw / 2, stage.building).toBeGreaterThanOrEqual(12);
        expect(x + sw / 2, stage.building).toBeLessThanOrEqual(w - 12);
        expect(y - sh, stage.building).toBeGreaterThanOrEqual(6);
      }
    }
  });

  it("stands each inland building on the biscuit plot painted for it", () => {
    for (const slot of candy.slots) {
      if (slot.coastal === true) continue;
      expect(slot.plot, slot.id).toBeDefined();
      const { x, y } = slotAnchor(candy, slot);
      const p = slotPlot(candy, slot);
      expect(Math.abs(x - p.cx), slot.id).toBeLessThanOrEqual(4);
      expect(y, slot.id).toBeGreaterThan(p.cy);
      expect(y, slot.id).toBeLessThanOrEqual(p.cy + p.ry + 8);
    }
  });

  it("hides no building by more than a third in a full harbour town", () => {
    const boxes = panoramaScene(
      candy,
      candy.slots.flatMap((s) => s.stages.map((x) => x.building)),
      { coastal: true },
    ).map((p) => {
      const { w, h } = assetByKey(p.key);
      return { name: p.building, w, h, left: p.x - w / 2, top: p.y - h };
    });
    // By boxes, so the true share hidden is smaller.
    boxes.forEach((back, i) => {
      const fronts = boxes.slice(i + 1);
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
      expect(hidden / (back.w * back.h), back.name).toBeLessThan(1 / 3);
    });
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
