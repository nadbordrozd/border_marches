/**
 * Bog pools (bead border_marches-bzc.205): small murky pools strewn sparsely
 * over the open swamp, where bubbles rise and pop. Drawing only.
 */
import { describe, expect, it } from "vitest";
import { CELL_PX } from "../../src/assets/manifest.ts";
import { generateMap } from "../../src/core/map/generate.ts";
import { objectCells } from "../../src/core/map/types.ts";
import { readFileSync } from "node:fs";
import type { PixelImage } from "../../src/render/map/ground.ts";
// @ts-expect-error the studio's PNG helper has no types
import { decodePng } from "../../tools/art/lib/png.mjs";
import {
  BOG_POOL,
  BUBBLING_SCENERY,
  clearScenery,
  isPoolWater,
  sceneryBubbleSlots,
  poolArt,
  poolBubbleDots,
  poolBubbleReach,
  poolBubbleStage,
  poolKey,
} from "../../src/render/map/bog-pools.ts";
import type { PoolBubble } from "../../src/render/map/bog-pools.ts";
import { footprint, mapScenery } from "../../src/render/map/scenery.ts";
import type { Box } from "../../src/render/map/scenery.ts";
import { planTerrain } from "../../src/render/map/terrain-plan.ts";

const CELL = CELL_PX;

// A medium map with a fair swamp (five pools).
const map = generateMap(8, { size: "M", players: 2 });
const plan = planTerrain(map);
const pools = plan.bogPools;

const luma = (r: number, g: number, b: number): number =>
  0.3 * r + 0.59 * g + 0.11 * b;

const overlaps = (a: Box, b: Box): boolean =>
  a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

const boxOf = (p: { x: number; y: number; w: number; h: number }): Box => ({
  x0: p.x,
  y0: p.y,
  x1: p.x + p.w,
  y1: p.y + p.h,
});

