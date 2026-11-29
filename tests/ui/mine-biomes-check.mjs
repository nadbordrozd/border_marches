/* global Buffer, URL, WebSocket, console, fetch, process, setTimeout */
// Biome mine review shots (bead border_marches-bzc.200): the map debug page
// (?view=map) on the Tenfold Shore (all ten lands), its mines recast in turn
// as the gold mine, the ore pit and the essence spring, every other one
// flagged, and a crop of each biome's mines at native size (zoom 1) and at
// 2x. Not a simulation: no game is played.
//
//   npx vite --port 6312 --strictPort &
//   node tests/ui/mine-biomes-check.mjs [url] [out-dir]
//
// Headless system Chrome, muted (--mute-audio, ?mute=1).
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.argv[2] ?? "http://localhost:6312/";
const OUT = process.argv[3] ?? ".orchestration/review/bzc.200";
const CHROME =
  process.env.CHROME ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PORT = 9382;
const [W, H] = [1280, 800];
const NAMED = process.env.NAMED ?? "tenfold-shore";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), "bm-mines-"));
const chrome = spawn(
  CHROME,
  [
    "--headless=new",
    "--mute-audio",
    "--no-first-run",
    "--no-default-browser-check",
    "--hide-scrollbars",
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`,
    `--window-size=${W},${H}`,
    "about:blank",
  ],
  { stdio: "ignore" },
);

let ws;
let nextId = 1;
const pending = new Map();
const errors = [];

function send(method, params = {}) {
  const id = nextId++;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) =>
    pending.set(id, { resolve, reject, method }),
  );
}

async function evaluate(expression) {
  const r = await send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (r.exceptionDetails)
    throw new Error(
      `${expression.slice(0, 80)}: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`,
    );
  return r.result.value;
}

async function waitFor(expression, what, timeout = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await evaluate(`Boolean(${expression})`)) return;
    await sleep(100);
  }
  throw new Error(`timed out waiting for ${what}`);
}

async function shot(name, clip) {
  const r = await send("Page.captureScreenshot", {
    format: "png",
    ...(clip ? { clip } : {}),
  });
  const file = join(OUT, `${name}.png`);
  writeFileSync(file, Buffer.from(r.data, "base64"));
  console.log(`- ${file}`);
}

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
  await shot(`${name}-native`, { ...clip, scale: 1 });
  await shot(`${name}-2x`, { ...clip, scale: 2 });
}

async function main() {
  let target;
  for (let i = 0; i < 50 && !target; i++) {
    await sleep(200);
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
      target = list.find((t) => t.type === "page");
    } catch {
      // Chrome is still starting.
    }
  }
  if (!target) throw new Error("Chrome did not start");
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(`${p.method}: ${msg.error.message}`));
      else p.resolve(msg.result);
    }
    if (msg.method === "Runtime.exceptionThrown")
      errors.push(
        msg.params.exceptionDetails.exception?.description ??
          msg.params.exceptionDetails.text,
      );
  };
  await send("Runtime.enable");
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width: W,
    height: H,
    deviceScaleFactor: 1,
    mobile: false,
  });
  const url = new URL(BASE);
  url.search = `?mute=1&view=map&named=${NAMED}&hud=0&path=0&motion=0`;
  await send("Page.navigate", { url: url.href });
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

let code = 0;
try {
  await main();
} catch (err) {
  console.error(err);
  code = 1;
} finally {
  if (errors.length > 0) {
    console.error(`page errors:\n${errors.join("\n")}`);
    code = 1;
  }
  try {
    ws?.close();
  } catch {
    // already closed
  }
  chrome.kill();
  await sleep(300);
  rmSync(profile, { recursive: true, force: true });
}
process.exit(code);
