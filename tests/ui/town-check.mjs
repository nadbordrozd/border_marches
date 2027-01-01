/* global Buffer, console */
// The town screen in its real states (bead border_marches-bzc.275), on
// hand-built saves. Not a simulation: no turn ends and no battles; one
// building is built, one creature recruited and one ship bought.
//
//   node tests/ui/town-check.mjs [--out=<dir>] [--size=1280x800,1440x900]
//                                [--only=start,build]   (shots by prefix)
//                                [--part=life]   (the moving parts alone)
//                                [--part=towns]  (the painted towns alone)
//                                [--part=rooms]  (tavern, yard, dwellings)
//
// Headless system Chrome, muted (--mute-audio, ?mute=1), its own Vite,
// profile and DevTools port. At every size, of every state: nothing
// scrolls or leaves the window, no text is under 13 px, no words are cut
// (names that may be, end in an ellipsis: the hero's and the town's).
// Shots (file <name>-<W>x<H>.png): start (day 1), start-build,
// start-recruit, start-site (a building site pointed at) and
// start-site-card, poor and poor-build (short of resources), today and
// today-build (built today), tavern, market, guild, full (every building, both armies full, a
// long name), full-build, full-recruit, picked (a stack picked up),
// hold (a town of no faction), faction-<id> and faction-<id>-build,
// coastal, coastal-build, bought (the dock taken), landlocked-build; and
// of each painted town, inland and on the coast, with and without a hero,
// town-<id>-{start,full}[-coast][-hero]: no building, sign or count is cut
// at the picture's edges. A full one shows its Magic Guild at the highest
// level painted, also where the rules stop lower (bead bzc.305).
// The moving parts of every painted town (bead bzc.283): they run, cost less
// than 2 ms of script a frame, and stand still under a dialog, in a hidden
// tab, with either setting off and after the town is left. With --part=life,
// also 8 frames of each half a second apart (life-<id>.png, a strip of the
// places in LIFE_CROPS) and the whole town (life-<id>-full).
// Prints one JSON line; exits non-zero on a page error or a failed check.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  H,
  OUT,
  W,
  check,
  evaluate,
  flags,
  idle,
  key as gameKey,
  openMenu,
  pressContinue,
  run,
  send,
  setSize,
  shot as look,
  shots,
  sleep,
  waitFor,
} from "./harness.mjs";
import {
  blank,
  composite,
  decodePng,
  encodePng,
} from "../../tools/art/lib/png.mjs";

const ONLY = flags.only === undefined ? null : flags.only.split(",");

async function shot(name) {
  if (ONLY !== null && !ONLY.some((o) => name.startsWith(o))) return;
  await sleep(350);
  await look(name);
}

const FACTIONS = [
  "humans",
  "undead",
  "goblins",
  "candy",
  "dwarves",
  "lost-world",
];

/**
 * A hand-built save: the human's towns, one of each faction and one of
 * none; with `naval`, a sea to the east with a town of each faction on it
 * and one more ("inland") away from it. Built in the page from the game's
 * own modules.
 */
const save = (naval) => `(async () => {
  const g = await import('/src/core/game/index.ts');
  const save = await import('/src/ui/save.ts');
  const naval = ${naval};
  const W = 36, H = naval ? 46 : 18;
  const cells = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const sea = naval && x >= 27 && x <= 33;
    cells.push(sea
      ? { terrain: 'water', obstacle: 'none', road: false }
      : { terrain: 'grass', obstacle: (x === 0 || x === W - 1 || y === 0 || y === H - 1) ? 'mountain' : 'none', road: false });
  }
  const obj = (id, kind, x, y, data, w = 1, h = 1, blocked = []) =>
    ({ id, kind, x, y, footprint: { w, h }, blocked, data });
  const town = (id, faction, x, y, owner) => obj(id, 'town', x, y, { faction, ...(owner === undefined ? {} : { owner }) }, 3, 2,
    [[x - 1, y - 1], [x, y - 1], [x + 1, y - 1], [x - 1, y], [x + 1, y]]);
  const map = {
    width: W, height: H, seed: 275, ...(naval ? { naval: true } : {}), cells,
    objects: [
      town('humans', 'humans', 24, 9, 0),
      ...(naval
        ? [
            town('undead', 'undead', 24, 18), town('goblins', 'goblins', 24, 24),
            town('candy', 'candy', 24, 30), town('dwarves', 'dwarves', 24, 36),
            town('lost-world', 'lost-world', 24, 42), town('inland', 'goblins', 9, 4),
          ]
        : [
            town('undead', 'undead', 4, 4), town('goblins', 'goblins', 9, 4),
            town('candy', 'candy', 14, 4), town('dwarves', 'dwarves', 4, 12),
            town('lost-world', 'lost-world', 9, 12), town('hold', 'neutral', 14, 12),
          ]),
      obj('hero-start-0', 'hero-start', 24, 13, { player: 0 }),
    ],
  };
  const s = g.newGame(map, { players: [{ kind: 'human', faction: 'humans' }] });
  s.players[0].explored = s.players[0].explored.map(() => true);
  for (const t of Object.values(s.towns)) t.owner = 0;
  save.saveGame(localStorage, s);
  return { docks: Object.keys(s.towns).filter((id) => g.townDock(s.map, id) !== null) };
})()`;

/** Loads a save into the game. */
async function load(naval) {
  await openMenu();
  const made = await evaluate(save(naval));
  await openMenu();
  await pressContinue();
  await idle();
  // The state as it starts, put back before each step.
  await evaluate("window.__start = structuredClone(window.__bmGame.state())");
  return made;
}

const key = async (k) => {
  await gameKey(k);
  await sleep(250);
};
const has = (sel) =>
  evaluate(`Boolean(document.querySelector(${JSON.stringify(sel)}))`);
