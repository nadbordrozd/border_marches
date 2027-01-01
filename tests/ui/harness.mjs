/* global Buffer, URL, WebSocket, console, fetch, performance, process, setTimeout */
// What every browser check shares (bead border_marches-bzc.321.2): the
// options, a muted headless Chrome with a profile of its own, the dev server,
// the DevTools calls, the log of what went wrong, and `shot`, which looks at
// the screen (screen-audit.mjs) before it takes its picture. One process, one
// browser, one page at a time.
//
// Options every check takes:
//   --url=<address>       a server that already runs (tests/ui/run.mjs starts
//                         one for all); without it the check starts its own
//   --out=<dir>           screenshots; default .orchestration/ui/<name>
//   --size=1280x800,...   window sizes; a "t" after one makes it a touch
//                         tablet (coarse pointer, no hover)
//   --timeout=<seconds>   the limit of the whole run
//   --pictures            also write pictures-<size>.json: per shot, every
//                         picture with its own size and the size it is drawn
//                         at (screen-pictures.mjs), and what the canvases
//                         drew since the shot before
//
// Every limit counts only the time the computer is awake (awake-timer.mjs).
// A check fails, by itself, on: an exception or console.error in the page, a
// request that failed or was answered with an error, a drawing the renderer
// had no picture for, and on every shot: an image that did not load, cut
// text, a button outside the window, two buttons over one another.
// The last line of the output is one JSON object: { ok, failures, ... }.
import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { awakeTimeout } from "./awake-timer.mjs";
import { auditScreen } from "./screen-audit.mjs";
import { lookAtPictures, watchCanvases } from "./screen-pictures.mjs";
import { startServer } from "./server.mjs";
import { tapAt, touchEvent } from "./touch.mjs";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------- options

/** `--name=value` and `--name` (an empty string) of the command line. */
export const flags = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = /^--([a-z]+)(?:=(.*))?$/.exec(a);
    if (m === null) throw new Error(`unknown option ${a} (see the file's top)`);
    return [m[1], m[2] ?? ""];
  }),
);

export function parseSize(text) {
  const m = /^(\d+)x(\d+)(t?)$/.exec(text);
  if (m === null) throw new Error(`bad size ${text}`);
  return { w: Number(m[1]), h: Number(m[2]), touch: m[3] === "t" };
}

// --------------------------------------------------------------- state

/** The folder of the screenshots, the server and the window now open. */
export let OUT = "";
export let BASE = "";
export let W = 0;
export let H = 0;
export let TOUCH = false;
/** The window as it stands in file names: 1280x800, 1024x768-touch. */
export let TAG = "";
/** Device pixels per CSS pixel. */
let DPR = 1;

export const shots = [];
export const failures = [];
export const skipped = [];
/** What the check is doing, for the message of a wait that runs out. */
let doing = "starting";
let name = "check";
let chrome = null;
let profile = null;
let server = null;
let ws = null;
let pageId = "";
let cdpPort = 0;
let nextId = 1;
let stopDeadline = () => {};
const pending = new Map();
/** Addresses of the requests under way, by DevTools request id. */
const requests = new Map();
/** Page errors a check provokes on purpose. */
let expected = () => false;

/** One line of the log, with the seconds since the check began. */
const say = (text) =>
  console.log(`- ${text}  (${(performance.now() / 1000).toFixed(1)} s)`);
export const note = (text) => say(`${text}`);
export function fail(what) {
  // The same fault in every frame or on every screen is one line.
  if (failures.includes(what)) return;
  failures.push(what);
  say(`FAIL ${what}`);
}
export const check = (ok, what) => {
  if (!ok) fail(what);
  return ok;
};
export function skip(what, why) {
  skipped.push(`${what}: ${why}`);
  say(`skipped ${what}: ${why}`);
}
/** Faults whose text matches are the check's own doing. */
export const expectErrors = (pattern) => {
  expected = (text) => pattern.test(text);
};
function pageError(kind, text) {
  if (!expected(text)) fail(`${kind}: ${text} (${doing})`);
}

// ------------------------------------------------------- start and stop

function removeProfile() {
  if (profile === null) return;
  try {
    // Chrome goes on writing for a moment after it is told to stop.
    rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  } catch {
    // The system's own cleaner takes the rest.
  }
}
function cleanup() {
  try {
    ws?.close();
  } catch {
    // closed
  }
  chrome?.kill("SIGKILL");
  void server?.close();
}
/** Waits for Chrome to end, so that its profile can go. */
async function stop() {
  const gone =
    chrome === null || chrome.exitCode !== null || chrome.signalCode !== null
      ? null
      : new Promise((r) => chrome.once("exit", r));
  cleanup();
  await Promise.race([gone, sleep(3000)]);
  removeProfile();
}

