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
 * Beads bzc.271 and bzc.281: the Lost World's town panorama, painted. The
 * checks every layout gets are in town-panorama.test.ts; these are the Lost
 * World's own.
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
    const hs = [1, 2, 3, 4, 5].map((n) => lw.sprites[`magic-guild-${n}`]![1]);
    // Repainted at 0.82 of the old sprites (bead bzc.281).
    expect(hs).toEqual([43, 67, 87, 105, 140]);
  });

  it("keeps every building clear of the edges the screen may cut", () => {
    const { w, h } = panoramaSize(lw);
    for (const slot of lw.slots) {
      const { x, y } = slotAnchor(lw, slot);
      expect(y, slot.id).toBeLessThanOrEqual(h - 24);
      for (const stage of slot.stages) {
        const [sw, sh] = lw.sprites[stage.sprite ?? ""]!;
        expect(x - sw / 2, stage.building).toBeGreaterThanOrEqual(12);
        expect(x + sw / 2, stage.building).toBeLessThanOrEqual(w - 12);
        expect(y - sh, stage.building).toBeGreaterThanOrEqual(6);
      }
    }
  });

  it("stands each building, the harbour too, on the plot painted for it", () => {
    for (const slot of lw.slots) {
      expect(slot.plot, slot.id).toBeDefined();
      const { x, y } = slotAnchor(lw, slot);
      const p = slotPlot(lw, slot);
      expect(Math.abs(x - p.cx), slot.id).toBeLessThanOrEqual(4);
      expect(y, slot.id).toBeGreaterThan(p.cy);
      expect(y, slot.id).toBeLessThanOrEqual(p.cy + p.ry + 8);
    }
  });

  it("hides no building by more than a third, whatever the hall's stage", () => {
    const all = lw.slots.flatMap((s) => s.stages.map((x) => x.building));
    const towns = [
      all,
      all.filter((b) => b !== "city-hall"),
      all.filter((b) => b !== "city-hall" && b !== "town-hall"),
    ];
    for (const built of towns) {
      const pieces = panoramaScene(lw, built, { coastal: true }).map((p) => {
        const { w, h } = assetByKey(p.key);
        return { ...p, w, h, left: p.x - w / 2, top: p.y - h };
      });
      // By boxes, so the true share hidden is smaller.
      pieces.forEach((back, i) => {
        const front = pieces.slice(i + 1);
        let hidden = 0;
        for (let y = back.top; y < back.top + back.h; y += 1)
          for (let x = back.left; x < back.left + back.w; x += 1)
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
        expect(hidden / (back.w * back.h), back.building).toBeLessThan(1 / 3);
      });
    }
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
