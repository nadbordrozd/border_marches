/* global Buffer, URL, WebSocket, clearTimeout, console, fetch, process, setTimeout */
// The town screen in its real states (bead border_marches-bzc.275), on
// hand-built saves. Not a simulation: no turn ends and no battles; one
// building is built, one creature recruited and one ship bought.
//
//   node tests/ui/town-check.mjs [--out=<dir>] [--size=1280x800,1440x900]
//                                [--only=start,build]   (shots by prefix)
//                                [--part=life]   (the moving parts alone)
//                                [--part=towns]  (the painted towns alone)
//
// Headless system Chrome, muted (--mute-audio, ?mute=1), its own Vite,
// profile and DevTools port. At every size, of every state: nothing
// scrolls or leaves the window, no text is under 13 px, no words are cut
// (names that may be, end in an ellipsis: the hero's and the town's).
// Shots (file <name>-<W>x<H>.png): start (day 1), start-build,
// start-recruit, start-site (a building site pointed at) and
// start-site-card, poor and poor-build (short of resources), today and
// today-build (built today), tavern, market, guild, full (every building, both armies full, a
// long name), full-build, full-recruit, picked (a stack picked up),
// hold (a town of no faction), faction-<id> and faction-<id>-build,
// coastal, coastal-build, bought (the dock taken), landlocked-build; and
// of each painted town, inland and on the coast, with and without a hero,
// town-<id>-{start,full}[-coast][-hero]: no building, sign or count is cut
// at the picture's edges. A full one shows its Magic Guild at the highest
// level painted, also where the rules stop lower (bead bzc.305).
// The moving parts of every painted town (bead bzc.283): they run, cost less
// than 2 ms of script a frame, and stand still under a dialog, in a hidden
// tab, with either setting off and after the town is left. With --part=life,
// also 8 frames of each half a second apart (life-<id>.png, a strip of the
// places in LIFE_CROPS) and the whole town (life-<id>-full).
// Prints one JSON line; exits non-zero on a page error or a failed check.
import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  blank,
  composite,
  decodePng,
  encodePng,
} from "../../tools/art/lib/png.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const flags = {};
for (const a of process.argv.slice(2)) {
  const m = /^--([a-z]+)=(.*)$/.exec(a);
  if (m) flags[m[1]] = m[2];
}
const OUT = resolve(flags.out ?? join(ROOT, ".orchestration/screens/town"));
const SIZES = (flags.size ?? "1280x800,1440x900,1920x1080")
  .split(",")
  .map((s) => s.split("x").map(Number));
let [W, H] = SIZES[0];
const ONLY = flags.only === undefined ? null : flags.only.split(",");
const CHROME =
  process.env.CHROME ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let server = null;
let chrome = null;
let profile = null;
let ws = null;
let nextId = 1;
const pending = new Map();
const errors = [];
const shots = [];
const failures = [];

function cleanup() {
  try {
    ws?.close();
  } catch {
    // closed
  }
  chrome?.kill("SIGKILL");
  server?.kill("SIGTERM");
  if (profile !== null) rmSync(profile, { recursive: true, force: true });
}
const deadline = setTimeout(() => {
  console.log(JSON.stringify({ ok: false, timeout: true }));
  cleanup();
  process.exit(2);
}, 540000);

function freePort() {
  return new Promise((ok, no) => {
    const s = createServer();
    s.on("error", no);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });
}

async function startServer() {
  const port = await freePort();
  const vite = join(ROOT, "node_modules", "vite", "bin", "vite.js");
  if (!existsSync(vite)) throw new Error(`no ${vite}: run npm ci first`);
  server = spawn(
    process.execPath,
    [vite, "--port", String(port), "--strictPort", "--host", "127.0.0.1"],
    { cwd: ROOT, stdio: "ignore" },
  );
  const url = `http://127.0.0.1:${port}/`;
  for (let i = 0; i < 300; i++) {
    try {
      if ((await fetch(url)).ok) return url;
    } catch {
      // not yet
    }
    await sleep(200);
  }
  throw new Error("Vite did not start");
}

