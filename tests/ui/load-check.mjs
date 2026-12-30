/* global Buffer, URLSearchParams, WebSocket, console, fetch, process, setTimeout */
// What a player's first load costs (bead border_marches-bzc.284): one cold
// load of a production build in headless Chrome: what the title needs, then
// from the click on Start (or Continue) to the playable map, on a slowed connection. Not a
// simulation: a new game is made, nothing is played.
//
//   npm run build && node tests/ui/load-check.mjs [options]
//
//   --dist=<dir>        the build to serve (default dist)
//   --url=<url>         measure a site that already runs instead (nothing is
//                       served; the live site serves HTTP/2 as we do)
//   --kbps=4000         download speed, kilobits a second (0: not limited)
//   --latency=100       added to every request, ms
//   --query=<k=v&...>   the game's address (default: the title,
//                       New game, then Start with seed 7; an address with a
//                       seed and the like opens the New game screen itself)
//   --continue          press Continue (a game is made and saved first)
//   --dwell=0           ms on the menu before the click, as a player choosing
//   --fail=<text>       requests whose address holds this fail until the
//                       retry button is pressed (checks the error and retry)
//   --reduced           the system asks for reduced motion
//   --shots=<dir>       write screenshots of the loading screen and the map
//   --size=1280x800
//
// The server speaks HTTP/2 over TLS with a throwaway certificate and gzips
// text, as GitHub Pages does: over HTTP/1.1 Chrome opens six connections and
// a run would measure queueing that no player of the live site sees.
// Prints one JSON line and fails on a page error: a file the published build
// lacks shows here and nowhere else (the dev server has them all). Muted (--mute-audio, ?mute=1), its own profile.
import { execFileSync, spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createSecureServer } from "node:http2";
import { tmpdir } from "node:os";
import { extname, join, resolve, sep } from "node:path";
import { gzipSync } from "node:zlib";
import { awakeTimeout } from "./awake-timer.mjs";

const flags = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = /^--([a-z]+)(?:=(.*))?$/.exec(a);
    if (m === null) throw new Error(`unknown option ${a}`);
    return [m[1], m[2] ?? ""];
  }),
);
const DIST = resolve(flags.dist ?? "dist");
/** The most the title may need before it is whole (measured: see ui.md). */
const FIRST_KB = 760;
const KBPS = Number(flags.kbps ?? 4000);
const LATENCY = Number(flags.latency ?? 100);
const DWELL = Number(flags.dwell ?? 0);
const [W, H] = (flags.size ?? "1280x800").split("x").map(Number);
const SHOTS = flags.shots === undefined ? null : resolve(flags.shots);
const CHROME =
  process.env.CHROME ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const work = mkdtempSync(join(tmpdir(), "bm-load-"));
let server = null;
let chrome = null;

function cleanup() {
  chrome?.kill("SIGKILL");
  server?.close();
  try {
    rmSync(work, { recursive: true, force: true });
  } catch {
    // Chrome may still hold a file for a moment.
  }
}
// Limits count only the time the computer is awake.
const stopDeadline = awakeTimeout(120_000, () => {
  console.error("FAIL: load-check passed its 120 s limit");
  cleanup();
  process.exit(2);
});
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    cleanup();
    process.exit(130);
  });

