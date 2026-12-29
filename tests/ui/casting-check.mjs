/* global AbortController, Buffer, URL, WebSocket, console, fetch, process, setTimeout */
// Casting walkthrough (bead border_marches-bzc.234): every kind of cast
// played as a player would, with the mouse at 1280x800 and by touch at
// 1024x768, counting each click, tap and key from "I want to cast" to "it
// happened", with a screenshot after each. Not a simulation: hand-built
// battles from the debug route (one cast each) and one new game whose
// hero is handed two adventure pages.
//
//   node tests/ui/casting-check.mjs [--out=<dir>] [--size=1280x800,1024x768t]
//                                   [--only=damage,area,...]
//                                   [--faction=humans|shared]
//
// Flows: damage (Jolt on an enemy), area (Broadside), ally (a buff on one
// of yours), all (Orchard Day: no aiming), two (Scapegoat: two stacks),
// wind (a condition, then +2 or -2), creature (a Shaman's War Paint from
// the action bar), item (A Pinch of Sand: one of your stacks),
// map-all (Dowse on the map), map-aim (Ask the Dead on a map cell). A flow
// whose spell cannot be cast in its battle is skipped with a note.
// With --faction, instead one flow per spell of that faction's own book
// (MAGIC_V3.md), named by its id: a wounded army with one stack fallen;
// and "guild", that faction's Magic Guild with all five levels built and a
// level 1 hero who has just walked in (every spell's state, a spell that
// needs a higher hero level pointed at, the hero's spellbook).
// --faction=shared is the same battle with every shared spell (one flow each).
// map-seal and map-box: Read the Seal on an enemy hero and on a Sealed Box.
// Whatever confirmation the UI asks for (a Cast or Use button, a second
// tap) is taken and counted.
//
// Headless system Chrome, muted (--mute-audio, ?mute=1), its own profile
// and Vite server. Prints a table of the counts and one JSON summary line;
// exits non-zero on a page error or a cast that did not happen.
//
// Every wait has a limit, counted in time the computer is awake
// (awake-timer.mjs): the stalls of bead border_marches-bzc.311 were a
// sleeping Mac. A wait that runs out names the flow, its last step and the
// page, and says whether the page still answers; the next flow gets a new
// browser. A reload in the middle of a flow (a source file was edited while
// the check ran) fails that flow by name.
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
import { awakeTimeout } from "./awake-timer.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const flags = {};
for (const a of process.argv.slice(2)) {
  const m = /^--([a-z]+)=(.*)$/.exec(a);
  if (m) flags[m[1]] = m[2];
}
const OUT = resolve(flags.out ?? ".orchestration/casting/after");
const SIZES = (flags.size ?? "1280x800,1024x768t").split(",").map((s) => {
  const m = /^(\d+)x(\d+)(t?)$/.exec(s);
  if (!m) throw new Error(`bad size ${s}`);
  return { w: Number(m[1]), h: Number(m[2]), touch: m[3] === "t" };
});
const CHROME =
  process.env.CHROME ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const BATTLE = "?mute=1&view=battle&scenario=realm&steps=0";
const OWN = `?mute=1&view=battle&armies=${flags.faction === "shared" ? "humans" : flags.faction},undead&magic=${flags.faction}&seed=7&steps=0&active=a0&hurt=a0:40,a1:60,a2:999`;
let FLOWS = [
  { name: "damage", spell: "jolt", url: BATTLE, prefer: "enemy" },
  { name: "area", spell: "broadside", url: BATTLE, prefer: "enemy" },
  {
    name: "ally",
    spell: ["soft-words", "late-bell", "regrow"],
    url: BATTLE,
    prefer: "friendly",
  },
  { name: "all", spell: "orchard-day", url: BATTLE },
  { name: "two", spell: "scapegoat", url: BATTLE, prefer: "friendly" },
  { name: "wind", spell: "wind", url: BATTLE, prefer: "friendly" },
  {
    name: "creature",
    spell: "war-paint",
    url: "?mute=1&view=battle&magic=1&seed=7&steps=0&active=a3",
    bar: "page:",
    prefer: "friendly",
  },
  {
    name: "item",
    spell: "a-pinch-of-sand",
    url: "?mute=1&view=battle&items=1&magic=1&seed=7&steps=0",
    bar: "item:a-pinch-of-sand",
  },
  { name: "map-all", spell: "dowse", map: true },
  { name: "map-aim", spell: "ask-the-dead", map: true },
  { name: "map-seal", spell: "read-the-seal", map: true, near: "hero" },
  { name: "map-box", spell: "read-the-seal", map: true, near: "box" },
];

