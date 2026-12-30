/* global WebSocket, console, fetch, process, setTimeout */
// A crowded battle stays readable (bead border_marches-bzc.321.6). Not a
// simulation: hand-built battles from the debug route, one attack previewed,
// one stack moved. About a minute.
//
//   node tests/ui/crowded-battle-check.mjs [--out=<dir>]
//            [--size=1280x800,1920x1080,1024x768t]   (t: a touch screen)
//
// On twelve stacks that all touch:
//  - no count, badge or plan mark lies on another stack's head, and each
//    stands on its own stack's hex (window.__bmBattle.marks());
//  - no text of any kind is drawn on the canvas over another stack's head
//    (every fillText of a frame is recorded, so a new label is caught too);
//  - every living stack is in the turn order, and the bar does not overflow;
//  - pointing at an enemy, the forecast covers no other head;
//  - on touch the first tap on an enemy attacks nothing, shows the forecast
//    and says to tap again.
// While a spell looks for its target no card opens over a corpse. A plain
// move of a Heartened stack leaves the extra turn alone; with the switch on
// it acts again. Every ground's horizon pieces end low at both sides.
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
const OUT = resolve(flags.out ?? ".orchestration/crowded-battle");
const SIZES = (flags.size ?? "1280x800,1920x1080,1024x768t")
  .split(",")
  .map((s) => {
    const m = /^(\d+)x(\d+)(t?)$/.exec(s);
    if (!m) throw new Error(`--size: ${s}?`);
    return { name: s, w: Number(m[1]), h: Number(m[2]), touch: m[3] === "t" };
  });
const CHROME =
  process.env.CHROME ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Two ranks of three against each other, every hex touching the next. */
const AT =
  "&at=a0:6-3,a1:6-4,a2:6-5,a3:5-4,a4:7-6,a5:5-6,d0:7-3,d1:7-4,d2:7-5,d3:8-4,d4:8-6,d5:8-5";
const CROWDS = [
  {
    name: "humans-undead",
    url: `?mute=1&view=battle&armies=humans,undead&seed=3&terrain=grass&steps=0&active=a2${AT}&cond=a0:asleep,a0:lucky,a1:lucky,a2:burning:4:2,d0:shaken,d1:venomed:3:2,d1:burning:2:2,d2:frozen,d3:lucky,d3:jinxed:25:3`,
    aim: "d1",
  },
  {
    name: "lost-world-goblins",
    url: `?mute=1&view=battle&armies=lost-world,goblins&seed=5&terrain=snow&steps=0&active=a4${AT}&cond=a0:lucky,a1:burning:4:2,a1:venomed:3:2,a1:lucky,d1:shaken,d1:burning:2:2,d1:jinxed:25:2,d5:venomed:3:2`,
    aim: "d2",
  },
];
const CORPSE =
  "?mute=1&view=battle&armies=lost-world,undead&magic=lost-world&seed=7&steps=0&active=a0&terrain=steppe&at=d0:7-5,d1:8-5,d2:6-5,a1:5-5&hurt=d1:9999";
const HEARTENED = "?mute=1&view=battle&scenario=realm&steps=0&active=a4";

/** A mark may put its corner on a head: this much, in stage pixels. */
const CORNER_ON = 36;
const CORNER_OUT = 9;
/** Hex size in stage pixels (src/render/battle/geometry.ts). */
const HEX_SIZE = 32;
const HEX_W = Math.sqrt(3) * HEX_SIZE;

let server = null;
let chrome = null;
let profile = null;
let ws = null;
let nextId = 1;
const pending = new Map();
const errors = [];
const failures = [];
let passed = 0;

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

