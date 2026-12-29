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
 * Beads bzc.268 and bzc.278 (painted): the Horde's town panorama. The
 * checks every layout shares are in town-panorama.test.ts; these are the
 * Horde's own.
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

  it("grows the guild to level 5, the fort and the hall", () => {
    // Repainted at 0.82 of the old sprites (bead bzc.278).
    const h = (s: string) => horde.sprites[s]![1];
    // Levels 4 and 5 painted for the five-level guilds (bead bzc.305).
    expect([1, 2, 3, 4, 5].map((n) => h(`magic-guild-${n}`))).toEqual([
      50, 93, 105, 125, 150,
    ]);
    expect(["stakes", "scrap-wall", "skull-tower"].map(h)).toEqual([
      44, 56, 105,
    ]);
    expect(["village-hall", "town-hall", "city-hall"].map(h)).toEqual([
      71, 86, 100,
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

  it("keeps every building clear of the edges the screen may cut", () => {
    const { w, h } = panoramaSize(horde);
    for (const slot of horde.slots) {
      const { x, y } = slotAnchor(horde, slot);
      expect(y, slot.id).toBeLessThanOrEqual(h - 24);
      for (const stage of slot.stages) {
        const [sw, sh] = horde.sprites[stage.sprite ?? ""]!;
        expect(x - sw / 2, stage.building).toBeGreaterThanOrEqual(12);
        expect(x + sw / 2, stage.building).toBeLessThanOrEqual(w - 12);
        expect(y - sh, stage.building).toBeGreaterThanOrEqual(6);
      }
    }
  });

  it("stands each inland building on the plot painted for it", () => {
    for (const slot of horde.slots) {
      if (slot.coastal === true) continue;
      expect(slot.plot, slot.id).toBeDefined();
      const { x, y } = slotAnchor(horde, slot);
      const p = slotPlot(horde, slot);
      expect(Math.abs(x - p.cx), slot.id).toBeLessThanOrEqual(4);
      expect(y, slot.id).toBeGreaterThan(p.cy);
      expect(y, slot.id).toBeLessThanOrEqual(p.cy + p.ry);
    }
  });

  it("hides no building by more than a third in a full town", () => {
    const boxes = panoramaScene(
      horde,
      horde.slots.flatMap((s) => s.stages.map((x) => x.building)),
      { coastal: true },
    ).map((p) => {
      const { w, h } = assetByKey(p.key);
      return { id: p.building, w, h, left: p.x - w / 2, top: p.y - h };
    });
    // By boxes, so the true share hidden is smaller.
    boxes.forEach((b, i) => {
      const front = boxes.slice(i + 1);
      let hidden = 0;
      for (let y = b.top; y < b.top + b.h; y += 1)
        for (let x = b.left; x < b.left + b.w; x += 1)
          if (
            front.some(
              (f) =>
                x >= f.left &&
                x < f.left + f.w &&
                y >= f.top &&
                y < f.top + f.h,
            )
          )
            hidden += 1;
      expect(hidden / (b.w * b.h), b.id).toBeLessThan(1 / 3);
    });
  });
});