const summary = (more = {}) =>
  console.log(
    JSON.stringify({
      ok: failures.length === 0,
      name,
      out: OUT,
      shots: shots.length,
      failures,
      skipped,
      ...more,
    }),
  );

/**
 * Runs a check from its first page to its summary line and ends the process:
 * 0 when nothing failed, 1 when something did, 2 past the limit.
 */
export async function run(checkName, main, { sizes = "1280x800", limit } = {}) {
  name = checkName;
  OUT = resolve(flags.out ?? join(ROOT, ".orchestration/ui", name));
  mkdirSync(OUT, { recursive: true });
  const seconds = Number(flags.timeout ?? limit ?? 600);
  stopDeadline = awakeTimeout(
    seconds * 1000,
    () => {
      fail(`passed its ${seconds} s limit (${doing})`);
      summary({ timeout: true });
      cleanup();
      removeProfile();
      process.exit(2);
    },
    (ms) => note(`the computer slept for ${Math.round(ms / 1000)} s: ${doing}`),
  );
  for (const signal of ["SIGINT", "SIGTERM"])
    process.on(signal, () => {
      say(`stopped by ${signal} (${doing})`);
      cleanup();
      removeProfile();
      process.exit(130);
    });
  try {
    const list = (flags.size ?? sizes).split(",").map(parseSize);
    if (flags.url) BASE = flags.url;
    else {
      server = await startServer();
      BASE = server.url;
    }
    await startChrome();
    await setSize(list[0]);
    await main(list);
  } catch (error) {
    fail(`${error.message} (${doing})`);
    try {
      await picture(join(OUT, `failure-${TAG}.png`));
    } catch {
      // No page to look at.
    }
  }
  stopDeadline();
  summary();
  await stop();
  process.exit(failures.length === 0 ? 0 : 1);
}

// -------------------------------------------------------------- chrome

const CHROME =
  process.env.CHROME ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

/** `promise`, or an error once `ms` of awake time have passed. */
export function within(promise, ms, what) {
  return new Promise((ok, no) => {
    const cancel = awakeTimeout(ms, () =>
      no(new Error(`${what}: no answer in ${ms} ms`)),
    );
    promise.then(ok, no).finally(cancel);
  });
}
/** A request to the browser's own DevTools address. */
async function browserAsk(path, method = "GET") {
  const ask = fetch(`http://127.0.0.1:${cdpPort}${path}`, { method });
  return within(
    ask.then((r) => r.text()),
    20000,
    `browser ${path}`,
  );
}