function check(ok, what) {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (ok) passed++;
  else failures.push(what);
}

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
    const stop = awakeTimeout(60000, () => {
      pending.delete(id);
      no(new Error(`${method}: no answer in 60 s`));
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

/**
 * In the page before its own scripts: while `__texts` is a list, every text
 * drawn on a canvas in the page is noted with its box in page pixels.
 */
const HOOK = `(() => {
  window.__texts = null;
  const P = CanvasRenderingContext2D.prototype;
  const own = P.fillText;
  P.fillText = function (text, x, y, ...rest) {
    if (window.__texts !== null && this.canvas.isConnected) {
      const m = this.measureText(text);
      const t = this.getTransform();
      const r = this.canvas.getBoundingClientRect();
      const kx = r.width / this.canvas.width, ky = r.height / this.canvas.height;
      const a = t.transformPoint({ x: x - m.actualBoundingBoxLeft, y: y - m.actualBoundingBoxAscent });
      const b = t.transformPoint({ x: x + m.actualBoundingBoxRight, y: y + m.actualBoundingBoxDescent });
      window.__texts.push({ text: String(text), x: r.x + a.x * kx, y: r.y + a.y * ky, w: (b.x - a.x) * kx, h: (b.y - a.y) * ky });
    }
    return own.call(this, text, x, y, ...rest);
  };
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
  profile = mkdtempSync(join(tmpdir(), "bm-crowd-"));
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

async function open(url, size) {
  await send("Emulation.setDeviceMetricsOverride", {
    width: size.w,
    height: size.h,
    deviceScaleFactor: 1,
    mobile: size.touch,
  });
  await send("Emulation.setTouchEmulationEnabled", {
    enabled: size.touch,
    maxTouchPoints: size.touch ? 5 : 1,
  });
  await send("Page.navigate", { url: "about:blank" });
  await send("Page.navigate", { url });
  await until("the battle", () =>
    evaluate("!!window.__bmBattle && window.__bmBattle.marks().stacks.length"),
  );
  await until("the pictures", () =>
    evaluate(
      "document.fonts.status === 'loaded' && !window.__bmBattle.animating()",
    ),
  );
  await sleep(700);
}

async function shot(name) {
  const r = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(OUT, `${name}.png`), r.data, "base64");
}

/** Points at a place; `press` clicks it too. */
async function mouse(p, press = false) {
  const at = { x: p.x, y: p.y };
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", ...at });
  if (press)
    for (const type of ["mousePressed", "mouseReleased"])
      await send("Input.dispatchMouseEvent", {
        type,
        ...at,
        button: "left",
        clickCount: 1,
      });
  await sleep(350);
}
async function tap(p) {
  await send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: p.x, y: p.y }],
  });
  await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await sleep(500);
}

const battle = (expression) => evaluate(`window.__bmBattle.${expression}`);
const centre = (selector) =>
  evaluate(`(() => {
    const e = document.querySelector(${JSON.stringify(selector)});
    const r = e?.getBoundingClientRect();
    return r && r.width > 0 ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
  })()`);
/** The boxes of the field's tooltips that show, with their words. */
const tips = () =>
  evaluate(`[...document.querySelectorAll('.bm-tip, .bm-info-tip, .bm-cond-tip')]
    .filter((e) => !e.hidden && e.getBoundingClientRect().width > 0)
    .map((e) => { const r = e.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, text: e.innerText }; })`);
const shared = (a, b) => {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
};

/** The marks and the drawn texts against the heads. */
async function readable(label) {
  const { scale, stacks } = await battle("marks()");
  const bad = [];
  let marks = 0;
  // The marks this asserts about are there: counts, badges, enemy plans.
  const bears = await battle(
    "state().stacks.filter((s) => s.conditions.length > 0).map((s) => s.id)",
  );
  const has = (id, kind) =>
    stacks.find((s) => s.id === id)?.marks.some((m) => m.kind === kind);
  const missing = [
    ...stacks.filter((s) => !has(s.id, "chip")).map((s) => `${s.id}'s count`),
    ...bears.filter((id) => !has(id, "badges")).map((id) => `${id}'s badges`),
    ...(stacks.some((s) => has(s.id, "intent")) ? [] : ["every enemy plan"]),
  ];
  for (const s of stacks)
    for (const m of s.marks) {
      marks++;
      for (const o of stacks) {
        const on = shared(m, o.head) / scale ** 2;
        if (o.id !== s.id && on > CORNER_ON)
          bad.push(
            `${s.id}'s ${m.kind} on ${o.id}'s head (${on.toFixed(0)} px)`,
          );
      }
      for (const [x, y] of [
        [m.x, m.y],
        [m.x + m.w, m.y],
        [m.x, m.y + m.h],
        [m.x + m.w, m.y + m.h],
      ]) {
        const ax = Math.abs(x - s.hex.x) / scale;
        const ay = Math.abs(y - s.hex.y) / scale;
        const roof = HEX_SIZE - (ax / (HEX_W / 2)) * (HEX_SIZE / 2);
        if (Math.max(ax - HEX_W / 2, ay - roof) > CORNER_OUT)
          bad.push(`${s.id}'s ${m.kind} outside its hex`);
      }
    }
  check(
    stacks.length === 12 && missing.length === 0 && bad.length === 0,
    `${label}: ${marks} marks of ${stacks.length} stacks on their own hexes, on no other head ${[...missing.map((m) => `no ${m}`), ...bad].join("; ")}`,
  );
  // Every text of the next frames, whoever draws it.
  const texts = await evaluate(`new Promise((ok) => {
    window.__texts = [];
    setTimeout(() => { const t = window.__texts; window.__texts = null; ok(t); }, 300);
  })`);
  const over = new Set();
  for (const t of texts)
    for (const o of stacks) {
      const mine = o.marks.some((m) => shared(m, t) > 0.5 * t.w * t.h);
      if (!mine && shared(t, o.head) / scale ** 2 > CORNER_ON)
        over.add(`"${t.text}" on ${o.id}'s head`);
    }
  check(
    texts.length >= 12 && over.size === 0,
    `${label}: no text drawn over another stack's head ${[...over].join("; ")}`,
  );
  return stacks;
}

