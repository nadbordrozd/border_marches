/* global Buffer, URL, WebSocket, clearTimeout, console, fetch, process, setTimeout */
// A town in its owner's colour, and the hero in its gate (bead
// border_marches-bzc.321.11), on day 1 of a small map as Red playing the
// Realm, and on the Grand Tour demo map. Not a simulation: no turn ends and
// no battle starts; creatures are recruited, the garrison taken, one walk.
//
//   node tests/ui/town-owner-check.mjs [--out=<dir>]
//                                      [--size=1440x900,1024x768t]
//
// Headless system Chrome, muted (--mute-audio, ?mute=1), its own Vite,
// profile and DevTools port. A size ending in "t" is a touch tablet. Checks:
// the crest in the Kingdom window, in the town and on the town's tile has
// the owner's colour and shows the faction's emblem; the first hero stands
// in the gate; recruits join the hero; Take all brings the garrison over, or
// says that the hero is full; the hero walks out of the gate on day 1.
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

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const flags = {};
for (const a of process.argv.slice(2)) {
  const m = /^--([a-z]+)=(.*)$/.exec(a);
  if (m) flags[m[1]] = m[2];
}
const OUT = resolve(
  flags.out ?? join(ROOT, ".orchestration/screens/town-owner"),
);
const SIZES = (flags.size ?? "1440x900,1024x768t").split(",").map((s) => {
  const m = /^(\d+)x(\d+)(t?)$/.exec(s);
  return [Number(m[1]), Number(m[2]), m[3] === "t"];
});
let [W, H] = SIZES[0];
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
  if (profile !== null)
    rmSync(profile, {
      recursive: true,
      force: true,
      maxRetries: 20,
      retryDelay: 100,
    });
}
const deadline = setTimeout(() => {
  console.log(JSON.stringify({ ok: false, timeout: true }));
  cleanup();
  process.exit(2);
}, 240000);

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
  profile = mkdtempSync(join(tmpdir(), "bm-town-owner-"));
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

