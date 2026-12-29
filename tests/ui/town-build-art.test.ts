// The Build screen's building pictures (bead border_marches-bzc.273): the
// detail pane's building on its faction's land, and the fallback to the
// 64 px sprite where there is no panorama sprite. No DOM library in the
// unit tier: tests/ui/fake-dom.ts.
import { describe, expect, it } from "vitest";
import { PANORAMA_LAYOUTS } from "../../src/assets/town-panorama.ts";
import { buildingOnLand } from "../../src/ui/town-panorama.ts";
import { useFakeDocument, type FakeElement } from "./fake-dom.ts";

useFakeDocument();

describe("buildingOnLand", () => {
  it.each(Object.keys(PANORAMA_LAYOUTS))(
    "stands %s's Village Hall sprite on that faction's landscape",
    (faction) => {
      const win = buildingOnLand(
        faction,
        "village-hall",
      ) as unknown as FakeElement | null;
      expect(win).not.toBeNull();
      expect(win!.classList.contains("gm-hall-land")).toBe(true);
      expect(String(win!.style["backgroundImage"])).toContain(
        `assets/towns/panorama/${faction}/panorama.png`,
      );
      const sprite = win!.one("gm-hall-land-sprite");
      expect(String(sprite?.["src"])).toContain(
        `assets/towns/panorama/${faction}/`,
      );
      // Placed before measuring, at the 1280 x 800 window's size.
      expect(win!.style["--gm-land-size"]).toMatch(/^\d+(\.\d+)?px /);
      expect(sprite?.style["width"]).toMatch(/px$/);
    },
  );

  it("is null where the 64 px sprite stands in", () => {
    expect(buildingOnLand("neutral", "village-hall")).toBeNull();
    expect(buildingOnLand("humans", "no-such-building")).toBeNull();
  });
});