let server = null;
let chrome = null;
let profile = null;
let ws = null;
let nextId = 1;
let BASE = "";
let TAG = "";
let cdpPort = 0;
let pageId = "";
const pending = new Map();
const errors = [];
const shots = [];
const failures = [];
const rows = [];
/** What the check is doing, for the message of a wait that runs out. */
let doing = "starting";
/** Page loads of the current tab, and how many of them the check asked for. */
let loads = 0;
let asked = 0;
/** The top of the page's call stack, once the debugger has paused it. */
let pausedAt = null;

function stopChrome() {
  try {
    ws?.close();
  } catch {
    // closed
  }
  for (const p of pending.values()) p.reject(new Error("browser stopped"));
  pending.clear();
  chrome?.kill("SIGKILL");
  if (profile !== null) {
    try {
      rmSync(profile, { recursive: true, force: true });
    } catch {
      // Chrome may still hold a file.
    }
  }
}
function cleanup() {
  stopChrome();
  server?.kill("SIGTERM");
}
const where = () =>
  `${flow ? `${TAG} ${flow.name}, ` : ""}${doing}${flow?.url ? `, page ${flow.url}` : ""}`;
const stopDeadline = awakeTimeout(
  600000,
  () => {
    console.error(`FAIL: the check passed its 600 s limit (${where()})`);
    console.error(JSON.stringify({ failures, errors }));
    cleanup();
    process.exit(2);
  },
  (ms) =>
    console.log(
      `- the computer slept (or stood still) for ${Math.round(ms / 1000)} s: ${where()}`,
    ),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    console.error(`FAIL: stopped by ${signal} (${where()})`);
    cleanup();
    process.exit(2);
  });

/** `promise`, or an error once `ms` of awake time have passed. */
function within(promise, ms, what) {
  return new Promise((ok, no) => {
    const stop = awakeTimeout(ms, () =>
      no(new Error(`${what}: no answer in ${ms} ms`)),
    );
    promise.then(ok, no).finally(stop);
  });
}
/** A request to the browser's own DevTools address. */
async function browserAsk(path, method = "GET") {
  const abort = new AbortController();
  const ask = fetch(`http://127.0.0.1:${cdpPort}${path}`, {
    method,
    signal: abort.signal,
  }).then((r) => r.text());
  try {
    return await within(ask, 20000, `browser ${path}`);
  } finally {
    abort.abort();
  }
}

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
  let log = "";
  server = spawn(
    process.execPath,
    [vite, "--port", String(port), "--strictPort", "--host", "127.0.0.1"],
    { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"] },
  );
  server.stdout.on("data", (d) => (log += d));
  server.stderr.on("data", (d) => (log += d));
  const url = `http://127.0.0.1:${port}/`;
  let late = false;
  const stop = awakeTimeout(60000, () => (late = true));
  try {
    while (!late) {
      try {
        if ((await within(fetch(url), 20000, "Vite")).ok) return url;
      } catch {
        // not yet
      }
      await sleep(200);
    }
  } finally {
    stop();
  }
  throw new Error(`Vite did not answer on ${url}:\n${log.slice(-2000)}`);
}

async function startChrome() {
  profile = mkdtempSync(join(tmpdir(), "bm-casting-"));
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
      "--window-size=1280,1024",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  const portFile = join(profile, "DevToolsActivePort");
  let target;
  for (let i = 0; i < 100 && !target; i++) {
    await sleep(200);
    try {
      cdpPort = Number(readFileSync(portFile, "utf8").split("\n")[0]);
      if (!cdpPort) continue;
      const list = JSON.parse(await browserAsk("/json"));
      target = list.find((t) => t.type === "page");
    } catch {
      // starting
    }
  }
  if (!target) throw new Error("Chrome did not start");
  await attach(target);
}

