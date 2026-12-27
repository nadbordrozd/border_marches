// The Deepforge's painted land (bead border_marches-bzc.280): the `earth`
// output step works only the trampled earth, the same way each time.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));

it("gives flat earth a grain and leaves snow, rim and sky alone", () => {
  const out = execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `import { blank, fillRect, parseColour } from "./tools/art/lib/png.mjs";
       import { derive } from "./tools/art/lib/steps.mjs";
       const r = blank(40, 40, parseColour("#8ba1cb"));
       fillRect(r, 5, 2, 30, 6, parseColour("#7d6a60"));
       fillRect(r, 5, 12, 30, 20, parseColour("#7d6a60"));
       const step = { op: "earth", mean: "#6f5d54", keep: 0.45, from: 10, seed: 280 };
       const a = derive(r, [step]), b = derive(r, [step]);
       const changed = [], tones = new Set();
       for (let y = 0; y < 40; y += 1) for (let x = 0; x < 40; x += 1) {
         const i = (y * 40 + x) * 4;
         if ([0, 1, 2].some((k) => a.data[i + k] !== r.data[i + k])) { changed.push([x, y]); tones.add(a.data[i]); }
       }
       console.log(JSON.stringify({
         same: Buffer.compare(Buffer.from(a.data), Buffer.from(b.data)) === 0,
         x: [Math.min(...changed.map((p) => p[0])), Math.max(...changed.map((p) => p[0]))],
         y: [Math.min(...changed.map((p) => p[1])), Math.max(...changed.map((p) => p[1]))],
         tones: tones.size,
       }));`,
    ],
    { cwd: ROOT, encoding: "utf8" },
  );
  const got = JSON.parse(out) as { tones: number };
  expect(got).toMatchObject({ same: true, x: [7, 32], y: [13, 30] });
  expect(got.tones).toBeGreaterThan(20);
});
