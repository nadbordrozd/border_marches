// Painted screens (bead border_marches-bzc.322.1, docs/art/classes/ui.md):
// how large a stage is drawn, the pictures it is made of, and where the
// hero's things sit on them.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  armyLand,
  HERO_CABINET,
  PAINTED_PICTURES,
  sceneRoom,
} from "../../src/assets/painted-ui.ts";
import { DOLL, HERO_STAGE } from "../../src/ui/hero-screen.ts";
import { stageScale } from "../../src/ui/painted-scene.ts";
import { WORN_SLOTS } from "../../src/data/artifacts.ts";

/** Width and height of a lossless WebP. */
function webpSize(file: string): { w: number; h: number } {
  const b = readFileSync(file);
  expect(b.subarray(8, 16).toString("latin1"), file).toBe("WEBPVP8L");
  const bits = b.readUInt32LE(21);
  return { w: (bits & 0x3fff) + 1, h: ((bits >>> 14) & 0x3fff) + 1 };
}

describe("a painted stage", () => {
  const stage = HERO_STAGE;
  it("gives a picture pixel a whole number of screen pixels", () => {
    expect(stageScale({ w: 1440, h: 900 }, stage)).toBe(1);
    expect(stageScale({ w: 1920, h: 1080 }, stage)).toBe(1);
    expect(stageScale({ w: 2560, h: 1600 }, stage)).toBe(2);
    // Two screen pixels to a CSS pixel: one and a half is three of them.
    expect(stageScale({ w: 1728, h: 1117 }, stage, 2)).toBe(1.5);
    expect(stageScale({ w: 1440, h: 900 }, stage, 2)).toBe(1);
  });

  it("shrinks only when the window is smaller than it", () => {
    expect(stageScale({ w: 1024, h: 768 }, stage, 2)).toBe(1);
    const small = stageScale({ w: 1280, h: 720 }, stage, 2);
    expect(small).toBeCloseTo(720 / stage.h);
    expect(small * stage.h).toBeLessThanOrEqual(720);
  });
});

describe("the painted pictures", () => {
  it("are the size the code says", () => {
    for (const p of PAINTED_PICTURES) {
      const file = resolve(import.meta.dirname, "../../public", p.path);
      expect(webpSize(file), p.path).toEqual({ w: p.w, h: p.h });
    }
  });

  it("fall back to one faction's room for a hero of none", () => {
    expect(sceneRoom("neutral")).toEqual(sceneRoom("humans"));
    expect(armyLand("neutral")).toEqual(armyLand("humans"));
  });
});

describe("the figure in the cabinet", () => {
  it("has a place for every worn slot, none over another", () => {
    expect(DOLL).toHaveLength(WORN_SLOTS.length);
    DOLL.forEach(([x, y], i) => {
      // Inside the niche, 224 px wide, over the ledge at its foot.
      expect(x - 32).toBeGreaterThanOrEqual(8);
      expect(x + 32).toBeLessThanOrEqual(216);
      expect(y + 32).toBeLessThanOrEqual(HERO_CABINET.h - 144 - 60);
      for (const [x2, y2] of DOLL.slice(i + 1))
        expect(Math.max(Math.abs(x - x2), Math.abs(y - y2))).toBeGreaterThan(
          63,
        );
    });
  });
});