const text = (sel) =>
  evaluate(
    `document.querySelector(${JSON.stringify(sel)})?.innerText.replace(/\\s+/g, ' ').trim() ?? null`,
  );
const click = async (sel) => {
  const ok = await evaluate(`(() => {
    const n = document.querySelector(${JSON.stringify(sel)});
    if (!n || n.disabled) return false;
    n.click();
    return true;
  })()`);
  check(ok, `${sel} can be clicked`);
  await sleep(300);
};

/** Opens a town after `patch` (a body over s, t: the town, p, h: the hero). */
async function open(id, patch = "", rest = 350) {
  if (await has(".gm-town")) await closeTown();
  await evaluate(`(async () => {
    const s = window.__bmGame.state();
    Object.assign(s, structuredClone(window.__start));
    const t = s.towns[${JSON.stringify(id)}];
    const p = s.players[0];
    const h = s.heroes[0];
    const data = await import('/src/data/factions.ts');
    const tree = data.townTree(t.faction);
    const o = s.map.objects.find((x) => x.id === t.id);
    const visit = () => { h.x = o.x; h.y = o.y; };
    const stack = (creature, count) => ({ creature, count });
    const all = (ids) => {
      t.buildings = ids;
      for (const b of ids) {
        const c = tree.buildings[b].dwelling;
        if (c) t.dwellings[c] = { available: 7, remainder: 0 };
      }
    };
    ${patch}
    window.__bmGame.openTown(${JSON.stringify(id)});
  })()`);
  await waitFor("document.querySelector('.gm-town')", `town ${id}`);
  await sleep(rest);
}
async function closeTown() {
  for (let i = 0; i < 4 && (await has(".gm-town")); i++) await key("Escape");
  await waitFor("!document.querySelector('.gm-town')", "town closed");
}

/** Everything in the window, unscrolled, uncut, 13 px or larger. */
async function fits(name) {
  const bad = await evaluate(`(() => {
    const out = [];
    const tops = [...document.querySelectorAll('.gm-backdrop:not(.gm-closing)')];
    const root = tops.at(-1) ?? document.querySelector('.gm-town');
    const label = (n) => (n.className || n.tagName).toString().split(' ').slice(0, 2).join('.') + ' "' + n.textContent.trim().slice(0, 24) + '"';
    const inPicture = (n) => n.closest('.gm-town-scene') !== null;
    for (const n of root.querySelectorAll('*')) {
      if (inPicture(n) || n.closest('.gm-toasts, .ps-room, .mu-ground')) continue;
      const r = n.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const css = getComputedStyle(n);
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) {
        if (!n.closest('.hs-army-slot')) out.push('outside: ' + label(n));
      }
      if (/auto|scroll/.test(css.overflowY) && n.scrollHeight > n.clientHeight + 1) out.push('scrolls: ' + label(n));
      const words = [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim() !== '');
      if (!words) continue;
      if (parseFloat(css.fontSize) < 13 && !n.classList.contains('gm-kbd')) out.push(css.fontSize + ': ' + label(n));
      if (css.webkitLineClamp !== 'none') out.push('clamped: ' + label(n));
      if (n.scrollWidth > n.clientWidth + 1 && css.display !== 'inline' && css.overflowX === 'hidden') out.push('cut: ' + label(n));
    }
    return [...new Set(out)].slice(0, 12);
  })()`);
  const names = bad.filter((b) => !/^cut: gm-town-(army-caption|name)/.test(b));
  check(names.length === 0, `${name} ${W}x${H}: ${names.join("; ")}`);
}
/**
 * The painted town's stage: about 2.2 to 2.4 times as wide as high, no
 * building, sign or count cut at its edges (a piece's canvas has a rim of
 * 2 panorama pixels round the sprite).
 */
async function staged(name) {
  const stage = await evaluate(`(() => {
    const view = document.querySelector('.gm-pano');
    // A painted room hides the town.
    if (!view || document.querySelector('.ps-stage')) return null;
    const box = view.getBoundingClientRect();
    const rim = (2 * view.querySelector('.gm-pano-world').getBoundingClientRect().height) / 336;
    const cut = [...view.querySelectorAll('.gm-pano-piece, .gm-pano-sign, .gm-pano-badge')].filter((n) => {
      const r = n.getBoundingClientRect();
      const by = n.classList.contains('gm-pano-badge') ? 0 : rim;
      return r.width > 0 && (r.left < box.left - by || r.right > box.right + by || r.top < box.top - by || r.bottom > box.bottom + by);
    }).map((n) => n.dataset.building ?? n.dataset.plot);
    return { shape: box.width / box.height, cut };
  })()`);
  if (stage === null) return;
  check(
    stage.shape > 2.15 && stage.shape < 2.45 && stage.cut.length === 0,
    `${name} ${W}x${H}: stage ${stage.shape.toFixed(2)}, cut: ${stage.cut.join(", ")}`,
  );
}

/** Every painted town as it starts and full, with a hero and without. */
async function paintedTowns(coast) {
  for (const f of FACTIONS)
    for (const state of ["start", "full"])
      for (const hero of [false, true]) {
        await open(
          f,
          `p.resources = { gold: 60000, wood: 90, ore: 90, essence: 90 };
          ${
            state === "full"
              ? `all(tree.order.filter((b) => ${coast} || !tree.buildings[b].harbour));
          for (let n = 1; n <= 5; n++) if (!t.buildings.includes('magic-guild-' + n)) t.buildings.push('magic-guild-' + n);`
              : ""
          }
          ${hero ? "visit(); h.army = Array.from({ length: 7 }, () => stack(s.heroes[0].army[0].creature, 12));" : ""}`,
          120,
        );
        const name = `town-${f}-${state}${coast ? "-coast" : ""}${hero ? "-hero" : ""}`;
        await staged(name);
        await shot(name);
      }
  await closeTown();
}
const see = async (name) => {
  await fits(name);
  await staged(name);
  await shot(name);
};

