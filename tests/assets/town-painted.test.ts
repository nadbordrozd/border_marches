// The painted towns' art tool (bead border_marches-bzc.274): the committed
// layout sketches and sheets are what the town sites derive, and the key
// step cuts a sprite out of magenta without a pink fringe.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { HEAVY_TIMEOUT } from "../timeouts.ts";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));

/** Runs an inline module in Node (the art tools are untyped .mjs). */
const node = (...args: string[]): string =>
  execFileSync(process.execPath, args, { cwd: ROOT, encoding: "utf8" });

describe("town-painted.mjs", () => {
  // About 25 s alone; past the default limit when workers share the machine.
  it(
    "derives every committed sketch and sheet from its town site",
    () => {
      expect(node("tools/art/town-painted.mjs", "check")).toMatch(/^ok: /);
    },
    HEAVY_TIMEOUT,
  );
});

describe("the key step", () => {
  it("drops magenta and specks, cleans the edge, keeps true violet", () => {
    const out = node(
      "--input-type=module",
      "-e",
      `import { blank, parseColour } from "./tools/art/lib/png.mjs";
       import { derive } from "./tools/art/lib/steps.mjs";
       const r = blank(12, 12, [255, 0, 255, 255]);
       const put = (x, y, c) => r.data.set(parseColour(c), (y * 12 + x) * 4);
       for (let y = 3; y < 9; y += 1) for (let x = 3; x < 9; x += 1) put(x, y, "#7a4fb5");
       put(3, 5, "#a03ca0");
       put(11, 0, "#ffffff");
       const s = derive(r, [{ op: "key" }, { op: "trim" }]);
       const at = (x, y) => [...s.data.subarray((y * s.width + x) * 4, (y * s.width + x) * 4 + 4)];
       console.log(JSON.stringify({ size: [s.width, s.height], edge: at(0, 2), inner: at(3, 3) }));`,
    );
    expect(JSON.parse(out)).toEqual({
      size: [6, 6],
      edge: [60, 60, 60, 255],
      inner: [122, 79, 181, 255],
    });
  });

  it("keys out another flat colour, keeping hot pink (bzc.279)", () => {
    const out = node(
      "--input-type=module",
      "-e",
      `import { blank, parseColour } from "./tools/art/lib/png.mjs";
       import { derive } from "./tools/art/lib/steps.mjs";
       const r = blank(10, 10, [0, 0, 255, 255]);
       const put = (x, y, c) => r.data.set(parseColour(c), (y * 10 + x) * 4);
       for (let y = 2; y < 8; y += 1) for (let x = 2; x < 8; x += 1) put(x, y, "#ff3cd0");
       put(2, 4, "#40408c");
       const s = derive(r, [{ op: "key", colour: "#0000ff" }, { op: "trim" }]);
       const at = (x, y) => [...s.data.subarray((y * s.width + x) * 4, (y * s.width + x) * 4 + 4)];
       console.log(JSON.stringify({ size: [s.width, s.height], edge: at(0, 2), rim: at(0, 0) }));`,
    );
    expect(JSON.parse(out)).toEqual({
      size: [6, 6],
      edge: [64, 64, 64, 255],
      rim: [255, 60, 208, 255],
    });
  });
});
