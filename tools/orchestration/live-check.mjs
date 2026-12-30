// The browser half of live-check.sh, which describes the output and exit codes.
//
//   node live-check.mjs <site-url> <screens-dir> [<sha> <deployed-since-iso>]
//
// Opens three pages in headless Chrome (muted, a throwaway profile, a fresh
// query parameter against caches). A page fails on a console error, an
// uncaught exception, a failed request, or when what it should show is
// missing. A failing round is repeated once, so that one lost request does not
// count as a broken game.
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { awakeTimeout } from "../../tests/ui/awake-timer.mjs";

const [SITE, SHOTS, SHA, SINCE] = process.argv.slice(2);
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const [W, H] = [1280, 800];
const PAGE_MS = 90_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** The check itself could not run: says nothing about the game. */
class Unchecked extends Error {}

/** A visible element that lies at least partly inside the window. */
const SEEN = `((s) => [...document.querySelectorAll(s)].some((e) => {
  const r = e.getBoundingClientRect();
  return e.checkVisibility() && r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight;
}))`;
/** A canvas with a real picture on it, not one flat colour. */
const DRAWN = `((s) => [...document.querySelectorAll(s)].some((c) => {
  if (c.width === 0 || c.height === 0) return false;
  const t = new OffscreenCanvas(48, 48).getContext("2d");
  t.drawImage(c, 0, 0, 48, 48);
  return new Set(new Uint32Array(t.getImageData(0, 0, 48, 48).data.buffer)).size > 16;
}))`;
const PAGES = [
  { name: "menu", query: "", ready: [["the New game button", `${SEEN}(".gm-menu-new")`]] },
  {
    name: "map",
    query: "map=grand-tour&autostart=1",
    ready: [
      ["the started game", `window.__bmGame && !document.querySelector(".gm-load")`],
      ["the map's canvas", `${SEEN}("canvas") && ${DRAWN}("canvas")`],
    ],
  },
  {
    name: "battle",
    query: "view=battle&scenario=realm&steps=0",
    ready: [
      ["the battle", `window.__bmBattle`],
      ["the battle's canvas", `${SEEN}(".bm-battle canvas") && ${DRAWN}(".bm-battle canvas")`],
    ],
  },
];

/** Waits until the site serves the new build; returns a problem or null. */
async function siteAnswers() {
  let served = "";
  for (let i = 0; i < 20; i++) {
    let r;
    try {
      r = await fetch(`${SITE}?check=${Date.now()}`, { method: "HEAD", signal: AbortSignal.timeout(20_000) });
    } catch (error) {
      if (i < 3) {
        await sleep(5000);
        continue;
      }
      throw new Unchecked(`cannot reach the site (${error.cause?.code ?? error.message})`);
    }
    if (!r.ok) {
      if (i < 3) {
        await sleep(5000);
        continue;
      }
      return `site: the address answers ${r.status}`;
    }
    served = r.headers.get("last-modified") ?? "";
    if (SINCE === undefined || !(Date.parse(served) < Date.parse(SINCE))) return null;
    await sleep(10_000);
  }
  return `deploy: the site still serves the build of ${served}`;
}

async function openChrome(profile) {
  const chrome = spawn(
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
  let failed = null;
  chrome.on("error", (error) => (failed = error.message));
  for (let i = 0; i < 150 && failed === null; i++) {
    await sleep(100);
    try {
      const port = readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0];
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      const target = list.find((t) => t.type === "page");
      if (target) return { chrome, address: target.webSocketDebuggerUrl };
    } catch {
      // Chrome is still starting.
    }
  }
  chrome.kill("SIGKILL");
  throw new Unchecked(`Chrome did not start${failed === null ? "" : ` (${failed})`}`);
}