/**
 * The panorama's live parts, by the mouse: a site shows its building on
 * hover and opens Build on its card; a dwelling opens Recruit.
 */
async function panoramaClicks() {
  const middle = (sel) =>
    evaluate(`(() => {
      const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    })()`);
  const mouse = (type, at, more = {}) =>
    send("Input.dispatchMouseEvent", { type, ...at, ...more });
  const press = async (at) => {
    const left = { button: "left", clickCount: 1 };
    await mouse("mouseMoved", at);
    await mouse("mousePressed", at, left);
    await mouse("mouseReleased", at, left);
    await sleep(400);
  };
  check(
    (await text('.gm-pano-badge[data-building="squires-hall"]')) === "14",
    "the Squires' Hall carries its count",
  );
  const site = await middle('.gm-pano-sign[data-plot="fort-1"]');
  await mouse("mouseMoved", site);
  await sleep(200);
  check(
    /^Palisade/.test((await text(".gm-pano-plate")) ?? ""),
    `the site is named: ${await text(".gm-pano-plate")}`,
  );
  await shot("start-site");
  await sleep(500);
  await shot("start-site-card");
  await press(site);
  check(
    (await text(".gm-build-title")) === "Palisade",
    "the site opens Build on its card",
  );
  await key("Escape");
  await press(await middle('.gm-pano-piece[data-building="squires-hall"]'));
  check(
    (await text(".gm-recruit-focus .mu-plate b")) === "Squires",
    "the Squires' Hall opens Recruit at the Squires",
  );
  await key("Escape");
  await mouse("mouseMoved", { x: 5, y: 5 });
  await sleep(200);
}

/** A keystroke where the focus is. */
const typed = (name) =>
  evaluate(
    `document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: '${name}', bubbles: true, cancelable: true }))`,
  );

/**
 * Every building of the board and each of its levels, chosen in turn: its
 * words stay on the scroll, its price and the plaque's words in their boxes.
 */
async function everyBuilding(name) {
  const seen = await evaluate(`(() => {
    const bad = [];
    let n = 0;
    const inside = (what, inner, outer) => {
      const o = outer.getBoundingClientRect();
      for (const i of inner) {
        const r = i.getBoundingClientRect();
        if (r.width > 0 && (r.left < o.left - 1 || r.right > o.right + 1 || r.top < o.top - 1 || r.bottom > o.bottom + 1))
          bad.push(what + ' "' + i.textContent.trim().slice(0, 40) + '" out by ' + [o.left - r.left, r.right - o.right, o.top - r.top, r.bottom - o.bottom].map(Math.round));
      }
    };
    const look = (id) => {
      n++;
      const told = document.querySelector('.tb-told');
      const head = told.querySelector('.tb-head').getBoundingClientRect();
      inside(id, told.querySelectorAll('.tb-words > *:not(.tb-links), .tb-links > b, .tb-picture, .tb-head > *:not(.gm-build-levels)'), told);
      for (const w of told.querySelectorAll('.tb-words > *:not(.tb-links)'))
        if (w.getBoundingClientRect().top < head.top + 26) bad.push(id + ': over its name');
      const names = [...told.querySelectorAll('.gm-build-link')].map((l) => l.getBoundingClientRect());
      names.forEach((a, i) => names.slice(i + 1).forEach((b) => {
        if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2)
          bad.push(id + ': two names to press lie over one another');
      }));
      inside(id, document.querySelectorAll('.gm-build-act b'), document.querySelector('.gm-build-act'));
      inside(id, document.querySelectorAll('.gm-build-cost > *'), document.querySelector('.tb-price'));
    };
    for (const site of document.querySelectorAll('.gm-build-main')) {
      const label = site.querySelector('.bb-name');
      if (label.scrollWidth > label.clientWidth) bad.push(site.dataset.building + ': its name is wider than its tile');
      inside(site.dataset.building + ' tile', site.querySelectorAll('.bb-name, .bb-state > *'), site.querySelector('.bb-plate'));
      inside(site.dataset.building + ' price', site.querySelectorAll('.bb-cost b, .bb-price > b'), site.querySelector('.bb-card'));
      const sign = site.querySelector('.bb-hammer')?.getBoundingClientRect();
      for (const b of sign ? site.querySelectorAll('.bb-price b') : []) {
        const r = b.getBoundingClientRect();
        if (r.right > sign.left && r.bottom > sign.top + 2 && r.top < sign.bottom) bad.push(site.dataset.building + ': the sign covers ' + b.textContent);
      }
      site.click();
      look(site.dataset.building);
      for (let i = 0; i < document.querySelectorAll('.gm-build-level').length; i++) {
        document.querySelectorAll('.gm-build-level')[i].click();
        look(document.querySelector('.tb-told').dataset.building);
      }
    }
    return { n, bad: [...new Set(bad)] };
  })()`);
  check(
    seen.n >= 20 && seen.bad.length === 0,
    `${name} ${W}x${H}: ${seen.n} buildings, ${seen.bad.slice(0, 8).join("; ")}`,
  );
}

/**
 * The contrast of every word on the open painted screen with what is drawn
 * under it (WCAG): the last picture or opaque ground before it, averaged.
 */
