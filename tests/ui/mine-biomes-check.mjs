/* global console, process */
// Biome mine review shots (bead border_marches-bzc.200): the map debug page
// (?view=map) on the Tenfold Shore (all ten lands), its mines recast in turn
// as the gold mine, the ore pit and the essence spring, every other one
// flagged, and a crop of each biome's mines at native size (zoom 1) and at
// 2x. Not a simulation: no game is played.
//
//   node tests/ui/mine-biomes-check.mjs [--url=] [--out=]
//
// Headless system Chrome, muted (--mute-audio, ?mute=1).
import { evaluate, go, run, shot, sleep, waitFor } from "./harness.mjs";

const NAMED = process.env.NAMED ?? "tenfold-shore";

const COLOURS = ["#d8402f", "#3a6fd8", "#3fa34a", "#9a4fc9"];
const TYPES = [
  ["gold-mine", "gold"],
  ["ore-pit", "ore"],
  ["essence-spring", "essence"],
];

/**
 * Recasts each biome's mines as the three types in turn and flags every
 * other one; returns the mines with their biome and type.
 */
async function setUp() {
  return evaluate(`(() => {
    const view = window.__mapView;
    const map = window.__mapData;
    const types = ${JSON.stringify(TYPES)};
    const colours = ${JSON.stringify(COLOURS)};
    const perBiome = new Map();
    const mines = [];
    const flags = [];
    const objects = map.objects.map((o) => {
      if (o.kind !== "mine") return o;
      const t = map.cells[o.y * map.width + o.x].terrain;
      // Sea producers (the pearl bed) keep their own type.
      if (t === "water") return o;
      const k = perBiome.get(t) ?? 0;
      perBiome.set(t, k + 1);
      const [type, resource] = types[k % types.length];
      mines.push({ id: o.id, x: o.x, y: o.y, biome: t, type, k });
      if (k % 2 === 0)
        flags.push({ x: o.x, y: o.y, colour: colours[mines.length % 4], objectId: o.id });
      return { ...o, data: { ...o.data, type, resource } };
    });
    view.setObjects(objects);
    view.setFlags(flags);
    view.render();
    return mines;
  })()`);
}

async function centre(x, y, zoom) {
  await evaluate(
    `(() => { const v = window.__mapView; v.setZoom(${zoom}); v.centerOn(${x}, ${y - 0.5}); v.render(); })()`,
  );
  await sleep(250);
}

/** A crop round cell (x, y): native (zoom 1) and the same doubled. */
async function crops(name, x, y, w, h) {
  await centre(x, y, 1);
  const c = await evaluate(`window.__mapView.cellToScreen(${x}, ${y})`);
  const clip = {
    x: Math.round(c.x - w / 2 - 40),
    y: Math.round(c.y - h + 70),
    width: w,
    height: h,
  };
  await shot(`${name}-native`, { clip });
  await shot(`${name}-2x`, { clip: { ...clip, scale: 2 }, audit: false });
}

async function main() {
  await go(`?mute=1&view=map&named=${NAMED}&hud=0&path=0&motion=0`);
  await waitFor("window.__mapReady", "map");
  const mines = await setUp();
  const shown = new Set();
  for (const m of mines) {
    const key = `${m.biome}-${m.type}`;
    if (shown.has(key)) continue;
    shown.add(key);
    await crops(`mine-${key}`, m.x, m.y, 280, 220);
  }
  // A whole screen at the default zoom round the first mine of three lands.
  for (const biome of ["snow", "volcanic", "frosting"]) {
    const m = mines.find((n) => n.biome === biome);
    if (m === undefined) continue;
    await centre(m.x, m.y, 0.75);
    await shot(`screen-${biome}`);
  }
  console.log(`shown: ${[...shown].sort().join(", ")}`);
}

await run("mine-biomes", main);