async function startChrome() {
  profile = mkdtempSync(join(tmpdir(), "bm-town-"));
  chrome = spawn(
    CHROME,
    [
      "--headless=new",
      "--mute-audio",
      "--no-first-run",
      "--no-default-browser-check",
      "--hide-scrollbars",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      `--window-size=${W},${H}`,
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  const portFile = join(profile, "DevToolsActivePort");
  let target;
  for (let i = 0; i < 100 && !target; i++) {
    await sleep(200);
    try {
      const port = Number(readFileSync(portFile, "utf8").split("\n")[0]);
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      target = list.find((t) => t.type === "page");
    } catch {
      // starting
    }
  }
  if (!target) throw new Error("Chrome did not start");
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok, no) => {
    ws.onopen = ok;
    ws.onerror = no;
  });
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message));
      else p.resolve(msg.result);
    }
    if (msg.method === "Runtime.exceptionThrown") {
      errors.push(
        msg.params.exceptionDetails.exception?.description ??
          msg.params.exceptionDetails.text,
      );
    }
  };
  await send("Runtime.enable");
  await send("Page.enable");
}

async function resize(w, h) {
  [W, H] = [w, h];
  await send("Emulation.setDeviceMetricsOverride", {
    width: w,
    height: h,
    deviceScaleFactor: 1,
    mobile: false,
  });
}

function send(method, params = {}) {
  const id = nextId++;
  return new Promise((ok, no) => {
    const timer = setTimeout(() => no(new Error(`${method}: timeout`)), 30000);
    pending.set(id, {
      resolve: (v) => {
        clearTimeout(timer);
        ok(v);
      },
      reject: (e) => {
        clearTimeout(timer);
        no(e);
      },
    });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const r = await send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (r.exceptionDetails) {
    throw new Error(
      `${expression.slice(0, 60)}: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`,
    );
  }
  return r.result.value;
}

async function waitFor(expression, what, timeout = 20000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await evaluate(`Boolean(${expression})`)) return;
    await sleep(100);
  }
  throw new Error(`timed out waiting for ${what}`);
}
async function shot(name) {
  if (ONLY !== null && !ONLY.some((o) => name.startsWith(o))) return;
  await sleep(350);
  const r = await send("Page.captureScreenshot", { format: "png" });
  const file = join(OUT, `${name}-${W}x${H}.png`);
  writeFileSync(file, Buffer.from(r.data, "base64"));
  shots.push(file);
  console.log(`- ${file}`);
}

const check = (ok, what) => {
  if (!ok) {
    failures.push(what);
    console.log(`- FAIL ${what}`);
  }
};

async function go(search) {
  const url = new URL(BASE);
  url.search = search;
  await send("Page.navigate", { url: url.href });
  await sleep(300);
}

let BASE = "";

const FACTIONS = [
  "humans",
  "undead",
  "goblins",
  "candy",
  "dwarves",
  "lost-world",
];

/**
 * A hand-built save: the human's towns, one of each faction and one of
 * none; with `naval`, a sea to the east with a town of each faction on it
 * and one more ("inland") away from it. Built in the page from the game's
 * own modules.
 */
const save = (naval) => `(async () => {
  const g = await import('/src/core/game/index.ts');
  const save = await import('/src/ui/save.ts');
  const naval = ${naval};
  const W = 36, H = naval ? 46 : 18;
  const cells = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const sea = naval && x >= 27 && x <= 33;
    cells.push(sea
      ? { terrain: 'water', obstacle: 'none', road: false }
      : { terrain: 'grass', obstacle: (x === 0 || x === W - 1 || y === 0 || y === H - 1) ? 'mountain' : 'none', road: false });
  }
  const obj = (id, kind, x, y, data, w = 1, h = 1, blocked = []) =>
    ({ id, kind, x, y, footprint: { w, h }, blocked, data });
  const town = (id, faction, x, y, owner) => obj(id, 'town', x, y, { faction, ...(owner === undefined ? {} : { owner }) }, 3, 2,
    [[x - 1, y - 1], [x, y - 1], [x + 1, y - 1], [x - 1, y], [x + 1, y]]);
  const map = {
    width: W, height: H, seed: 275, ...(naval ? { naval: true } : {}), cells,
    objects: [
      town('humans', 'humans', 24, 9, 0),
      ...(naval
        ? [
            town('undead', 'undead', 24, 18), town('goblins', 'goblins', 24, 24),
            town('candy', 'candy', 24, 30), town('dwarves', 'dwarves', 24, 36),
            town('lost-world', 'lost-world', 24, 42), town('inland', 'goblins', 9, 4),
          ]
        : [
            town('undead', 'undead', 4, 4), town('goblins', 'goblins', 9, 4),
            town('candy', 'candy', 14, 4), town('dwarves', 'dwarves', 4, 12),
            town('lost-world', 'lost-world', 9, 12), town('hold', 'neutral', 14, 12),
          ]),
      obj('hero-start-0', 'hero-start', 24, 13, { player: 0 }),
    ],
  };
  const s = g.newGame(map, { players: [{ kind: 'human', faction: 'humans' }] });
  s.players[0].explored = s.players[0].explored.map(() => true);
  for (const t of Object.values(s.towns)) t.owner = 0;
  save.saveGame(localStorage, s);
  return { docks: Object.keys(s.towns).filter((id) => g.townDock(s.map, id) !== null) };
})()`;

