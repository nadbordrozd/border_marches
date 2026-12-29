/* global Buffer, URL, WebSocket, console, fetch, process, setTimeout */
// Frame times while a spell is aimed (bead border_marches-bzc.314), and the
// pixels of those frames. Not a simulation: hand-built battles from the
// debug route; nothing is cast.
//
//   node tests/ui/aim-frames-check.mjs [--out=<dir>] [--size=1280x800,1920x1080@2]
//                                      [--only=enemy,own,...] [--frames=90]
//                                      [--against=<out dir of an earlier run>]
//                                      [--limit=<ms>] [--profile=1]
//
// Scenes: idle (nothing aimed), enemy, own, hex, bramble (its second step),
// area, marks (dimmed stacks asleep, frozen, lucky) and sea (dimmed stacks
// swimming). In fault and map-fault 40 frames in a row fail in the middle of
// their drawing: the loop must go on, say so once in the console and then
// draw the same picture as before. Each of the others is measured inside the page over --frames animation frames:
// the median and the 95th percentile of the time from frame to frame, and of
// the script time in one. A gap over 2 s is the computer asleep and is
// dropped. The canvas is then kept at three fixed clock times; --against
// compares those with an earlier run pixel by pixel. --limit fails a scene
// whose median frame is slower. --profile lists the costliest functions.
//
// Headless system Chrome, muted, its own profile and Vite server.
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
const OUT = resolve(flags.out ?? ".orchestration/aim-frames");
const FRAMES = Number(flags.frames ?? 90);
const CHROME =
  process.env.CHROME ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
/** The clock times (ms) at which a scene's canvas is kept. */
const CLOCKS = [100000, 100130, 100500];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const own = (book) =>
  `?mute=1&view=battle&armies=lost-world,undead&magic=${book}&seed=7&steps=0&active=a0`;
const MARKS =
  "&cond=a1:asleep,a2:frozen,a3:lucky,d1:asleep,d2:frozen,d3:heartened";
const SCENES = [
  { name: "idle", url: own("lost-world") },
  { name: "enemy", url: own("lost-world"), spell: "hot-rock" },
  { name: "own", url: own("lost-world"), spell: "thick-hide" },
  { name: "hex", url: own("lost-world"), spell: "call-the-pack" },
  { name: "bramble", url: own("shared"), spell: "bramble-row", first: true },
  { name: "area", url: own("lost-world"), spell: "the-big-one" },
  { name: "marks", url: own("lost-world") + MARKS, spell: "hot-rock" },
  {
    name: "sea",
    url: `${own("lost-world")}&naval=open-water${MARKS}`,
    spell: "thick-hide",
  },
  { name: "fault", url: `${own("lost-world")}&naval=open-water`, fault: true },
  {
    name: "map-fault",
    url: "?mute=1&seed=4242&size=S&players=2&faction=humans&autostart=1",
    map: true,
    fault: true,
  },
];

let server = null;
let chrome = null;
let profile = null;
let ws = null;
let nextId = 1;
const pending = new Map();
const errors = [];
/** The page's console.error lines since the last look. */
let said = [];
const failures = [];

function cleanup() {
  ws?.close();
  chrome?.kill("SIGKILL");
  server?.kill("SIGTERM");
  if (profile !== null)
    try {
      rmSync(profile, { recursive: true, force: true });
    } catch {
      // Chrome may still hold a file.
    }
}

for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    cleanup();
    process.exit(2);
  });

const freePort = () =>
  new Promise((ok, no) => {
    const s = createServer();
    s.on("error", no);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });

/** Tries `fn` until it gives something, about `tries` times 200 ms. */
async function until(what, fn, tries = 200) {
  for (let i = 0; i < tries; i++) {
    try {
      const v = await fn();
      if (v) return v;
    } catch {
      // not yet
    }
    await sleep(200);
  }
  throw new Error(`timed out waiting for ${what}`);
}

