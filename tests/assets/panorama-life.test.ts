// The painted towns' moving parts (bead border_marches-bzc.283): each layer
// is a function of the frame number, keeps to its box, and stays on what the
// town's own painting shows: glints on the painted water, smoke on a chimney.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  DUST_FRAMES,
  dustLayer,
  smokeLayer,
  type LifeLayer,
} from "../../src/assets/panorama-life.ts";
import { panoramaLayout } from "../../src/assets/town-panorama.ts";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const FACTIONS = [
  "humans",
  "undead",
  "goblins",
  "candy",
  "dwarves",
  "lost-world",
] as const;

/** Runs an inline module in Node (the art tools are untyped .mjs). */
const node = (code: string): unknown =>
  JSON.parse(
    execFileSync(process.execPath, ["--input-type=module", "-e", code], {
      cwd: ROOT,
      encoding: "utf8",
    }),
  );

type Run = [x: number, y: number, w: number, colour: string, alpha: number];
const frame = (layer: LifeLayer, tick: number, since?: number): Run[] => {
  const runs: Run[] = [];
  layer.draw(tick, (...run) => runs.push(run), since);
  return runs;
};

describe("the moving parts of the painted towns", () => {
  it("every town has its own few, on sprites it really has", () => {
    for (const f of FACTIONS) {
      const layout = panoramaLayout(f)!;
      const life = layout.life!;
      expect(life, f).toBeDefined();
      for (const [name, parts] of Object.entries(life.sprites)) {
        const size = layout.sprites[name];
        expect(size, `${f} ${name}`).toBeDefined();
        for (const [x, y] of parts.smoke ?? []) {
          expect(x, `${f} ${name}`).toBeLessThan(size![0]);
          expect(y, `${f} ${name}`).toBeLessThan(size![1]);
        }
      }
    }
  });

  it("smokes only from the listed sprites, inside its box, in whole pixels", () => {
    for (const f of FACTIONS) {
      const layout = panoramaLayout(f)!;
      const life = layout.life!;
      for (const name of Object.keys(layout.sprites)) {
        const layer = smokeLayer(life, name);
        const vents = life.sprites[name]?.smoke;
        expect(layer !== null, `${f} ${name}`).toBe(
          vents !== undefined && life.smoke !== undefined,
        );
        if (layer === null) continue;
        for (const tick of [0, 7, 100, 1234]) {
          const runs = frame(layer, tick);
          expect(runs.length, `${f} ${name}`).toBeGreaterThan(0);
          expect(runs).toEqual(frame(layer, tick));
          for (const [x, y, w, colour, alpha] of runs) {
            expect([x, y, w].every(Number.isInteger)).toBe(true);
            expect(x >= 0 && x + w <= layer.box[2]).toBe(true);
            expect(y >= 0 && y < layer.box[3]).toBe(true);
            expect(life.smoke!.tones).toContain(colour);
            expect(alpha > 0 && alpha <= 1).toBe(true);
          }
        }
      }
    }
  });

  it("a new building's chimney starts empty and fills puff by puff", () => {
    const layer = smokeLayer(panoramaLayout("humans")!.life!, "tavern")!;
    const area = (tick: number, since?: number) =>
      frame(layer, tick, since).reduce((n, run) => n + run[2], 0);
    expect(area(99, 100)).toBe(0);
    expect(area(108, 100)).toBeGreaterThan(0);
    expect(area(108, 100)).toBeLessThan(area(108));
    expect(frame(layer, 400, 100)).toEqual(frame(layer, 400));
  });

  it("dust hangs round the foot for about a second, then is gone", () => {
    for (const f of FACTIONS) {
      const { dust } = panoramaLayout(f)!.life!;
      const layer = dustLayer(dust, { w: 60, h: 80 });
      expect(frame(layer, -1)).toEqual([]);
      expect(frame(layer, DUST_FRAMES)).toEqual([]);
      for (let t = 0; t < DUST_FRAMES; t += 1) {
        const runs = frame(layer, t);
        expect(runs.length).toBeGreaterThan(0);
        for (const [x, y, w, colour] of runs) {
          expect(x >= 0 && x + w <= layer.box[2]).toBe(true);
          expect(y >= 0 && y < layer.box[3]).toBe(true);
          expect(dust).toContain(colour);
        }
      }
    }
  });

  it("chimneys, flames and creatures sit on painted pixels; water glints on water", () => {
    const wrong = node(`
      import fs from "node:fs";
      import { decodePng } from "./tools/art/lib/png.mjs";
      import { landLayers, livingSprite } from "./src/assets/panorama-life.ts";
      import { panoramaLayout } from "./src/assets/town-panorama.ts";
      const wrong = [];
      for (const f of ${JSON.stringify(FACTIONS)}) {
        const { life } = panoramaLayout(f);
        const png = (n) => {
          const r = decodePng(fs.readFileSync("public/assets/towns/panorama/" + f + "/" + n + ".png"));
          return { w: r.width, h: r.height, data: r.data };
        };
        for (const [name, parts] of Object.entries(life.sprites)) {
          const s = png(name);
          for (const [x, y] of parts.smoke ?? []) {
            let on = false;
            for (let dy = 0; dy <= 3; dy += 1) on ||= s.data[((y + dy) * s.w + x) * 4 + 3] > 0;
            if (!on) wrong.push(f + " " + name + ": no chimney at " + x + "," + y);
          }
          if (parts.flames || parts.glows || parts.floats || parts.rotors || parts.stillSmoke) {
            const living = livingSprite(life, name, s);
            const seen = new Set();
            for (let t = 0; t < 40; t += 1) {
              const d = living?.frame(t);
              if (d) seen.add(Buffer.from(d).toString("base64"));
            }
            if (seen.size < (parts.flames || parts.glows || parts.floats ? 2 : 1)) wrong.push(f + " " + name + ": stands still");
          }
        }
        const land = png("panorama");
        const boxes = (life.water ?? []).flatMap((w) => w.boxes);
        const inBoxes = (x, y) => boxes.some(([bx, by, w, h]) => x >= bx && y >= by && x < bx + w && y < by + h);
        for (const layer of landLayers(life, land)) {
          const [bx, by, bw, bh] = layer.box;
          if (bx < 0 || by < 0 || bx + bw > land.w || by + bh > land.h) wrong.push(f + ": a layer leaves the land");
          for (const tick of [3, 50, 777])
            layer.draw(tick, (x, y, w) => {
              if (x < 0 || y < 0 || x + w > bw || y >= bh || ![x, y, w].every(Number.isInteger)) wrong.push(f + ": a run leaves its box");
            });
        }
        // Water on its own: every glint inside the painted water's boxes.
        const { plume, mist, flock, ...rest } = life;
        for (const layer of landLayers(rest, land))
          for (const tick of [3, 50, 777])
            layer.draw(tick, (x, y, w) => {
              for (let k = 0; k < w; k += 1)
                if (!inBoxes(layer.box[0] + x + k, layer.box[1] + y)) wrong.push(f + ": a glint on the bank");
            });
      }
      console.log(JSON.stringify([...new Set(wrong)]));
    `);
    expect(wrong).toEqual([]);
  });
});

