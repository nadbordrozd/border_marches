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
// The harness's own look at every picture comes on top (harness.mjs).
import {
  TAG,
  TOUCH,
  evaluate,
  fail,
  go,
  note,
  run,
  send,
  setSize,
  shot,
  sleep,
  waitFor,
} from "./harness.mjs";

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

function check(ok, what) {
  if (ok) note(`ok ${what}`);
  else fail(what);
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

async function open(search) {
  await go(search);
  await waitFor(
    "window.__bmBattle && window.__bmBattle.marks().stacks.length",
    "the battle",
    40000,
  );
  await waitFor(
    "document.fonts.status === 'loaded' && !window.__bmBattle.animating()",
    "the pictures",
    40000,
  );
  await sleep(700);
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

async function crowd(size, scene) {
  const label = `${TAG} ${scene.name}`;
  await open(scene.url);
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
  await shot(scene.name);
  // An attack looked at, not made.
  const target = stacks.find((s) => s.id === scene.aim);
  const before = JSON.stringify(await battle("state()"));
  if (TOUCH) await tap(target.hex);
  else await mouse(target.hex);
  check(
    JSON.stringify(await battle("state()")) === before,
    `${label}: ${TOUCH ? "the first tap on" : "pointing at"} ${scene.aim} attacks nothing`,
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
  if (TOUCH) {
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
  await shot(`${scene.name}-aim`);
}

async function corpse() {
  await open(CORPSE);
  const dead = await battle("state().stacks.find((s) => s.count === 0)?.hex");
  const near = (await battle("marks()")).stacks.find((s) => s.id === "d0");
  const { scale } = await battle("marks()");
  if (!dead) return check(false, `${TAG}: no corpse on the board`);
  const p = { x: near.hex.x + HEX_W * scale, y: near.hex.y };
  await mouse(p);
  const idle = await tips();
  check(
    idle.some((t) => /Remains/.test(t.text)),
    `${TAG}: the corpse has its card while nothing is chosen`,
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
    `${TAG}: no card over the corpse while Hot Rock looks for its target ${cards.map((t) => t.text).join(" | ")}`,
  );
  await shot("corpse");
}

async function extraTurn(on) {
  await open(HEARTENED);
  const label = `${TAG} Heartened, the switch ${on ? "on" : "left alone"}`;
  const said = await evaluate(
    `document.querySelector('.bm-act[data-key="hearten"]')?.getAttribute('aria-label') ?? ''`,
  );
  if (!on)
    check(
      /extra turn: saved/i.test(said),
      `${label}: it is off and named Extra turn ("${said.replace(/\s+/g, " ")}")`,
    );
  const press = TOUCH ? tap : (p) => mouse(p, true);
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
  if (TOUCH) await press(p);
  await waitFor(
    `window.__bmBattle.state().stacks.find((x) => x.id === 'a4').hex.col === ${step.col} && !window.__bmBattle.animating()`,
    "the move",
    40000,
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

async function main(sizes) {
  await send("Page.addScriptToEvaluateOnNewDocument", { source: HOOK });
  for (const size of sizes) {
    await setSize(size);
    for (const scene of CROWDS) await crowd(size, scene);
    if (!TOUCH) await corpse();
    await extraTurn(false);
    await extraTurn(true);
  }
  await horizons();
}

await run("crowded-battle", main, { sizes: "1280x800,1920x1080,1024x768t" });
