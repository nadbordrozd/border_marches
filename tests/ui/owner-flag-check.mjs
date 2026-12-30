/* global console, process */
// Owner flag review shots (bead border_marches-bzc.146): the map debug page
// (?view=map) with a hand-built ownership: its towns recast as every
// faction's camp and fort stage, owned by the four players (one left
// neutral), every mine and dwelling flagged in turn. One 1280 x 800 shot
// per town at zoom 0.75 and 1, crops of each town and of a few mines at
// native size (zoom 1) and at 2x. Not a simulation: no game is played.
//
//   node tests/ui/owner-flag-check.mjs [--url=] [--out=]
//
// Headless system Chrome, muted (--mute-audio, ?mute=1).
import { evaluate, go, run, shot, sleep, waitFor } from "./harness.mjs";

const SEED = process.env.SEED ?? "7";

const COLOURS = ["#d8402f", "#3a6fd8", "#3fa34a", "#9a4fc9"];
const STAGES = [
  ["humans", 2],
  ["undead", 0],
  ["goblins", 2],
  ["candy", 0],
  ["dwarves", 2],
  ["humans", 0],
  ["undead", 2],
  ["goblins", 0],
  ["candy", 2],
  ["dwarves", 0],
  ["lost-world", 3],
];

/**
 * Recasts the map's towns and flags every town (but the last), mine and
 * dwelling; returns the towns and mines with their labels.
 */
async function setUp() {
  return evaluate(`(() => {
    const view = window.__mapView;
    const map = window.__mapData;
    const stages = ${JSON.stringify(STAGES)};
    const colours = ${JSON.stringify(COLOURS)};
    let t = 0;
    const objects = map.objects.map((o) => {
      if (o.kind !== "town") return o;
      const [faction, fort] = stages[t % stages.length];
      t += 1;
      return { ...o, data: { ...o.data, faction, fort } };
    });
    view.setObjects(objects);
    const flags = [];
    const towns = [];
    const mines = [];
    // Towns: the first five owned by the players in turn, the rest
    // neutral; mines and dwellings: every fifth one neutral.
    let k = 0;
    let town = 0;
    for (const o of objects) {
      if (o.kind !== "town" && o.kind !== "mine" && o.kind !== "dwelling") continue;
      let owner = k % 5 === 4 ? null : k % 4;
      k += 1;
      if (o.kind === "town") {
        owner = town < 5 ? town % 4 : null;
        town += 1;
      }
      if (o.kind === "town") towns.push({ id: o.id, x: o.x, y: o.y, label: o.data.faction + "-" + o.data.fort, owner });
      if (o.kind !== "town") mines.push({ id: o.id, x: o.x, y: o.y, label: String(o.data.type ?? o.data.resource ?? o.kind), owner });
      if (owner === null) continue;
      flags.push({ x: o.x, y: o.y, colour: colours[owner], objectId: o.id });
    }
    view.setFlags(flags);
    view.render();
    return { towns, mines };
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
    x: Math.round(c.x - w / 2),
    y: Math.round(c.y - h + 70),
    width: w,
    height: h,
  };
  await shot(`${name}-native`, { clip });
  await shot(`${name}-2x`, { clip: { ...clip, scale: 2 }, audit: false });
}

async function main() {
  await go(
    `?mute=1&view=map&seed=${SEED}&size=M&players=4&hud=0&path=0&motion=0`,
  );
  await waitFor("window.__mapReady", "map");
  const { towns, mines } = await setUp();
  console.log(
    `towns: ${towns.map((t) => `${t.label}@${t.x},${t.y} owner ${t.owner}`).join("; ")}`,
  );
  for (const t of towns) {
    await centre(t.x, t.y, 0.75);
    await shot(`town-${t.label}-screen`);
    await crops(`town-${t.label}`, t.x, t.y, 300, 260);
  }
  const seen = new Set();
  for (const m of mines) {
    if (seen.has(m.label) || m.owner === null) continue;
    seen.add(m.label);
    await crops(`site-${m.label}`, m.x, m.y, 200, 180);
  }
  console.log(`sites: ${[...seen].join(", ")}`);
  // The wave: terrain motion on, four shots of the first town's flag one
  // wave frame apart (motion off, as above, holds frame 0).
  const first = towns[0];
  if (first !== undefined) {
    await evaluate("window.__mapView.setTerrainMotion(true)");
    await centre(first.x, first.y, 1);
    const c = await evaluate(
      `window.__mapView.cellToScreen(${first.x}, ${first.y})`,
    );
    // Round the flag of a 3x2 town's right turret (anchors are near
    // x 155-186, y 26-89 of its 240 x 184 canvas).
    const clip = {
      x: Math.round(c.x + 15),
      y: Math.round(c.y - 150),
      width: 90,
      height: 90,
      scale: 3,
    };
    for (let i = 0; i < 4; i += 1) {
      await shot(`wave-${i}`, { clip, audit: false });
      await sleep(200);
    }
    await evaluate("window.__mapView.setTerrainMotion(false)");
  }
}

await run("owner-flag", main);