async function crowd(base, size, scene) {
  const label = `${size.name} ${scene.name}`;
  await open(base + scene.url, size);
  await mouse({ x: 2, y: size.h - 2 });
  const stacks = await readable(label);
  const queue = await evaluate(`(() => {
    const q = document.querySelector('.bm-queue');
    const tiles = q.querySelectorAll('.bm-q').length;
    return { tiles, spills: q.scrollWidth > q.clientWidth + 1 };
  })()`);
  const all = await evaluate(`(async () => {
    const { turnQueue } = await import('/src/ui/battle/queue.ts');
    const s = window.__bmBattle.state();
    const shown = turnQueue(s, document.querySelectorAll('.bm-queue .bm-q').length);
    return s.stacks.filter((x) => x.count > 0 && !shown.some((e) => e.id === x.id)).map((x) => x.id);
  })()`);
  check(
    queue.tiles >= 12 && !queue.spills && all.length === 0,
    `${label}: every stack is in the turn order (${queue.tiles} tiles${queue.spills ? ", overflowing" : ""}) ${all.join(" ")}`,
  );
  await shot(`${size.name}-${scene.name}`);
  // An attack looked at, not made.
  const target = stacks.find((s) => s.id === scene.aim);
  const before = JSON.stringify(await battle("state()"));
  if (size.touch) await tap(target.hex);
  else await mouse(target.hex);
  check(
    JSON.stringify(await battle("state()")) === before,
    `${label}: ${size.touch ? "the first tap on" : "pointing at"} ${scene.aim} attacks nothing`,
  );
  const [tip, ...more] = await tips();
  check(
    tip !== undefined && /slain/.test(tip.text) && more.length === 0,
    `${label}: one forecast shows ("${tip?.text.split("\n")[0]}")`,
  );
  const hidden = stacks
    .filter((s) => tip !== undefined && shared(tip, s.head) > 0)
    .map((s) => s.id);
  check(hidden.length === 0, `${label}: it covers no head ${hidden.join(" ")}`);
  if (size.touch) {
    const says = await evaluate(
      "document.querySelector('.bm-status-text')?.textContent ?? ''",
    );
    check(
      /Tap again to attack/.test(tip?.text ?? "") &&
        /tap again/.test(says) &&
        (await battle("armed()")) !== null,
      `${label}: the forecast and the status line say what a second tap does ("${says}")`,
    );
  }
  await shot(`${size.name}-${scene.name}-aim`);
}

async function corpse(base, size) {
  await open(base + CORPSE, size);
  const dead = await battle("state().stacks.find((s) => s.count === 0)?.hex");
  const near = (await battle("marks()")).stacks.find((s) => s.id === "d0");
  const { scale } = await battle("marks()");
  if (!dead) return check(false, `${size.name}: no corpse on the board`);
  const p = { x: near.hex.x + HEX_W * scale, y: near.hex.y };
  await mouse(p);
  const idle = await tips();
  check(
    idle.some((t) => /Remains/.test(t.text)),
    `${size.name}: the corpse has its card while nothing is chosen`,
  );
  await evaluate(
    `void window.dispatchEvent(new KeyboardEvent("keydown", { key: "b", bubbles: true }))`,
  );
  await sleep(500);
  await mouse(await centre('.bm-book .sb-cell[data-spell="hot-rock"]'), true);
  await mouse(p);
  const cast = await battle("cast()");
  const cards = await tips();
  check(
    cast?.spell === "hot-rock" && cards.length === 0,
    `${size.name}: no card over the corpse while Hot Rock looks for its target ${cards.map((t) => t.text).join(" | ")}`,
  );
  await shot(`${size.name}-corpse`);
}