function send(method, params = {}) {
  const id = nextId++;
  return new Promise((ok, no) => {
    // Longer than any wait of a script inside the page.
    const stop = awakeTimeout(90000, () => {
      pending.delete(id);
      no(new Error(`${method}: no answer in 90 s`));
    });
    const then = (f) => (v) => {
      stop();
      f(v);
    };
    pending.set(id, { ok: then(ok), no: then(no) });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const r = await send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (r.exceptionDetails)
    throw new Error(
      r.exceptionDetails.exception?.description ?? r.exceptionDetails.text,
    );
  return r.result.value;
}

/** In the page before its own scripts: counts frames, can hold the clock. */
const HOOK = `(() => {
  const raf = window.requestAnimationFrame.bind(window);
  const f = (window.__frames = { still: null, rec: null });
  window.requestAnimationFrame = (cb) => raf((t) => {
    const t0 = performance.now();
    cb(f.still ?? t);
    if (f.rec === null) return;
    const last = f.rec.at(-1);
    const ms = performance.now() - t0;
    if (last?.t === t) last.ms += ms;
    else f.rec.push({ t, at: t0, ms });
  });
})()`;

async function start() {
  const port = await freePort();
  const vite = join(ROOT, "node_modules", "vite", "bin", "vite.js");
  if (!existsSync(vite)) throw new Error(`no ${vite}: run npm ci first`);
  server = spawn(
    process.execPath,
    [vite, "--port", String(port), "--strictPort", "--host", "127.0.0.1"],
    { cwd: ROOT, stdio: "ignore" },
  );
  const base = `http://127.0.0.1:${port}/`;
  await until("Vite", async () => (await fetch(base)).ok);
  profile = mkdtempSync(join(tmpdir(), "bm-frames-"));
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
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  const target = await until("Chrome", async () => {
    const file = join(profile, "DevToolsActivePort");
    const cdp = Number(readFileSync(file, "utf8").split("\n")[0]);
    const list = await (await fetch(`http://127.0.0.1:${cdp}/json`)).json();
    return list.find((t) => t.type === "page");
  });
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok, no) => {
    ws.onopen = ok;
    ws.onerror = no;
  });
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    const p = pending.get(msg.id);
    if (p) {
      pending.delete(msg.id);
      if (msg.error) p.no(new Error(msg.error.message));
      else p.ok(msg.result);
    }
    if (
      msg.method === "Runtime.consoleAPICalled" &&
      msg.params.type === "error"
    )
      said.push(String(msg.params.args[0]?.value));
    if (msg.method === "Runtime.exceptionThrown")
      errors.push(
        msg.params.exceptionDetails.exception?.description ??
          msg.params.exceptionDetails.text,
      );
  };
  await send("Runtime.enable");
  await send("Page.enable");
  await send("Page.addScriptToEvaluateOnNewDocument", { source: HOOK });
  return base;
}

async function mouse(p, click = false) {
  const at = { x: p.x, y: p.y };
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", ...at });
  if (click)
    for (const type of ["mousePressed", "mouseReleased"])
      await send("Input.dispatchMouseEvent", {
        type,
        ...at,
        button: "left",
        clickCount: 1,
      });
  await sleep(400);
}
const centre = (selector) =>
  evaluate(`(() => {
    const e = document.querySelector(${JSON.stringify(selector)});
    const r = e?.getBoundingClientRect();
    return r && r.width > 0 ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
  })()`);
/** The page point of a valid target hex that no panel covers. */
const targetPoint = (spell) =>
  evaluate(`(async () => {
    const t = await import('/src/ui/battle/spell-targets.ts');
    const g = await import('/src/render/battle/geometry.ts');
    const b = window.__bmBattle;
    const c = document.querySelector('.bm-battle canvas');
    const r = c.getBoundingClientRect();
    const entry = { id: ${JSON.stringify(spell)}, source: 'page' };
    const list = t.effectiveChoices(t.castChoices(b.state(), entry, b.cast().targets));
    const open = list.filter((x) => x.hex).map((x) => {
      const v = g.stageToView(g.hexToStage(x.hex), { zoom: Number(c.dataset.zoom), x: Number(c.dataset.x), y: Number(c.dataset.y) });
      return { x: r.left + v.x, y: r.top + v.y };
    }).filter((p) => document.elementFromPoint(p.x, p.y) === c);
    return open[Math.floor(open.length / 2)] ?? null;
  })()`);