async function legible(name) {
  const bad = await evaluate(`(() => {
    const stage = document.querySelector('.ps-stage');
    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const rgba = (t) => { const m = t.match(/[\\d.]+/g).map(Number); return [m[0], m[1], m[2], m[3] ?? 1]; };
    const pictures = [...stage.querySelectorAll('img, canvas')];
    const pad = document.createElement('canvas');
    const ctx = pad.getContext('2d', { willReadFrequently: true });
    const under = (n, r) => {
      // An opaque colour, or the middle of a gradient's.
      const fill = (e) => {
        const css = getComputedStyle(e);
        const stops = (/gradient/.test(css.backgroundImage) ? css.backgroundImage.match(/rgba?\\([^)]*\\)/g) : [css.backgroundColor]).map(rgba);
        if (stops.some((c) => c[3] < 0.95)) return null;
        return [0, 1, 2].map((i) => stops.reduce((sum, c) => sum + c[i], 0) / stops.length);
      };
      let ground = n;
      while (ground !== stage && fill(ground) === null) ground = ground.parentElement;
      const solid = ground === stage ? null : fill(ground);
      const title = n.closest('.gm-modal-title') !== null;
      for (const p of pictures.toReversed()) {
        // The title is written over the whole scene, though it comes first.
        if (!title && !(p.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
        if (solid !== null && !ground.contains(p)) continue;
        const b = p.getBoundingClientRect();
        if (b.width === 0 || r.left < b.left || r.right > b.right || r.top < b.top || r.bottom > b.bottom) continue;
        const k = (p.naturalWidth || p.width) / b.width;
        pad.width = Math.ceil(r.width); pad.height = Math.ceil(r.height);
        ctx.filter = getComputedStyle(p).filter;
        ctx.drawImage(p, (r.left - b.left) * k, (r.top - b.top) * k, r.width * k, r.height * k, 0, 0, pad.width, pad.height);
        const d = ctx.getImageData(0, 0, pad.width, pad.height).data;
        const sum = [0, 0, 0, 0];
        for (let i = 0; i < d.length; i++) sum[i % 4] += d[i];
        if (sum[3] / (d.length / 4) < 240) continue;
        return sum.slice(0, 3).map((v) => v / (d.length / 4));
      }
      return solid;
    };
    const out = [];
    const walk = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const n = walk.currentNode.parentElement;
      if (walk.currentNode.textContent.trim() === '' || !n.checkVisibility({ visibilityProperty: true })) continue;
      const range = document.createRange(); range.selectNodeContents(walk.currentNode);
      const r = range.getBoundingClientRect();
      if (r.width === 0) continue;
      const ground = under(n, r);
      const words = walk.currentNode.textContent.trim().slice(0, 30);
      if (ground === null) { out.push('"' + words + '" on nothing known'); continue; }
      let see = 1;
      for (let a = n; a !== stage; a = a.parentElement) see *= Number(getComputedStyle(a).opacity);
      const ink = rgba(getComputedStyle(n).color).slice(0, 3).map((v, i) => v * see + ground[i] * (1 - see));
      const [hi, lo] = [lum(ink), lum(ground)].sort((a, b) => b - a);
      const c = (hi + 0.05) / (lo + 0.05);
      if (c < 4.5 && n.closest('.tb-unasked, :disabled:not(.mu-act)') === null) out.push('"' + words + '" ' + c.toFixed(2));
      else if (n.closest('.tb-unasked, :disabled:not(.mu-act)') === null) window.__least = Math.min(window.__least ?? 99, c);
    }
    return out;
  })()`);
  check(bad.length === 0, `${name} ${W}x${H} contrast: ${bad.join("; ")}`);
}

/** The builder's table: what stands, what can go up, what is in the way. */
async function builderTable(f, rich) {
  await open(f, rich);
  await key("b");
  const stands = await evaluate(
    "document.querySelectorAll('.gm-build-main[data-stands]').length",
  );
  const can = await evaluate(
    "document.querySelectorAll('.gm-build-main[data-tone=\"can\"]').length",
  );
  check(stands >= 2 && can >= 3, `${f}: ${stands} stand, ${can} can go up`);
  check(
    !(await has('.gm-build-main[data-building="shipyard"]')),
    `${f}: no harbour on the board of a dry map`,
  );
  // Each tile says what the rules say, and no building is missing.
  const wrong = await evaluate(`(async () => {
    const g = await import('/src/core/game/index.ts');
    const { townTree } = await import('/src/data/factions.ts');
    const s = window.__bmGame.state();
    const tree = townTree(${JSON.stringify(f)});
    const tiles = [...document.querySelectorAll('.gm-build-main')];
    const words = (t) => t.querySelector('.bb-state').textContent;
    return [
      ...tiles.filter((t) => (g.buildStatus(s, ${JSON.stringify(f)}, t.dataset.building) === 'ok') !== (words(t) === 'Build today')).map((t) => t.dataset.building),
      ...tree.order.filter((b) => !tree.buildings[b].harbour && !/^(village-hall|(fort|magic-guild)-\\d|(town|city)-hall)$/.test(b) && !tiles.some((t) => t.dataset.building === b)).map((b) => b + ' missing'),
    ];
  })()`);
  check(wrong.length === 0, `${f}: wrong on the board: ${wrong.join(", ")}`);
  const first = await text(".gm-build-title");
  for (const way of ["ArrowRight", "ArrowLeft"]) await typed(way);
  check((await has(".gm-build-title")) && first !== null, `${f}: ${first}`);
  await see(`build-${f}`);
  await legible(`build-${f}`);
  await everyBuilding(`build-${f}`);
  await key("Escape");
  // Poor, half built: short of this, waiting for that.
  await open(
    f,
    `p.resources = { gold: 1500, wood: 4, ore: 4, essence: 0 }; visit();
    all(tree.order.filter((b) => !tree.buildings[b].harbour).slice(0, 9));`,
  );
  await key("b");
  const short = await evaluate(
    "document.querySelectorAll('.gm-build-main[data-tone=\"short\"] .bb-state img').length",
  );
  check(short > 0, `${f}: the board shows what is short`);
  await evaluate(`(() => {
    for (const b of document.querySelectorAll('.gm-build-main[data-tone="locked"]')) {
      b.click();
      if (document.querySelector('.bb-needed') !== null) return;
    }
  })()`);
  const road = await evaluate(`(() => {
    const numbers = (sel) => [...document.querySelectorAll(sel)].map((n) => n.textContent).sort().join();
    return { board: numbers('.bb-needed .bb-seal'), scroll: numbers('.tb-road .bb-seal') };
  })()`);
  check(
    road.board !== "" && road.board === road.scroll,
    `${f}: the board numbers what the scroll lists: ${JSON.stringify(road)}`,
  );
  await see(`build-${f}-poor`);
  await legible(`build-${f}-poor`);
  await everyBuilding(`build-${f}-poor`);
  // The guild's page: spells, whose they are, what the hero still needs.
  await click('.gm-build-main[data-building^="magic-guild"]');
  await click(".gm-build-level:nth-of-type(2)");
  await legible(`build-${f}-guild`);
  await key("Escape");
}