async function extraTurn(base, size, on) {
  await open(base + HEARTENED, size);
  const label = `${size.name} Heartened, the switch ${on ? "on" : "left alone"}`;
  const said = await evaluate(
    `document.querySelector('.bm-act[data-key="hearten"]')?.innerText ?? ''`,
  );
  if (!on)
    check(
      /extra turn/i.test(said) && /off/i.test(said),
      `${label}: it is off and named Extra turn ("${said.replace(/\s+/g, " ")}")`,
    );
  const press = size.touch ? tap : (p) => mouse(p, true);
  if (on) await press(await centre('.bm-act[data-key="hearten"]'));
  // A step to a free hex beside it, a plain move.
  const step = await evaluate(`(async () => {
    const { legalActions, hexDistance } = await import('/src/core/battle/index.ts');
    const s = window.__bmBattle.state();
    const me = s.stacks.find((x) => x.id === s.activeStackId);
    return legalActions(s).filter((a) => a.type === 'move' && a.swapWith === undefined)
      .map((a) => a.to).find((h) => h.row === me.hex.row && hexDistance(h, me.hex) === 2);
  })()`);
  const { scale, stacks } = await battle("marks()");
  const me = stacks.find((s) => s.id === "a4");
  const from = await battle("state().stacks.find((x) => x.id === 'a4').hex");
  const p = {
    x: me.hex.x + (step.col - from.col) * HEX_W * scale,
    y: me.hex.y,
  };
  await press(p);
  if (size.touch) await press(p);
  await until("the move", () =>
    battle(
      `state().stacks.find((x) => x.id === 'a4').hex.col === ${step.col} && !window.__bmBattle.animating()`,
    ),
  );
  const after = await evaluate(`(() => {
    const s = window.__bmBattle.state();
    const x = s.stacks.find((y) => y.id === 'a4');
    return {
      bears: x.conditions.some((c) => c.kind === 'heartened'),
      extra: x.extraTurnRound === s.round,
      active: s.activeStackId,
    };
  })()`);
  check(
    on
      ? !after.bears && after.extra && after.active === "a4"
      : after.bears && !after.extra,
    `${label}: a plain move ${on ? "gives it another turn" : "does not spend the extra turn"}`,
  );
}

/** The backdrop's pieces as they are drawn, on every ground. */
async function horizons() {
  const tall = await evaluate(`(async () => {
    const { BATTLE_SCENERY } = await import('/src/assets/battle-scenery.ts');
    const { slopedEnds, END_LOW } = await import('/src/render/battle/scenery.ts');
    const out = []; let n = 0;
    for (const [ground, art] of Object.entries(BATTLE_SCENERY))
      for (const { path } of art.horizon) {
        const img = new Image(); img.src = '/' + path.replace(/^\\//, ''); await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width; c.height = img.height;
        const g = c.getContext('2d'); g.drawImage(slopedEnds(img), 0, 0); n++;
        for (const x of [0, c.width - 1]) {
          const d = g.getImageData(x, 0, 1, c.height).data;
          let y = 0; while (y < c.height && d[y * 4 + 3] < 128) y++;
          if (c.height - y > END_LOW) out.push(ground + ' ' + path + ': ' + (c.height - y));
        }
      }
    return { n, out };
  })()`);
  check(
    tall.n >= 20 && tall.out.length === 0,
    `none of the ${tall.n} horizon pieces ends in a wall ${tall.out.join("; ")}`,
  );
}

try {
  mkdirSync(OUT, { recursive: true });
  const base = await start();
  for (const size of SIZES) {
    for (const scene of CROWDS) await crowd(base, size, scene);
    if (!size.touch) await corpse(base, size);
    await extraTurn(base, size, false);
    await extraTurn(base, size, true);
  }
  await horizons();
  check(
    errors.length === 0,
    `no page errors ${errors.slice(0, 3).join(" | ")}`,
  );
} catch (e) {
  failures.push(String(e));
  console.log(`FAIL ${e.stack ?? e}`);
} finally {
  cleanup();
}
console.log(
  failures.length === 0
    ? `crowded battle: ${passed} checks passed; pictures in ${OUT}`
    : `crowded battle: ${failures.length} FAILED, ${passed} passed; pictures in ${OUT}`,
);
process.exit(failures.length === 0 ? 0 : 1);