/** Loads a save into the game. */
async function load(naval) {
  await go("?mute=1");
  await waitFor("document.querySelector('.gm-menu')", "main menu");
  const made = await evaluate(save(naval));
  await go("?mute=1");
  await waitFor("document.querySelector('.gm-menu')", "main menu again");
  await evaluate(
    "[...document.querySelectorAll('.gm-menu button')].find((n) => n.textContent.trim().startsWith('Continue')).click()",
  );
  await waitFor("window.__bmGame && !window.__bmGame.busy()", "the map");
  // The state as it starts, put back before each step.
  await evaluate("window.__start = structuredClone(window.__bmGame.state())");
  return made;
}

const KEYS = `(k) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }))`;
const key = async (k) => {
  await evaluate(`(${KEYS})(${JSON.stringify(k)})`);
  await sleep(250);
};
const has = (sel) =>
  evaluate(`Boolean(document.querySelector(${JSON.stringify(sel)}))`);
const text = (sel) =>
  evaluate(
    `document.querySelector(${JSON.stringify(sel)})?.innerText.replace(/\\s+/g, ' ').trim() ?? null`,
  );
const click = async (sel) => {
  const ok = await evaluate(`(() => {
    const n = document.querySelector(${JSON.stringify(sel)});
    if (!n || n.disabled) return false;
    n.click();
    return true;
  })()`);
  check(ok, `${sel} can be clicked`);
  await sleep(300);
};

/** Opens a town after `patch` (a body over s, t: the town, p, h: the hero). */
async function open(id, patch = "", rest = 350) {
  if (await has(".gm-town")) await closeTown();
  await evaluate(`(async () => {
    const s = window.__bmGame.state();
    Object.assign(s, structuredClone(window.__start));
    const t = s.towns[${JSON.stringify(id)}];
    const p = s.players[0];
    const h = s.heroes[0];
    const data = await import('/src/data/factions.ts');
    const tree = data.townTree(t.faction);
    const o = s.map.objects.find((x) => x.id === t.id);
    const visit = () => { h.x = o.x; h.y = o.y; };
    const stack = (creature, count) => ({ creature, count });
    const all = (ids) => {
      t.buildings = ids;
      for (const b of ids) {
        const c = tree.buildings[b].dwelling;
        if (c) t.dwellings[c] = { available: 7, remainder: 0 };
      }
    };
    ${patch}
    window.__bmGame.openTown(${JSON.stringify(id)});
  })()`);
  await waitFor("document.querySelector('.gm-town')", `town ${id}`);
  await sleep(rest);
}
async function closeTown() {
  for (let i = 0; i < 4 && (await has(".gm-town")); i++) await key("Escape");
  await waitFor("!document.querySelector('.gm-town')", "town closed");
}