describe("the lampGlow step (the Deepforge's lanterns)", () => {
  it("takes the pink patch off the snow and lays a pool that thins out", () => {
    const out = node(`
      import { blank, parseColour } from "./tools/art/lib/png.mjs";
      import { derive } from "./tools/art/lib/steps.mjs";
      const r = blank(60, 40, parseColour("#c8d9f9"));
      const put = (x, y, c) => r.data.set(parseColour(c), (y * 60 + x) * 4);
      for (let y = 10; y < 30; y += 1) for (let x = 40; x < 58; x += 1) put(x, y, "#f0c8d8");
      for (let y = 10; y < 30; y += 1) put(20, y, "#302830");
      const step = { op: "lampGlow", within: [[0, 0, 60, 40]], lamps: [[20, 20, 14, 10, 1]],
        snow: ["#c8d9f9", "#a5b7e6"], earth: "#6f5d54", warm: ["#f6d3c4", "#c07a4c"],
        keep: [[20, 10, 1, 20]], road: [], seed: 1 };
      const s = derive(r, [step]);
      const at = (x, y) => [...s.data.subarray((y * 60 + x) * 4, (y * 60 + x) * 4 + 3)];
      const again = derive(r, [step]);
      console.log(JSON.stringify({ patch: at(50, 20), post: at(20, 20), lit: at(22, 20), far: at(2, 2),
        same: Buffer.compare(Buffer.from(s.data), Buffer.from(again.data)) === 0 }));
    `) as Record<"patch" | "post" | "lit" | "far", number[]> & {
      same: boolean;
    };
    const snow = [200, 217, 249];
    expect(out.patch).toEqual(snow);
    expect(out.far).toEqual(snow);
    expect(out.post).toEqual([48, 40, 48]);
    expect(out.lit[0]! - out.lit[2]!).toBeGreaterThan(0);
    expect(out.same).toBe(true);
  });
});