/** The market: put down, see what one gets, one press to trade. */
async function marketStall(f) {
  const purse = () => evaluate("window.__bmGame.state().players[0].resources");
  await open(
    f,
    "p.resources = { gold: 3000, wood: 25, ore: 9, essence: 0 }; t.buildings.push('marketplace');",
  );
  await click('[data-action="market"]');
  await see(`market-${f}`);
  await legible(`market-${f}`);
  await click(".mu-most");
  const all = await text(".mk-deal");
  check(/^25 wood → \d+ gold$/.test(all ?? ""), `${f}: all the wood: ${all}`);
  await typed("ArrowLeft");
  check(
    /^24 wood /.test((await text(".mk-deal")) ?? ""),
    `${f}: the left arrow takes one off: ${await text(".mk-deal")}`,
  );
  const gold = Number(/→ (\d+)/.exec(await text(".mk-deal"))?.[1]);
  await click(".mk-act");
  const now = await purse();
  check(
    now.wood === 1 && now.gold === 3000 + gold && (await has(".gm-market")),
    `${f}: 24 wood sold for ${gold}: ${JSON.stringify(now)}`,
  );
  await sleep(900);
  // The other way round, then for something there is none of.
  await click('.mk-good[data-side="give"][data-resource="gold"]');
  await click('.mk-good[data-side="get"][data-resource="essence"]');
  await see(`market-${f}-essence`);
  await legible(`market-${f}-essence`);
  await click(".mk-act");
  check((await purse()).essence === 1, `${f}: one essence bought`);
  await sleep(700);
  await click('.mk-good[data-side="give"][data-resource="wood"]');
  await click('.mk-good[data-side="get"][data-resource="essence"]');
  check(
    (await evaluate("document.querySelector('.mk-act').disabled")) &&
      /too little/.test((await text(".mu-why")) ?? ""),
    `${f}: one wood buys no essence, and the counter says so`,
  );
  await see(`market-${f}-none`);
  await legible(`market-${f}-none`);
  await key("Escape");
  check(!(await has(".gm-market-dialog")), `${f}: Escape leaves the market`);
}

/**
 * The two painted rooms behind a town's buttons and the hire window of a
 * dwelling on the map (bead bzc.322.4), in every faction's colours.
 */