async function startChrome() {
  if (!existsSync(CHROME))
    throw new Error(`no Chrome at ${CHROME} (set CHROME)`);
  profile = mkdtempSync(join(tmpdir(), `bm-${name}-`));
  chrome = spawn(
    CHROME,
    [
      "--headless=new",
      "--mute-audio",
      "--no-first-run",
      "--no-default-browser-check",
      "--hide-scrollbars",
      // Port 0: Chrome picks a free one and writes it into its profile.
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "--window-size=1280,1024",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  const portFile = join(profile, "DevToolsActivePort");
  let late = false;
  const cancel = awakeTimeout(60000, () => (late = true));
  try {
    for (;;) {
      if (late) throw new Error("Chrome did not start in 60 s");
      if (chrome.exitCode !== null) throw new Error("Chrome ended at once");
      await sleep(100);
      if (!existsSync(portFile)) continue;
      cdpPort = Number(readFileSync(portFile, "utf8").split("\n")[0]);
      if (!cdpPort) continue;
      const target = JSON.parse(
        await browserAsk("/json").catch(() => "[]"),
      ).find((t) => t.type === "page");
      if (target !== undefined) return await attach(target);
    }
  } finally {
    cancel();
  }
}

async function attach(target) {
  pageId = target.id;
  ws = new WebSocket(target.webSocketDebuggerUrl);
  const mine = ws;
  await within(
    new Promise((ok, no) => {
      ws.onopen = ok;
      ws.onerror = () => no(new Error("no connection to the page"));
    }),
    20000,
    "connection to the page",
  );
  ws.onclose = () => {
    if (mine !== ws) return;
    for (const p of pending.values()) p.no(new Error("the browser went away"));
    pending.clear();
  };
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    const p = pending.get(msg.id);
    if (p !== undefined) {
      pending.delete(msg.id);
      if (msg.error) p.no(new Error(`${p.method}: ${msg.error.message}`));
      else p.ok(msg.result);
    } else hear(msg);
  };
  requests.clear();
  await send("Runtime.enable");
  await send("Page.enable");
  await send("Network.enable");
  if (flags.pictures !== undefined)
    await send("Page.addScriptToEvaluateOnNewDocument", {
      source: `(${watchCanvases})()`,
    });
}

/** What the page tells unasked: its errors and its requests. */
function hear({ method, params }) {
  if (method === "Runtime.exceptionThrown") {
    const d = params.exceptionDetails;
    pageError("page error", d.exception?.description ?? d.text);
  } else if (method === "Runtime.consoleAPICalled") {
    if (params.type !== "error" && params.type !== "assert") return;
    pageError(
      "console error",
      params.args.map((a) => a.value ?? a.description).join(" "),
    );
  } else if (method === "Network.requestWillBeSent")
    requests.set(params.requestId, params.request.url);
  else if (method === "Network.responseReceived") {
    const { status, url } = params.response;
    if (status >= 400) pageError("request", `${status} for ${url}`);
  } else if (method === "Network.loadingFailed") {
    // A page that is left drops what it was still loading.
    if (params.canceled || params.errorText === "net::ERR_ABORTED") return;
    const url = requests.get(params.requestId) ?? "?";
    pageError("request", `${params.errorText} for ${url}`);
  }
}

/** One DevTools call; an error when it has no answer after `ms`. */
export function send(method, params = {}, ms = 30000) {
  const id = nextId++;
  const answer = new Promise((ok, no) => {
    pending.set(id, { method, ok, no });
  });
  ws.send(JSON.stringify({ id, method, params }));
  return within(answer, ms, method).finally(() => pending.delete(id));
}

/** A touch event with these fingers down, [x, y] each. */
export const touchAt = (type, points) => touchEvent(send, type, points);
/** A tap, short however busy the computer is; then `ms` of rest. */
export async function tap(x, y, ms = 0) {
  await tapAt(send, x, y);
  if (ms > 0) await sleep(ms);
}

export async function evaluate(expression) {
  const r = await send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  const d = r.exceptionDetails;
  if (d)
    throw new Error(
      `${expression.slice(0, 80)}: ${d.exception?.description ?? d.text}`,
    );
  return r.result.value;
}

/** Waits until the expression holds in the page; true, or an error. */
export async function waitFor(expression, what, timeout = 20000) {
  doing = `waiting for ${what}`;
  let late = false;
  const cancel = awakeTimeout(timeout, () => (late = true));
  try {
    for (;;) {
      if (await evaluate(`Boolean(${expression})`)) return true;
      if (late) throw new Error(`timed out waiting for ${what}`);
      await sleep(50);
    }
  } finally {
    cancel();
  }
}
/** Like waitFor, but answers false instead of throwing. */
export const waitMaybe = (expression, timeout) =>
  waitFor(expression, "an answer", timeout).catch(() => false);

/** The window's size, its input and the page's device pixel ratio. */
export async function setSize({ w, h, touch = false }, dpr = touch ? 2 : 1) {
  [W, H, TOUCH, DPR] = [w, h, touch, dpr];
  TAG = `${w}x${h}${touch ? "-touch" : ""}`;
  await send("Emulation.setDeviceMetricsOverride", {
    width: w,
    height: h,
    deviceScaleFactor: dpr,
    mobile: touch,
    ...(touch
      ? {
          screenOrientation:
            w > h
              ? { type: "landscapePrimary", angle: 90 }
              : { type: "portraitPrimary", angle: 0 },
        }
      : {}),
  });
  await send("Emulation.setTouchEmulationEnabled", {
    enabled: touch,
    maxTouchPoints: touch ? 5 : 1,
  });
}

/**
 * A new tab in place of the old one, at the size given. Headless Chrome's
 * touch emulator drops the next page's touches after a two-finger pinch (a
 * fault of the tab: the pinched page itself keeps working).
 */
export async function freshTab(size) {
  const old = pageId;
  const target = JSON.parse(await browserAsk("/json/new?about:blank", "PUT"));
  const last = ws;
  await attach(target);
  last.close();
  await browserAsk(`/json/close/${old}`).catch(() => {});
  await setSize(size);
}

// ---------------------------------------------------------------- page

/** Opens the game with these parameters, e.g. "?mute=1&size=S". */
export async function go(search) {
  const url = new URL(BASE);
  url.search = search;
  doing = `opening ${search}`;
  const r = await send("Page.navigate", { url: url.href });
  if (r.errorText) throw new Error(`${url.href}: ${r.errorText}`);
}

/** Two frames of the page: what was asked before is on the screen. */
export const frames = () =>
  evaluate(
    "new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))",
  );

/** A picture of the page as it is, without looking at it. */
export async function picture(file, clip) {
  const r = await send("Page.captureScreenshot", {
    format: "png",
    ...(clip ? { clip: { scale: 1, ...clip } } : {}),
  });
  writeFileSync(file, Buffer.from(r.data, "base64"));
  shots.push(file);
  say(`${file}`);
}

/**
 * Looks at the screen for the faults no screen may have (screen-audit.mjs)
 * and takes its picture, <label>-<size>.png.
 */
export async function shot(label, { clip, audit = true } = {}) {
  doing = `looking at ${label}`;
  await frames();
  if (audit)
    for (const fault of await auditScreen(evaluate, sleep, label)) {
      // A missing picture stays on the page's list: named once is enough.
      if (/^picture:/.test(fault) && failures.some((f) => f.endsWith(fault)))
        continue;
      fail(`${label} ${TAG}: ${fault}`);
    }
  if (flags.pictures !== undefined) await listPictures(label);
  await picture(join(OUT, `${label}-${TAG}.png`), clip);
}

const pictures = {};
async function listPictures(label) {
  const here = (pictures[`${TAG}@${DPR}`] ??= {});
  here[label] = {
    page: await evaluate(`(${lookAtPictures})([])`),
    canvas: await evaluate("window.__bmDrawn?.() ?? []"),
  };
  writeFileSync(
    join(OUT, `pictures-${TAG}@${DPR}.json`),
    `${JSON.stringify(here)}\n`,
  );
}

// ---------------------------------------------------------------- game

export const game = (expr) => evaluate(`window.__bmGame.${expr}`);
export const idle = () =>
  waitFor("window.__bmGame && !window.__bmGame.busy()", "idle", 60000);

/** Idle, and what floats over the map at the start of a turn is gone. */
export async function quiet() {
  await idle();
  await sleep(400);
  await waitFor(
    "!document.querySelector('.gm-toast, .gm-daybanner')",
    "the messages to fade",
  );
}

/** A key as the game hears it, from a script. */
export const key = (k) =>
  evaluate(
    `window.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true }))`,
  );
/** Clicks the first enabled element of `selector` starting with `text`. */
export const clickText = (selector, text) =>
  evaluate(`(() => {
    const b = [...document.querySelectorAll(${JSON.stringify(selector)})]
      .find((n) => n.textContent.trim().startsWith(${JSON.stringify(text)}) && !n.disabled);
    if (!b) return false;
    b.click();
    return true;
  })()`);

/** The title, once its choices can be used. */
export async function openMenu(search = "?mute=1") {
  await go(search);
  await waitFor("document.querySelector('.gm-menu .tl-board')", "main menu");
}
/**
 * The New game screen with its map drawn. An address that names a seed, a
 * size and the like opens it itself; else the title's board does.
 */
export async function openNewGame(search = "?mute=1") {
  await openMenu(search);
  await evaluate("document.querySelector('.gm-menu-new').click()");
  await tableReady();
}
/** Waits until the New game screen's map is drawn. */
export const tableReady = () =>
  waitFor(
    "document.querySelector('.wt-map-box:not(.wt-waiting) .wt-map-paint')",
    "the war table's map",
    30000,
  );
/** Edits the stored save in the page (a function body over `s`). */
export const editSave = (body) =>
  evaluate(`(async () => {
    const raw = JSON.parse(localStorage.getItem('border-marches.save'));
    const s = raw.state;
    ${body}
    localStorage.setItem('border-marches.save', JSON.stringify(raw));
  })()`);
/** Continue on the menu that is open; the map once it is there. */
export async function pressContinue() {
  if (!(await clickText(".gm-menu button", "Continue")))
    throw new Error("no Continue button on the menu");
  await waitFor("window.__bmGame", "adventure screen", 60000);
}