/** Everything in the window, unscrolled, uncut, 13 px or larger. */
async function fits(name) {
  const bad = await evaluate(`(() => {
    const out = [];
    const tops = [...document.querySelectorAll('.gm-backdrop:not(.gm-closing)')];
    const root = tops.at(-1) ?? document.querySelector('.gm-town');
    const label = (n) => (n.className || n.tagName).toString().split(' ').slice(0, 2).join('.') + ' "' + n.textContent.trim().slice(0, 24) + '"';
    const inPicture = (n) => n.closest('.gm-town-scene') !== null;
    for (const n of root.querySelectorAll('*')) {
      if (inPicture(n) || n.closest('.gm-toasts')) continue;
      const r = n.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const css = getComputedStyle(n);
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) {
        if (!n.closest('.hs-army-slot')) out.push('outside: ' + label(n));
      }
      if (/auto|scroll/.test(css.overflowY) && n.scrollHeight > n.clientHeight + 1) out.push('scrolls: ' + label(n));
      const words = [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim() !== '');
      if (!words) continue;
      if (parseFloat(css.fontSize) < 13 && !n.classList.contains('gm-kbd')) out.push(css.fontSize + ': ' + label(n));
      if (css.webkitLineClamp !== 'none') out.push('clamped: ' + label(n));
      if (n.scrollWidth > n.clientWidth + 1 && css.display !== 'inline' && css.overflowX === 'hidden') out.push('cut: ' + label(n));
    }
    return [...new Set(out)].slice(0, 12);
  })()`);
  const names = bad.filter((b) => !/^cut: gm-town-(army-caption|name)/.test(b));
  check(names.length === 0, `${name} ${W}x${H}: ${names.join("; ")}`);
}
/**
 * The painted town's stage: about 2.2 to 2.4 times as wide as high, no
 * building, sign or count cut at its edges (a piece's canvas has a rim of
 * 2 panorama pixels round the sprite).
 */
async function staged(name) {
  const stage = await evaluate(`(() => {
    const view = document.querySelector('.gm-pano');
    if (!view) return null;
    const box = view.getBoundingClientRect();
    const rim = (2 * view.querySelector('.gm-pano-world').getBoundingClientRect().height) / 336;
    const cut = [...view.querySelectorAll('.gm-pano-piece, .gm-pano-sign, .gm-pano-badge')].filter((n) => {
      const r = n.getBoundingClientRect();
      const by = n.classList.contains('gm-pano-badge') ? 0 : rim;
      return r.width > 0 && (r.left < box.left - by || r.right > box.right + by || r.top < box.top - by || r.bottom > box.bottom + by);
    }).map((n) => n.dataset.building ?? n.dataset.plot);
    return { shape: box.width / box.height, cut };
  })()`);
  if (stage === null) return;
  check(
    stage.shape > 2.15 && stage.shape < 2.45 && stage.cut.length === 0,
    `${name} ${W}x${H}: stage ${stage.shape.toFixed(2)}, cut: ${stage.cut.join(", ")}`,
  );
}

/** Every painted town as it starts and full, with a hero and without. */
async function paintedTowns(coast) {
  for (const f of FACTIONS)
    for (const state of ["start", "full"])
      for (const hero of [false, true]) {
        await open(
          f,
          `p.resources = { gold: 60000, wood: 90, ore: 90, essence: 90 };
          ${
            state === "full"
              ? `all(tree.order.filter((b) => ${coast} || !tree.buildings[b].harbour));
          for (let n = 1; n <= 5; n++) if (!t.buildings.includes('magic-guild-' + n)) t.buildings.push('magic-guild-' + n);`
              : ""
          }
          ${hero ? "visit(); h.army = Array.from({ length: 7 }, () => stack(s.heroes[0].army[0].creature, 12));" : ""}`,
          120,
        );
        const name = `town-${f}-${state}${coast ? "-coast" : ""}${hero ? "-hero" : ""}`;
        await staged(name);
        await shot(name);
      }
  await closeTown();
}
const see = async (name) => {
  await fits(name);
  await staged(name);
  await shot(name);
};

/**
 * The panorama's live parts, by the mouse: a site shows its building on
 * hover and opens Build on its card; a dwelling opens Recruit.
 */
