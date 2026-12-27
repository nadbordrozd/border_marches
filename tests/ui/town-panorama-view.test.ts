// The painted panorama view (bead border_marches-bzc.274): how the land
// covers its box, which plots show, and the markup the town screen and the
// screenshot tour look for. No DOM library in the unit tier: fake-dom.ts.
import { describe, expect, it } from "vitest";
import { castShadows } from "../../src/assets/panorama-shadow.ts";
import {
  panoramaLayout,
  panoramaSize,
} from "../../src/assets/town-panorama.ts";
import {
  coverFit,
  shownPlots,
  townPanoramaView,
  type PanoramaPlot,
} from "../../src/ui/town-panorama.ts";
import { useFakeDocument, type FakeElement } from "./fake-dom.ts";

useFakeDocument();

const realm = panoramaLayout("humans")!;
const plot = (
  building: string,
  state: PanoramaPlot["state"],
): PanoramaPlot => ({ building, state, tip: building });

describe("coverFit", () => {
  it("fills the box at every window size, cutting only the edges", () => {
    const land = panoramaSize(realm);
    for (const box of [
      { w: 1280, h: 540 },
      { w: 1440, h: 640 },
      { w: 1920, h: 820 },
      { w: 700, h: 700 },
    ]) {
      const f = coverFit(land, box);
      expect(f.left).toBeLessThanOrEqual(0);
      expect(f.top).toBeLessThanOrEqual(0);
      expect(f.left + land.w * f.scale).toBeGreaterThanOrEqual(box.w - 1);
      expect(f.top + land.h * f.scale).toBeGreaterThanOrEqual(box.h - 1);
    }
  });

  it("keeps the front row's feet and the castle's roof on screen", () => {
    const land = panoramaSize(realm);
    const front = Math.max(
      ...realm.slots.filter((s) => s.addOnTo === undefined).map((s) => s.y),
    );
    const castle = realm.slots.find((s) => s.id === "castle")!;
    const roof = castle.y - realm.sprites["royal-castle"]![1];
    for (const box of [
      { w: 1280, h: 540 },
      { w: 1440, h: 640 },
      { w: 1920, h: 820 },
    ]) {
      const f = coverFit(land, box);
      expect(f.top + front * f.scale).toBeLessThanOrEqual(box.h);
      expect(f.top + roof * f.scale).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("shownPlots", () => {
  const shown = (built: string[], plots: PanoramaPlot[], coastal = false) =>
    shownPlots(realm, built, plots, coastal).map((p) => [
      p.plot.building,
      p.standing,
    ]);

  it("offers a slot's lowest level first, once", () => {
    expect(
      shown([], [plot("fort-2", "locked"), plot("fort-1", "can")]),
    ).toEqual([["fort-1", false]]);
  });

  it("marks a standing building only when its next level can be built", () => {
    expect(shown(["fort-1"], [plot("fort-2", "can")])).toEqual([
      ["fort-2", true],
    ]);
    expect(shown(["fort-1"], [plot("fort-2", "short")])).toEqual([]);
  });

  it("leaves out the harbour without a dock and what is already built", () => {
    const plots = [plot("shipyard", "can"), plot("tavern", "can")];
    expect(shown(["tavern"], plots)).toEqual([]);
    expect(shown(["tavern"], plots, true)).toEqual([["shipyard", false]]);
  });
});

describe("townPanoramaView", () => {
  const view = (extra: object = {}): FakeElement =>
    townPanoramaView({
      layout: realm,
      built: ["village-hall", "squires-hall"],
      tip: (b) => b,
      onPick: () => undefined,
      ...extra,
    }) as unknown as FakeElement;

  it("shows only the town's buildings by default", () => {
    const v = view();
    expect(v.all("gm-pano-piece").map((n) => n.dataset["building"])).toEqual([
      "village-hall",
      "squires-hall",
    ]);
    expect(v.all("gm-pano-sign")).toEqual([]);
    expect(v.all("gm-pano-badge")).toEqual([]);
  });

  it("adds a sign and a ghost a plot, back to front, and pennants", () => {
    const v = view({
      plots: [plot("tavern", "can"), plot("friary", "locked")],
      badge: (b: string) => (b === "squires-hall" ? "14" : null),
    });
    expect(
      v
        .all("gm-pano-sign")
        .map((n) => [n.dataset["plot"], n.dataset["state"]])
        .sort(),
    ).toEqual([
      ["friary", "locked"],
      ["tavern", "can"],
    ]);
    // The Tavern's ghost stands between the hall and the Squires' Hall.
    const order = v
      .one("gm-pano-world")!
      .children.map((n) => n.className)
      .filter((c) => c === "gm-pano-piece" || c === "gm-pano-ghost");
    expect(order).toEqual([
      "gm-pano-ghost",
      "gm-pano-piece",
      "gm-pano-ghost",
      "gm-pano-piece",
    ]);
    const badge = v.one("gm-pano-badge")!;
    expect(badge.textContent).toBe("14");
    expect(badge.dataset["building"]).toBe("squires-hall");
  });

  it("pins a count where the slot says, clear of the building's best part", () => {
    const slot = realm.slots.find((s) => s.id === "squires-hall")!;
    const at = (badge?: readonly [number, number]): string => {
      const v = view({
        layout: {
          ...realm,
          slots: realm.slots.map((s) =>
            s !== slot || badge === undefined ? s : { ...s, badge },
          ),
        },
        badge: () => "7",
      });
      return v
        .all("gm-pano-badge")
        .find((n) => n.dataset["building"] === "squires-hall")!.style
        .top as string;
    };
    const { h } = panoramaSize(realm);
    expect(parseFloat(at([5, 20]))).toBeCloseTo(((slot.y - 20) / h) * 100, 5);
    expect(at()).not.toBe(at([5, 20]));
  });
});

describe("castShadows", () => {
  it("falls to the right of the building, soft, and nowhere else", () => {
    const w = 200;
    const shade = castShadows(w, 100, [{ left: 60, top: 20, w: 40, h: 60 }]);
    const at = (x: number, y: number): number => shade[y * w + x] ?? -1;
    expect(at(80, 74)).toBeGreaterThan(100);
    // Beyond its right wall, but not beyond its left one.
    expect(at(115, 68)).toBeGreaterThan(40);
    expect(at(45, 74)).toBe(0);
    expect(at(80, 20)).toBe(0);
    expect(at(190, 74)).toBe(0);
  });
});
