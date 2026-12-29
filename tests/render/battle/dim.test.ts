/** The darkened copies of stacks that cannot be chosen (bead bzc.314). */
import { readFileSync, readdirSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DIM_KEPT, dimRgb, dimmed } from "../../../src/render/battle/dim.ts";

type Img = Parameters<typeof dimmed>[0];
const image = (width = 40, height = 60) =>
  ({ width, height }) as unknown as Img;

let drawn: { filter: string; img: unknown }[] = [];

beforeEach(() => {
  drawn = [];
  vi.stubGlobal("document", {
    createElement: () => {
      const ctx = {
        filter: "none",
        drawImage(img: unknown) {
          drawn.push({ filter: ctx.filter, img });
        },
      };
      return { width: 0, height: 0, getContext: () => ctx };
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("dimmed", () => {
  it("darkens an image once, at its own size, and hands out that copy", () => {
    const img = image(48, 72);
    const copy = dimmed(img);
    expect([copy.width, copy.height]).toEqual([48, 72]);
    for (let frame = 0; frame < 60; frame++) expect(dimmed(img)).toBe(copy);
    expect(drawn).toEqual([{ filter: "brightness(0.45) saturate(0.55)", img }]);
  });

  it("makes another copy for another look (the mirror image, a tint)", () => {
    expect(dimmed(image())).not.toBe(dimmed(image()));
  });

  it("keeps a bounded number and drops the one not drawn for longest", () => {
    const first = image();
    const second = image();
    dimmed(first);
    dimmed(second);
    for (let i = 0; i < DIM_KEPT - 1; i++) {
      dimmed(image());
      dimmed(first);
    }
    const made = drawn.length;
    dimmed(first);
    expect(drawn).toHaveLength(made);
    dimmed(second);
    expect(drawn).toHaveLength(made + 1);
  });
});

describe("dimRgb", () => {
  it("is the filter's own colour", () => {
    expect(dimRgb(255, 255, 255)).toBe("115, 115, 115");
    expect(dimRgb(0, 0, 0)).toBe("0, 0, 0");
    // Red: 0.45 x (54 + 0.55 x (255 - 54)), and 0.45 x 54 x 0.45.
    expect(dimRgb(255, 0, 0)).toBe("74, 11, 11");
  });
});

describe("the per-frame drawing", () => {
  it("uses no canvas filter or blurred shadow outside the copies", () => {
    const root = new URL("../../../src/render/", import.meta.url);
    const users = readdirSync(root, { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith(".ts"))
      .filter((f) =>
        /\.filter = |\.shadowBlur = /.test(
          readFileSync(new URL(f, root), "utf8"),
        ),
      );
    expect(users).toEqual(["battle/dim.ts"]);
  });
});