async function resize(w, h, touch) {
  [W, H] = [w, h];
  await send("Emulation.setDeviceMetricsOverride", {
    width: w,
    height: h,
    deviceScaleFactor: 1,
    mobile: touch,
  });
  await send("Emulation.setTouchEmulationEnabled", {
    enabled: touch,
    maxTouchPoints: touch ? 5 : 1,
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

/** Red as player 0, the Realm, on a small map or on the Grand Tour. */
const save = (tour) => `(async () => {
  const g = await import('/src/core/game/index.ts');
  const { saveGame } = await import('/src/ui/save.ts');
  const { generateMap } = await import('/src/core/map/generate.ts');
  const { buildNamedMap } = await import('/src/core/map/named.ts');
  const s = ${tour}
    ? g.newGame(buildNamedMap('grand-tour'), 7)
    : g.newGame(generateMap(7, { size: 'S', players: 2 }), {
        seed: 7,
        players: [{ kind: 'human', faction: 'humans' }, { kind: 'ai', faction: 'undead' }],
      });
  saveGame(localStorage, s);
})()`;

async function load(tour) {
  await go("?mute=1");
  await waitFor("document.querySelector('.gm-menu')", "main menu");
  await evaluate(save(tour));
  await go("?mute=1");
  await waitFor("document.querySelector('.gm-menu')", "main menu again");
  await evaluate(
    "[...document.querySelectorAll('.gm-menu button')].find((n) => n.textContent.trim().startsWith('Continue')).click()",
  );
  await waitFor("window.__bmGame && !window.__bmGame.busy()", "the map");
  await sleep(2600); // the "Day 1" banner has gone
}

const key = async (k) => {
  await evaluate(
    `window.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true }))`,
  );
  await sleep(400);
};
const has = (sel) =>
  evaluate(`Boolean(document.querySelector(${JSON.stringify(sel)}))`);

/** A real tap or click in the middle of an element. */
async function press(sel, touch) {
  const at = await evaluate(`(() => {
    const n = document.querySelector(${JSON.stringify(sel)});
    if (!n || n.disabled) return null;
    const r = n.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  })()`);
  check(at !== null, `${sel} can be pressed`);
  if (at === null) return;
  if (touch) {
    await send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [at],
    });
    await send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  } else {
    const left = { ...at, button: "left", clickCount: 1 };
    await send("Input.dispatchMouseEvent", { type: "mousePressed", ...left });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", ...left });
  }
  await sleep(400);
}

/** The colours of the crests on screen, and whether each has its emblem. */
const crests = (root) =>
  evaluate(`[...document.querySelectorAll('${root} .gm-crest')].map((n) => ({
    colour: n.style.getPropertyValue('--crest'),
    emblem: (n.querySelector('img')?.naturalWidth ?? 0) > 0,
  }))`);
const RED = "#d8402f";
async function allRed(root, count, what) {
  const seen = await crests(root);
  check(
    seen.length === count && seen.every((c) => c.colour === RED && c.emblem),
    `${what}: ${count} red crests with an emblem, not ${JSON.stringify(seen)}`,
  );
}

/** Everything of the town's bar stands inside the window and its lead. */
async function barFits(what) {
  const bad = await evaluate(`(() => {
    const out = [];
    for (const n of document.querySelectorAll('.gm-town-bar *, .gm-town-header *')) {
      const r = n.getBoundingClientRect();
      if (r.width > 0 && (r.right > innerWidth + 1 || r.bottom > innerHeight + 1)) out.push(n.className);
    }
    const take = document.querySelector('.gm-town-take');
    if (take !== null) {
      const a = take.getBoundingClientRect();
      const b = take.closest('.gm-town-army-row').getBoundingClientRect();
      if (a.height < 40 || a.bottom > b.bottom + 1 || take.scrollWidth > take.clientWidth + 1) out.push('take: ' + JSON.stringify([a, b]));
    }
    return out;
  })()`);
  check(bad.length === 0, `${what} ${W}x${H} fits: ${bad.join("; ")}`);
}

const town = (id) =>
  evaluate(`(() => {
    const s = window.__bmGame.state();
    const t = s.towns['${id}'] ?? Object.values(s.towns).find((x) => x.owner === 0);
    const o = s.map.objects.find((x) => x.id === t.id);
    const h = s.heroes.find((x) => x.owner === 0);
    const sum = (a) => a.reduce((n, x) => n + (x?.count ?? 0), 0);
    return { inGate: h.x === o.x && h.y === o.y, garrison: sum(t.garrison), hero: sum(h.army), mp: h.mp, x: h.x, y: h.y };
  })()`);

async function dayOne(touch) {
  await load(false);
  await shot("map");
  const start = await town("");
  check(start.inGate, "the first hero stands in the gate");
  check(
    (await evaluate(
      "getComputedStyle(document.querySelector('.gm-town-item')).borderTopColor",
    )) === "rgb(216, 64, 47)",
    "the town's tile has a red band",
  );
  await key("k");
  await allRed(".kd-town-row", 1, "Kingdom");
  await shot("kingdom");
  await key("Escape");
  await key("e");
  await allRed(".gm-endturn-dialog", 1, "End turn");
  await shot("end-turn");
  await key("Escape");
  await key("t");
  await allRed(".gm-town-header", 1, "town");
  await barFits("town");
  await shot("town");
  // What is bought joins the hero; the militia follows at one press.
  await press('[data-action="recruit"]', touch);
  await press(".gm-recruit-all", touch);
  await key("Escape");
  const bought = await town("");
  check(
    bought.hero > start.hero && bought.garrison === start.garrison,
    `recruits join the hero: ${JSON.stringify([start, bought])}`,
  );
  await press(".gm-town-take", touch);
  const taken = await town("");
  check(
    taken.garrison === 0 && taken.hero === bought.hero + bought.garrison,
    `Take all empties the garrison: ${JSON.stringify([bought, taken])}`,
  );
  check(!(await has(".gm-town-take")), "nothing is left to take");
  await sleep(2500);
  await shot("town-taken");
  // A full hero: equal creatures merge, the others stay, and a line says so.
  await key("Escape");
  await evaluate(`(() => {
    const g = window.__bmGame;
    const s = g.state();
    const t = Object.values(s.towns).find((x) => x.owner === 0);
    const stack = (creature, count) => ({ creature, count });
    s.heroes.find((x) => x.owner === 0).army = ['squire', 'longbowman', 'man-at-arms', 'friar', 'goblin', 'skeleton', 'tinker'].map((c) => stack(c, 9));
    t.garrison = [stack('squire', 14), stack('knight', 2), stack('caveman', 5), null, null, null, null];
    g.openTown(t.id);
  })()`);
  await sleep(400);
  await barFits("full");
  await press(".gm-town-take", touch);
  const full = await town("");
  check(
    full.hero === 77 && full.garrison === 7,
    `only the squires fit: ${JSON.stringify(full)}`,
  );
  const said = await evaluate(
    "[...document.querySelectorAll('.gm-toast')].map((n) => n.textContent).join('|')",
  );
  check(said.includes("No free slot: 2 stacks stay."), `it says so: ${said}`);
  await shot("town-full");
  await key("Escape");
  // Out of the gate, on the first day.
  const path = await evaluate(`(async () => {
    const { findPath } = await import('/src/core/game/index.ts');
    const s = window.__bmGame.state();
    const h = s.heroes.find((x) => x.owner === 0);
    for (const [dx, dy] of [[0, 2], [0, 1], [-1, 1], [1, 1]]) {
      const p = findPath(s, h.id, h.x + dx, h.y + dy);
      if (p !== null && p.steps.every((q) => q.day === 0 && !q.attack)) return { x: h.x + dx, y: h.y + dy };
    }
    return null;
  })()`);
  check(path !== null, "a way out of the gate");
  if (path === null) return;
  await evaluate(`window.__bmGame.click(${path.x}, ${path.y})`);
  await sleep(300);
  await evaluate(`window.__bmGame.click(${path.x}, ${path.y})`);
  await sleep(300);
  await waitFor("!window.__bmGame.busy()", "the walk");
  const out = await town("");
  check(
    out.x === path.x && out.y === path.y && out.mp < full.mp,
    `the hero walked out: ${JSON.stringify([path, out])}`,
  );
  await key("t");
  check(
    (await has(".gm-town-army-none")) && !(await has(".gm-town-take")),
    "with no hero in the gate, no Take all",
  );
  await shot("town-left");
  await key("Escape");
}

async function grandTour() {
  await load(true);
  await key("k");
  await allRed(".kd-town-row", 6, "Kingdom of the Grand Tour");
  await evaluate(
    "document.querySelector('.kd-town-row')?.scrollIntoView({ block: 'start' })",
  );
  await shot("tour-kingdom");
  await key("Escape");
  await evaluate("window.__bmGame.openTown('town-4')");
  await sleep(400);
  await allRed(".gm-town-header", 1, "a town of the Grand Tour");
  check(await has(".gm-town-take"), "its hero can take the garrison");
  await shot("tour-town");
  await key("Escape");
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  BASE = await startServer();
  await startChrome();
  for (const size of SIZES) {
    await resize(...size);
    await dayOne(size[2]);
    await grandTour();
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