async function aim(scene) {
  await evaluate(
    "window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', bubbles: true }))",
  );
  await sleep(500);
  const selector = `.bm-book .sb-cell[data-spell="${scene.spell}"]:not(.sb-off)`;
  let cell = await centre(selector);
  for (let turn = 0; turn < 5 && !cell; turn++) {
    const next = await centre(".bm-book .sb-turn-next:not([disabled])");
    if (!next) break;
    await mouse(next, true);
    cell = await centre(selector);
  }
  if (!cell) throw new Error(`${scene.spell} is not castable here`);
  await mouse(cell, true);
  if ((await evaluate("window.__bmBattle.cast()?.spell")) !== scene.spell)
    throw new Error(`${scene.spell} is not being aimed`);
  for (const click of scene.first ? [true, false] : [false]) {
    const p = await targetPoint(scene.spell);
    if (!p) throw new Error(`${scene.spell} has no target in view`);
    await mouse(p, click);
  }
}

const pick = (list, k) =>
  Math.round(
    [...list].sort((a, b) => a - b)[
      Math.min(list.length - 1, Math.floor(list.length * k))
    ] * 10,
  ) / 10;

async function measure() {
  const rec = await evaluate(`new Promise((ok) => {
    const f = window.__frames;
    f.rec = [];
    const from = performance.now();
    const wait = () => {
      if (f.rec.length <= ${FRAMES} && performance.now() - from < 60000) return setTimeout(wait, 50);
      const rec = f.rec;
      f.rec = null;
      ok(rec);
    };
    wait();
  })`);
  if (rec.length < 2) return { frames: rec.length, frame: Infinity };
  const gaps = rec.slice(1).map((r, i) => r.at - rec[i].at);
  const awake = gaps.filter((ms) => ms < 2000);
  const script = rec.map((r) => r.ms).filter((ms) => ms < 2000);
  return {
    frames: awake.length,
    frame: pick(awake, 0.5),
    frame95: pick(awake, 0.95),
    script: pick(script, 0.5),
    script95: pick(script, 0.95),
  };
}

/** The functions that took the most script time, in ms a frame. */
async function costly() {
  await send("Profiler.enable");
  await send("Profiler.start");
  const { frames } = await measure();
  const { profile: p } = await send("Profiler.stop");
  const self = new Map();
  const names = new Map(p.nodes.map((n) => [n.id, n.callFrame.functionName]));
  p.samples.forEach((id, i) => {
    const name = names.get(id) || "(anonymous)";
    self.set(name, (self.get(name) ?? 0) + p.timeDeltas[i] / 1000 / frames);
  });
  return [...self]
    .filter(([n]) => !/^\((idle|program|root)\)$/.test(n))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([n, ms]) => `${n} ${ms.toFixed(2)}`)
    .join(", ");
}

/** Keeps the canvas at fixed clock times; compares with an earlier run. */
async function keep(name) {
  const out = [];
  for (const [i, t] of CLOCKS.entries()) {
    const url = await evaluate(`(async () => {
      window.__frames.still = ${t};
      for (let k = 0; k < 3; k++) await new Promise((r) => requestAnimationFrame(r));
      return document.querySelector('.bm-battle canvas').toDataURL();
    })()`);
    const png = Buffer.from(url.split(",")[1], "base64");
    const file = `${name}-canvas-${i + 1}.png`;
    writeFileSync(join(OUT, file), png);
    if (!flags.against) continue;
    const old = join(resolve(flags.against), file);
    if (!existsSync(old)) {
      failures.push(`${name}: no ${old}`);
      continue;
    }
    out.push(
      await evaluate(`(async () => {
        const read = async (src) => {
          const img = new Image();
          img.src = src;
          await img.decode();
          const c = document.createElement('canvas');
          [c.width, c.height] = [img.width, img.height];
          const x = c.getContext('2d');
          x.drawImage(img, 0, 0);
          return x.getImageData(0, 0, c.width, c.height);
        };
        const a = await read(${JSON.stringify(url)});
        const b = await read('data:image/png;base64,${readFileSync(old).toString("base64")}');
        if (a.width !== b.width || a.height !== b.height) return { size: false };
        let pixels = 0, most = 0, box = null;
        for (let i = 0; i < a.data.length; i += 4) {
          let d = 0;
          for (let k = 0; k < 4; k++) d = Math.max(d, Math.abs(a.data[i + k] - b.data[i + k]));
          if (d === 0) continue;
          pixels++;
          most = Math.max(most, d);
          const [x, y] = [(i / 4) % a.width, Math.floor(i / 4 / a.width)];
          box = box === null ? [x, y, x, y] : [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)];
        }
        return { pixels, most, box };
      })()`),
    );
  }
  const r = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(OUT, `${name}-page.png`), Buffer.from(r.data, "base64"));
  return out;
}

