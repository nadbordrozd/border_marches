import { describe, expect, it } from "vitest";
import { assetByKey } from "../../src/assets/manifest";
import {
  PANORAMA_ASSETS,
  PANORAMA_LAYOUTS,
  buildingSprite,
  panoramaLayout,
  panoramaScene,
  panoramaSize,
  slotAnchor,
  slotPlot,
  stageKey,
  type PanoramaLayout,
} from "../../src/assets/town-panorama";
import { buildingDef, townTree } from "../../src/data/factions";

/** The tallest sprite of a stage, in panorama pixels. */
function stageHeight(layout: PanoramaLayout, sprite: string | null): number {
  return sprite === null ? 0 : (layout.sprites[sprite]?.[1] ?? 0);
}

/**
 * Beads bzc.265 and bzc.266: the town panorama. The first block holds for
 * every faction's layout, so a new faction's panorama is checked by data
 * alone; the second is the Realm's.
 */
describe.each(Object.values(PANORAMA_LAYOUTS))(
  "panorama layout of $faction",
  (layout) => {
    const tree = townTree(layout.faction);

    it("slots every building of the faction's tree, once", () => {
      const slotted = layout.slots.flatMap((s) =>
        s.stages.map((x) => x.building),
      );
      expect(new Set(slotted).size).toBe(slotted.length);
      expect([...slotted].sort()).toEqual([...(tree?.order ?? [])].sort());
      const ids = layout.slots.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it("puts every harbour building, and only those, on a coastal slot", () => {
      for (const slot of layout.slots)
        for (const stage of slot.stages) {
          const harbour =
            buildingDef(layout.faction, stage.building)?.harbour !== undefined;
          expect({ b: stage.building, coastal: slot.coastal === true }).toEqual(
            { b: stage.building, coastal: harbour },
          );
        }
    });

    it("anchors each Drill to its dwelling's slot", () => {
      for (const slot of layout.slots) {
        const def = buildingDef(layout.faction, slot.stages[0]!.building);
        if (def?.drill === undefined) {
          expect(slot.addOnTo, slot.id).toBeUndefined();
          continue;
        }
        const parent = layout.slots.find((s) => s.id === slot.addOnTo);
        expect(parent, slot.id).toBeDefined();
        const home = buildingDef(layout.faction, parent!.stages[0]!.building);
        expect(home?.dwelling, slot.id).toBe(def.drill.creature);
        // Beside it: the add-on's anchor within a sprite's width.
        expect(Math.abs(slot.x), slot.id).toBeLessThanOrEqual(110);
        expect(Math.abs(slot.y), slot.id).toBeLessThanOrEqual(40);
      }
    });

    it("draws every sprite it names, anchored inside the panorama", () => {
      const { w, h } = panoramaSize(layout);
      for (const slot of layout.slots) {
        const { x, y } = slotAnchor(layout, slot);
        expect(x, slot.id).toBeGreaterThanOrEqual(0);
        expect(x, slot.id).toBeLessThanOrEqual(w);
        // The Restless's cliff top is the highest ground: 112 of 358.
        expect(y, slot.id).toBeGreaterThan(h * 0.3);
        expect(y, slot.id).toBeLessThanOrEqual(h);
        for (const stage of slot.stages) {
          const key = stageKey(layout.faction, stage);
          expect(() => assetByKey(key), key).not.toThrow();
        }
      }
      const used = new Set(
        layout.slots.flatMap((s) => s.stages.map((x) => x.sprite)),
      );
      for (const sprite of Object.keys(layout.sprites))
        expect(used.has(sprite), sprite).toBe(true);
    });

    it("pins each count on its own building", () => {
      for (const slot of layout.slots) {
        if (slot.badge === undefined) continue;
        const { building, sprite } = slot.stages[0]!;
        expect(buildingDef(layout.faction, building)?.dwelling).toBeDefined();
        const [w, h] = layout.sprites[sprite ?? ""]!;
        const [dx, up] = slot.badge;
        expect(Math.abs(dx), slot.id).toBeLessThanOrEqual(w / 2);
        expect(up, slot.id).toBeGreaterThan(0);
        expect(up, slot.id).toBeLessThan(h);
      }
    });

    it("grows: each family's stages are at least as tall as the last", () => {
      for (const slot of layout.slots) {
        const hs = slot.stages.map((s) => stageHeight(layout, s.sprite));
        expect(hs, slot.id).toEqual([...hs].sort((a, b) => a - b));
      }
    });

    it("composes nothing for an empty town", () => {
      expect(panoramaScene(layout, [])).toEqual([]);
      expect(panoramaScene(layout, [], { coastal: true })).toEqual([]);
    });
  },
);

describe("a building with no sprite yet", () => {
  it("shows the next lower Magic Guild level's, and nothing else guesses", () => {
    for (const layout of Object.values(PANORAMA_LAYOUTS)) {
      const f = layout.faction;
      expect(buildingSprite(f, "magic-guild-5"), f).not.toBeNull();
      expect(buildingSprite(f, "magic-guild-4"), f).not.toBeNull();
      expect(buildingSprite(f, "no-such-building"), f).toBeNull();
    }
  });
});

describe("Realm town panorama", () => {
  const realm = panoramaLayout("humans")!;

  it("exists for the Realm, with its landscape in the manifest", () => {
    expect(realm).toBeDefined();
    expect(PANORAMA_ASSETS.map((a) => a.key)).toContain(
      "panorama-humans-panorama",
    );
  });

  it("draws every Realm building with its own panorama sprite", () => {
    for (const slot of realm.slots)
      for (const stage of slot.stages)
        expect({ b: stage.building, sprite: stage.sprite }).not.toEqual({
          b: stage.building,
          sprite: null,
        });
  });

  it("grows the Magic Guild a storey a level, level 5 the tallest", () => {
    const hs = [1, 2, 3, 4, 5].map(
      (n) => realm.sprites[`magic-guild-${n}`]![1],
    );
    // Repainted at 0.82 of the old sprites (bead bzc.274).
    expect(hs).toEqual([54, 83, 105, 129, 142]);
  });

  it("keeps every building clear of the edges the screen may cut", () => {
    const { w, h } = panoramaSize(realm);
    for (const slot of realm.slots) {
      const { x, y } = slotAnchor(realm, slot);
      expect(y, slot.id).toBeLessThanOrEqual(h - 20);
      for (const stage of slot.stages) {
        const [sw, sh] = realm.sprites[stage.sprite ?? ""]!;
        expect(x - sw / 2, stage.building).toBeGreaterThanOrEqual(12);
        expect(x + sw / 2, stage.building).toBeLessThanOrEqual(w - 12);
        expect(y - sh, stage.building).toBeGreaterThanOrEqual(6);
      }
    }
  });

  it("stands each inland building on the plot painted for it", () => {
    for (const slot of realm.slots) {
      if (slot.coastal === true) continue;
      expect(slot.plot, slot.id).toBeDefined();
      const { x, y } = slotAnchor(realm, slot);
      const p = slotPlot(realm, slot);
      expect(Math.abs(x - p.cx), slot.id).toBeLessThanOrEqual(4);
      expect(y, slot.id).toBeGreaterThan(p.cy);
      expect(y, slot.id).toBeLessThanOrEqual(p.cy + p.ry + 8);
    }
  });

  it("hides no building by more than a third in a full town", () => {
    const pieces = panoramaScene(
      realm,
      realm.slots.flatMap((s) => s.stages.map((x) => x.building)),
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

  it("draws the highest stage built of a family, once", () => {
    const pieces = panoramaScene(realm, [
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

  it("stands a Drill beside its dwelling and sorts back to front", () => {
    const pieces = panoramaScene(realm, [
      "squires-hall",
      "archery-range",
      "butts",
      "village-hall",
      "fort-3",
    ]);
    const range = pieces.find((p) => p.building === "archery-range")!;
    const butts = pieces.find((p) => p.building === "butts")!;
    const slot = realm.slots.find((s) => s.id === "butts")!;
    expect({ x: butts.x, y: butts.y }).toEqual({
      x: range.x + slot.x,
      y: range.y + slot.y,
    });
    expect(pieces[0]!.key).toBe("panorama-humans-royal-castle");
    const ys = pieces.map((p) => p.y);
    expect(ys).toEqual([...ys].sort((a, b) => a - b));
  });

  it("draws the harbour only in a town with a dock", () => {
    const built = ["village-hall", "shipyard", "lighthouse", "admiralty"];
    expect(panoramaScene(realm, built).map((p) => p.building)).toEqual([
      "village-hall",
    ]);
    expect(
      panoramaScene(realm, built, { coastal: true })
        .map((p) => p.building)
        .sort(),
    ).toEqual(["admiralty", "lighthouse", "shipyard", "village-hall"]);
  });
});