async function paintedRooms() {
  // A page nobody looks at gets no focus events.
  await send("Emulation.setFocusEmulationEnabled", { enabled: true });
  const rich = "p.resources = { gold: 21000, wood: 40, ore: 40, essence: 12 };";
  for (const f of FACTIONS) {
    // Four dwellings, a hero in the gate, a rumour the player has heard.
    await open(
      f,
      `${rich} visit(); all(['tavern', ...tree.order.filter((b) => tree.buildings[b].dwelling).slice(0, 4)]);
      for (const [c, n] of Object.entries(t.dwellings)) n.available = { 0: 14, 1: 9, 2: 4 }[Object.keys(t.dwellings).indexOf(c)] ?? 3;`,
    );
    await key("r");
    const first = await text(".gm-recruit-name");
    await typed("ArrowRight");
    const second = await text(".gm-recruit-name");
    await typed("ArrowLeft");
    check(
      first !== second && (await text(".gm-recruit-name")) === first,
      `${f}: the arrows go from ${first} to ${second} and back`,
    );
    check(
      await evaluate(
        "document.activeElement.classList.contains('gm-recruit-act')",
      ),
      `${f}: Enter recruits`,
    );
    check(
      (await evaluate("document.querySelectorAll('.mu-unbuilt').length")) === 2,
      `${f}: two dwellings are ghosts`,
    );
    await see(`yard-${f}`);
    // The minus, then the plaque: all but one of them.
    const count = `(() => { const s = window.__bmGame.state(); return s.towns['${f}'].dwellings[document.querySelector('.mu-chosen').dataset.creature].available; })()`;
    await click(".mu-step");
    await click(".gm-recruit-act");
    check((await evaluate(count)) === 1, `${f}: one is left waiting`);
    await typed("r");
    await sleep(900);
    check(
      (await evaluate(
        `Object.values(window.__bmGame.state().towns['${f}'].dwellings).every((d) => d.available === 0)`,
      )) && (await has(".gm-recruit-dialog")),
      `${f}: R calls all of them, the yard stays open`,
    );
    await sleep(2300);
    await see(`yard-${f}-empty`);
    await key("Escape");
    await open(f, `${rich} t.buildings.push('tavern');`);
    await click('[data-action="tavern"]');
    await see(`tavern-${f}`);
    const bio = await evaluate(`(() => {
      const face = document.querySelector('.tv-portrait'); face.focus();
      return document.querySelector('.tv-speech .hp-bio')?.textContent.length ?? 0;
    })()`);
    check(bio > 60, `${f}: the innkeeper tells the hero's life`);
    await see(`tavern-${f}-life`);
    await key("Escape");
    await builderTable(f, rich);
    await marketStall(f);
  }
  console.log(`least contrast ${await evaluate("window.__least")}`);
  // The plaque builds, and the window closes on the town.
  await open("humans", rich);
  await key("b");
  await click('.gm-build-main[data-building="town-hall"]');
  await click(".gm-build-act");
  check(
    (await evaluate(
      "window.__bmGame.state().towns.humans.buildings.includes('town-hall')",
    )) && !(await has(".gm-build-dialog")),
    "one press builds",
  );
  // Hiring is one press.
  await open("humans", `${rich} t.buildings.push('tavern');`);
  const heroes = () =>
    evaluate(
      "window.__bmGame.state().heroes.filter((h) => h.alive && h.owner === 0).length",
    );
  const before = await heroes();
  await click('[data-action="tavern"]');
  await click(".tv-hire");
  await sleep(400);
  check(
    (await heroes()) === before + 1 && !(await has(".gm-tavern-dialog")),
    "one press hires, the tavern closes",
  );
  // Still with the Motion setting off.
  await evaluate(
    "import('/src/ui/motion.ts').then((m) => { m.setMotionPref('reduced'); })",
  );
  await open("humans", `${rich} t.buildings.push('tavern', 'marketplace');`);
  await click('[data-action="tavern"]');
  const lively = () =>
    evaluate(
      "document.querySelector('.ps-stage').getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length",
    );
  check(
    (await lively()) === 0 &&
      (await evaluate("document.querySelector('.tv-fire').hidden")),
    `the tavern is still without motion: ${await lively()} move`,
  );
  await key("Escape");
  await key("r");
  check((await lively()) === 0, "so is the yard");
  await key("Escape");
  await key("b");
  check((await lively()) === 0, "so is the builder's table");
  await key("Escape");
  await click('[data-action="market"]');
  check((await lively()) === 0, "so is the market");
  await key("Escape");
  await evaluate(
    "import('/src/ui/motion.ts').then((m) => { m.setMotionPref('auto'); })",
  );
  await closeTown();
  await dwellings();
}

/** A dwelling on the map: its creatures, some of them, or none to be had. */
async function dwellings() {
  for (const [name, data, terrain, patch, answer] of [
    ["outpost", "type: 'faction-outpost', creature: 'raptor'", "jungle", "", 6],
    [
      "cheap",
      "type: 'faction-outpost', creature: 'peppermint-archer'",
      "frosting",
      "h.skills = [{ id: 'silver-tongue', rank: 2 }];",
      8,
    ],
    [
      "broke",
      "type: 'pirate-cove'",
      "sand",
      "s.players[0].resources.gold = 5;",
      null,
    ],
  ]) {
    await evaluate(`(async () => {
      const s = structuredClone(window.__bmGame.state());
      const h = s.heroes.find((x) => x.owner === 0);
      s.players[0].resources = { gold: 21000, wood: 40, ore: 40, essence: 12 };
      const o = { id: 'dw', kind: 'site', x: 12, y: 9, footprint: { w: 1, h: 1 }, blocked: [], data: { ${data} } };
      s.map.objects.push(o);
      s.map.cells[9 * s.map.width + 12].terrain = '${terrain}';
      s.sites = { ...s.sites, dw: { owner: 0 } };
      ${patch}
      const d = await import('/src/ui/dialog-kinds.ts');
      window.__hired = undefined;
      void d.siteDialog(d.siteDialogModel(s, h, o, '', true)).then((v) => { window.__hired = v; });
    })()`);
    await sleep(300);
    await see(`hire-${name}`);
    if (answer !== null) {
      await click(".mu-step");
      await click(".gm-recruit-act");
    } else {
      check(
        /Not enough gold/.test(await text(".mu-why")),
        "the window says that the gold is short",
      );
      await key("Escape");
    }
    await sleep(300);
    const said = await evaluate("window.__hired");
    check(
      said === (answer === null ? "" : `hire:${answer}`),
      `${name}: the window answers ${said}`,
    );
  }
}

/** Where each town moves, in land pixels: the strip's crop. */
const LIFE_CROPS = {
  humans: [570, 262, 214, 90],
  undead: [70, 118, 210, 118],
  goblins: [0, 180, 400, 160],
  candy: [0, 170, 420, 180],
  dwarves: [40, 40, 240, 290],
  "lost-world": [290, 0, 220, 330],
};