async function panoramaClicks() {
  const middle = (sel) =>
    evaluate(`(() => {
      const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    })()`);
  const mouse = (type, at, more = {}) =>
    send("Input.dispatchMouseEvent", { type, ...at, ...more });
  const press = async (at) => {
    const left = { button: "left", clickCount: 1 };
    await mouse("mouseMoved", at);
    await mouse("mousePressed", at, left);
    await mouse("mouseReleased", at, left);
    await sleep(400);
  };
  check(
    (await text('.gm-pano-badge[data-building="squires-hall"]')) === "14",
    "the Squires' Hall carries its count",
  );
  const site = await middle('.gm-pano-sign[data-plot="fort-1"]');
  await mouse("mouseMoved", site);
  await sleep(200);
  check(
    /^Palisade/.test((await text(".gm-pano-plate")) ?? ""),
    `the site is named: ${await text(".gm-pano-plate")}`,
  );
  await shot("start-site");
  await sleep(500);
  await shot("start-site-card");
  await press(site);
  check(
    (await text(".gm-build-title")) === "Palisade",
    "the site opens Build on its card",
  );
  await key("Escape");
  await press(await middle('.gm-pano-piece[data-building="squires-hall"]'));
  check(
    (await text(".gm-recruit-focus .gm-recruit-name")) === "Squires",
    "the Squires' Hall opens Recruit at the Squires",
  );
  await key("Escape");
  await mouse("mouseMoved", { x: 5, y: 5 });
  await sleep(200);
}

/** Where each town moves, in land pixels: the strip's crop. */
const LIFE_CROPS = {
  humans: [570, 262, 214, 90],
  undead: [70, 118, 210, 118],
  goblins: [0, 180, 400, 160],
  candy: [0, 170, 420, 180],
  dwarves: [40, 40, 240, 290],
  "lost-world": [290, 0, 220, 330],
};

/** The moving parts: running, cheap, and still when they should be. */
async function movingTowns() {
  const stats = () =>
    evaluate(
      "import('/src/ui/town-life.ts').then((m) => ({ ...m.lifeStats }))",
    );
  /** Frames drawn in a while, and the script time of one. */
  const count = async (ms) => {
    const a = await stats();
    await sleep(ms);
    const b = await stats();
    const frames = b.frames - a.frames;
    return { frames, ms: frames === 0 ? 0 : (b.totalMs - a.totalMs) / frames };
  };
  const still = async (what) => {
    await sleep(200);
    const { frames } = await count(700);
    check(frames === 0, `${what} ${W}x${H}: ${frames} frames drawn`);
  };
  const setting = (call) =>
    evaluate(`import('/src/ui/motion.ts').then((m) => { m.${call}; })`);
  /** Land pixels of the living canvases that are not blank. */
  const drawn = () =>
    evaluate(`[...document.querySelectorAll('.gm-pano-life')].filter((c) => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 0) return true;
      return false;
    }).length`);
  const everything =
    "p.resources = { gold: 60000, wood: 90, ore: 90, essence: 90 }; all(tree.order);";
  const costs = {};
  for (const f of FACTIONS) {
    await open(f, everything, 700);
    const { frames, ms } = await count(2000);
    costs[f] = Number(ms.toFixed(2));
    check(
      frames >= 6 && frames <= 16 && ms < 2,
      `${f} ${W}x${H}: ${frames} frames in 2 s, ${ms.toFixed(2)} ms each`,
    );
    if (flags.part === "life") await strip(f);
  }
  console.log(`- life ${W}x${H}, ms a frame: ${JSON.stringify(costs)}`);
  await key("b");
  await still("under the Build dialog");
  await key("b");
  check((await count(700)).frames > 0, "it goes on when the dialog closes");
  await key("r");
  await still("under the Recruit dialog");
  check((await drawn()) > 0, "the last frame stays under a dialog");
  await key("Escape");
  const hide = (hidden) =>
    evaluate(`(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => ${hidden} });
      document.dispatchEvent(new Event('visibilitychange'));
    })()`);
  await hide(true);
  await still("in a hidden tab");
  await hide(false);
  check((await count(700)).frames > 0, "it goes on when the tab is back");
  for (const [off, on] of [
    ["setMotionPref('reduced')", "setMotionPref('auto')"],
    ["setTerrainMotionPref(false)", "setTerrainMotionPref(true)"],
  ]) {
    await setting(off);
    await still(off);
    check((await drawn()) === 0, `${off}: the painting alone is left`);
    await setting(on);
    check((await count(700)).frames > 0, `it goes on after ${on}`);
  }
  await send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  await still("with the system's reduced motion");
  await send("Emulation.setEmulatedMedia", { features: [] });
  await closeTown();
  await still("after the town is left");
}