describe("bog pools", () => {
  it("lie sparsely on the swamp, the same every time", () => {
    const swamp = map.cells.filter((c) => c.terrain === "swamp").length;
    expect(pools.length).toBeGreaterThanOrEqual(3);
    // Sparse: well under one pool per ten swamp cells, none in touching
    // cells.
    expect(pools.length).toBeLessThan(swamp / 10);
    for (const a of pools)
      for (const b of pools)
        if (a !== b)
          expect(
            Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row)),
          ).toBeGreaterThan(1);
    expect(planTerrain(map).bogPools).toEqual(pools);
    // None off the swamp.
    const dry = generateMap(2, { size: "M", players: 2 });
    expect(dry.cells.some((c) => c.terrain === "swamp")).toBe(false);
    expect(planTerrain(dry).bogPools).toEqual([]);
  });

  it("keep to open swamp, off roads, streams, woods, objects and loot", () => {
    const loot = new Set<number>();
    for (const o of map.objects)
      if (o.kind === "pickup" || o.kind === "artifact")
        for (const [x, y] of objectCells(o)) loot.add(y * map.width + x);
    const m = BOG_POOL.margin;
    for (const p of pools) {
      // Inside its own cell, with a margin.
      expect(p.x).toBeGreaterThanOrEqual(p.col * CELL + m);
      expect(p.y).toBeGreaterThanOrEqual(p.row * CELL + m);
      expect(p.x + p.w).toBeLessThanOrEqual((p.col + 1) * CELL - m);
      expect(p.y + p.h).toBeLessThanOrEqual((p.row + 1) * CELL - m);
      const i = p.row * map.width + p.col;
      const cell = map.cells[i]!;
      expect(cell.terrain).toBe("swamp");
      expect(cell.obstacle).toBe("none");
      expect(cell.road).toBe(false);
      expect(cell.stream === true).toBe(false);
      expect(cell.prop === true).toBe(false);
      expect(plan.featured.has(i)).toBe(false);
      expect(loot.has(i)).toBe(false);
      // Off the middle of its cell, where pickups and heroes stand.
      const mx = p.x + p.w / 2 - (p.col * CELL + CELL / 2);
      const my = p.y + p.h / 2 - (p.row * CELL + CELL / 2);
      expect(Math.hypot(mx, my)).toBeGreaterThanOrEqual(BOG_POOL.offCentre);
    }
  });

  it("keeps off the lone trees; the scenery and small doodads give way", () => {
    // The doodads drawn (TALL_BODY entries of doodad keys) by their boxes.
    const drawnDoodads = new Set(
      plan.bodies.flatMap((e) =>
        e.sprites.map((s) => `${s.key} ${s.dx} ${s.dy}`),
      ),
    );
    for (const p of pools) {
      for (const d of plan.doodads.doodads) {
        if (!drawnDoodads.has(`${d.spec.key} ${d.x} ${d.y}`)) continue;
        expect(overlaps(boxOf(p), boxOf(d)), d.spec.key).toBe(false);
      }
      for (const s of plan.scenery.patches)
        expect(overlaps(boxOf(p), footprint(s, "patch"))).toBe(false);
      for (const s of plan.scenery.clumps)
        expect(overlaps(boxOf(p), footprint(s, "clump"))).toBe(false);
    }
    // Only the pieces in a pool's way are left out.
    const all = mapScenery(
      plan.map,
      plan.layout,
      plan.featured,
      plan.map.objects.filter((o) => o.kind !== "buried"),
      plan.doodads.doodads,
    );
    const gone = all.patches.length - plan.scenery.patches.length;
    expect(gone).toBeGreaterThanOrEqual(0);
    expect(gone).toBeLessThanOrEqual(pools.length * 2);
    expect(clearScenery(all, [])).toBe(all);
  });

  it("are painted with the ground, under every shadow and sprite", () => {
    const keys = new Set(
      plan.flats.flatMap((e) => e.sprites.map((s) => s.key)),
    );
    for (const p of pools) expect(keys.has(poolKey(p.look))).toBe(true);
    const bodies = new Set(
      plan.bodies.flatMap((e) => e.sprites.map((s) => s.key)),
    );
    for (const p of pools) expect(bodies.has(poolKey(p.look))).toBe(false);
  });

  it("are small murky water, darker than the ground: never a lake, an object or a pickup", () => {
    const ground = luma(...BOG_POOL.ground);
    BOG_POOL.looks.forEach(({ w, h }, look) => {
      const { image, slots } = poolArt(look);
      expect([image.width, image.height]).toEqual([w, h]);
      // Under half a cell.
      expect(w).toBeLessThanOrEqual(CELL / 2);
      let sum = 0;
      let n = 0;
      let greener = 0;
      for (let o = 0; o < image.data.length; o += 4) {
        if (image.data[o + 3] === 0) continue;
        const r = image.data[o]!;
        const g = image.data[o + 1]!;
        const b = image.data[o + 2]!;
        // Never bright, never blue: green-olive throughout (the duckweed
        // flecks the lightest).
        expect(luma(r, g, b)).toBeLessThan(ground * 1.3);
        expect(b).toBeLessThan(g);
        if (g - r >= 8) greener += 1;
        sum += luma(r, g, b);
        n += 1;
      }
      // Darker than the ground on the whole, its water greener than the mud.
      expect(sum / n).toBeLessThan(ground * 0.9);
      expect(greener / n).toBeGreaterThan(0.4);
      // Two or three bubbles, every stage of each in the pool's water.
      expect(slots.length).toBeGreaterThanOrEqual(2);
      for (const [x, y] of slots) {
        const slot = { x, y, phase: 0, seed: 1 };
        for (const [px, py] of poolBubbleReach(slot)) {
          expect(px >= 0 && py >= 0 && px < w && py < h).toBe(true);
          expect(image.data[(py * w + px) * 4 + 3]).toBe(255);
        }
      }
    });
    expect(poolArt(1)).toBe(poolArt(1));
  });

  it("bubble: a bead swells, pops and rings out, out of step, still at time 0", () => {
    const slots: PoolBubble[] = pools.flatMap((p) => p.bubbles);
    expect(slots.length).toBeGreaterThanOrEqual(pools.length * 2);
    for (const s of slots) expect(poolBubbleStage(s, 0)).toBe(0);
    const slot = slots[0]!;
    const seen: number[] = [];
    for (let t = 1; t < BOG_POOL.bubble.periodMs * 6; t += 40) {
      const stage = poolBubbleStage(slot, t);
      if (stage !== seen[seen.length - 1]) seen.push(stage);
    }
    // Every stage shows, always in order 1..5; a burst starts the next
    // bubble straight after the last one's ripple.
    for (const stage of [1, 2, 3, 4, 5]) expect(seen).toContain(stage);
    for (let k = 1; k < seen.length; k += 1)
      if (seen[k] !== 0)
        expect(seen[k]).toBe(seen[k - 1] === 5 ? 1 : (seen[k - 1] ?? 0) + 1);
    // Bursts of two or three bubbles happen.
    let burst = 0;
    for (let k = 1; k < seen.length; k += 1)
      if (seen[k - 1] === 5 && seen[k] === 1) burst += 1;
    expect(burst).toBeGreaterThan(0);
    // The full bubble is the biggest stage, 7 px wide, its one highlight at
    // its lower left; the pop is a bright ring.
    const dots = poolBubbleDots(slot, 3);
    expect(dots.length).toBeGreaterThan(poolBubbleDots(slot, 2).length);
    const xs = dots.map(([x]) => x);
    expect(Math.max(...xs) - Math.min(...xs) + 1).toBe(7);
    const lit = dots.filter(([, , tone]) => tone === "bright");
    expect(lit.length).toBe(1);
    expect(lit[0]![0]).toBeLessThan(slot.x);
    expect(lit[0]![1]).toBeGreaterThan(slot.y);
    expect(
      poolBubbleDots(slot, 4).every(([, , tone]) => tone === "bright"),
    ).toBe(true);
    // The swamp's scenery pools bubble too: slots on their open water.
    for (const name of BUBBLING_SCENERY) {
      const file = `public/assets/terrain/scenery/swamp/${name}.png`;
      const image = decodePng(readFileSync(file)) as PixelImage;
      const found = sceneryBubbleSlots(image, 1);
      expect(found.length, name).toBeGreaterThanOrEqual(1);
      for (const [x, y] of found)
        for (const [px, py] of poolBubbleReach({ x, y, phase: 0, seed: 0 })) {
          const o = (py * image.width + px) * 4;
          expect(
            isPoolWater(image.data[o]!, image.data[o + 1]!, image.data[o + 2]!),
          ).toBe(true);
        }
    }
    // Never all in step.
    const at = slots.map((s) => poolBubbleStage(s, 5000));
    expect(new Set(at).size).toBeGreaterThan(1);
  });
});