/** The moving parts: running, cheap, and still when they should be. */
async function movingTowns() {
  const stats = () =>
    evaluate(
      "import('/src/ui/town-life.ts').then((m) => ({ ...m.lifeStats }))",
    );
  /** Frames drawn in a while, and the script time of one. */
  const count = async (ms) => {
    const a = await stats();
    await sleep(ms);
    const b = await stats();
    const frames = b.frames - a.frames;
    return { frames, ms: frames === 0 ? 0 : (b.totalMs - a.totalMs) / frames };
  };
  const still = async (what) => {
    await sleep(200);
    const { frames } = await count(700);
    check(frames === 0, `${what} ${W}x${H}: ${frames} frames drawn`);
  };
  const setting = (call) =>
    evaluate(`import('/src/ui/motion.ts').then((m) => { m.${call}; })`);
  /** Land pixels of the living canvases that are not blank. */
  const drawn = () =>
    evaluate(`[...document.querySelectorAll('.gm-pano-life')].filter((c) => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 0) return true;
      return false;
    }).length`);
  const everything =
    "p.resources = { gold: 60000, wood: 90, ore: 90, essence: 90 }; all(tree.order);";
  const costs = {};
  for (const f of FACTIONS) {
    await open(f, everything, 700);
    const { frames, ms } = await count(2000);
    costs[f] = Number(ms.toFixed(2));
    check(
      frames >= 6 && frames <= 16 && ms < 2,
      `${f} ${W}x${H}: ${frames} frames in 2 s, ${ms.toFixed(2)} ms each`,
    );
    if (flags.part === "life") await strip(f);
  }
  console.log(`- life ${W}x${H}, ms a frame: ${JSON.stringify(costs)}`);
  await key("b");
  await still("under the Build dialog");
  await key("b");
  check((await count(700)).frames > 0, "it goes on when the dialog closes");
  await key("r");
  await still("under the Recruit dialog");
  check((await drawn()) > 0, "the last frame stays under a dialog");
  await key("Escape");
  const hide = (hidden) =>
    evaluate(`(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => ${hidden} });
      document.dispatchEvent(new Event('visibilitychange'));
    })()`);
  await hide(true);
  await still("in a hidden tab");
  await hide(false);
  check((await count(700)).frames > 0, "it goes on when the tab is back");
  for (const [off, on] of [
    ["setMotionPref('reduced')", "setMotionPref('auto')"],
    ["setTerrainMotionPref(false)", "setTerrainMotionPref(true)"],
  ]) {
    await setting(off);
    await still(off);
    check((await drawn()) === 0, `${off}: the painting alone is left`);
    await setting(on);
    check((await count(700)).frames > 0, `it goes on after ${on}`);
  }
  await send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  await still("with the system's reduced motion");
  await send("Emulation.setEmulatedMedia", { features: [] });
  await closeTown();
  await still("after the town is left");
}

/** Eight frames of a town's moving places, and the whole town. */
async function strip(f) {
  const [x, y, w, h] = LIFE_CROPS[f];
  const clip = await evaluate(`(() => {
    const r = document.querySelector('.gm-pano-world').getBoundingClientRect();
    const px = parseFloat(document.querySelector('.gm-pano-world').style.getPropertyValue('--gm-land-px'));
    return { x: Math.max(r.x + ${x} * px, 0), y: Math.max(r.y + ${y} * px, 0), width: ${w} * px, height: ${h} * px, scale: 1 };
  })()`);
  const frames = [];
  for (let i = 0; i < 8; i++) {
    const r = await send("Page.captureScreenshot", { format: "png", clip });
    frames.push(decodePng(Buffer.from(r.data, "base64")));
    await sleep(430);
  }
  const { width, height } = frames[0];
  const sheet = blank(4 * width + 12, 2 * height + 4, [255, 255, 255, 255]);
  frames.forEach((frame, i) =>
    composite(sheet, frame, (i % 4) * (width + 4), (i >> 2) * (height + 4)),
  );
  const file = join(OUT, `life-${f}-${W}x${H}.png`);
  writeFileSync(file, encodePng(sheet));
  shots.push(file);
  console.log(`- ${file}`);
  await shot(`life-${f}-full`);
}

