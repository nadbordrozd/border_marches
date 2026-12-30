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

/** A picture of 40 x 40 drawn at `w` x `h`, sharp unless `smooth`. */
const drawn = (w, h = w, smooth = false) =>
  `<canvas width="40" height="40" style="display:block;width:${w}px;height:${h}px;image-rendering:${smooth ? "auto" : "pixelated"}"></canvas>`;
/** One pixel, for a picture CSS lays under something. */
const DOT =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
/** A painted screen's stage drawn at `k`, with `inside` on it. */
const staged = (k, inside) =>
  `<div class="ps-backdrop"><div class="ps-stage" style="scale:${k}">${inside}</div></div>`;
const under = (size) =>
  `<div style="left:10px;top:10px;width:90px;height:90px;image-rendering:pixelated;background-image:linear-gradient(rgb(0 0 0 / 10%), rgb(0, 0, 0)), url('${DOT}');background-size:50px 50px, ${size}"></div>`;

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
  [drawn(60), "scale: canvas, canvas (40x40) at 1.5: no whole size"],
  [drawn(33), "scale: canvas, canvas (40x40) at 0.825: no whole size"],
  [drawn(20), "scale: canvas, canvas (40x40) at 0.5: pixels dropped"],
  [drawn(80, 80, true), "scale: canvas, canvas (40x40) at 2: blurred"],
  [drawn(80, 40), "scale: canvas, canvas (40x40) at 2 x 1: stretched"],
  [drawn(120), "scale: canvas, canvas (40x40) at 3: too large"],
  [
    `<div style="transform:scale(1.5)">${drawn(40)}</div>`,
    "scale: canvas, canvas (40x40) at 1.5: no whole size",
  ],
  [
    `<div style="zoom:0.7">${drawn(40, 40, true)}</div>`,
    "scale: canvas, canvas (40x40) at 0.7: no whole size",
  ],
  [under("5px 5px"), "scale: div background"],
  // On a painted screen a picture is measured against its stage.
  [
    staged(2, drawn(60)),
    "scale: .ps-stage > canvas, canvas (40x40) at 1.5 on a stage at 2: larger than its neighbours",
  ],
  [
    staged(1, drawn(80)),
    "scale: .ps-stage > canvas, canvas (40x40) at 2 on a stage at 1: larger than its neighbours",
  ],
  [
    staged(0.9, drawn(30, 30, true)),
    "scale: .ps-stage > canvas, canvas (40x40) at 0.75 on a stage at 0.9: no whole size",
  ],
  [
    staged(0.9, drawn(40)),
    "scale: .ps-stage > canvas, canvas (40x40) at 1 on a stage at 0.9: pixels dropped",
  ],
  [
    staged(1.3, drawn(40)),
    "scale: .ps-stage > canvas, canvas (40x40) at 1 on a stage at 1.3: the stage has no whole size",
  ],
  // No faults.
  [drawn(40), ""],
  [staged(3, drawn(40)), ""],
  [staged(0.9, drawn(40, 40, true)), ""],
  [staged(2, drawn(20, 20, true)), ""],
  [staged(2, `<div class="box">Fits its box</div>`), ""],
  [
    staged(2, `<div class="box">Far too long for its little box</div>`),
    "cut: div.box",
  ],
  [drawn(80), ""],
  [drawn(20, 20, true), ""],
  [`<div style="zoom:2">${drawn(40)}</div>`, ""],
  [under("2px 2px"), ""],
  [`${drawn(60)}<div class="gm-backdrop"></div>`, ""],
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