/** 40 frames that fail at different draws; then what the page does. */
async function fault(scene) {
  const canvas = scene.map ? "canvas.gm-map" : ".bm-battle canvas";
  const picture = `(async () => {
    window.__frames.still = ${CLOCKS[0]};
    for (let k = 0; k < 3; k++) await new Promise((r) => requestAnimationFrame(r));
    const url = document.querySelector(${JSON.stringify(canvas)}).toDataURL();
    window.__frames.still = null;
    return url;
  })()`;
  const before = scene.map ? null : await evaluate(picture);
  said = [];
  const failed = await evaluate(`new Promise((ok) => {
    const proto = CanvasRenderingContext2D.prototype;
    const real = proto.drawImage;
    let frames = 0, calls = 0, last = -1, all = 0, seen = 0;
    const end = () => { proto.drawImage = real; ok(frames); };
    const stop = setTimeout(end, 5000);
    proto.drawImage = function (...args) {
      if (this.canvas !== document.querySelector(${JSON.stringify(canvas)}))
        return real.apply(this, args);
      const t = document.timeline.currentTime;
      if (t !== last) { last = t; all = Math.max(all, calls); calls = 0; seen++; }
      // Two whole frames first, to count their draws.
      if (++calls <= (frames * 7) % all || seen < 3) return real.apply(this, args);
      if (++frames >= 40) { clearTimeout(stop); end(); }
      throw new Error('made to fail by the check');
    };
  })`);
  await sleep(300);
  const row = { failed, said: [...said], ...(await measure()) };
  if (failed < 40) failures.push(`${scene.name}: the loop stopped`);
  if (said.length !== 1)
    failures.push(`${scene.name}: ${said.length} console errors, not 1`);
  if (before !== null) {
    row.same = (await evaluate(picture)) === before;
    if (!row.same) failures.push(`${scene.name}: another picture afterwards`);
  }
  return row;
}

const rows = [];
let ok = false;
try {
  mkdirSync(OUT, { recursive: true });
  const base = await start();
  const only = flags.only?.split(",");
  for (const size of (flags.size ?? "1280x800,1920x1080").split(",")) {
    const [width, height, dpr = 1] = size.split(/[x@]/).map(Number);
    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: dpr,
      mobile: false,
    });
    for (const scene of SCENES) {
      if (only && !only.includes(scene.name)) continue;
      const name = `${scene.name}-${size}`;
      await send("Page.navigate", { url: new URL(scene.url, base).href });
      await sleep(400);
      await until("the battle", () =>
        evaluate(
          scene.map
            ? "Boolean(window.__bmGame && !window.__bmGame.busy())"
            : "Boolean(window.__bmBattle && document.querySelector('.bm-actionbar button'))",
        ),
      );
      await mouse({ x: 4, y: 4 });
      await sleep(2800);
      try {
        if (scene.spell) await aim(scene);
      } catch (error) {
        failures.push(`${name}: ${error.message}`);
        continue;
      }
      await sleep(600);
      if (scene.fault) {
        const row = { scene: name, ...(await fault(scene)) };
        rows.push(row);
        console.log(JSON.stringify(row));
        continue;
      }
      const row = { scene: name, ...(await measure()) };
      if (flags.profile) row.costly = await costly();
      const diff = await keep(name);
      if (diff.length > 0) row.diff = diff;
      rows.push(row);
      console.log(JSON.stringify(row));
      if (flags.limit && row.frame > Number(flags.limit))
        failures.push(`${name}: ${row.frame} ms a frame`);
    }
  }
  ok = failures.length === 0 && errors.length === 0;
} catch (error) {
  failures.push(error.message);
}
writeFileSync(join(OUT, "frames.json"), JSON.stringify(rows, null, 2));
console.log(JSON.stringify({ ok, out: OUT, failures, errors }));
cleanup();
await sleep(200);
process.exit(ok ? 0 : 1);