async function attach(target) {
  pageId = target.id;
  ws = new WebSocket(target.webSocketDebuggerUrl);
  loads = 0;
  asked = 0;
  await within(
    new Promise((ok, no) => {
      ws.onopen = ok;
      ws.onerror = () => no(new Error("no connection to the page"));
    }),
    20000,
    "connection to the page",
  );
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(`${p.method}: ${msg.error.message}`));
      else p.resolve(msg.result);
    }
    if (msg.method === "Page.frameNavigated" && !msg.params.frame.parentId)
      loads++;
    if (msg.method === "Debugger.paused")
      pausedAt = msg.params.callFrames
        .slice(0, 6)
        .map((c) => `${c.functionName || "(anonymous)"} ${c.url}`)
        .join(" < ");
    if (msg.method === "Runtime.exceptionThrown") {
      errors.push(
        msg.params.exceptionDetails.exception?.description ??
          msg.params.exceptionDetails.text,
      );
    }
  };
  await send("Runtime.enable");
  await send("Page.enable");
  await send("Debugger.enable");
}

/** What the page does after a wait on it ran out. */
async function pageState() {
  try {
    await send("Runtime.evaluate", { expression: "1" }, 5000);
    return "the page still answers scripts";
  } catch {
    // Its main thread is busy, or the whole browser stands still.
  }
  pausedAt = null;
  // This one is heard even in the middle of a busy script.
  send("Debugger.pause", {}, 5000).catch(() => {});
  await sleep(3000);
  return pausedAt === null
    ? "the page answers nothing and runs no script (the browser stands still)"
    : `the page is busy in ${pausedAt}`;
}

/** A fresh tab for each flow (touch emulation survives in it). */
async function freshTab(size) {
  const old = pageId;
  const target = JSON.parse(await browserAsk("/json/new?about:blank", "PUT"));
  try {
    ws.close();
  } catch {
    // closed
  }
  await attach(target);
  await browserAsk(`/json/close/${old}`).catch(() => {});
  await send("Emulation.setDeviceMetricsOverride", {
    width: size.w,
    height: size.h,
    deviceScaleFactor: 1,
    mobile: size.touch,
    ...(size.touch
      ? { screenOrientation: { type: "landscapePrimary", angle: 90 } }
      : {}),
  });
  await send("Emulation.setTouchEmulationEnabled", {
    enabled: size.touch,
    maxTouchPoints: size.touch ? 5 : 1,
  });
  await sleep(300);
}