/** Eight frames of a town's moving places, and the whole town. */
async function strip(f) {
  const [x, y, w, h] = LIFE_CROPS[f];
  const clip = await evaluate(`(() => {
    const r = document.querySelector('.gm-pano-world').getBoundingClientRect();
    const px = parseFloat(document.querySelector('.gm-pano-world').style.getPropertyValue('--gm-land-px'));
    return { x: Math.max(r.x + ${x} * px, 0), y: Math.max(r.y + ${y} * px, 0), width: ${w} * px, height: ${h} * px, scale: 1 };
  })()`);
  const frames = [];
  for (let i = 0; i < 8; i++) {
    const r = await send("Page.captureScreenshot", { format: "png", clip });
    frames.push(decodePng(Buffer.from(r.data, "base64")));
    await sleep(430);
  }
  const { width, height } = frames[0];
  const sheet = blank(4 * width + 12, 2 * height + 4, [255, 255, 255, 255]);
  frames.forEach((frame, i) =>
    composite(sheet, frame, (i % 4) * (width + 4), (i >> 2) * (height + 4)),
  );
  const file = join(OUT, `life-${f}-${W}x${H}.png`);
  writeFileSync(file, encodePng(sheet));
  shots.push(file);
  console.log(`- ${file}`);
  await shot(`life-${f}-full`);
}

async function dryTowns() {
  // Day 1: what a new player sees.
  await sleep(2500); // the map's own "Day 1" toast has gone
  await open("humans");
  check(
    (await text('[data-action="build"] .gm-town-act-line')) ===
      "Pick a building",
    `Build says ${await text('[data-action="build"] .gm-town-act-line')}`,
  );
  check(await has(".gm-town-army-none"), "one line stands for the hero row");
  check(
    (await evaluate(
      "document.querySelectorAll('.gm-town-army-row').length",
    )) === 1,
    "one army row with no hero",
  );
  await see("start");
  await panoramaClicks();
  await key("b");
  check(await has(".gm-build-dialog"), "B opens Build");
  await see("start-build");
  check(!(await has(".gm-tip-on")), "no card over the grid as Build opens");
  await evaluate(
    "document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))",
  );
  check(
    (await text(".gm-build-title")) === "Palisade",
    `the right arrow chose ${await text(".gm-build-title")}`,
  );
  await key("b");
  check(
    !(await has(".gm-backdrop:not(.gm-closing)")) && (await has(".gm-town")),
    "B closes Build, the town stays",
  );
  await key("r");
  check(await has(".gm-recruit-dialog"), "R opens Recruit");
  await see("start-recruit");
  // A dwelling not built leads to its card in Build.
  await click(".gm-recruit-missing button:last-child");
  check(
    (await text(".gm-build-title")) === "Slayers' Lodge",
    `the line led to ${await text(".gm-build-title")}`,
  );
  await key("Escape");
  check(await has(".gm-town"), "Escape closes the dialog first");

  await open(
    "humans",
    "p.resources = { gold: 700, wood: 3, ore: 2, essence: 0 };",
  );
  await see("poor");
  await key("b");
  await see("poor-build");
  await key("b");

  // Build and recruit through the dialogs.
  await open(
    "humans",
    "p.resources = { gold: 9000, wood: 30, ore: 20, essence: 0 }; visit();",
  );
  await key("b");
  await click('.gm-build-main[data-building="fort-1"]');
  await key("Enter");
  check(
    await evaluate(
      "window.__bmGame.state().towns.humans.buildings.includes('fort-1')",
    ),
    "Enter builds the chosen building",
  );
  check(!(await has(".gm-build-dialog")), "building closes the dialog");
  await sleep(900);
  await see("today");
  await key("b");
  await see("today-build");
  await key("b");
  await key("r");
  await click(".gm-recruit-act");
  check(
    await evaluate(
      "window.__bmGame.state().towns.humans.dwellings.squire.available === 0",
    ),
    "Recruit takes all the squires",
  );
  await sleep(2300);
  await see("today-recruited");
  await key("Escape");
  await see("today-done");
  // The Tavern says once why nobody can be hired: the gate is taken.
  await click('[data-action="tavern"]');
  await see("tavern");
  await key("Escape");

  // Everything built, both armies full.
  const full = `
    p.resources = { gold: 123456, wood: 240, ore: 199, essence: 180 };
    all([...tree.order].filter((b) => !tree.buildings[b].harbour));
    const seven = ['squire', 'longbowman', 'man-at-arms', 'friar', 'knight', 'dragonslayer', 'squire'];
    t.garrison = seven.map((c, i) => stack(c, [1240, 310, 96, 44, 12, 3, 88][i]));
    h.army = seven.map((c, i) => stack(c, [24, 1310, 6, 4, 2, 30, 8][i]));
    h.name = 'Abbess Wilhelmina of the Upper Marches';
    visit();`;
  await open("humans", full);
  await see("full");
  await click('.gm-town-army-row[data-army="hero"] [data-slot="3"]');
  await see("picked");
  await click('.gm-town-army-row[data-army="garrison"] [data-slot="2"]');
  check(
    await evaluate(
      "window.__bmGame.state().towns.humans.garrison[2].creature === 'friar'",
    ),
    "a click on the other row swaps the stacks",
  );
  await key("b");
  await see("full-build");
  await key("b");
  await key("r");
  await see("full-recruit");
  await key("Escape");
  await click('[data-action="market"]');
  await see("market");
  await key("Escape");
  await click('[data-action="guild"]');
  await see("guild");
  await key("Escape");
  await open(
    "humans",
    `${full}
    s.players[0].resources = { gold: 5200, wood: 4, ore: 4, essence: 1 };
    t.buildings = t.buildings.filter((b) => !['stables', 'tiltyard', 'slayers-lodge', 'round-table'].includes(b));
    t.garrison = [stack('squire', 20), ...Array(6).fill(null)];
    h.army = [stack('squire', 8), stack('longbowman', 3), ...Array(5).fill(null)];`,
  );
  await see("mid");
  await key("b");
  await see("mid-build");
  await key("b");
  await key("r");
  await see("mid-recruit");
  await key("Escape");

  await open("hold");
  await see("hold");
  for (const f of ["undead", "goblins", "candy", "dwarves", "lost-world"]) {
    await open(
      f,
      "p.resources = { gold: 6000, wood: 9, ore: 12, essence: 2 }; all(tree.order.filter((b) => !tree.buildings[b].harbour).slice(0, 14));",
    );
    await see(`faction-${f}`);
    await key("b");
    await see(`faction-${f}-build`);
    await key("b");
  }
  await closeTown();
}