async function dryTowns() {
  // Day 1: what a new player sees.
  await sleep(2500); // the map's own "Day 1" toast has gone
  await open("humans");
  check(
    (await text('[data-action="build"] .gm-town-act-line')) ===
      "Pick a building",
    `Build says ${await text('[data-action="build"] .gm-town-act-line')}`,
  );
  check(await has(".gm-town-army-none"), "one line stands for the hero row");
  check(
    (await evaluate(
      "document.querySelectorAll('.gm-town-army-row').length",
    )) === 1,
    "one army row with no hero",
  );
  await see("start");
  await panoramaClicks();
  await key("b");
  check(await has(".gm-build-dialog"), "B opens Build");
  await see("start-build");
  check(!(await has(".gm-tip-on")), "no card over the grid as Build opens");
  await evaluate(
    "document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))",
  );
  check(
    (await text(".gm-build-title")) === "Palisade",
    `the right arrow chose ${await text(".gm-build-title")}`,
  );
  await key("b");
  check(
    !(await has(".gm-backdrop:not(.gm-closing)")) && (await has(".gm-town")),
    "B closes Build, the town stays",
  );
  await key("r");
  check(await has(".gm-recruit-dialog"), "R opens Recruit");
  await see("start-recruit");
  // A dwelling not built leads to its card in Build.
  await click(".mu-unbuilt:last-child");
  check(
    (await text(".gm-build-title")) === "Slayers' Lodge",
    `the line led to ${await text(".gm-build-title")}`,
  );
  await key("Escape");
  check(await has(".gm-town"), "Escape closes the dialog first");

  await open(
    "humans",
    "p.resources = { gold: 700, wood: 3, ore: 2, essence: 0 };",
  );
  await see("poor");
  await key("b");
  await see("poor-build");
  await key("b");

  // Build and recruit through the dialogs.
  await open(
    "humans",
    "p.resources = { gold: 9000, wood: 30, ore: 20, essence: 0 }; visit();",
  );
  await key("b");
  await click('.gm-build-main[data-building="fort-1"]');
  await key("Enter");
  check(
    await evaluate(
      "window.__bmGame.state().towns.humans.buildings.includes('fort-1')",
    ),
    "Enter builds the chosen building",
  );
  check(!(await has(".gm-build-dialog")), "building closes the dialog");
  await sleep(900);
  await see("today");
  await key("b");
  await see("today-build");
  await key("b");
  await key("r");
  await click('.mu-lot[data-creature="squire"]');
  await click(".gm-recruit-act");
  check(
    await evaluate(
      "window.__bmGame.state().towns.humans.dwellings.squire.available === 0",
    ),
    "Recruit takes all the squires",
  );
  await sleep(2300);
  await see("today-recruited");
  await key("Escape");
  await see("today-done");
  // The innkeeper says why nobody can be hired: the gate is taken.
  await click('[data-action="tavern"]');
  check(
    /stands in the town gate/.test(await text(".tv-speech.tv-no")),
    "the innkeeper says that the gate is taken",
  );
  await see("tavern");
  await key("Escape");

  // Everything built, both armies full.
  const full = `
    p.resources = { gold: 123456, wood: 240, ore: 199, essence: 180 };
    all([...tree.order].filter((b) => !tree.buildings[b].harbour));
    const seven = ['squire', 'longbowman', 'man-at-arms', 'friar', 'knight', 'dragonslayer', 'squire'];
    t.garrison = seven.map((c, i) => stack(c, [1240, 310, 96, 44, 12, 3, 88][i]));
    h.army = seven.map((c, i) => stack(c, [24, 1310, 6, 4, 2, 30, 8][i]));
    h.name = 'Abbess Wilhelmina of the Upper Marches';
    visit();`;
  await open("humans", full);
  await see("full");
  await click('.gm-town-army-row[data-army="hero"] [data-slot="3"]');
  await see("picked");
  await click('.gm-town-army-row[data-army="garrison"] [data-slot="2"]');
  check(
    await evaluate(
      "window.__bmGame.state().towns.humans.garrison[2].creature === 'friar'",
    ),
    "a click on the other row swaps the stacks",
  );
  await key("b");
  await see("full-build");
  await key("b");
  await key("r");
  await see("full-recruit");
  await key("Escape");
  await click('[data-action="market"]');
  await see("market");
  await key("Escape");
  await click('[data-action="guild"]');
  await see("guild");
  await key("Escape");
  await open(
    "humans",
    `${full}
    s.players[0].resources = { gold: 5200, wood: 4, ore: 4, essence: 1 };
    t.buildings = t.buildings.filter((b) => !['stables', 'tiltyard', 'slayers-lodge', 'round-table'].includes(b));
    t.garrison = [stack('squire', 20), ...Array(6).fill(null)];
    h.army = [stack('squire', 8), stack('longbowman', 3), ...Array(5).fill(null)];`,
  );
  await see("mid");
  await key("b");
  await see("mid-build");
  await key("b");
  await key("r");
  await see("mid-recruit");
  await key("Escape");

  await open("hold");
  await see("hold");
  for (const f of ["undead", "goblins", "candy", "dwarves", "lost-world"]) {
    await open(
      f,
      "p.resources = { gold: 6000, wood: 9, ore: 12, essence: 2 }; all(tree.order.filter((b) => !tree.buildings[b].harbour).slice(0, 14));",
    );
    await see(`faction-${f}`);
    await key("b");
    await see(`faction-${f}-build`);
    await key("b");
  }
  await closeTown();
}

async function navalTowns() {
  await sleep(2500); // the map's own "Day 1" toast has gone
  await open(
    "humans",
    "p.resources = { gold: 20000, wood: 40, ore: 40, essence: 10 }; t.buildings.push('shipyard');",
  );
  await see("coastal");
  await key("b");
  await see("coastal-build");
  await key("b");
  await click('[data-action="ship"]');
  const ship = await evaluate(`(() => {
    const s = window.__bmGame.state();
    const b = document.querySelector('[data-action="ship"]');
    return { ships: s.ships.length, disabled: b.disabled, line: b.querySelector('.gm-town-act-line').textContent };
  })()`);
  check(
    ship.ships === 1 && ship.disabled && ship.line === "Dock taken",
    `a ship bought: ${JSON.stringify(ship)}`,
  );
  await see("bought");
  await open("inland");
  check(!(await has('[data-action="ship"]')), "no ship in a landlocked town");
  await key("b");
  check(
    !(await has(
      '.gm-build-main:is([data-building="shipyard"], [data-building="lighthouse"], [data-building="admiralty"])',
    )),
    "no harbour on the board of a landlocked town",
  );
  await see("landlocked-build");
  await key("b");
  // On the coast the harbour stands on every people's board.
  for (const f of FACTIONS) {
    await open(f, "p.resources = { gold: 900, wood: 4, ore: 4, essence: 0 };");
    await key("b");
    check(
      await has('.gm-build-main[data-building="shipyard"]'),
      `${f}: the shipyard has its place on the coast`,
    );
    await everyBuilding(`coast-${f}`);
    await key("b");
  }
  await closeTown();
}

async function main(sizes) {
  if (flags.part === "life") {
    // On the coast: every building, the harbour too.
    await load(true);
    for (const size of sizes) {
      await setSize(size);
      await movingTowns();
    }
    return;
  }
  await load(false);
  for (const size of sizes) {
    await setSize(size);
    if (flags.part === "rooms") {
      await paintedRooms();
      continue;
    }
    if (flags.part !== "towns") await dryTowns();
    await paintedTowns(false);
  }
  if (flags.part === "rooms") return;
  const made = await load(true);
  check(
    FACTIONS.every((f) => made.docks.includes(f)) &&
      !made.docks.includes("inland"),
    `towns with a dock: ${made.docks.join(", ")}`,
  );
  for (const size of sizes) {
    await setSize(size);
    if (flags.part !== "towns") await navalTowns();
    await paintedTowns(true);
    if (flags.part !== "towns") await movingTowns();
  }
}

await run("town", main, { sizes: "1280x800,1440x900,1920x1080", limit: 900 });