// -------------------------------------------------------------- server
const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
};
const TEXT = new Set([".html", ".js", ".css", ".json", ".webmanifest"]);
async function serve() {
  if (!existsSync(join(DIST, "index.html")))
    throw new Error(`no build in ${DIST}: run npm run build`);
  const key = join(work, "key.pem");
  const cert = join(work, "cert.pem");
  execFileSync(
    "openssl",
    `req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=localhost -keyout ${key} -out ${cert}`.split(
      " ",
    ),
    { stdio: "ignore" },
  );
  server = createSecureServer({
    key: readFileSync(key),
    cert: readFileSync(cert),
    // MB a connection may hold; with the default (10) streams stall.
    maxSessionMemory: 1000,
  });
  server.on("stream", (stream, headers) => {
    stream.on("error", () => {});
    const path = decodeURIComponent(headers[":path"].split("?")[0]);
    const file = resolve(
      join(DIST, path.endsWith("/") ? `${path}index.html` : path),
    );
    if (!file.startsWith(DIST + sep) || !existsSync(file)) {
      stream.respond({ ":status": 404 });
      stream.end();
      return;
    }
    const ext = extname(file);
    let body = readFileSync(file);
    const head = {
      ":status": 200,
      "content-type": TYPES[ext] ?? "application/octet-stream",
      "cache-control": "max-age=600",
    };
    if (TEXT.has(ext)) {
      body = gzipSync(body);
      head["content-encoding"] = "gzip";
    }
    head["content-length"] = body.length;
    stream.respond(head);
    stream.end(body);
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  return `https://127.0.0.1:${server.address().port}/`;
}

// -------------------------------------------------------------- chrome
let ws = null;
let nextId = 1;
const pending = new Map();
const requests = new Map();
const pageErrors = [];
let sinceClick = false;
let failing = flags.fail !== undefined;

function send(method, params = {}) {
  const id = nextId++;
  return new Promise((ok, no) => {
    pending.set(id, { ok, no, method });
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
async function waitFor(expression, what, ms = 90_000) {
  let late = false;
  const cancel = awakeTimeout(ms, () => (late = true));
  try {
    while (!late) {
      if (await evaluate(`Boolean(${expression})`)) return;
      await sleep(25);
    }
  } finally {
    cancel();
  }
  throw new Error(`${what}: not within ${ms} ms`);
}
function onEvent({ method, params: p }) {
  if (method === "Network.requestWillBeSent") {
    if (!p.request.url.startsWith("http")) return;
    requests.set(p.requestId, {
      url: p.request.url,
      at: p.timestamp,
      click: sinceClick,
      bytes: 0,
      end: null,
    });
  } else if (method === "Network.responseReceived") {
    const r = requests.get(p.requestId);
    if (r === undefined) return;
    r.protocol = p.response.protocol;
    r.cached = p.response.fromDiskCache === true;
    if (p.response.status >= 400)
      pageErrors.push(`${p.response.status} for ${p.response.url}`);
    // ms from the request's start to its being sent and to its headers.
    const t = p.response.timing;
    if (t) {
      r.queued = Math.max(0, t.sendStart);
      r.wait = Math.max(0, t.receiveHeadersEnd - t.sendStart);
    }
  } else if (method === "Network.loadingFinished") {
    const r = requests.get(p.requestId);
    if (r === undefined) return;
    r.bytes = p.encodedDataLength;
    r.end = p.timestamp;
  } else if (method === "Fetch.requestPaused") {
    const bad = failing && p.request.url.includes(flags.fail);
    void send(bad ? "Fetch.failRequest" : "Fetch.continueRequest", {
      requestId: p.requestId,
      ...(bad ? { errorReason: "ConnectionFailed" } : {}),
    }).catch(() => {});
  } else if (method === "Runtime.exceptionThrown")
    pageErrors.push(
      p.exceptionDetails.exception?.description ?? p.exceptionDetails.text,
    );
}
async function startChrome() {
  chrome = spawn(
    CHROME,
    [
      "--headless=new",
      "--mute-audio",
      "--no-first-run",
      "--no-default-browser-check",
      "--hide-scrollbars",
      "--ignore-certificate-errors",
      "--remote-debugging-port=0",
      `--user-data-dir=${join(work, "profile")}`,
      `--window-size=${W},${H}`,
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  let target;
  for (let i = 0; i < 100 && !target; i++) {
    await sleep(100);
    try {
      const port = readFileSync(
        join(work, "profile", "DevToolsActivePort"),
        "utf8",
      ).split("\n")[0];
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      target = list.find((t) => t.type === "page");
    } catch {
      // Chrome is still starting.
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
    const p = pending.get(msg.id);
    if (p === undefined) onEvent(msg);
    else {
      pending.delete(msg.id);
      if (msg.error) p.no(new Error(`${p.method}: ${msg.error.message}`));
      else p.ok(msg.result);
    }
  };
}
async function shot(name) {
  if (SHOTS === null) return;
  mkdirSync(SHOTS, { recursive: true });
  const { data } = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(data, "base64"));
}

// Run in the page before its scripts: when the player pressed the button, how
// long until the page next painted (Event Timing: the wait for a busy page
// included), and when the map was first painted.
const PROBE = `(() => {
  const t = (window.__load = { click: null, feedback: null, playable: null, tasks: [] });
  addEventListener("click", (e) => {
    if (t.click === null && e.target.closest?.(".wt-start, .gm-menu-continue")) t.click = e.timeStamp;
  }, true);
  new PerformanceObserver((list) => {
    for (const e of list.getEntries())
      if (e.name === "click" && e.startTime === t.click) t.feedback = e.duration;
  }).observe({ type: "event", buffered: true, durationThreshold: 16 });
  // [start, length] of every task that held the page over 50 ms.
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) t.tasks.push([Math.round(e.startTime), Math.round(e.duration)]);
  }).observe({ type: "longtask", buffered: true });
  const painted = (then) => requestAnimationFrame(() => setTimeout(then, 0));
  const look = () => {
    if (window.__bmGame === undefined || document.querySelector(".gm-load") !== null)
      requestAnimationFrame(look);
    else painted(() => painted(() => (t.playable = performance.now())));
  };
  requestAnimationFrame(look);
})();`;

/** A real press of the mouse on the middle of an element. */
async function press(selector) {
  const [x, y] = await evaluate(`(() => {
    const e = document.querySelector(${JSON.stringify(selector)});
    e.scrollIntoView({ block: "nearest" });
    const r = e.getBoundingClientRect();
    return [r.x + r.width / 2, r.y + r.height / 2];
  })()`);
  for (const type of ["mousePressed", "mouseReleased"])
    await send("Input.dispatchMouseEvent", {
      type,
      x,
      y,
      button: "left",
      clickCount: 1,
    });
}

async function main() {
  const base = flags.url ?? (await serve());
  await startChrome();
  for (const domain of ["Runtime", "Page", "Network"])
    await send(`${domain}.enable`);
  await send("Emulation.setDeviceMetricsOverride", {
    width: W,
    height: H,
    deviceScaleFactor: 1,
    mobile: false,
  });
  if (flags.reduced !== undefined)
    await send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });
  const query = new URLSearchParams(flags.query ?? "");
  query.set("mute", "1");
  const address = `${base}?${query}`;
  const start =
    flags.continue === undefined ? ".wt-start" : ".gm-menu-continue";
  const toTable = async () => {
    await evaluate(`document.querySelector(".gm-menu-new").click()`);
    await waitFor(`document.querySelector(".wt-start")`, "the war table");
    if (flags.query === undefined)
      await evaluate(`(() => {
        const seed = document.querySelector(".wt-seed");
        seed.value = "7";
        seed.dispatchEvent(new Event("input"));
      })()`);
  };
  if (flags.continue !== undefined) {
    // Make and save the game first; its files are then dropped again.
    await send("Page.navigate", { url: address });
    await waitFor(`document.querySelector(".gm-menu-new")`, "the menu");
    await toTable();
    await evaluate(`document.querySelector(".wt-start").click()`);
    await waitFor(`localStorage.getItem("border-marches.save")`, "the save");
    await send("Page.navigate", { url: "about:blank" });
    await send("Network.clearBrowserCache");
    requests.clear();
  }
  await send("Page.addScriptToEvaluateOnNewDocument", { source: PROBE });
  await send("Network.emulateNetworkConditions", {
    offline: false,
    latency: LATENCY,
    downloadThroughput: KBPS === 0 ? -1 : (KBPS * 1000) / 8,
    uploadThroughput: -1,
  });
  if (flags.fail !== undefined)
    await send("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
  await send("Page.navigate", { url: address });
  await waitFor(`document.querySelector(".tl-board")`, "the title");
  await waitFor(
    `[...document.images].every((i) => i.complete)`,
    "the title's pictures",
  );
  // What came before the title was whole: the player's first download. On a
  // fast line the game's own files are already coming in behind the title by
  // the time this looks, so its last picture is the end of the count.
  const loaded = [...requests.values()].filter((r) => r.end !== null);
  const whole = Math.max(
    ...loaded.filter((r) => r.url.includes("/ui/title/")).map((r) => r.end),
  );
  if (!Number.isFinite(whole))
    pageErrors.push("the title loaded no picture: nothing to measure");
  const first = loaded.filter((r) => r.end <= whole);
  const firstKB = Math.round(first.reduce((n, r) => n + r.bytes, 0) / 1000);
  if (firstKB > FIRST_KB)
    pageErrors.push(`the title needs ${firstKB} KB, more than ${FIRST_KB}`);
  await shot("title");
  if (flags.continue === undefined) await toTable();
  await waitFor(`document.querySelector("${start}")`, start);
  await sleep(DWELL);
  await shot("menu");
  sinceClick = true;
  await press(start);
  await shot("loading-start");
  let retried = null;
  if (flags.fail !== undefined) {
    await waitFor(`document.querySelector(".gm-load-retry")`, "the retry");
    await sleep(100);
    await shot("loading-failed");
    retried = await evaluate(`document.querySelector(".gm-load").innerText`);
    failing = false;
    await press(".gm-load-retry");
  } else if (SHOTS !== null) {
    for (let k = 1; k <= 3; k++) {
      await sleep(900);
      if (await evaluate(`document.querySelector(".gm-load") !== null`))
        await shot(`loading-${k}`);
    }
  }
  await waitFor(`window.__load.playable`, "the map", 60_000).catch(
    async (error) => {
      const all = [...requests.values()];
      const open = all.filter((r) => r.end === null);
      const says = await evaluate(`document.getElementById("ui").innerText`);
      throw new Error(
        `${error.message}; ${open.length} of ${all.length} requests open (${open[0]?.url}); the page says ${says.slice(0, 400)}`,
      );
    },
  );
  await sleep(300);
  await shot("map");
  const t = await evaluate(`window.__load`);
  const all = [...requests.values()];
  const after = all.filter((r) => r.click);
  const real = after.filter((r) => r.cached !== true);
  const median = (key) => {
    const v = real
      .map((r) => r[key])
      .filter((x) => x !== undefined)
      .sort((a, b) => a - b);
    return Math.round(v[Math.floor(v.length / 2)] ?? 0);
  };
  const kb = (list) => Math.round(list.reduce((n, r) => n + r.bytes, 0) / 1000);
  const report = {
    protocol: all[0]?.protocol,
    kbps: KBPS,
    latency: LATENCY,
    firstKB,
    firstRequests: first.length,
    menuRequests: all.length - after.length,
    menuKB: kb(all.filter((r) => !r.click)),
    requests: real.length,
    KB: kb(real),
    totalRequests: all.length,
    totalKB: kb(all),
    feedbackMs: t.feedback,
    playableMs: Math.round(t.playable - t.click),
    lastFileMs: Math.round(
      1000 *
        (Math.max(...real.map((r) => r.end ?? r.at)) -
          Math.min(...real.map((r) => r.at))),
    ),
    medianQueuedMs: median("queued"),
    medianWaitMs: median("wait"),
    // The page's long tasks as [ms from the click, ms long].
    longTasks: t.tasks
      .map(([at, ms]) => [Math.round(at - t.click), ms])
      .filter(([at, ms]) => at + ms > 0 && at < t.playable - t.click),
    ...(retried === null ? {} : { failedText: retried }),
    ok: pageErrors.length === 0,
    failures: pageErrors,
  };
  if (SHOTS !== null)
    writeFileSync(join(SHOTS, "requests.json"), JSON.stringify(all, null, 1));
  console.log(JSON.stringify(report));
  if (!report.ok) process.exitCode = 1;
}

try {
  await main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  stopDeadline();
  cleanup();
}