async function navalTowns() {
  await sleep(2500); // the map's own "Day 1" toast has gone
  await open(
    "humans",
    "p.resources = { gold: 20000, wood: 40, ore: 40, essence: 10 }; t.buildings.push('shipyard');",
  );
  await see("coastal");
  await key("b");
  await see("coastal-build");
  await key("b");
  await click('[data-action="ship"]');
  const ship = await evaluate(`(() => {
    const s = window.__bmGame.state();
    const b = document.querySelector('[data-action="ship"]');
    return { ships: s.ships.length, disabled: b.disabled, line: b.querySelector('.gm-town-act-line').textContent };
  })()`);
  check(
    ship.ships === 1 && ship.disabled && ship.line === "Dock taken",
    `a ship bought: ${JSON.stringify(ship)}`,
  );
  await see("bought");
  await open("inland");
  check(!(await has('[data-action="ship"]')), "no ship in a landlocked town");
  await key("b");
  await click('.gm-build-main[data-building="shipyard"]');
  await see("landlocked-build");
  await key("b");
  await closeTown();
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  BASE = await startServer();
  await startChrome();
  await resize(...SIZES[0]);
  if (flags.part === "life") {
    // On the coast: every building, the harbour too.
    await load(true);
    for (const size of SIZES) {
      await resize(...size);
      await movingTowns();
    }
    return;
  }
  await load(false);
  for (const size of SIZES) {
    await resize(...size);
    if (flags.part !== "towns") await dryTowns();
    await paintedTowns(false);
  }
  const made = await load(true);
  check(
    FACTIONS.every((f) => made.docks.includes(f)) &&
      !made.docks.includes("inland"),
    `towns with a dock: ${made.docks.join(", ")}`,
  );
  for (const size of SIZES) {
    await resize(...size);
    if (flags.part !== "towns") await navalTowns();
    await paintedTowns(true);
    if (flags.part !== "towns") await movingTowns();
  }
}

try {
  await main();
} catch (error) {
  failures.push(String(error));
}
clearTimeout(deadline);
cleanup();
const ok = failures.length === 0 && errors.length === 0;
console.log(JSON.stringify({ ok, shots: shots.length, failures, errors }));
process.exit(ok ? 0 : 1);