function send(method, params = {}, ms = 30000) {
  const id = nextId++;
  return new Promise((ok, no) => {
    const stop = awakeTimeout(ms, () => {
      pending.delete(id);
      const error = new Error(`${method}: no answer in ${ms} ms`);
      error.unanswered = true;
      no(error);
    });
    pending.set(id, {
      method,
      resolve: (v) => {
        stop();
        ok(v);
      },
      reject: (e) => {
        stop();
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
      `${expression.slice(0, 80)}: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`,
    );
  }
  return r.result.value;
}

async function waitFor(expression, what, timeout = 20000) {
  doing = `waiting for ${what}`;
  let late = false;
  const stop = awakeTimeout(timeout, () => (late = true));
  try {
    while (!late) {
      if (await evaluate(`Boolean(${expression})`)) return true;
      await sleep(100);
    }
  } finally {
    stop();
  }
  throw new Error(`timed out waiting for ${what}`);
}

async function go(search) {
  const url = new URL(BASE);
  url.search = search;
  doing = "opening the page";
  if (flow) flow.url = url.href;
  asked++;
  await send("Page.navigate", { url: url.href });
  await sleep(400);
}

// ------------------------------------------------------------- input
const touchAt = (type, points) =>
  send("Input.dispatchTouchEvent", {
    type,
    touchPoints: points.map(([x, y], i) => ({
      x: Math.round(x),
      y: Math.round(y),
      id: i + 1,
      radiusX: 4,
      radiusY: 4,
      force: 1,
    })),
  });
async function tap(x, y, ms = 450) {
  await touchAt("touchStart", [[x, y]]);
  await sleep(60);
  await touchAt("touchEnd", []);
  await sleep(ms);
}
async function mouseMove(x, y, ms = 350) {
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  await sleep(ms);
}
async function mouseClick(x, y, ms = 450) {
  await mouseMove(x, y, 120);
  for (const type of ["mousePressed", "mouseReleased"])
    await send("Input.dispatchMouseEvent", {
      type,
      x,
      y,
      button: "left",
      buttons: type === "mousePressed" ? 1 : 0,
      clickCount: 1,
    });
  await sleep(ms);
}
async function key(k, ms = 450) {
  await evaluate(
    `window.dispatchEvent(new KeyboardEvent('keydown', {key: ${JSON.stringify(k)}, bubbles: true}))`,
  );
  await sleep(ms);
}

/** The centre of the first element matching `selector`, or null. */
const centre = (selector) =>
  evaluate(`(() => {
    for (const e of document.querySelectorAll(${JSON.stringify(selector)})) {
      const r = e.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (e.closest('[hidden]')) continue;
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }
    return null;
  })()`);

/** The page point of battle hex (col, row). */
const hexPoint = (h) =>
  evaluate(`(async () => {
    const g = await import('/src/render/battle/geometry.ts');
    const c = document.querySelector('.bm-battle canvas');
    const r = c.getBoundingClientRect();
    const s = g.hexToStage(${JSON.stringify(h)});
    const v = g.stageToView(s, { zoom: Number(c.dataset.zoom), x: Number(c.dataset.x), y: Number(c.dataset.y) });
    return { x: r.left + v.x, y: r.top + v.y };
  })()`);

// ------------------------------------------------------------ a flow
let flow = null;
async function shot(label) {
  doing = `screenshot "${label}"`;
  const r = await send("Page.captureScreenshot", { format: "png" });
  const n = String(flow.shots + 1).padStart(2, "0");
  flow.shots++;
  const file = join(
    OUT,
    `${flow.name}-${TAG}-${n}-${label.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.png`,
  );
  writeFileSync(file, Buffer.from(r.data, "base64"));
  shots.push(file);
}
/** One player input: a click, tap or key, with what it was for. */
async function input(label, how, point, size) {
  flow.steps.push(label);
  doing = label;
  if (how === "key") await key(point);
  else if (size.touch) await tap(point.x, point.y);
  else await mouseClick(point.x, point.y);
  await shot(label);
}

const castNow = () =>
  evaluate("JSON.stringify(window.__bmBattle?.cast() ?? null)").then((s) =>
    JSON.parse(s),
  );
const battleChanged = () =>
  evaluate("window.__bmBattle && window.__bmBattle.state() !== window.__bmS0");

/** The valid target hexes of the next step, preferred side first. */
const targetHexes = (spell, source, prefer) =>
  evaluate(`(async () => {
    const t = await import('/src/ui/battle/spell-targets.ts');
    const b = window.__bmBattle;
    const s = b.state();
    const c = b.cast();
    // An item act (A Pinch of Sand) lists no targets: any stack of yours.
    if (${JSON.stringify(source)} === 'item') {
      const side = s.stacks.find((x) => x.id === s.activeStackId).side;
      return s.stacks.filter((x) => x.count > 0 && x.side === side).map((x) => x.hex);
    }
    const list = t.effectiveChoices(t.castChoices(s, { id: ${JSON.stringify(spell)}, source: ${JSON.stringify(source)} }, c ? c.targets : []));
    const me = s.stacks.find((x) => x.id === s.activeStackId).side;
    const score = (ch) => {
      const st = s.stacks.find((x) => x.count > 0 && ch.hex && x.hex.col === ch.hex.col && x.hex.row === ch.hex.row);
      if (!st) return 2;
      const mine = st.side === me;
      return ${JSON.stringify(prefer ?? "")} === 'friendly' ? (mine ? 0 : 1) : (mine ? 1 : 0);
    };
    return list.filter((x) => x.hex).sort((a, b2) => score(a) - score(b2)).map((x) => x.hex);
  })()`);

async function battleFlow(f, size) {
  await go(f.url);
  await waitFor(
    "window.__bmBattle && document.querySelector('.bm-actionbar button')",
    "battle",
    30000,
  );
  await sleep(2200);
  await evaluate("window.__bmS0 = window.__bmBattle.state(), true");
  const spells = Array.isArray(f.spell) ? f.spell : [f.spell];
  // Open the book (B, or the Spells button by finger), or the bar's page.
  if (f.bar) {
    const p = await centre(`.bm-actionbar [data-key^="${f.bar}"]`);
    if (!p) return skip(`no ${f.bar} on the action bar`);
    f.chosen = (
      await evaluate(
        `document.querySelector('.bm-actionbar [data-key^="${f.bar}"]').dataset.key`,
      )
    )
      .split(":")
      .slice(1)
      .join(":");
    await shot("start");
    await input(`press ${f.chosen} (action bar)`, "click", p, size);
  } else {
    await shot("start");
    if (size.touch) {
      const p = await centre('.bm-actionbar [data-key="spells"]');
      if (!p) return skip("no Spells button");
      await input("tap Spells", "click", p, size);
    } else await input("key B (book)", "key", "b", size);
    // The detail pane is seen without scrolling the book (bzc.234 review).
    const fit = await evaluate(`(() => {
      const b = document.querySelector('.bm-book');
      const d = document.querySelector('.bm-book-detail');
      if (!b || !d || d.hidden) return null;
      const br = b.getBoundingClientRect(), dr = d.getBoundingClientRect();
      return { over: b.scrollHeight - b.clientHeight, top: dr.top, bottom: br.bottom };
    })()`);
    if (fit && (fit.over > 1 || fit.top >= fit.bottom - 40))
      failures.push(
        `${TAG} ${f.name}: the book's detail is not in view (${JSON.stringify(fit)})`,
      );
    // The spell's page: turn pages until it shows.
    let cell = null;
    for (let turn = 0; turn < 4 && !cell; turn++) {
      for (const id of spells) {
        cell = await centre(
          `.bm-book .sb-cell[data-spell="${id}"]:not(.sb-off)`,
        );
        if (cell) {
          f.chosen = id;
          break;
        }
      }
      if (!cell) {
        const next = await centre(".bm-book .sb-turn-next:not([disabled])");
        if (!next) break;
        await (size.touch ? tap(next.x, next.y) : mouseClick(next.x, next.y));
        flow.steps.push("turn the page");
      }
    }
    if (!cell) return skip(`${spells.join("/")} not castable in this battle`);
    if (!size.touch) {
      await mouseMove(cell.x, cell.y);
      await shot(`hover ${f.chosen}`);
    }
    await input(`pick ${f.chosen}`, "click", cell, size);
    // By finger a page that costs your own stacks says so first (bzc.309).
    if (size.touch && (await centre(".bm-book .bm-book-loss")))
      await input(`tap again ${f.chosen}`, "click", cell, size);
  }
  const spell = f.chosen ?? spells[0];
  const source = f.bar?.startsWith("item:")
    ? "item"
    : f.bar
      ? "creature"
      : "page";
  for (let guard = 0; guard < 8; guard++) {
    if (await battleChanged()) break;
    // An item act aims by itself, outside the cast's own state.
    const c =
      (await castNow()) ??
      (source === "item" ? { step: "stack", targets: [] } : null);
    // A dialog or panel button for a named option (a condition, +2/-2).
    const option =
      (await centre(".bm-cast .bm-toggle[data-option]:not(:disabled)")) ??
      (await centre(".bm-cast .bm-toggle:not(:disabled):not([data-switch])"));
    if (c === null) {
      // The cast left aiming without changing the battle: an untargeted
      // spell waits for nothing, so this is a failure.
      break;
    }
    if (c.step === null) {
      const cast = await centre(".bm-cast .bm-primary:not(:disabled)");
      if (!cast) break;
      await input("Cast button", "click", cast, size);
      continue;
    }
    if (
      (c.step === "choice" || (c.step === "condition" && c.pickFor)) &&
      option
    ) {
      if (!size.touch) {
        await mouseMove(option.x, option.y);
        await shot("hover option");
      }
      await input("pick option", "click", option, size);
      continue;
    }
    // The first valid target not covered by a panel or the book.
    let h = null;
    let p = null;
    for (const x of await targetHexes(spell, source, f.prefer)) {
      const q = await hexPoint(x);
      const open = await evaluate(
        `!document.elementFromPoint(${q.x}, ${q.y})?.closest('.bm-cast, .bm-book, .bm-actionbar, .bm-top, .bm-status')`,
      );
      if (!open) continue;
      h = x;
      p = q;
      break;
    }
    if (!h) break;
    if (!size.touch) {
      await mouseMove(p.x, p.y);
      await shot(`hover target ${h.col},${h.row}`);
    }
    const before = JSON.stringify(await castNow());
    await input(`target ${h.col},${h.row}`, "click", p, size);
    // By finger a first tap may only preview: tap the same target again.
    if (
      size.touch &&
      !(await battleChanged()) &&
      JSON.stringify(await castNow()) === before
    )
      await input(`tap again ${h.col},${h.row}`, "click", p, size);
  }
  await sleep(1500);
  const ok = await battleChanged();
  if (!ok) failures.push(`${TAG} ${f.name}: the cast did not happen`);
  await shot(ok ? "done" : "stuck");
  return ok;
}

function skip(why) {
  flow.skipped = why;
  return false;
}

/** The faction's guild at level 5 with a hero in town, then its book. */
async function guildFlow(size) {
  await go(
    `?mute=1&seed=4242&size=S&players=2&faction=${flags.faction}&autostart=1`,
  );
  await waitFor("window.__bmGame", "adventure map", 30000);
  await waitFor("!window.__bmGame.busy()", "idle", 30000);
  await sleep(2600);
  await evaluate(`(async () => {
    const g = window.__bmGame;
    const s = g.state();
    const h = s.heroes.find((x) => x.id === g.selectedHero());
    const t = Object.values(s.towns).find((x) => x.owner === h.owner);
    const o = s.map.objects.find((x) => x.id === t.id);
    [h.x, h.y] = [o.x, o.y];
    for (let n = 1; n <= 5; n++)
      if (!t.buildings.includes('magic-guild-' + n)) t.buildings.push('magic-guild-' + n);
    const m = await import('/src/core/magic/index.ts');
    h.pages = [...new Set([...h.pages, ...m.factionSpells(t.faction).filter((x) => x.tier <= 2).map((x) => x.id)])];
    h.mana = 20;
    g.openTown(t.id);
  })()`);
  await waitFor("document.querySelector('.gm-town')", "the town");
  await sleep(900);
  await shot("town");
  const guild = await centre('[data-action="guild"]');
  if (!guild) return skip("no guild button");
  await input("open the guild", "click", guild, size);
  await sleep(500);
  await shot("guild");
  const bad = await evaluate(`(() => {
    const out = [];
    const root = document.querySelector('.gm-guild-dialog') ?? document.body;
    for (const n of root.querySelectorAll('*')) {
      const r = n.getBoundingClientRect();
      if (r.width === 0 || !n.childElementCount && !n.textContent.trim()) continue;
      if (r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push('outside: ' + n.className);
      if (n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).overflowX === 'hidden') out.push('cut: ' + n.className + ' ' + n.textContent.trim().slice(0, 30));
    }
    return [...new Set(out)].slice(0, 8);
  })()`);
  if (bad.length > 0) failures.push(`${TAG} guild: ${bad.join("; ")}`);
  const late = await centre(".gm-guild-dialog [data-state='needs-level']");
  if (late) await input("a spell for a higher level", "click", late, size);
  await key("Escape");
  await key("Escape");
  await key("Escape");
  await sleep(500);
  await input("the hero's spellbook", "key", "m", size);
  await sleep(500);
  await shot("book");
  const tab = await evaluate(`(() => {
    const b = [...document.querySelectorAll('.gm-book-dialog button')].find((x) => /^Combat/.test(x.textContent.trim()));
    if (!b) return null;
    const r = b.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  })()`);
  if (tab) await input("battle pages", "click", tab, size);
  return true;
}

async function mapFlow(f, size) {
  await go("?mute=1&seed=4242&size=S&players=2&faction=humans&autostart=1");
  await waitFor("window.__bmGame", "adventure map", 30000);
  await waitFor("!window.__bmGame.busy()", "idle", 30000);
  await sleep(2600);
  // The hero learns the page (and has the mana) for the walkthrough.
  await evaluate(`(() => {
    const g = window.__bmGame;
    const h = g.state().heroes.find((x) => x.id === g.selectedHero());
    if (!h.pages.includes(${JSON.stringify(f.spell)})) h.pages.push(${JSON.stringify(f.spell)});
    if (!h.skills.some((k) => k.id === 'quietus')) h.skills.push({ id: 'quietus', rank: 3 });
    if (!h.skills.some((k) => k.id === 'covenant')) h.skills.push({ id: 'covenant', rank: 1 });
    // Something to read close by: a rival hero, or a trapped Sealed Box.
    const near = ${JSON.stringify(f.near ?? null)};
    const map = g.state().map;
    const [nx, ny] = [h.x < map.width - 4 ? h.x + 3 : h.x - 3, h.y];
    if (near === 'hero') {
      const foe = g.state().heroes.find((x) => x.owner !== h.owner);
      [foe.x, foe.y] = [nx, ny];
      foe.pages = [...new Set([...foe.pages, 'jolt', 'treacle', 'sanctuary-oath'])];
      foe.scrolls = ['lullaby'];
      foe.backpack = ['lucky-penny'];
    }
    if (near === 'box')
      map.objects.push({ id: 'check-box', kind: 'site', x: nx, y: ny, footprint: { w: 1, h: 1 }, blocked: [],
        data: { type: 'sealed-box', prize: { gold: 5000, artifacts: ['lucky-penny'] }, guard: [{ creature: 'goblin', count: 12 }] } });
    h.mana = Math.max(h.mana, 40);
    window.__bmMana0 = h.mana;
    return true;
  })()`);
  const spent = () =>
    evaluate(`(() => {
      const g = window.__bmGame;
      const h = g.state().heroes.find((x) => x.id === g.selectedHero());
      return h.mana < window.__bmMana0;
    })()`);
  await shot("start");
  const button = await evaluate(`(() => {
    for (const b of document.querySelectorAll('button')) {
      if (!/^Spells/.test(b.textContent.trim()) && b.dataset.key !== 'spells') continue;
      const r = b.getBoundingClientRect();
      if (r.width === 0) continue;
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }
    return null;
  })()`);
  if (size.touch && button) await input("tap Spells", "click", button, size);
  else await input("key M (book)", "key", "m", size);
  await waitFor("document.querySelector('.gm-book-dialog')", "book");
  await sleep(300);
  const cell = await centre(
    `.gm-book-dialog .sb-cell[data-spell="${f.spell}"]:not(.sb-off)`,
  );
  if (!cell) return skip(`${f.spell} not castable on this map`);
  if (!size.touch) {
    await mouseMove(cell.x, cell.y);
    await shot(`hover ${f.spell}`);
  }
  await input(`pick ${f.spell}`, "click", cell, size);
  for (let guard = 0; guard < 4; guard++) {
    if (await spent()) break;
    const dialog = await evaluate(
      "Boolean(document.querySelector('.gm-book-dialog'))",
    );
    if (dialog) {
      const b = await centre(".gm-book-dialog .gm-book-cast:not(:disabled)");
      if (!b) break;
      const label = await evaluate(
        "document.querySelector('.gm-book-dialog .gm-book-cast:not(:disabled)').textContent.trim()",
      );
      await input(`button "${label}"`, "click", b, size);
      continue;
    }
    // Aiming on the map: the first glowing cell.
    const aim = await evaluate(`(async () => {
      const t = await import('/src/ui/adventure-targets.ts');
      const g = window.__bmGame;
      const s = g.state();
      const h = s.heroes.find((x) => x.id === g.selectedHero());
      const u = t.adventureUsable(s, h, ${JSON.stringify(f.spell)}, false);
      for (const a of u.aims ?? []) {
        if (a.noEffect !== undefined) continue;
        const p = g.cellToClient(a.x, a.y);
        if (p) return { x: p.x, y: p.y, cx: a.x, cy: a.y };
      }
      return null;
    })()`);
    if (!aim) break;
    if (!size.touch) {
      await mouseMove(aim.x, aim.y);
      await shot(`hover cell ${aim.cx},${aim.cy}`);
    }
    await input(`cell ${aim.cx},${aim.cy}`, "click", aim, size);
    if (size.touch && !(await spent()))
      await input(`tap again ${aim.cx},${aim.cy}`, "click", aim, size);
  }
  await sleep(900);
  const ok = await spent();
  if (!ok) failures.push(`${TAG} ${f.name}: the map cast did not happen`);
  await shot(ok ? "done" : "stuck");
  return ok;
}

// -------------------------------------------------------------- main
let failed = false;
try {
  mkdirSync(OUT, { recursive: true });
  BASE = await startServer();
  await startChrome();
  console.log(`- server ${BASE}, out ${OUT}`);
  if (flags.faction) {
    await go("?mute=1&view=gallery");
    const book = await evaluate(
      `import('/src/core/magic/index.ts').then((m) => (${JSON.stringify(flags.faction)} === 'shared' ? m.poolBattleSpells() : m.factionSpells(${JSON.stringify(flags.faction)})).map((s) => [s.id, s.target]))`,
    );
    FLOWS = book.map(([id, target]) => ({
      name: id,
      spell: id,
      url: OWN,
      prefer: target === "friendly" ? "friendly" : "enemy",
    }));
    if (flags.faction !== "shared")
      FLOWS.push({ name: "guild", spell: "guild", guild: true });
  }
  const only = flags.only ? flags.only.split(",") : null;
  for (const size of SIZES) {
    TAG = `${size.w}x${size.h}${size.touch ? "-touch" : "-mouse"}`;
    for (const f of FLOWS) {
      if (only && !only.includes(f.name)) continue;
      flow = { name: f.name, steps: [], shots: 0, skipped: null };
      const spec = { ...f };
      try {
        await freshTab(size);
        let ok = await (f.guild
          ? guildFlow(size)
          : f.map
            ? mapFlow(spec, size)
            : battleFlow(spec, size));
        if (loads > asked) {
          ok = false;
          failures.push(
            `${TAG} ${f.name}: the page reloaded by itself (was a source file edited during the check?)`,
          );
        }
        rows.push({
          size: TAG,
          flow: f.name,
          spell: spec.chosen ?? (Array.isArray(f.spell) ? f.spell[0] : f.spell),
          inputs: flow.steps.length,
          steps: flow.steps,
          ok,
          skipped: flow.skipped,
        });
        console.log(
          `- ${TAG} ${f.name}: ${flow.skipped ? `skipped (${flow.skipped})` : `${flow.steps.length} inputs: ${flow.steps.join(" → ")}${ok ? "" : " (FAILED)"}`}`,
        );
      } catch (error) {
        failed = true;
        const reloaded = loads > asked ? "; the page reloaded by itself" : "";
        console.error(`FAIL at ${where()}: ${error.message}${reloaded}`);
        if (error.unanswered) console.error(`  ${await pageState()}`);
        else await shot("failure").catch(() => {});
        // Whatever hung must not reach the next flow.
        stopChrome();
        await startChrome();
      }
    }
  }
} catch (error) {
  failed = true;
  console.error(`FAIL: ${error.message}`);
}
writeFileSync(join(OUT, "counts.json"), JSON.stringify(rows, null, 2));
const ok = !failed && errors.length === 0 && failures.length === 0;
console.log(
  JSON.stringify({ ok, out: OUT, shots: shots.length, failures, errors }),
);
stopDeadline();
cleanup();
await sleep(300);
process.exit(ok ? 0 : 1);
