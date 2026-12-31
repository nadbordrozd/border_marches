import { describe, expect, it } from "vitest";
import { assetByKey } from "../../src/assets/manifest";
import {
  PANORAMA_LAYOUTS,
  buildingSprite,
  type PanoramaLayout,
} from "../../src/assets/town-panorama";
import { townTree } from "../../src/data/factions";

/**
 * Bead bzc.273: the Build screen shows each building's panorama sprite on
 * the builder's plan and on its scroll.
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
