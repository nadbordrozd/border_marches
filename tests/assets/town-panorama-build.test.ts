import { describe, expect, it } from "vitest";
import { assetByKey } from "../../src/assets/manifest";
import {
  PANORAMA_LAYOUTS,
  buildingSprite,
  landView,
  panoramaSize,
  type PanoramaLayout,
} from "../../src/assets/town-panorama";
import { townTree } from "../../src/data/factions";

/**
 * Bead bzc.273: the Build screen shows each building's panorama sprite (a
 * tile and the detail pane) on a crop of the faction's landscape.
 */
describe("buildingSprite: faction, building (level) -> sprite or null", () => {
  const path = (f: string, b: string): string | null =>
    buildingSprite(f, b)?.path ?? null;

  it("gives each level of a growing building its own sprite", () => {
    expect(path("humans", "village-hall")).toBe(
      "assets/towns/panorama/humans/village-hall.png",
    );
    expect(path("humans", "town-hall")).toBe(
      "assets/towns/panorama/humans/town-hall.png",
    );
    expect(path("humans", "fort-1")).toBe(
      "assets/towns/panorama/humans/palisade.png",
    );
    expect(path("humans", "fort-2")).toBe(
      "assets/towns/panorama/humans/keep.png",
    );
    expect(path("humans", "fort-3")).toBe(
      "assets/towns/panorama/humans/royal-castle.png",
    );
    expect(path("humans", "magic-guild-3")).toBe(
      "assets/towns/panorama/humans/magic-guild-3.png",
    );
  });

  it("gives an add-on its own sprite, not its dwelling's", () => {
    expect(path("humans", "butts")).toBe(
      "assets/towns/panorama/humans/butts.png",
    );
    expect(path("humans", "archery-range")).toBe(
      "assets/towns/panorama/humans/archery-range.png",
    );
    expect(path("lost-world", "fort-3")).toBe(
      "assets/towns/panorama/lost-world/thunder-rock.png",
    );
  });

  it("gives a harbour building its sprite whether or not the town has a dock", () => {
    expect(path("humans", "shipyard")).toBe(
      "assets/towns/panorama/humans/shipyard.png",
    );
  });

  it("is null without a panorama or a sprite (the 64 px sprite stands in)", () => {
    expect(buildingSprite("neutral", "village-hall")).toBeNull();
    expect(buildingSprite("humans", "no-such-building")).toBeNull();
    const humans = PANORAMA_LAYOUTS.humans as PanoramaLayout;
    const bare: PanoramaLayout = {
      ...humans,
      slots: [
        {
          id: "hall",
          stages: [{ building: "village-hall", sprite: null }],
          x: 80,
          y: 200,
        },
      ],
    };
    expect(buildingSprite("humans", "village-hall", bare)).toBeNull();
  });

  it.each(Object.values(PANORAMA_LAYOUTS))(
    "covers every building of $faction with a sprite in the manifest",
    (layout) => {
      for (const id of townTree(layout.faction)?.order ?? []) {
        const sprite = buildingSprite(layout.faction, id);
        expect(sprite, id).not.toBeNull();
        expect(assetByKey(sprite!.key).path).toBe(sprite!.path);
      }
    },
  );
});

describe.each(Object.values(PANORAMA_LAYOUTS))(
  "landCrop of $faction",
  (layout) => {
    it("lies inside the landscape, on the ground below the horizon", () => {
      const c = layout.landCrop;
      const { w, h } = panoramaSize(layout);
      expect(c.w).toBeGreaterThan(0);
      expect(c.h).toBeGreaterThan(0);
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.y).toBeGreaterThanOrEqual(0);
      expect(c.x + c.w).toBeLessThanOrEqual(w);
      expect(c.y + c.h).toBeLessThanOrEqual(h);
      // The painted lands' horizon stands at a third (bead bzc.274).
      expect(c.y + c.h).toBeGreaterThan(h * 0.4);
    });

    it("shows every sprite whole in the detail window at both layouts", () => {
      for (const [w, h] of Object.values(layout.sprites))
        for (const box of [
          { w: 218, h: 150 },
          { w: 318, h: 214 },
          { w: 218, h: 58 },
        ]) {
          const v = landView(
            layout.landCrop,
            { w, h },
            box,
            panoramaSize(layout),
          );
          expect(v.spriteX).toBeGreaterThanOrEqual(0);
          expect(v.spriteY).toBeGreaterThanOrEqual(0);
          expect(v.spriteX + v.spriteW).toBeLessThanOrEqual(box.w + 0.5);
          expect(v.spriteY + v.spriteH).toBeLessThanOrEqual(box.h + 0.5);
          // The land fills the window wherever the window is no wider
          // than the whole landscape at this scale.
          if (v.landW >= box.w) {
            expect(v.landX).toBeLessThanOrEqual(0);
            expect(v.landX + v.landW).toBeGreaterThanOrEqual(box.w - 0.5);
          }
        }
    });
  },
);

describe("landView", () => {
  const crop = { x: 75, y: 150, w: 150, h: 105 };
  const land = { w: 640, h: 320 };

  it("draws land and sprite at one whole scale, foot on the crop's bottom centre", () => {
    const v = landView(crop, { w: 128, h: 128 }, { w: 218, h: 150 }, land);
    expect(v.scale).toBe(1);
    expect(v.landW).toBe(land.w);
    expect(v.landH).toBe(land.h);
    expect(v.spriteW).toBe(128);
    // The foot 6 px above the window's bottom, at land row 255.
    expect(v.spriteY + v.spriteH).toBe(144);
    expect(255 + v.landY).toBe(144);
    // Centred on the crop's middle column (150).
    expect(v.spriteX + v.spriteW / 2 - v.landX).toBe(150);
    expect(v.spriteX + v.spriteW / 2).toBeCloseTo(109, 0);
  });

  it("zooms to x2 on a big window when the sprite fits", () => {
    const v = landView(crop, { w: 79, h: 59 }, { w: 318, h: 214 }, land);
    expect(v.scale).toBe(2);
    expect(v.spriteW).toBe(158);
    expect(v.landW).toBe(land.w * 2);
  });

  it("stays at x1 for a sprite too big for x2", () => {
    const v = landView(crop, { w: 128, h: 128 }, { w: 318, h: 214 }, land);
    expect(v.scale).toBe(1);
  });

  it("shrinks below x1 to fit a tall sprite in a short window", () => {
    const v = landView(crop, { w: 64, h: 154 }, { w: 218, h: 58 }, land);
    expect(v.scale).toBeCloseTo(46 / 154, 5);
    expect(v.spriteH).toBeCloseTo(46, 5);
  });

  it("keeps the view inside the landscape near its edge", () => {
    const edge = { x: 0, y: 200, w: 40, h: 120 };
    const v = landView(edge, { w: 30, h: 30 }, { w: 218, h: 150 }, land);
    expect(v.landX).toBeLessThanOrEqual(0);
    expect(v.landY).toBeGreaterThanOrEqual(-(land.h * v.scale - 150));
    expect(v.landY).toBeLessThanOrEqual(0);
  });
});
