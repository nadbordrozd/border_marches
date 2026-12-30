// The screen audit against a page of known faults (bead
// border_marches-bzc.321.2): every rule of screen-audit.mjs finds its fault,
// and leaves alone what is right and looks alike. Without this a rule that
// stopped working would pass for a game without faults.
//
//   node tests/ui/audit-check.mjs
import {
  check,
  evaluate,
  note,
  run,
  send,
  sleep,
  waitFor,
} from "./harness.mjs";
import { auditScreen } from "./screen-audit.mjs";

const STYLE = `
  body { margin: 0; overflow: hidden; font: 16px sans-serif; }
  div, button { position: absolute; box-sizing: border-box; }
  .box { width: 120px; height: 24px; overflow: hidden; white-space: nowrap; }
  .gm-backdrop { inset: 0; background: #000c; }`;

/** Each: what stands on the page, and the fault it is ("" for none). */
const CASES = [
  // Faults.
  [
    `<div class="box" style="left:10px;top:10px">Far too long for its little box</div>`,
    "cut: div.box",
  ],
  [
    `<div class="box" style="left:10px;top:10px;text-overflow:ellipsis">Far too long for its little box</div>`,
    "cut: div.box",
  ],
  [
    `<div class="box" style="left:10px;top:10px;height:28px;white-space:normal">Two lines of words in a box for one</div>`,
    "cut: div.box",
  ],
  [
    `<div class="box" style="left:10px;top:10px;height:auto;white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1">Two lines of words in a box for one</div>`,
    "cut: div.box",
  ],
  [
    `<div style="right:-60px;top:10px;white-space:nowrap">Past the edge of the window</div>`,
    'cut: div "Past',
  ],
  [
    `<button style="left:10px;bottom:-12px">New game</button>`,
    "outside: button",
  ],
  [`<button style="left:2000px;top:10px">Gone</button>`, "outside: button"],
  [
    `<div style="left:0;top:0;width:200px;height:60px;overflow:hidden"><button style="left:10px;top:40px;height:40px">Clipped</button></div>`,
    "outside: button",
  ],
  [
    `<button style="left:10px;top:10px;width:90px">One</button><button style="left:80px;top:10px;width:90px">Two</button>`,
    "overlap: button",
  ],
  [`<img src="data:image/png;base64,AAAA" style="width:20px">`, "picture: img"],
  [
    `<span class="gm-icon" data-fallback="true" data-kind="spell" data-id="none">?</span>`,
    "picture: span.gm-icon",
  ],
  [
    `<div class="gm-backdrop"><div class="box" style="left:10px;top:10px">In a dialog, and far too long</div></div>`,
    "cut: div.box",
  ],
  // No faults.
  [`<div class="box" style="left:10px;top:10px">Fits</div>`, ""],
  [
    `<div style="left:0;top:0;width:200px;height:50px;overflow:auto"><button style="top:100px;left:0">A scroll away</button></div>`,
    "",
  ],
  [
    `<div class="box" style="left:10px;top:10px">Far too long, but under a dialog</div><button style="left:10px;bottom:-12px">New game</button><div class="gm-backdrop"></div>`,
    "",
  ],
  [
    `<div class="box" style="left:10px;top:10px;visibility:hidden">Far too long, but hidden</div>`,
    "",
  ],
  [
    `<div style="width:1px;height:1px;overflow:hidden">For a screen reader</div>`,
    "",
  ],
  [
    `<button style="left:10px;top:10px;width:90px">One</button><button style="left:100px;top:10px;width:90px">Two</button>`,
    "",
  ],
];

/** Nothing moves on this page: the second and third look can come at once. */
const brief = () => sleep(20);

async function main() {
  await send("Page.navigate", {
    url: `data:text/html,${encodeURIComponent(`<!doctype html><title>audit</title><style>${STYLE}</style><body>`)}`,
  });
  await waitFor("document.title === 'audit'", "the page");
  for (const [html, want] of CASES) {
    await evaluate(`void (document.body.innerHTML = ${JSON.stringify(html)})`);
    const found = await auditScreen(evaluate, brief, "audit");
    const text = `${want || "no fault"} in ${html}: ${JSON.stringify(found)}`;
    check(
      want === "" ? found.length === 0 : found.some((f) => f.startsWith(want)),
      `expected ${text}`,
    );
  }
  await evaluate("window.__bmMissingArt = ['creature nobody']");
  const found = await auditScreen(evaluate, brief, "audit");
  check(
    found.some((f) => f.startsWith("picture: creature nobody")),
    `a drawing without art is named: ${JSON.stringify(found)}`,
  );
  note(`${CASES.length + 1} cases`);
}

await run("audit", main, { limit: 120 });