/** Opens every page once; returns the problems found, first page first. */
async function round() {
  const profile = mkdtempSync(join(tmpdir(), "bm-live-"));
  let chrome = null;
  let ws = null;
  try {
    const opened = await openChrome(profile);
    chrome = opened.chrome;
    ws = new WebSocket(opened.address);
    await new Promise((ok, no) => {
      ws.onopen = ok;
      ws.onerror = () => no(new Unchecked("Chrome's debugging port did not answer"));
    });

    let nextId = 1;
    let faults = [];
    const pending = new Map();
    const open = new Map();
    const send = (method, params = {}) =>
      new Promise((ok, no) => {
        const id = nextId++;
        pending.set(id, { ok, no });
        ws.send(JSON.stringify({ id, method, params }));
      });
    const short = (url) => url.replace(SITE, "").split("?")[0] || "the page";
    ws.onmessage = (event) => {
      const { id, result, error, method, params: p } = JSON.parse(event.data);
      if (id !== undefined) {
        const waiting = pending.get(id);
        pending.delete(id);
        if (error) waiting?.no(new Error(error.message));
        else waiting?.ok(result);
      } else if (method === "Network.requestWillBeSent") open.set(p.requestId, p.request.url);
      else if (method === "Network.responseReceived") {
        open.delete(p.requestId);
        if (p.response.status >= 400) faults.push(`${short(p.response.url)} answers ${p.response.status}`);
      } else if (method === "Network.loadingFailed") {
        if (!p.canceled) faults.push(`${short(open.get(p.requestId) ?? "a file")} failed: ${p.errorText}`);
        open.delete(p.requestId);
      } else if (method === "Runtime.exceptionThrown")
        faults.push(`error: ${p.exceptionDetails.exception?.description ?? p.exceptionDetails.text}`);
      else if (method === "Runtime.consoleAPICalled" && p.type === "error")
        faults.push(`console error: ${p.args.map((a) => a.value ?? a.description).join(" ")}`);
      // Failed requests are named above; the browser's own line repeats them.
      else if (method === "Log.entryAdded" && p.entry.level === "error" && p.entry.source !== "network")
        faults.push(`console error: ${p.entry.text}`);
    };
    const holds = async (expression) => {
      const r = await send("Runtime.evaluate", { expression: `Boolean(${expression})`, returnByValue: true });
      // While a page is being replaced there may be no document to ask.
      return r.exceptionDetails === undefined && r.result.value === true;
    };
    const visit = async ({ name, query, ready }) => {
      await send("Page.navigate", { url: "about:blank" });
      await sleep(200);
      faults = [];
      open.clear();
      const url = `${SITE}?${query}${query ? "&" : ""}mute=1&check=${Date.now()}`;
      let missing = "an answer from the page";
      let stop;
      const late = new Promise((ok) => (stop = awakeTimeout(PAGE_MS, () => ok("late"))));
      let over = false;
      const work = async () => {
        await send("Page.navigate", { url });
        for (const [what, test] of ready) {
          missing = what;
          while (!over && !(await holds(test))) await sleep(200);
        }
        missing = null;
        // Pictures asked for after the first paint count too: done once 2 s
        // pass with every request answered, or 6 s without any news.
        let seen = "";
        for (let quiet = 0; !over && quiet < (open.size === 0 ? 10 : 30); ) {
          await sleep(200);
          const now = [...open.keys()].join();
          quiet = now === seen ? quiet + 1 : 0;
          seen = now;
        }
        // Chrome reports no answer for a worker's script: ask for it directly.
        for (const file of open.values()) {
          if (!file.startsWith("http")) continue;
          const status = await fetch(file, { method: "HEAD", signal: AbortSignal.timeout(20_000) }).then(
            (r) => r.status,
            (error) => error.message,
          );
          if (status !== 200) faults.push(`${short(file)} answers ${status}`);
        }
        if (over) return;
        const { data } = await send("Page.captureScreenshot", { format: "png" });
        writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(data, "base64"));
      };
      const running = work();
      running.catch(() => {});
      const end = await Promise.race([running, late]);
      stop();
      over = true;
      if (end === "late")
        faults.push(
          missing === null
            ? `still asking for files after ${PAGE_MS / 1000} s`
            : `${missing} is missing after ${PAGE_MS / 1000} s`,
        );
      return faults.map((f) => `${name}: ${f}`);
    };

    for (const domain of ["Runtime", "Page", "Network", "Log"]) await send(`${domain}.enable`);
    await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    const problems = [];
    for (const page of PAGES) problems.push(...(await visit(page)));
    return problems;
  } finally {
    ws?.close();
    if (chrome !== null) {
      const gone = new Promise((ok) => chrome.on("exit", ok));
      chrome.kill();
      await Promise.race([gone, sleep(3000)]);
    }
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

function finish(code, line) {
  console.log(line.replace(/\s+/g, " ").slice(0, 600));
  process.exit(code);
}

try {
  mkdirSync(SHOTS, { recursive: true });
  const unanswered = await siteAnswers();
  if (unanswered !== null) finish(1, `BROKEN ${unanswered}`);
  const first = await round();
  const problems = first.length === 0 ? first : await round();
  const which = SHA === undefined ? SITE : SHA;
  if (problems.length > 0)
    finish(1, `BROKEN site: ${problems[0]}${problems.length > 1 ? ` (and ${problems.length - 1} more)` : ""} (${which})`);
  finish(0, `OK ${which}: menu, map and battle${first.length > 0 ? ` (second try; the first: ${first[0]})` : ""}`);
} catch (error) {
  finish(2, `UNCHECKED ${error.message}`);
}
