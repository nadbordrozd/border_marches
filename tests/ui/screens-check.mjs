// Screenshot tour of every screen (beads border_marches-bzc.25, bzc.52 UI2-01).
// Not a simulation: hand-built saves and debug routes. The tour never ends a
// turn (the end-turn warning is answered with Escape, "Keep playing", and the
// day is checked) and never resolves a battle (battle-result, the one
// auto-resolved screen, runs only when named in --only).
//
//   node tests/ui/screens-check.mjs [options]          (npm run screens -- ...)
//
//   --size=1280x800,1024x768t      one run per size, a "t" for a touch
//                                  tablet (no hovers and no right-clicks:
//                                  tablet-check.mjs has the fingers' own);
//                                  default 1280x800,1920x1080
//   --part=menu,world              some parts (PARTS at the end), each of
//                                  which stands alone
//   --only=menu,gallery,hero       some screens: a name or a family prefix
//   --dpr=2                        device pixel ratio (1, by touch 2)
//   --icons                        also write icons-<size>.json: per shot,
//                                  each content icon's kind, id, file size
//                                  and drawn CSS size (bead bzc.233 audit),
//                                  and seed the rich hero with the content
//                                  that has 64 px icons (ICON_SEED)
//   --url, --out, --timeout        harness.mjs, which also looks at every
//                                  screen for cut text and the like
//
// Screens (file <name>-<size>.png):
//   menu (the title), menu-options, menu-new (the war table), menu-named,
//   menu-back, menu-continue (the title with a save),
//   gallery-<tab> (every tab), gallery-hover, gallery-keyword,
//   gallery-filter (the creature tier 4 chip on),
//   adventure, adventure-hover-object, adventure-pickup (grab cursor),
//   adventure-pickup-held (a guarded one: the attack cursor),
//   adventure-hover-resource, adventure-rich, endturn, hero, hero-hover,
//   hero-hover-army, hero-hover-skill, hero-hover-feat, hero-hover-stat,
//   hero-hover-mini, hero-card and hero-card-bell (an item picked: checks
//   every artifact's card against the window, bead bzc.312), hero-book (the spellbook opened from the sheet),
//   kingdom, kingdom-hover, spellbook (adventure tab), spellbook-battle, adventure-aim,
//   spellbook-fit, spellbook-fit-combat (every spell in the book and every
//   page turned: the Close button and the pane stay whole, bead bzc.316),
//   pin-map, pin-hero-row, pin-army, pin-spell, pin-keyword,
//   pin-keyword-more, pin-town,
//   pin-dwelling, pin-battle (right-click pinned cards, UI2-18: checks the
//   map neither moves nor plans, Escape closes only the card, the closing
//   click does nothing else, and the browser menu never opens),
//   menu-dialog, help, help-keys, menu-dev (the Dev panel, bzc.93), meeting, meeting-picked, meeting-hover, meeting-swap
//   (checks the swap in the state and swaps back), meeting-path,
//   meeting-path-hover, meeting-walk (bead bzc.254: the second hero moved a few cells off and
//   the save reloaded; a click plans the walk to meet it, a second click
//   walks and opens the meeting; checks the status line and adjacency), town-<faction>,
//   town-hover (the Build button's card), town-build (bead bzc.275: the
//   Build dialog over the town, opened with B), town-build-hover,
//   town-build-chosen (another card), town-build-poor (the same short of
//   resources), recruit (the Recruit dialog, R), market (the real states of
//   the town screen: tests/ui/town-check.mjs),
//   town-visiting, town-hero-sheet (bead bzc.94: the visiting hero's
//   portrait opens the hero sheet over the town; checks the way back),
//   prebattle,
//   site, magic-learn, magic-guild, magic-guild-pane, magic-noschool,
//   magic-rumour, magic-rumour-map (bead bzc.81: learning made visible,
//   site results as dialogs),
//   levelup, levelup-hover, end-won, end-lost, battle, battle-hover,
//   battle-late,
//   battle-info, battle-book, battle-spell, battle-spell-hover,
//   battle-spell-noeffect, [battle-result], [battle-result-split],
//   prebattle-retreat (the retreat warning, bead bzc.92),
//   wheel-menu, wheel-hover-school, wheel-hover-link, wheel-hover-faction,
//   wheel-hover-lost, wheel-hero, wheel-book (the magic wheel from the
//   faction column, the hero sheet and the spellbook, bead bzc.100: checks
//   it fits and that Escape closes the wheel only).

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  H,
  OUT,
  TAG,
  TOUCH,
  clickText,
  editSave,
  evaluate,
  fail as failed,
  flags,
  game,
  go,
  idle,
  key,
  note,
  quiet,
  openMenu,
  openNewGame,
  pressContinue,
  run,
  send,
  setSize,
  shot as look,
  skip as skipped,
  sleep,
  waitFor,
  waitMaybe,
} from "./harness.mjs";

const ONLY = flags.only ? flags.only.split(",") : null;
const ICON_AUDIT = flags.icons !== undefined;

const fail = (name, why) => failed(`${name} ${TAG}: ${why}`);
const skip = (name, why) => skipped(`${name} ${TAG}`, why);
const escape = () => key("Escape");

/** True when the screen is wanted: no --only, its name, or a prefix family. */
const want = (name) =>
  ONLY === null || ONLY.some((o) => name === o || name.startsWith(`${o}-`));
/** Some screen of the family `prefix` (prefix or prefix-...) is wanted. */
const wantFamily = (prefix) =>
  ONLY === null || ONLY.some((o) => o === prefix || o.startsWith(`${prefix}-`));
/** Battle result auto-resolves a battle: only when named exactly. */
const named = (name) => ONLY !== null && ONLY.includes(name);

const iconAudit = {};

async function shot(name) {
  await look(name);
  if (!ICON_AUDIT) return;
  // Every visible content icon: kind, id, the file's own size and the size
  // it is drawn at (CSS px), deduplicated per screen.
  iconAudit[name] = await evaluate(`(() => {
    const seen = new Map();
    for (const box of document.querySelectorAll(".gm-icon")) {
      const img = box.querySelector("img");
      if (!img) continue;
      const r = img.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const row = {
        kind: box.dataset.kind ?? "?",
        native: img.naturalWidth,
        drawn: Math.round(r.width * 10) / 10,
        where: (box.parentElement?.className || box.parentElement?.tagName || "").toString().slice(0, 40),
      };
      const k = row.kind + "|" + row.native + "|" + row.drawn + "|" + row.where;
      const prev = seen.get(k);
      if (prev) prev.count += 1;
      else seen.set(k, { ...row, id: box.dataset.id, count: 1 });
    }
    return [...seen.values()];
  })()`);
  writeFileSync(
    join(OUT, `icons-${TAG}.json`),
    `${JSON.stringify(iconAudit, null, 1)}\n`,
  );
}

async function continueSaved(shotName = null) {
  await openMenu();
  if (shotName !== null && want(shotName)) {
    await sleep(500);
    const [first = ""] = await evaluate(
      "[...document.querySelectorAll('.gm-menu-continue')].map((b) => b.textContent.trim())",
    );
    if (!/^Continue day \d+$/.test(first))
      fail(shotName, `the first board says "${first}"`);
    await titleFits(shotName, [first, "New game", "Gallery", "Options"]);
    await shot(shotName);
  }
  await pressContinue();
  await sleep(400);
}

/** Clicks the first enabled element of `selector`; false when none. */
const clickFirst = (selector) =>
  evaluate(`(() => {
    const b = [...document.querySelectorAll(${JSON.stringify(selector)})].find((n) => !n.disabled);
    if (!b) return false;
    b.click();
    return true;
  })()`);
/** Moves the mouse; by touch there is none. */
const mouse = async (x, y, ms = 250) => {
  if (TOUCH) return;
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  await sleep(ms);
};
/** The point (dx, dy) inside the n-th element of `selector`, or null. */
const pointIn = (selector, dx = 10, dy = 8, n = 0) =>
  evaluate(`(() => {
    const r = document.querySelectorAll(${JSON.stringify(selector)})[${n}];
    if (!r) return null;
    r.scrollIntoView({ block: 'nearest' });
    const b = r.getBoundingClientRect();
    return { x: Math.round(b.x + Math.min(${dx}, b.width / 2)), y: Math.round(b.y + Math.min(${dy}, b.height / 2)) };
  })()`);
/** Hovers the first element of `selector` and shoots `name`. */
async function hoverShot(name, selector, dx, dy) {
  if (!want(name) || TOUCH) return;
  const p = await pointIn(selector, dx, dy);
  if (!p) return skip(name, `nothing matches ${selector}`);
  await mouse(p.x, p.y, 600);
  await shot(name);
}
/** Parks the pointer in a corner so no hover card is left open. */
const park = () => mouse(2, H - 2, 150);
/** A real mouse press and release with `button` ("left" or "right"). */
const press = async (x, y, button, ms = 400) => {
  const at = { x, y };
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", ...at });
  for (const type of ["mousePressed", "mouseReleased"])
    await send("Input.dispatchMouseEvent", {
      type,
      ...at,
      button,
      buttons: type === "mouseReleased" ? 0 : button === "right" ? 2 : 1,
      clickCount: 1,
    });
  await sleep(ms);
};
const rightClick = (x, y, ms) => press(x, y, "right", ms);
const leftClick = (x, y, ms) => press(x, y, "left", ms);
/** The pinned card's text (UI2-18), or null when none is pinned. */
const pinnedText = () =>
  evaluate(
    "(() => { const p = document.querySelector('#gm-tip-pin.gm-tip-on'); return p ? p.innerText.trim() : null; })()",
  );
/**
 * Counts right-clicks that reach the page with the browser menu still
 * allowed (default not prevented), outside text fields: must stay 0.
 */
const watchMenus = () =>
  evaluate(`(() => {
    window.__menus = { seen: 0, open: 0 };
    window.addEventListener('contextmenu', (e) => {
      window.__menus.seen++;
      const t = e.target;
      if (!e.defaultPrevented && !(t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement)) window.__menus.open++;
    });
  })()`);
/**
 * Right-clicks the first element of `selector`, checks that a card is
 * pinned and shoots `name`. Returns the point, or null when none.
 */
async function pinShot(name, selector, dx = 16, dy = 16) {
  const p = await pointIn(selector, dx, dy);
  if (!p) {
    skip(name, `nothing matches ${selector}`);
    return null;
  }
  await rightClick(p.x, p.y, 500);
  const text = await pinnedText();
  if (text === null || text === "") {
    fail(name, `right-click on ${selector} pinned no card`);
    return null;
  }
  note(`${name}: pinned "${text.split("\n")[0]}"`);
  if (want(name)) await shot(name);
  return p;
}

/**
 * Headless screenshots do not draw the cursor: stamp the CSS cursor under
 * the pointer as a small label at the pointer (removed after the shot).
 */
const stampCursor = (x, y, label) =>
  evaluate(`(() => {
    const d = document.createElement('div');
    d.className = 'tour-cursor';
    d.textContent = ${JSON.stringify(label)};
    Object.assign(d.style, { position: 'fixed', left: '${x + 14}px', top: '${y - 24}px',
      zIndex: 2147483647, font: 'bold 12px sans-serif', background: '#000c', color: '#ffd84a',
      padding: '1px 5px', borderRadius: '3px', pointerEvents: 'none' });
    const ring = document.createElement('div');
    ring.className = 'tour-cursor';
    Object.assign(ring.style, { position: 'fixed', left: '${x - 6}px', top: '${y - 6}px', width: '12px',
      height: '12px', border: '2px solid #ffd84a', borderRadius: '50%', zIndex: 2147483647,
      pointerEvents: 'none' });
    document.body.append(d, ring);
  })()`);
const unstamp = () =>
  evaluate(
    "document.querySelectorAll('.tour-cursor').forEach((n) => n.remove())",
  );

/** The rich hand-built state: a full hero, all towns ours, a second hero. */
const RICH = `
  const arts = await import('/src/data/artifacts.ts');
  const spells = await import('/src/data/map-spells.ts');
  const skills = await import('/src/data/skills.ts');
  const feats = await import('/src/data/feats.ts');
  const roster = await import('/src/data/players.ts');
  const magic = await import('/src/core/magic/index.ts');
  const p0 = s.players.find((p) => p.id === 0);
  for (const r of Object.keys(p0.resources)) p0.resources[r] = 40;
  p0.resources.gold = 42000;
  const h = s.heroes.find((x) => x.owner === 0 && x.alive);
  h.level = 9; h.xp = 9000; h.attack += 3; h.defense += 2; h.power += 3; h.lore += 2;
  h.mp = 4000; h.maxMp = 4000; h.mana = 60;
  // Battle pages and every adventure spell (the book and map aiming).
  h.pages = [...spells.MAP_SPELLS.slice(0, 18), ...magic.ADVENTURE_SPELLS].map((x) => x.id);
  // Battle scrolls and two adventure scrolls (the book's scroll case).
  h.scrolls = [...spells.MAP_SPELLS.slice(18, 21), ...magic.ADVENTURE_SPELLS.slice(0, 2)].map((x) => x.id);
  const skillIds = Object.keys(skills.SKILLS).slice(0, 5);
  h.skills = skillIds.map((id, i) => ({ id, rank: 1 + (i % 3) }));
  h.feats = feats.FEAT_LIST.filter((f) => !feats.isVow(f)).slice(0, 2).map((f) => f.id);
  const worn = arts.ARTIFACT_LIST.filter((a) => a.kind === 'worn' && !a.cursed && !a.pieceOf);
  const used = new Set();
  h.worn = arts.WORN_SLOTS.map((slot, i) => {
    if (i % 3 === 2) return null;
    const a = worn.find((x) => x.slot === slot && !used.has(x.id));
    if (!a) return null;
    used.add(a.id);
    return a.id;
  });
  h.backpack = arts.ARTIFACT_LIST.filter((a) => !used.has(a.id) && a.id !== 'keystone').slice(3, 9).map((a) => a.id);
  for (const t of Object.values(s.towns)) {
    t.owner = 0;
    if (!t.buildings.includes('marketplace')) t.buildings.push('marketplace');
  }
  const free = roster.HERO_ROSTER.find((d) => d.id !== h.defId && d.faction !== 'lost-world' &&
    !s.heroes.some((x) => x.defId === d.id && x.alive));
  s.heroes = s.heroes.filter((x) => !free || x.defId !== free.id);
  const passable = (x, y) => {
    const c = s.map.cells[y * s.map.width + x];
    return c && c.obstacle === 'none' && c.terrain !== 'water' &&
      !s.map.objects.some((o) => (o.x === x && o.y === y) || o.blocked.some(([bx, by]) => bx === x && by === y)) &&
      !s.heroes.some((o) => o.alive && o.x === x && o.y === y);
  };
  let spot = null;
  for (const [dx, dy] of [[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]) {
    if (passable(h.x + dx, h.y + dy)) { spot = [h.x + dx, h.y + dy]; break; }
  }
  window.__rich = { free: free?.id ?? null, spot };
  if (free && spot) {
    s.heroes.push({ ...structuredClone(h), id: 'hero-' + free.id, defId: free.id, name: free.name,
      heroClass: free.heroClass, x: spot[0], y: spot[1], worn: h.worn.map(() => null),
      backpack: [], scrolls: [], army: [h.army[0] ? { ...h.army[0], count: 5 } : null, null, null, null, null, null, null] });
  }
`;

/**
 * With --icons (bead bzc.233): the rich hero also learns, wears and carries
 * the content that has 64 px icons (ICONS_64), first in each list, so the
 * audit's screens show them: spells first in the book, skills first on the
 * sheet, a redrawn weapon and pocket item worn, the rest in the backpack.
 */
const ICON_SEED = `
  const big = (await import('/src/assets/icons.ts')).ICONS_64;
  const bigSpells = big.spell ?? [];
  const bigSkills = big.skill ?? [];
  const bigArts = big.artifact ?? [];
  h.pages = [...bigSpells, ...h.pages.filter((id) => !bigSpells.includes(id))];
  h.skills = [
    ...bigSkills.map((id, i) => ({ id, rank: 1 + (i % 3) })),
    ...h.skills.filter((x) => !bigSkills.includes(x.id)),
  ].slice(0, 6);
  // Feats and vows with 64 px icons (bead bzc.237): one row of six.
  const bigFeats = [...(big.feat ?? []).slice(0, 4), ...(big.vow ?? []).slice(0, 2)];
  if (bigFeats.length > 0) h.feats = bigFeats;
  const loose = [];
  for (const id of bigArts) {
    const a = arts.ARTIFACT_LIST.find((x) => x.id === id);
    const at = a && a.kind === 'worn'
      ? arts.WORN_SLOTS.findIndex((slot, i) => slot === a.slot && !bigArts.includes(h.worn[i]))
      : -1;
    if (at >= 0) h.worn[at] = id;
    else loose.push(id);
  }
  // Every artifact is redrawn (bead bzc.236): a spread of twelve, the
  // backpack's size, from trinkets to Marvels and consumables.
  const spread = loose.length > 12
    ? Array.from({ length: 12 }, (_, i) => loose[Math.floor((i * loose.length) / 12)])
    : loose;
  h.backpack = [...spread, ...h.backpack.filter((id) => !bigArts.includes(id))].slice(0, 12);
`;

/** A neutral guard moved next to player 0's first hero (prebattle). */
const GUARD_NEXT = `
  const h = s.heroes.find((x) => x.owner === 0 && x.alive);
  const free = (x, y) => {
    const c = s.map.cells[y * s.map.width + x];
    return c && c.obstacle === 'none' && c.terrain !== 'water' &&
      !s.map.objects.some((o) => (o.x === x && o.y === y) || o.blocked.some(([bx, by]) => bx === x && by === y)) &&
      !s.heroes.some((o) => o.alive && o.x === x && o.y === y);
  };
  let spot = null;
  for (const [dx, dy] of [[0,1],[-1,0],[0,-1],[1,0],[-1,1],[1,1],[-1,-1],[1,-1]]) {
    if (free(h.x + dx, h.y + dy)) { spot = [h.x + dx, h.y + dy]; break; }
  }
  const o = s.map.objects.find((x) => x.kind === 'monster' && s.monsters[x.id]);
  if (spot && o) {
    o.x = spot[0]; o.y = spot[1]; o.blocked = [];
    s.monsters[o.id].x = spot[0]; s.monsters[o.id].y = spot[1];
  }
  window.__guard = { id: o?.id ?? null, spot };
`;

/**
 * Moves the rich state's second own hero a few cells from the first (bead
 * bzc.254), on free ground outside every guard's zone, for the walk to
 * meet it.
 */
const MEET_FAR = `
  const h = s.heroes.find((x) => x.owner === 0 && x.alive);
  const o = s.heroes.find((x) => x.owner === 0 && x.alive && x.id !== h.id);
  const free = (x, y) => {
    const c = s.map.cells[y * s.map.width + x];
    return c && c.obstacle === 'none' && c.terrain !== 'water' &&
      !s.map.objects.some((m) => (m.x === x && m.y === y) || m.blocked.some(([bx, by]) => bx === x && by === y)) &&
      !s.map.objects.some((m) => m.kind === 'monster' && Math.max(Math.abs(m.x - x), Math.abs(m.y - y)) <= 2) &&
      !s.heroes.some((q) => q.alive && q.id !== o?.id && q.x === x && q.y === y);
  };
  let spot = null;
  for (const d of [4, 3, 5]) {
    for (let dy = -d; dy <= d && !spot; dy++)
      for (let dx = -d; dx <= d && !spot; dx++)
        if (Math.max(Math.abs(dx), Math.abs(dy)) === d && free(h.x + dx, h.y + dy)) spot = [h.x + dx, h.y + dy];
    if (spot) break;
  }
  if (o && spot) { o.x = spot[0]; o.y = spot[1]; }
  window.__meetFar = { hero: h.id, other: o?.id ?? null, spot };
`;

/**
 * Walk to meet (bead bzc.254): the second hero a few cells off; hovering
 * it names the meeting, a click plans the walk (meeting-path: the path
 * preview and the status line), a second click walks and opens the
 * meeting (meeting-walk). Reloads the saved rich state.
 */
async function meetingWalkScreens() {
  await editSave(MEET_FAR);
  const far = await evaluate("window.__meetFar");
  note(`meet: ${JSON.stringify(far)}`);
  if (!far?.other || !far.spot) return skip("meeting-path", "no free spot");
  await continueSaved();
  await idle();
  await game(`selectHero(${JSON.stringify(far.hero)})`);
  await sleep(300);
  const [ox, oy] = far.spot;
  await game(`click(${ox}, ${oy})`);
  await sleep(400);
  const planned = await game("planned()");
  if (!planned || planned.x !== ox || planned.y !== oy)
    fail("meeting-path", `the click planned ${JSON.stringify(planned)}`);
  const status = () =>
    evaluate("document.querySelector('.gm-hint-line')?.textContent ?? ''");
  // The planned path in full (no card over it), then the hero hovered.
  await park();
  note(`meeting-path status: ${await status()}`);
  if (want("meeting-path")) await shot("meeting-path");
  const p = await game(`cellToClient(${ox}, ${oy})`);
  if (p) await mouse(p.x, p.y, 700);
  note(`meeting-path-hover status: ${await status()}`);
  if (want("meeting-path-hover") && !TOUCH) await shot("meeting-path-hover");
  await park();
  await game(`click(${ox}, ${oy})`);
  const opened = await waitMaybe("document.querySelector('.hs-meet')", 8000);
  if (!opened) return fail("meeting-walk", "no meeting after the walk");
  const where = await evaluate(`(() => {
    const s = window.__bmGame.state();
    const a = s.heroes.find((x) => x.id === ${JSON.stringify(far.hero)});
    return Math.max(Math.abs(a.x - ${ox}), Math.abs(a.y - ${oy}));
  })()`);
  if (where !== 1) fail("meeting-walk", `the hero stands ${where} cells off`);
  await sleep(500);
  if (want("meeting-walk")) await shot("meeting-walk");
  await escape();
  await sleep(200);
  // Later steps expect the first hero where it started: reload the save.
  await continueSaved();
  await idle();
}

// --------------------------------------------------------------- steps
async function menuScreens() {
  await openMenu();
  await evaluate("localStorage.clear()");
  await openMenu();
  await sleep(700);
  if (want("menu")) {
    await titleFits("menu", ["New game", "Gallery", "Options"]);
    await shot("menu");
  }
  if (want("menu-options")) {
    await evaluate("document.querySelector('.gm-menu-options').click()");
    if (!(await waitMaybe("document.querySelector('.tl-options')", 3000)))
      fail("menu-options", "Options did not open");
    else {
      await sleep(300);
      await shot("menu-options");
      await key("Escape");
      await sleep(300);
    }
  }
  if (want("menu-new")) {
    await openNewGame("?mute=1&seed=4242&size=S&players=3&faction=humans");
    await sleep(700);
    await tableFits("menu-new");
    await shot("menu-new");
  }
  if (want("menu-named")) {
    await openNewGame("?mute=1&seed=4242&map=keepers-toll");
    await sleep(500);
    await tableFits("menu-named");
    await shot("menu-named");
  }
  if (wantFamily("wheel")) {
    // The wheel on the war table; the card hovers go with it.
    await openNewGame("?mute=1&seed=4242&size=S&players=3&faction=humans");
    await wheelScreen("wheel-menu", ".wt-wheel", true);
    if (!(await evaluate("document.querySelector('.wt') !== null")))
      fail("wheel-menu", "Escape closed the war table too");
  }
  if (want("menu-back")) {
    await openNewGame();
    await key("Escape");
    await sleep(200);
    const back = await evaluate(
      "document.querySelector('.wt') === null && document.activeElement.className",
    );
    if (!String(back).includes("gm-menu-new"))
      fail("menu-back", `Escape leads to ${back}, not to the title`);
    await shot("menu-back");
  }
}

/**
 * The title (bead bzc.322.5): exactly these boards, the first one lit and
 * focused, each wholly in the window with nothing over it, and the name.
 */
async function titleFits(name, boards) {
  const seen = await evaluate(`(() => {
    const inside = (r) => r.width > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
    const boards = [...document.querySelectorAll('.tl-board')];
    return {
      labels: boards.map((b) => b.textContent.trim()),
      out: boards.filter((b) => {
        const r = b.getBoundingClientRect();
        return !inside(r) || !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      }).length,
      lit: boards.map((b) => b.classList.contains('gm-primary')).lastIndexOf(true),
      focused: boards.indexOf(document.activeElement),
      name: [...document.querySelectorAll('.tl-logo-gold')].every((t) => inside(t.getBoundingClientRect())),
      pictures: [...document.querySelectorAll('.tl img')].every((i) => i.complete && i.naturalWidth > 0),
    };
  })()`);
  note(`${name}: ${JSON.stringify(seen)}`);
  if (
    JSON.stringify(seen.labels) !== JSON.stringify(boards) ||
    seen.out > 0 ||
    seen.lit !== 0 ||
    seen.focused !== 0 ||
    !seen.name ||
    !seen.pictures
  )
    fail(name, `the title is not whole: ${JSON.stringify(seen)}`);
}

/**
 * The New game screen: everything on the table is in the window without
 * scrolling, and the six factions, the maps and Start show without a click
 * (beads bzc.219, bzc.321.12).
 */
async function tableFits(name) {
  const seen = await evaluate(`(() => {
    const free = (n) => {
      const r = n.getBoundingClientRect();
      return r.width > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight &&
        n.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    };
    const all = (s) => [...document.querySelectorAll(s)];
    return {
      factions: all('.wt-land').filter(free).map((n) => n.dataset.faction).sort(),
      maps: all('.wt-map').length,
      hidden: all('.wt-map, .seat, .wt-level, .wt-start, .wt-close').filter((n) => !free(n)).length,
      large: all('.wt-stage').some((n) => { const r = n.getBoundingClientRect(); return r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth; }),
      story: all('.wt-story, .wt-random').filter((n) => n.scrollHeight > n.clientHeight + 1).length,
    };
  })()`);
  note(`${name}: ${JSON.stringify(seen)}`);
  if (
    seen.factions.length !== 6 ||
    seen.maps < 9 ||
    seen.hidden > 0 ||
    seen.large ||
    seen.story > 0
  )
    fail(name, `the war table is not whole: ${JSON.stringify(seen)}`);
}

/**
 * The magic wheel (bead bzc.100): clicks `opener`, shoots `name`, with
 * `hovers` the school, link and faction cards too, then checks Escape
 * closes the wheel and only the wheel.
 */
async function wheelScreen(name, opener, hovers = false) {
  if (!want(name) && !(hovers && wantFamily("wheel-hover"))) return;
  const before = await evaluate(
    "document.querySelectorAll('.gm-backdrop').length",
  );
  if (!(await clickFirst(opener))) return skip(name, `no ${opener}`);
  if (!(await waitMaybe("document.querySelector('.mw-dialog')", 3000)))
    return fail(name, "the wheel did not open");
  await park();
  await sleep(400);
  const fit = await evaluate(`(() => {
    const d = document.querySelector('.mw-dialog').getBoundingClientRect();
    return { l: d.left, r: d.right, t: d.top, b: d.bottom, w: innerWidth, h: innerHeight,
      scrolls: document.querySelector('.mw-dialog').scrollHeight > document.querySelector('.mw-dialog').clientHeight + 1 };
  })()`);
  if (fit.l < 0 || fit.t < 0 || fit.r > fit.w || fit.b > fit.h || fit.scrolls)
    fail(name, `the wheel does not fit: ${JSON.stringify(fit)}`);
  if (want(name)) await shot(name);
  if (hovers && !TOUCH) {
    await hoverShot(
      "wheel-hover-school",
      ".mw-school[data-school='storm']",
      48,
      40,
    );
    await hoverShot("wheel-hover-link", ".mw-badge-opposed", 12, 12);
    await hoverShot(
      "wheel-hover-faction",
      ".mw-faction[data-faction='undead']",
      32,
      32,
    );
    await hoverShot(
      "wheel-hover-lost",
      ".mw-faction[data-faction='lost-world']",
      32,
      32,
    );
    await park();
    await wheelOneCard(name);
    // Tab reaches the parts: focus lands on a wheel button.
    await evaluate("document.querySelector('.mw-school').focus()");
    const focused = await evaluate(
      "document.activeElement?.classList.contains('mw-school') === true",
    );
    if (!focused) fail(name, "a school cannot take focus");
  }
  await escape();
  await sleep(300);
  const after = await evaluate(
    "({ wheel: Boolean(document.querySelector('.mw-dialog')), backdrops: document.querySelectorAll('.gm-backdrop:not(.gm-closing)').length })",
  );
  if (after.wheel) fail(name, "Escape left the wheel open");
  else if (after.backdrops !== before)
    fail(name, `Escape closed more than the wheel: ${JSON.stringify(after)}`);
  else note(`${name}: Escape closed the wheel only`);
}

/** The hover cards on screen: panels shown, cards in them, keyword boxes. */
const cardsShown = () =>
  evaluate(`(() => {
    const on = [...document.querySelectorAll('#gm-tip.gm-tip-on, #gm-tip-pin.gm-tip-on')];
    const cards = on.flatMap((p) => [...p.querySelectorAll('.gm-tip-card')]);
    return {
      panels: on.length,
      cards: cards.length,
      boxes: on.reduce((n, p) => n + p.querySelectorAll('.gm-kw-box').length, 0),
      titles: cards.map((c) => c.querySelector('.gm-tip-title')?.textContent ?? ''),
    };
  })()`);

/**
 * The wheel shows one card at a time (bead bzc.100 review): pointing at a
 * school, a badge, a faction and the Lost World in turn, and Tab twice,
 * each shows exactly one card and no keyword boxes;
 * leaving, and a click-to-keep-lit selection, leave none behind.
 */
async function wheelOneCard(name) {
  const expect = async (what, want, title) => {
    const s = await cardsShown();
    const ok =
      s.boxes === 0 &&
      s.panels <= 1 &&
      s.cards === want &&
      (title === undefined || (s.titles[0] ?? "").includes(title));
    if (!ok)
      fail(name, `${what}: expected ${want} card(s), got ${JSON.stringify(s)}`);
    return ok;
  };
  const at = async (selector, dx, dy) => {
    const p = await pointIn(selector, dx, dy);
    if (p) await mouse(p.x, p.y, 450);
    return p;
  };
  let good = true;
  await at(".mw-school[data-school='storm']", 48, 40);
  good = (await expect("pointing at Storm", 1, "Storm")) && good;
  await at(".mw-badge-opposed", 12, 12);
  good = (await expect("then at an opposed badge", 1, "opposed")) && good;
  await at(".mw-faction[data-faction='undead']", 32, 32);
  good = (await expect("then at the Restless", 1, "The Restless")) && good;
  await at(".mw-faction[data-faction='lost-world']", 32, 32);
  good = (await expect("then at the Lost World", 1, "Lost World")) && good;
  await park();
  await sleep(200);
  good = (await expect("after leaving", 0)) && good;
  // A click keeps the school lit, not its card: leaving shows none.
  const p = await at(".mw-school[data-school='bloom']", 48, 40);
  if (p) await leftClick(p.x, p.y, 300);
  await park();
  await sleep(200);
  const lit = await evaluate(
    "document.querySelector('.mw')?.classList.contains('mw-lit') === true",
  );
  if (!lit) fail(name, "a click did not keep the school lit");
  good = (await expect("after a click and leaving", 0)) && good;
  // Keyboard: Tab moves the card from part to part, one at a time.
  const tab = async () => {
    for (const type of ["keyDown", "keyUp"])
      await send("Input.dispatchKeyEvent", {
        type,
        key: "Tab",
        code: "Tab",
        windowsVirtualKeyCode: 9,
      });
    await sleep(350);
  };
  await tab();
  good = (await expect("after Tab", 1)) && good;
  await tab();
  good = (await expect("after a second Tab", 1)) && good;
  if (good) note(`${name}: one card at a time (pointer, click, Tab)`);
}

async function galleryScreens() {
  if (!wantFamily("gallery")) return;
  await go("?mute=1&gallery=creatures");
  await waitFor("document.querySelector('.gm-gallery .gx-grid')", "gallery");
  const tabs = await evaluate(
    "[...document.querySelectorAll('.gx-tab')].map((b) => b.dataset.tab)",
  );
  if (tabs.length === 0) return fail("gallery", "no tabs");
  for (const tab of tabs) {
    const name = `gallery-${tab}`;
    if (
      !want(name) &&
      !want("gallery-hover") &&
      !want("gallery-keyword") &&
      !want("gallery-filter")
    )
      continue;
    await evaluate(
      `document.querySelector('.gx-tab[data-tab=${JSON.stringify(tab)}]').click()`,
    );
    await waitFor(
      `document.querySelector('.gm-gallery')?.dataset.tab === ${JSON.stringify(tab)}`,
      `gallery tab ${tab}`,
    );
    await park();
    await sleep(700);
    if (want(name)) await shot(name);
    if (tab === "creatures") {
      // A creature card's art, then a keyword in its abilities.
      await hoverShot("gallery-hover", ".gx-card .gm-kw", 6, 6);
    }
    if (tab === "spells") {
      // Bead bzc.321.33: a card's words open one box, when pointed at.
      const boxes = await evaluate(
        "document.querySelectorAll('.gx-card .gm-kw-box').length",
      );
      if (boxes > 0) fail("gallery-spells", "keyword boxes on the cards");
      await hoverShot("gallery-keyword", ".gx-card .gm-kw", 6, 6);
    }
    if (tab === "creatures" && want("gallery-filter")) {
      // Bead bzc.67: the tier 4 chip narrows the grid, then is cleared.
      const chip = ".gx-chip[data-filter=tier][data-value='4']";
      const pressed = await evaluate(`(() => {
        const c = document.querySelector(${JSON.stringify(chip)});
        if (!c) return false;
        c.click();
        return c.getAttribute('aria-pressed') === 'true';
      })()`);
      const shown = await evaluate(
        "document.querySelectorAll('.gx-card:not([hidden])').length",
      );
      const all = await evaluate(
        "document.querySelectorAll('.gx-card').length",
      );
      if (!pressed || !(shown > 0 && shown < all))
        fail("gallery-filter", `chip ${pressed}, ${shown} of ${all} shown`);
      else {
        await park();
        await sleep(300);
        await shot("gallery-filter");
      }
      await evaluate(`document.querySelector('.gx-clear')?.click()`);
    }
  }
}

/** A new game, its first day on the screen. */
async function newGame() {
  await go("?mute=1&seed=4242&size=S&players=3&faction=humans&autostart=1");
  await waitFor("window.__bmGame", "adventure screen", 60000);
  await idle();
}

async function adventureScreens() {
  if (!wantFamily("adventure")) return;
  await quiet();
  const targets = await game("targets()");
  const t = targets.find((x) => x.kind === "monster");
  if (want("adventure")) {
    // A path plan to the farthest target, then the first monster hovered.
    const goal = targets.at(-1) ?? t;
    if (goal) await game(`click(${goal.x}, ${goal.y})`);
    await quiet();
    if (t) {
      const pos = await game(`cellToClient(${t.x}, ${t.y})`);
      if (pos) await mouse(pos.x, pos.y);
    }
    await shot("adventure");
  }
  const object = targets.find((x) => x.kind !== "monster");
  if (object && want("adventure-hover-object") && !TOUCH) {
    const pos = await game(`cellToClient(${object.x}, ${object.y})`);
    if (pos) {
      await mouse(pos.x, pos.y);
      await shot("adventure-hover-object");
    } else skip("adventure-hover-object", "object off screen");
  }
  if (want("adventure-pickup") && !TOUCH) await pickupHover(targets);
  // Hover a side-panel resource for the income tooltip.
  await hoverShot("adventure-hover-resource", ".gm-res", 10, 8);
}

/**
 * Pickups the hero can walk to, under the mouse: a free one has the hand
 * (grab) cursor and its card, one its guard stands beside has the attack
 * cursor, as the fight comes first (bead bzc.321.5 put such piles by every
 * start).
 */
async function pickupHover(targets) {
  const found = await evaluate(`(async () => {
    const m = await import('/src/core/game/site-state.ts');
    const { guardsOf } = await import('/src/core/game/sites.ts');
    const s = window.__bmGame.state();
    const beside = (g, o) => Math.max(Math.abs(g.x - o.x), Math.abs(g.y - o.y)) <= 1;
    return s.map.objects
      .filter((o) => m.isPickup(o) && !s.collected.includes(o.id))
      .map((o) => ({
        id: o.id,
        free: guardsOf(s, o).length === 0 &&
          !Object.values(s.monsters).some((g) => beside(g, o)),
        held: guardsOf(s, o).some((id) => beside(s.monsters[id], o)),
      }));
  })()`);
  const of = (key) => {
    const ids = new Set(found.filter((o) => o[key]).map((o) => o.id));
    return targets.filter((x) => ids.has(x.id));
  };
  /** The first of them on the open map: its cell's point, or null. */
  const onScreen = async (list) => {
    for (const p of list) {
      const pos = await game(`cellToClient(${p.x}, ${p.y})`);
      if (pos === null) continue;
      const open = await evaluate(
        `document.elementFromPoint(${pos.x}, ${pos.y})?.matches('canvas:not(.gm-minimap)') === true`,
      );
      if (open) return { p, pos };
    }
    return null;
  };
  /** The drawn cursors (UI2-07) are url(...) images with a CSS one behind. */
  const cursorIs = async ({ p, pos }, kind, name) => {
    await mouse(pos.x, pos.y, 500);
    const cursor = await evaluate(
      `getComputedStyle(document.elementFromPoint(${pos.x}, ${pos.y})).cursor`,
    );
    const got = cursor.split(",").pop().trim();
    if (got !== kind)
      fail(name, `cursor over ${p.id} is "${cursor}", not ${kind}`);
    else note(`pickup ${p.id} (${p.kind}): cursor ${kind}`);
    await stampCursor(pos.x, pos.y, `cursor: ${got}`);
    await shot(name);
    await unstamp();
  };

  const held = await onScreen(of("held"));
  if (held !== null) await cursorIs(held, "crosshair", "adventure-pickup-held");
  else note("no guarded pickup on screen");

  const free = of("free");
  let first = await onScreen(free);
  if (first === null && free.length > 0) {
    // None in view: a click on the minimap brings the nearest there.
    const at = await evaluate(`(() => {
      const r = document.querySelector('.gm-minimap').getBoundingClientRect();
      const { width, height } = window.__bmGame.state().map;
      return { x: r.left + (${free[0].x} + 0.5) * r.width / width,
        y: r.top + (${free[0].y} + 0.5) * r.height / height };
    })()`);
    await leftClick(at.x, at.y);
    await sleep(500);
    first = await onScreen(free);
  }
  if (first === null)
    fail("adventure-pickup", "no unguarded pickup the hero can walk to");
  else await cursorIs(first, "grab", "adventure-pickup");
}

/** The end-turn warning: shown, answered with Escape, the day unchanged. */
async function endTurnWarning() {
  if (!want("endturn")) return;
  await escape(); // no plan: the warning is computed as the game does
  await sleep(200);
  await idle();
  const before = await evaluate(`(async () => {
    const m = await import('/src/ui/hints.ts');
    const s = window.__bmGame.state();
    return { day: s.day, player: s.currentPlayer,
      warnings: m.endTurnWarnings(s, s.currentPlayer, {}).map((w) => w.text) };
  })()`);
  // Without a warning, E would end the turn at once: never press it then.
  if (before.warnings.length === 0) {
    return fail("endturn", "no end-turn warning in this state; E not pressed");
  }
  await game("key('e')");
  const shown = await waitMaybe(
    "document.querySelector('.gm-endturn-dialog, .gm-modal')",
    3000,
  );
  if (!shown) return fail("endturn", "the warning dialog did not open");
  await sleep(400);
  await shot("endturn");
  await escape();
  await waitMaybe("!document.querySelector('.gm-modal')", 2000);
  await sleep(300);
  const after = await evaluate(
    "(() => { const s = window.__bmGame.state(); return { day: s.day, player: s.currentPlayer, open: Boolean(document.querySelector('.gm-modal')) }; })()",
  );
  if (after.day !== before.day || after.player !== before.player) {
    fail("endturn", `the turn moved on: ${JSON.stringify({ before, after })}`);
  } else if (after.open) fail("endturn", "Escape left the dialog open");
  else note(`end-turn warning: ${before.warnings.join("; ")}; day kept`);
}

/**
 * The hero sheet with an item picked (bead bzc.312): every artifact in turn
 * in the backpack, then worn, with a Marvel to assemble and a tonic drunk.
 * The sheet must keep its height and show the card and the army whole. Shot
 * with the longest card open, then with the Town Bell worn.
 */
async function heroCardFits() {
  const report = await evaluate(`(async () => {
    const arts = await import('/src/data/artifacts.ts');
    const { itemTooltip } = await import('/src/ui/hero-screen.ts');
    const h = window.__bmGame.state().heroes.find((x) => x.owner === 0 && x.alive);
    window.__heroKeep = { worn: h.worn, backpack: h.backpack, nextBattle: h.nextBattle };
    const tap = (key) => document.querySelector('[data-key="' + key + '"]')?.click();
    const box = (sel) => document.querySelector(sel)?.getBoundingClientRect() ?? null;
    /** The first problem of the open sheet, or null. */
    const problem = () => {
      const d = document.querySelector('.hs-dialog');
      const r = d.getBoundingClientRect();
      if (r.top < 0 || r.bottom > innerHeight) return 'the sheet leaves the window';
      for (const n of [d, ...d.querySelectorAll('*')])
        if (/(auto|scroll)/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 1)
          return (n.className || n.tagName) + ' scrolls ' + n.scrollHeight + ' > ' + n.clientHeight;
      const army = box('.hs-army');
      if (army === null || army.bottom > r.bottom || army.bottom > innerHeight) return 'the army is cut';
      const card = document.querySelector('.hs-details');
      if (card === null) return 'no card';
      const c = card.getBoundingClientRect();
      if (c.top < r.top || c.bottom > r.bottom || c.left < r.left || c.right > r.right) return 'the card leaves the sheet';
      if (card.scrollHeight > card.clientHeight + 1) return 'the card is cut';
      if (c.bottom > box('.hs-army-section').top + 1) return 'the card covers the army';
      return null;
    };
    const bad = [];
    const all = arts.ARTIFACT_LIST.filter((a) => a.kind !== 'relic');
    const long = (a) => itemTooltip(a.id).length;
    const plain = box('.hs-dialog')?.height;
    let tallest = { id: '', h: 0 };
    const measure = (id, how) => {
      const why = problem();
      if (why !== null) bad.push(id + ' ' + how + ': ' + why);
      const height = box('.hs-details')?.height ?? 0;
      if (height > tallest.h) tallest = { id, how, h: Math.round(height) };
    };
    // Two clicks on the army draw the sheet anew.
    const redraw = () => {
      for (let i = 0; i < 2; i++) document.querySelector('.hs-army-slot')?.click();
    };
    const none = () => arts.WORN_SLOTS.map(() => null);
    const pickPack = (ids, name, how) => {
      h.worn = none();
      h.backpack = ids;
      redraw();
      tap('pack:0');
      measure(name, how);
      tap('pack:0');
    };
    for (const a of all) {
      pickPack([a.id], a.id, 'picked');
      if (a.kind !== 'worn') continue;
      h.backpack = [];
      const slot = arts.WORN_SLOTS.indexOf(a.slot);
      h.worn[slot] = a.id;
      redraw();
      tap('doll:' + slot);
      measure(a.id, 'worn');
      h.worn = none();
      redraw();
      tap('doll:' + slot);
    }
    // The most the card ever holds: a Marvel to put together, two drinks for
    // the next battle and a picked piece.
    h.nextBattle = all.filter((a) => a.kind === 'consumable').slice(0, 2).map((a) => a.id);
    for (const m of all.filter((a) => a.grade === 'marvel')) {
      const pieces = all.filter((a) => a.pieceOf === m.id).map((a) => a.id);
      if (pieces.length > 0) pickPack(pieces, m.id, 'in pieces');
    }
    // Nothing picked: the line under the scroll case, and a Packrat's bags.
    const sheetFits = (how) => {
      const d = document.querySelector('.hs-dialog');
      if (d.scrollHeight > d.clientHeight + 1) bad.push('nothing picked, ' + how + ': the sheet scrolls ' + d.scrollHeight + ' > ' + d.clientHeight);
    };
    const pieces = all.filter((a) => a.pieceOf !== undefined).map((a) => a.id);
    h.worn = none(); h.backpack = pieces.slice(0, 12); redraw();
    sheetFits('a line under the case');
    h.nextBattle = window.__heroKeep.nextBattle;
    const skills = h.skills;
    h.skills = [...skills, { id: 'packrat', rank: 3 }];
    const wordy = [...all].sort((a, b) => long(b) - long(a)).slice(0, 12);
    for (const a of wordy) pickPack([a.id], a.id, 'picked by a Packrat');
    redraw();
    if (document.querySelectorAll('.hs-far .hs-grid:not(.hs-scrolls) > .hs-cell').length !== 16) bad.push('no Packrat bags');
    sheetFits('a Packrat');
    h.skills = skills;
    const longest = all.reduce((m, a) => (long(a) > long(m) ? a : m));
    return { bad, plain, tallest, longest: longest.id, chars: long(longest), n: all.length };
  })()`);
  note(`hero-card: ${JSON.stringify({ ...report, bad: report.bad.length })}`);
  for (const b of report.bad.slice(0, 8)) fail("hero-card", b);
  const open = (body) =>
    evaluate(`(async () => {
      const arts = await import('/src/data/artifacts.ts');
      const h = window.__bmGame.state().heroes.find((x) => x.owner === 0 && x.alive);
      const redraw = () => { for (let i = 0; i < 2; i++) document.querySelector('.hs-army-slot')?.click(); };
      ${body}
    })()`);
  await open(`h.worn = window.__heroKeep.worn; h.backpack = [${JSON.stringify(report.longest)}, ...window.__heroKeep.backpack.slice(1)];
    redraw(); document.querySelector('[data-key="pack:0"]')?.click();`);
  await park();
  await sleep(300);
  await shot("hero-card");
  await open(`document.querySelector('[data-key="pack:0"]')?.click();
    h.worn = arts.WORN_SLOTS.map((s, i) => s === 'pocket' && i === arts.WORN_SLOTS.indexOf('pocket') ? 'the-town-bell' : window.__heroKeep.worn[i]);
    redraw(); document.querySelector('[data-key="doll:' + h.worn.indexOf('the-town-bell') + '"]')?.click();`);
  await sleep(300);
  await shot("hero-card-bell");
  await open(`Object.assign(h, window.__heroKeep); redraw();`);
}

async function heroScreens() {
  if (!wantFamily("hero") && !want("wheel-hero")) return;
  await key("i");
  await waitFor("document.querySelector('.gm-backdrop')", "hero screen");
  await park();
  await sleep(400);
  if (want("hero")) {
    await shot("hero");
    // The sheet fits the window without scrolling (beads bzc.45, bzc.82).
    const fit = await evaluate(`(() => {
      const d = document.querySelector('.hs-dialog');
      if (!d) return null;
      const r = d.getBoundingClientRect();
      const scrolls = [d, ...d.querySelectorAll('*')].some(
        (n) => n.scrollHeight > n.clientHeight + 1 &&
          /(auto|scroll)/.test(getComputedStyle(n).overflowY));
      return { top: r.top, bottom: r.bottom, h: innerHeight, scrolls };
    })()`);
    if (fit === null) fail("hero", "no hero sheet");
    else if (fit.scrolls || fit.top < 0 || fit.bottom > fit.h) {
      fail("hero", `the sheet does not fit: ${JSON.stringify(fit)}`);
    } else
      note(
        `hero sheet fits: ${Math.round(fit.top)}..${Math.round(fit.bottom)} of ${fit.h}`,
      );
  }
  await hoverShot(
    "hero-hover",
    ".hs-slot:not(.hs-slot-empty) .gm-icon, .hs-worn .gm-icon, .gm-backdrop .gm-icon",
    8,
    8,
  );
  await hoverShot(
    "hero-hover-army",
    ".hs-army-slot:not(.hs-army-empty)",
    40,
    60,
  );
  await hoverShot("hero-hover-skill", ".hs-tile.hs-skill, .hs-skill", 16, 16);
  await hoverShot("hero-hover-feat", ".hs-tile.hs-feat, .hs-feat", 16, 16);
  await hoverShot("hero-hover-stat", ".hs-pstat, .hs-stat", 20, 10);
  await hoverShot("hero-hover-mini", ".hs-mini[data-stat='movement']", 12, 12);
  if (want("hero-card")) await heroCardFits();
  // The spellbook button opens the book over the sheet (bead bzc.82);
  // Escape closes the book and leaves the sheet open.
  if (want("hero-book")) {
    if (await clickFirst(".hs-book-btn")) {
      const open = await waitMaybe(
        "document.querySelector('.gm-book-dialog')",
        3000,
      );
      if (!open) fail("hero-book", "the spellbook did not open");
      else {
        await park();
        await sleep(400);
        await shot("hero-book");
        await escape();
        await sleep(300);
        const sheet = await evaluate(
          "Boolean(document.querySelector('.hs-dialog')) && !document.querySelector('.gm-book-dialog')",
        );
        if (!sheet) fail("hero-book", "Escape did not return to the sheet");
      }
    } else skip("hero-book", "no spellbook button");
  }
  await park();
  await wheelScreen("wheel-hero", ".hs-dialog .mw-open");
  await escape();
  await sleep(200);
}

/** Clicks the adventure book's tab whose label starts with `label`. */
const openBookTab = (label) =>
  evaluate(`(() => {
    const t = [...document.querySelectorAll('.sb-tab, .gm-book-tab')]
      .find((x) => x.textContent.trim().startsWith(${JSON.stringify(label)}));
    if (!t) return false;
    t.click();
    return true;
  })()`);

/**
 * Every spell of the open book (`selector`) on every page of it: its name in
 * its place, and its whole text on the strip of paper, which never grows; and
 * every word and button of the pages on clear paper, looked up in the picture
 * of the book itself. The longest text is left open for the picture.
 */
async function stripFits(name, selector) {
  const report = await evaluate(`(async () => {
    const d = document.querySelector(${JSON.stringify(selector)});
    const open = d.querySelector('.sb-open');
    await open.decode();
    const pen = new OffscreenCanvas(open.naturalWidth, open.naturalHeight).getContext('2d');
    pen.drawImage(open, 0, 0);
    const paint = pen.getImageData(0, 0, open.naturalWidth, open.naturalHeight);
    /** How many of the picture's pixels under a box are not clear paper. */
    const offPaper = (r) => {
      const o = open.getBoundingClientRect();
      const k = o.width / paint.width;
      let n = 0;
      for (let y = Math.floor((r.top - o.top) / k); y < (r.bottom - o.top) / k; y++)
        for (let x = Math.floor((r.left - o.left) / k); x < (r.right - o.left) / k; x++) {
          const i = (y * paint.width + x) * 4;
          if (!(x >= 0 && y >= 0 && x < paint.width && paint.data[i] >= 225 && paint.data[i + 1] >= 205 && paint.data[i + 2] >= 160)) n++;
        }
      return n;
    };
    const inkOffPaper = () => {
      const out = [];
      const see = (n, r, what) => {
        if (r.width > 0 && n.checkVisibility() && offPaper(r) > 0) out.push('"' + what + '" is not on clear paper');
      };
      for (const root of [d.querySelector('.gm-modal-title'), ...d.querySelectorAll('.sb-page')]) {
        if (!root) continue;
        const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) {
          const n = walk.currentNode;
          // The tag lies on its picture.
          if (!n.data.trim() || n.parentElement.closest('.sb-why')) continue;
          const range = document.createRange();
          range.selectNodeContents(n);
          for (const r of range.getClientRects()) see(n.parentElement, r, n.data.trim());
        }
        for (const n of root.querySelectorAll('.sb-medal, .bm-cast-switch, .sb-visitor-face, .sb-mana .gm-icon'))
          see(n, n.getBoundingClientRect(), n.closest('.sb-cell')?.dataset.spell ?? n.textContent ?? n.className);
      }
      return out;
    };
    const strip = d.querySelector('.sb-slip');
    const scale = strip.getBoundingClientRect().height / strip.offsetHeight;
    const bad = [];
    let shown = 0, page = 0;
    let longest = { key: '', page: 0, h: 0 };
    const next = d.querySelector('.sb-turn-next');
    const back = d.querySelector('.sb-turn-back');
    const keyOf = (c) => c.dataset.key ?? c.dataset.spell;
    const show = (c) => { c.focus(); c.dispatchEvent(new PointerEvent('pointerenter')); };
    for (;;) {
      bad.push(...inkOffPaper());
      for (const cell of d.querySelectorAll('.sb-cell')) {
        show(cell);
        shown++;
        const s = strip.getBoundingClientRect();
        if (s.left < -1 || s.right > innerWidth + 1 || s.bottom > innerHeight + 1)
          bad.push(keyOf(cell) + ': the strip leaves the window');
        // 8 px of torn edge above and below stay free of ink.
        const parts = [...strip.querySelectorAll('.sb-read-head, .sb-read-text')].map((n) => n.getBoundingClientRect());
        const top = (Math.min(...parts.map((r) => r.top)) - s.top) / scale;
        const h = Math.max(...parts.map((r) => r.height)) / scale;
        if (parts.length < 2 || top < 8 || top + h > strip.offsetHeight - 7)
          bad.push(keyOf(cell) + ': its text does not fit the strip (' + Math.round(h) + ' px)');
        const ink = document.createRange();
        ink.selectNodeContents(cell.querySelector('.sb-name'));
        if (ink.getBoundingClientRect().width / scale > cell.offsetWidth + 1)
          bad.push(keyOf(cell) + ': its name is wider than its place');
        if (h > longest.h) longest = { key: keyOf(cell), page, h: Math.round(h) };
      }
      if (!next || next.hidden || next.disabled) break;
      next.click();
      page++;
    }
    for (let i = page; i > longest.page; i--) back.click();
    const at = [...d.querySelectorAll('.sb-cell')].find((c) => keyOf(c) === longest.key);
    if (at) show(at);
    return { bad, shown, pages: page + 1, longest };
  })()`);
  if (report.shown === 0) fail(name, "no spell in the book");
  for (const why of report.bad.slice(0, 5)) fail(name, why);
  if (report.bad.length > 5)
    fail(name, `and ${report.bad.length - 5} more spells`);
  note(
    `${name}: ${report.shown} spells on ${report.pages} spreads; longest ${report.longest.key} (${report.longest.h} px)`,
  );
  await sleep(300);
}

/**
 * The map spellbook of a hero who knows every spell (beads bzc.316 and
 * bzc.322.3): Close whole and on top, and every text of both tabs whole.
 */
async function bookFits() {
  await evaluate(`(async () => {
    const magic = await import('/src/core/magic/index.ts');
    const h = window.__bmGame.state().heroes.find((x) => x.owner === 0 && x.alive);
    window.__bookKeep = { pages: h.pages };
    h.pages = [...magic.BATTLE_SPELLS, ...magic.ADVENTURE_SPELLS].map((x) => x.id);
  })()`);
  await key("m");
  await waitMaybe("document.querySelector('.gm-book-dialog')", 3000);
  await sleep(400);
  for (const [label, name] of [
    ["Adventure", "spellbook-fit"],
    ["Combat", "spellbook-fit-combat"],
  ]) {
    if (!(await openBookTab(label))) {
      fail(name, `no ${label} tab in the book`);
      continue;
    }
    await stripFits(name, ".gm-book-dialog");
    const close = await evaluate(`(() => {
      const b = [...document.querySelectorAll('.gm-book-dialog .gm-modal-buttons button')].at(-1);
      const c = b.getBoundingClientRect();
      if (c.top < 0 || c.right > innerWidth) return 'Close leaves the window';
      const [x, y] = [(c.left + c.right) / 2, (c.top + c.bottom) / 2];
      return b.contains(document.elementFromPoint(x, y)) ? null : 'Close is covered';
    })()`);
    if (close) fail(name, close);
    await shot(name);
  }
  await escape();
  await sleep(200);
  await evaluate(`(() => {
    const h = window.__bmGame.state().heroes.find((x) => x.owner === 0 && x.alive);
    Object.assign(h, window.__bookKeep);
  })()`);
}

/** An adventure spell aimed on the map: hover only, Escape cancels. */
async function adventureAim() {
  if (!want("adventure-aim")) return;
  await idle();
  await key("m");
  const open = await waitMaybe(
    "document.querySelector('.gm-book-spell, .gm-book-cell')",
    3000,
  );
  if (!open) return skip("adventure-aim", "the spellbook did not open");
  await openBookTab("Adventure");
  // Bead bzc.234: a click on a castable page aimed on the map picks it
  // (no "Aim on the map" button any more); the book closes and it aims.
  const spell = await evaluate(`(async () => {
    const cell = document.querySelector(".gm-book-cell[data-aim='map']:not(.gm-book-off)");
    if (!cell) return null;
    cell.click();
    return cell.querySelector('.sb-name')?.textContent ?? cell.dataset.spell;
  })()`);
  if (spell === null) {
    await escape();
    await sleep(200);
    return skip("adventure-aim", "no spell to aim on the map");
  }
  await sleep(500);
  // Point at a monster on screen, else two cells from the hero.
  const pos = await evaluate(`(() => {
    const g = window.__bmGame;
    const s = g.state();
    const h = s.heroes.find((x) => x.id === g.selectedHero());
    const m = g.targets().find((t) => t.kind === 'monster' && g.cellToClient(t.x, t.y));
    return m ? g.cellToClient(m.x, m.y) : g.cellToClient(h.x + 2, h.y + 1);
  })()`);
  if (pos) await mouse(pos.x, pos.y, 600);
  note(`aimed spell: ${spell.trim()}`);
  await shot("adventure-aim");
  await escape();
  await sleep(300);
  await park();
}

/**
 * The meeting (bead bzc.64): the two columns; a stack picked up with the
 * pointer on the other hero's empty slot; an item's hover card; and Swap
 * armies, checked in the state and pressed again to restore the armies.
 */
async function meetingScreens() {
  const st = await game("state()");
  const first = st.heroes.find((x) => x.owner === 0);
  const other = st.heroes.find(
    (h) => h.id.startsWith("hero-") && h.owner === 0 && h.id !== first?.id,
  );
  if (!other) return skip("meeting", "no second hero");
  await game(`click(${other.x}, ${other.y})`);
  await waitFor("document.querySelector('.hs-meet')", "meeting screen");
  await park();
  await sleep(500);
  if (want("meeting")) await shot("meeting");
  if (want("meeting-picked")) {
    const picked = await clickFirst(
      ".hs-meet-left .hs-army-slot:not(.hs-army-empty)",
    );
    const p = await pointIn(".hs-meet-right .hs-army-empty", 30, 40);
    if (!picked || !p) skip("meeting-picked", "no stack or no empty slot");
    else {
      await mouse(p.x, p.y, 600);
      await shot("meeting-picked");
      // Click the picked stack again: put it back.
      await clickFirst(".hs-meet-left .hs-army-slot.hs-selected");
      await park();
    }
  }
  await hoverShot("meeting-hover", ".hs-meet-left .hs-tradeable", 18, 18);
  await park();
  if (want("meeting-swap")) {
    const armies = () =>
      evaluate(`(() => {
        const s = window.__bmGame.state();
        const of = (id) => JSON.stringify(s.heroes.find((h) => h.id === id).army);
        return [of(${JSON.stringify(first.id)}), of(${JSON.stringify(other.id)})];
      })()`);
    const [a, b] = await armies();
    if (!(await clickFirst(".hs-meet-swap"))) {
      fail("meeting-swap", "no Swap armies button");
    } else {
      await sleep(400);
      const [a2, b2] = await armies();
      if (a2 !== b || b2 !== a) fail("meeting-swap", "the armies did not swap");
      await shot("meeting-swap");
      await clickFirst(".hs-meet-swap");
      await sleep(300);
      const [a3, b3] = await armies();
      if (a3 !== a || b3 !== b)
        fail("meeting-swap", "a second swap did not restore");
    }
  }
  await escape();
  await sleep(200);
}

async function townScreens() {
  if (!wantFamily("town") && !want("recruit") && !want("market")) return;
  const st = await game("state()");
  const byFaction = new Map();
  for (const t of Object.values(st.towns)) {
    if (!byFaction.has(t.faction)) byFaction.set(t.faction, t.id);
  }
  let first = true;
  for (const [faction, id] of byFaction) {
    await game(`openTown(${JSON.stringify(id)})`);
    await waitFor("document.querySelector('.gm-town')", "town screen");
    await park();
    await sleep(600);
    if (want(`town-${faction}`)) await shot(`town-${faction}`);
    if (first) {
      first = false;
      // The two dialogs over the town (bead bzc.275).
      await hoverShot(
        "town-hover",
        '.gm-town-act[data-action="build"]',
        30,
        20,
      );
      await park();
      const openBuild = async () => {
        await key("b");
        await waitFor("document.querySelector('.gm-build-main')", "Build");
        await sleep(400);
      };
      await openBuild();
      if (want("town-build")) await shot("town-build");
      await hoverShot(
        "town-build-hover",
        '.gm-build-main[aria-pressed="false"]',
        99,
        99,
      );
      await park();
      if (want("town-build-chosen")) {
        // Pick a card that is not chosen yet.
        const card = await evaluate(`(() => {
          const all = [...document.querySelectorAll('.gm-build-main[aria-pressed="false"]')];
          const t = all[Math.floor(all.length / 2)] ?? null;
          t?.click();
          return t?.dataset.building ?? null;
        })()`);
        if (card === null) fail("town-build-chosen", "no cards");
        else {
          await park();
          await sleep(300);
          note(`building chosen: ${card}`);
          await shot("town-build-chosen");
        }
      }
      await key("b");
      await sleep(300);
      if (want("town-build-poor")) {
        // The owner keeps 1500 gold and 2 of the rest for the step.
        const owner = `s.players.find((x) => x.id === s.towns[${JSON.stringify(id)}].owner)`;
        await evaluate(`(() => {
          const s = window.__bmGame.state();
          const p = ${owner};
          window.__poor = { ...p.resources };
          for (const r of Object.keys(p.resources))
            p.resources[r] = Math.min(p.resources[r], r === 'gold' ? 1500 : 2);
        })()`);
        await openBuild();
        await shot("town-build-poor");
        await key("b");
        await sleep(300);
        await evaluate(`(() => {
          const s = window.__bmGame.state();
          Object.assign(${owner}.resources, window.__poor);
        })()`);
      }
      if (want("recruit")) {
        await key("r");
        if (await waitMaybe("document.querySelector('.mu-lot')", 3000)) {
          await sleep(400);
          await shot("recruit");
          await escape();
          await sleep(200);
        } else skip("recruit", "R opened no Recruit dialog");
      }
      if (want("market")) {
        if (
          await clickFirst(
            '.gm-town-act[data-action="market"]:not(.gm-town-act-unbuilt)',
          )
        ) {
          await sleep(400);
          await shot("market");
          await escape();
          await sleep(200);
        } else skip("market", "no Marketplace button");
      }
    }
    await escape();
    await waitFor("!document.querySelector('.gm-town')", "town closed");
  }
}

/**
 * A hero visiting a town (bead bzc.94): the hero is set on the first own
 * town's gate for the step (and put back after), the town opens, a click
 * on the hero's portrait opens the hero sheet over it, and Escape returns
 * to the same town with its hero row.
 */
async function townHeroScreens() {
  if (!want("town-visiting") && !want("town-hero-sheet")) return;
  const placed = await evaluate(`(() => {
    const s = window.__bmGame.state();
    const h = s.heroes.find((x) => x.owner === 0 && x.alive);
    const t = Object.values(s.towns).find((x) => x.owner === 0);
    const o = t && s.map.objects.find((x) => x.kind === 'town' && x.id === t.id);
    if (!h || !o) return null;
    window.__townHero = { id: h.id, x: h.x, y: h.y };
    h.x = o.x; h.y = o.y;
    return { hero: h.id, name: h.name, town: t.id };
  })()`);
  if (placed === null) {
    skip("town-visiting", "no own hero or town");
    return;
  }
  try {
    await game(`openTown(${JSON.stringify(placed.town)})`);
    await waitFor("document.querySelector('.gm-town')", "town screen");
    await park();
    await sleep(600);
    if (want("town-visiting")) await shot("town-visiting");
    if (!(await clickFirst(".gm-town-army-hero"))) {
      fail("town-hero-sheet", "no visiting hero portrait (.gm-town-army-hero)");
    } else if (
      !(await waitMaybe("document.querySelector('.hs-dialog')", 5000))
    ) {
      fail("town-hero-sheet", "the portrait did not open the hero sheet");
    } else {
      await park();
      await sleep(500);
      if (want("town-hero-sheet")) await shot("town-hero-sheet");
      await escape();
      await waitFor("!document.querySelector('.hs-dialog')", "sheet closed");
      await sleep(300);
      const back = await evaluate(`(() => ({
        town: Boolean(document.querySelector('.gm-town')),
        hero: document.querySelector('.gm-town-army-hero')?.dataset.hero ?? null,
      }))()`);
      if (!back.town || back.hero !== placed.hero)
        fail(
          "town-hero-sheet",
          `closing the sheet left ${JSON.stringify(back)}`,
        );
      else
        note(`town-hero-sheet: ${placed.name}'s sheet over the town and back`);
    }
    await escape();
    await waitFor("!document.querySelector('.gm-town')", "town closed");
  } finally {
    await evaluate(`(() => {
      const p = window.__townHero;
      const h = p && window.__bmGame.state().heroes.find((x) => x.id === p.id);
      if (h) { h.x = p.x; h.y = p.y; }
    })()`);
  }
}

/**
 * The kingdom overview (UI2-12, bead bzc.62): it fits without scrolling
 * (five towns and two heroes), a resource's hover card, a click on a hero
 * row selects that hero and one on a town row opens the town.
 */
async function kingdomScreens() {
  const selected = () =>
    evaluate(
      "document.querySelector('.gm-hero-row.gm-selected .gm-hero-row-name')?.textContent ?? null",
    );
  const before = await selected();
  await kingdomChecks();
  // Later steps (the meeting) expect the first hero selected again.
  if (before !== null && (await selected()) !== before) {
    await key("k");
    await waitFor("document.querySelector('.kd-dialog')", "kingdom overview");
    await evaluate(`[...document.querySelectorAll('.kd-hero-row')]
      .find((r) => r.querySelector('.kd-name-main').textContent === ${JSON.stringify(before)})?.click()`);
    await waitFor("!document.querySelector('.kd-dialog')", "kingdom closed");
    await sleep(300);
  }
}

async function kingdomChecks() {
  await key("k");
  await waitFor("document.querySelector('.kd-dialog')", "kingdom overview");
  await park();
  await sleep(300);
  await shot("kingdom");
  const fit = await evaluate(`(() => {
    const m = document.querySelector('.kd-dialog .gm-modal-body');
    return { heroes: m.querySelectorAll('.kd-hero-row').length,
      towns: m.querySelectorAll('.kd-town-row').length,
      scroll: m.scrollHeight - m.clientHeight };
  })()`);
  note(`kingdom: ${JSON.stringify(fit)}`);
  // On a small tablet a garrison of five wraps and the list scrolls by touch.
  if (!TOUCH && fit.heroes <= 2 && fit.towns <= 5 && fit.scroll > 1)
    fail("kingdom", `scrolls by ${fit.scroll} px`);
  if (want("kingdom-hover") && !TOUCH) {
    const p = await pointIn(".kd-res", 12, 12);
    if (p === null) skip("kingdom-hover", "no income row");
    else {
      await mouse(p.x, p.y, 600);
      await shot("kingdom-hover");
      await park();
    }
  }
  // A hero row selects that hero.
  const picked = await evaluate(`(() => {
    const r = document.querySelector('.kd-hero-row:not(.kd-selected)');
    if (!r) return null;
    r.click();
    return r.querySelector('.kd-name-main').textContent;
  })()`);
  if (picked === null) {
    note("kingdom: one hero, no other row to pick");
    await escape();
  } else {
    await waitFor("!document.querySelector('.kd-dialog')", "kingdom closed");
    const now = await evaluate(
      "document.querySelector('.gm-hero-row.gm-selected .gm-hero-row-name')?.textContent ?? null",
    );
    if (now !== picked)
      fail("kingdom", `hero row picked ${picked}, selected ${now}`);
  }
  await sleep(300);
  // A town row opens the town.
  await key("k");
  await waitFor("document.querySelector('.kd-dialog')", "kingdom overview");
  const town = await evaluate(`(() => {
    const r = document.querySelector('.kd-town-row');
    if (!r) return null;
    r.click();
    return r.querySelector('.kd-name-main').textContent;
  })()`);
  if (town === null) {
    skip("kingdom", "no town row to open");
    await escape();
    await sleep(200);
    return;
  }
  const opened = await waitMaybe("document.querySelector('.gm-town')", 5000);
  if (!opened) fail("kingdom", `town row ${town} did not open the town`);
  else {
    note(
      `kingdom: hero row ${picked ?? "-"} selected, town row ${town} opened`,
    );
    await escape();
    await waitFor("!document.querySelector('.gm-town')", "town closed");
  }
  await sleep(200);
}

/**
 * Help (bead bzc.321.37): six steps in pictures, no words past their step
 * or their page, and the keys behind them.
 */
async function helpBook() {
  // The page's corner hangs over its edge on purpose: the words end above it.
  const spills = `[...document.querySelectorAll('.hp-words')].filter((w) => w.scrollHeight > w.parentElement.clientHeight + 1)
    .map((w) => w.textContent).concat([...document.querySelectorAll('.gm-help .hp-steps, .gm-help .hp-keys')].filter((n) => {
      const r = n.getBoundingClientRect(), p = n.closest('.sb-page').getBoundingClientRect();
      const corner = document.querySelector('.gm-help .sb-turn').getBoundingClientRect();
      return r.width > 0 && (r.right > p.right + 1 || r.bottom > corner.top + 1);
    }).map((n) => 'the page: ' + n.textContent.slice(0, 40)))`;
  await key("?");
  if (
    !(await waitMaybe(
      "document.querySelectorAll('.gm-help .hp-step').length === 6",
      3000,
    ))
  )
    return fail("help", "? does not open the six steps");
  await sleep(300);
  for (const s of await evaluate(spills)) fail("help", `does not fit: ${s}`);
  await shot("help");
  await key("?");
  await sleep(700);
  if (
    !(await evaluate(
      "document.querySelectorAll('.gm-help .hp-keys tr').length >= 6",
    ))
  )
    fail("help", "a second ? does not turn to the keys");
  for (const s of await evaluate(spills)) fail("help", `does not fit: ${s}`);
  await shot("help-keys");
  await escape();
  await sleep(200);
}

/**
 * The Menu with the Dev panel (bead bzc.93): the "Developer tools" toggle
 * turned on, shot, and turned off again (the tour's own profile). No dev
 * action is clicked, so the game state is unchanged.
 */
async function menuDev() {
  if (!(await clickFirst('[data-command="menu"]'))) {
    skip("menu-dev", "no Menu button");
    return;
  }
  await sleep(300);
  await evaluate(`document.querySelector('.gm-dev-toggle')?.click()`);
  await sleep(200);
  const shown = await evaluate("!!document.querySelector('.gm-dev-panel')");
  if (!shown) fail("menu-dev", "the Dev panel did not appear");
  else {
    await park();
    await sleep(200);
    await shot("menu-dev");
  }
  await evaluate(`document.querySelector('.gm-dev-toggle')?.click()`);
  await escape();
  await sleep(200);
}

/** The rich save in place of the new game's, and open. */
async function richSave() {
  await editSave(ICON_AUDIT ? RICH + ICON_SEED : RICH);
  note(`rich save: ${JSON.stringify(await evaluate("window.__rich"))}`);
  await continueSaved("menu-continue");
  await idle();
}

/** The dialogs over the map. */
async function heroDialogs() {
  await quiet();
  if (want("adventure-rich")) await shot("adventure-rich");
  await endTurnWarning();
  await heroScreens();
  if (want("kingdom")) await kingdomScreens();
  if (wantFamily("spellbook")) {
    await key("m");
    await sleep(500);
    // The Adventure tab, then the Combat tab (bzc.99; Battle before).
    await openBookTab("Adventure");
    await park();
    await sleep(300);
    if (want("spellbook")) await shot("spellbook");
    if (want("spellbook-battle")) {
      if (await openBookTab("Combat")) {
        await park();
        await sleep(300);
        await shot("spellbook-battle");
      } else skip("spellbook-battle", "no Combat tab in the book");
    }
    await escape();
    await sleep(200);
    if (want("spellbook-fit")) await bookFits();
  }
  if (want("wheel-book")) {
    // The book's "Schools of magic" ribbon opens the wheel over the book.
    await key("m");
    await waitMaybe("document.querySelector('.gm-book-dialog')", 3000);
    await sleep(300);
    await wheelScreen("wheel-book", ".sb-ribbon-wheel");
    if (!(await evaluate("Boolean(document.querySelector('.gm-book-dialog'))")))
      fail("wheel-book", "closing the wheel closed the book");
    await escape();
    await sleep(200);
  }
  await adventureAim();
  await pinScreens();
  if (want("menu-dialog")) {
    if (await clickFirst('[data-command="menu"]')) {
      await sleep(300);
      await shot("menu-dialog");
      await escape();
      await sleep(200);
    } else skip("menu-dialog", "no Menu button");
  }
  if (want("help")) await helpBook();
  if (want("menu-dev")) await menuDev();
}

/** Heroes meeting, the towns and the dialog before a battle. */
async function meetingsAndTowns() {
  if (wantFamily("meeting")) await meetingScreens();
  if (
    want("meeting-path") ||
    want("meeting-path-hover") ||
    want("meeting-walk")
  )
    await meetingWalkScreens();
  await townScreens();
  await townHeroScreens();
  if (wantFamily("prebattle")) {
    await idle();
    let monster = (await game("targets()")).find((t) => t.kind === "monster");
    if (!monster) {
      // Every guard is out of reach: one steps next to the hero (a
      // hand-built state, as RICH is) and the saved game is reloaded.
      await editSave(GUARD_NEXT);
      note(`guard moved: ${JSON.stringify(await evaluate("window.__guard"))}`);
      await continueSaved();
      await idle();
      monster = (await game("targets()")).find((t) => t.kind === "monster");
    }
    if (monster) {
      await game(`click(${monster.x}, ${monster.y})`);
      await sleep(200);
      await game(`click(${monster.x}, ${monster.y})`);
      await waitMaybe("document.querySelector('.gm-modal')", 8000);
      await sleep(400);
      if (want("prebattle")) await shot("prebattle");
      // The retreat warning (bead bzc.92): Cancel (Escape) goes back.
      if (want("prebattle-retreat")) {
        // Retreat is the way out of a fight the hero did not choose: the
        // same guard, having caught it on its way (bead bzc.321.27).
        await editSave(`
          const h = s.heroes.find((x) => x.owner === 0 && x.alive);
          s.pendingBattle = { kind: 'monster', objectId: ${JSON.stringify(monster.id)}, heroId: h.id };`);
        await continueSaved();
        await waitMaybe("document.querySelector('.gm-battle-confirm')", 8000);
        if (await clickText(".gm-battle-confirm button", "Retreat")) {
          await waitMaybe("document.querySelector('.gm-retreat-dialog')", 4000);
          await sleep(400);
          await park();
          await shot("prebattle-retreat");
          const check = await evaluate(`(() => {
            const b = document.querySelector('.gm-retreat-dialog .gm-primary');
            return { focus: document.activeElement === b, label: b?.firstChild?.textContent ?? null };
          })()`);
          if (!check.focus || check.label !== "Cancel")
            fail(
              "prebattle-retreat",
              `Cancel is not the focused default: ${JSON.stringify(check)}`,
            );
          await escape();
          await sleep(500);
          // Escape cancels: back to the pre-battle dialog, nothing retreated.
          const back = await evaluate(
            "!!document.querySelector('.gm-battle-confirm') && !document.querySelector('.gm-retreat-dialog:not(.gm-closing)')",
          );
          if (!back)
            fail(
              "prebattle-retreat",
              "Escape did not return to the pre-battle dialog",
            );
        } else skip("prebattle-retreat", "no Retreat button");
      }
    } else skip("prebattle", "no monster in reach");
  }
}

/**
 * Right-click inspects (UI2-18, bead bzc.68). A pinned card on a map object
 * (the hero neither moves nor plans, and the left click that closes the
 * card does nothing else), on a hero in the side list, on an army slot of
 * the hero sheet (Escape closes the card, not the sheet), on a spellbook
 * page (a keyword in the pinned card hovered for its box), on a town hall
 * tile (the closing click selects no tile) and a dwelling; the browser's
 * own menu never opens.
 */
async function pinScreens() {
  if (!wantFamily("pin") || TOUCH) return;
  await idle();
  await park();
  await watchMenus();
  const heroNow = () =>
    evaluate(`(() => {
      const g = window.__bmGame;
      const h = g.state().heroes.find((x) => x.id === g.selectedHero());
      return JSON.stringify({ x: h.x, y: h.y, mp: h.mp, plan: g.planned() });
    })()`);
  if (want("pin-map")) {
    const before = await heroNow();
    const spot = await evaluate(`(() => {
      const g = window.__bmGame;
      const ts = g.targets();
      const t = ts.find((x) => x.kind === 'monster' && g.cellToClient(x.x, x.y))
        ?? ts.find((x) => g.cellToClient(x.x, x.y));
      return t ? { id: t.id, ...g.cellToClient(t.x, t.y) } : null;
    })()`);
    if (spot === null) skip("pin-map", "no target on screen");
    else {
      await rightClick(spot.x, spot.y, 600);
      const text = await pinnedText();
      if (!text) fail("pin-map", `right-click on ${spot.id} pinned no card`);
      else note(`pin-map: ${spot.id} pinned "${text.split("\n")[0]}"`);
      await shot("pin-map");
      // The card stays while the pointer moves on (onto it, over the map).
      await mouse(spot.x + 30, spot.y + 30, 300);
      await mouse(spot.x - 60, spot.y + 10, 300);
      if ((await pinnedText()) === null)
        fail("pin-map", "the card closed when the pointer moved");
      // A left click elsewhere on the map closes it and does nothing else.
      const away = await evaluate(`(() => {
        const g = window.__bmGame;
        const h = g.state().heroes.find((x) => x.id === g.selectedHero());
        for (const [dx, dy] of [[2, 1], [-2, 1], [2, -1], [-2, -1], [1, 2], [-1, -2]]) {
          const p = g.cellToClient(h.x + dx, h.y + dy);
          // Not under the card, which lies over the hero's side at times.
          if (p && document.elementFromPoint(p.x, p.y)?.tagName === 'CANVAS') return p;
        }
        return null;
      })()`);
      if (away === null) skip("pin-map", "no map cell to click away");
      else {
        await leftClick(away.x, away.y, 500);
        const after = await heroNow();
        if ((await pinnedText()) !== null)
          fail("pin-map", "a click elsewhere left the card pinned");
        else if (after !== before)
          fail("pin-map", `the hero moved or planned: ${before} -> ${after}`);
        else
          note(
            "pin-map: neither the right-click nor the closing click moved or planned",
          );
      }
    }
    await park();
  }
  if (want("pin-hero-row")) {
    if (await pinShot("pin-hero-row", ".gm-hero-row", 20, 20)) {
      await escape();
      await sleep(200);
      if ((await pinnedText()) !== null)
        fail("pin-hero-row", "Escape left the card pinned");
    }
    await park();
  }
  if (want("pin-army")) {
    await key("i");
    await waitFor("document.querySelector('.gm-backdrop')", "hero screen");
    await park();
    await sleep(300);
    if (
      await pinShot("pin-army", ".hs-army-slot:not(.hs-army-empty)", 40, 50)
    ) {
      await escape();
      await sleep(200);
      const open = await evaluate(
        "Boolean(document.querySelector('.gm-backdrop'))",
      );
      if ((await pinnedText()) !== null)
        fail("pin-army", "Escape left the card pinned");
      else if (!open) fail("pin-army", "Escape closed the hero sheet too");
    }
    await park();
    await escape();
    await waitMaybe("!document.querySelector('.gm-backdrop')", 2000);
    await sleep(200);
  }
  if (want("pin-spell") || want("pin-keyword")) {
    await idle();
    await key("m");
    const open = await waitMaybe(
      "document.querySelector('.gm-book-cell')",
      3000,
    );
    if (!open) skip("pin-spell", "the spellbook did not open");
    else {
      await openBookTab("Adventure");
      await park();
      await sleep(300);
      const p = await pointIn(".gm-book-cell", 30, 30);
      if (p) {
        await rightClick(p.x, p.y, 500);
        const text = await pinnedText();
        if (!text) fail("pin-spell", "right-click on a page pinned no card");
        else note(`pin-spell: pinned "${text.split("\n")[0]}"`);
        if (want("pin-spell")) await shot("pin-spell");
        if (want("pin-keyword")) {
          // Battle pages speak of boons and banes: right-click page after
          // page (each right-click pins the next card in place of the
          // last) until a pinned card has a keyword.
          await openBookTab("Combat");
          await sleep(300);
          let kw = null;
          for (let n = 0; n < 16 && kw === null; n++) {
            const c = await pointIn(".gm-book-cell", 30, 30, n);
            if (!c) break;
            await rightClick(c.x, c.y, 300);
            kw = await pointIn("#gm-tip-pin .gm-kw[data-kw-tip]", 6, 6);
          }
          if (!kw) skip("pin-keyword", "no keyword in a pinned card");
          else {
            // The card alone until a word of it is pointed at; then the
            // word's one box, beside the card (bead bzc.321.33).
            const alone = await cardsShown();
            if (alone.panels !== 1 || alone.boxes !== 0)
              fail("pin-keyword", `not one card: ${JSON.stringify(alone)}`);
            await mouse(kw.x, kw.y, 600);
            const asked = await cardsShown();
            if (asked.panels !== 2 || asked.boxes !== 1)
              fail("pin-keyword", `not one box: ${JSON.stringify(asked)}`);
            await shot("pin-keyword");
            const more = await evaluate(`(() => {
              const pin = document.querySelector('#gm-tip-pin');
              const k = [...pin.querySelectorAll('.gm-kw[data-kw-tip]')].find((s) => !s.classList.contains('gm-kw-lit'));
              if (!k) return false;
              k.setAttribute('data-tour-kw', '');
              return k.dataset.kw;
            })()`);
            const at = more ? await pointIn("[data-tour-kw]", 6, 6) : null;
            if (!at) note("pin-keyword-more: the card has one word");
            else {
              await mouse(at.x, at.y, 600);
              const beside = await evaluate(`(() => {
                const t = document.querySelector('#gm-tip.gm-tip-on');
                const p = document.querySelector('#gm-tip-pin.gm-tip-on');
                if (!t || !p) return false;
                const a = t.getBoundingClientRect();
                const b = p.getBoundingClientRect();
                const overlap = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
                return !overlap;
              })()`);
              if (!beside)
                fail(
                  "pin-keyword-more",
                  `the box of ${more} covers the pinned card or is missing`,
                );
              else note(`pin-keyword-more: ${more} shown beside the card`);
              if (want("pin-keyword-more")) await shot("pin-keyword-more");
            }
          }
        }
      } else skip("pin-spell", "no spellbook page");
      await escape(); // the card
      await sleep(200);
      await escape(); // the book
      await sleep(200);
    }
    await park();
  }
  if (want("pin-town") || want("pin-dwelling")) {
    const st = await game("state()");
    const id =
      Object.values(st.towns).find((t) => t.owner === st.currentPlayer)?.id ??
      Object.keys(st.towns)[0];
    await game(`openTown(${JSON.stringify(id)})`);
    await waitFor("document.querySelector('.gm-town')", "town screen");
    await park();
    await sleep(500);
    if (
      want("pin-town") &&
      (await clickFirst('.gm-town-act[data-action="build"]')) &&
      (await waitMaybe("document.querySelector('.gm-build-main')", 3000)) &&
      (await pinShot("pin-town", ".gm-build-main", 99, 99))
    ) {
      // A left click on another card closes it and selects nothing.
      const other = await evaluate(`(() => {
        // Not one under the card, which stands beside its building.
        const open = (x) => { const b = x.getBoundingClientRect(); return !document.querySelector('#gm-tip-pin').contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)); };
        const t = [...document.querySelectorAll('.gm-build-main')].filter((x) => x.ariaPressed !== 'true' && open(x))[3];
        if (!t) return null;
        const b = t.getBoundingClientRect();
        return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2), id: t.dataset.building };
      })()`);
      if (other) {
        await leftClick(other.x, other.y, 400);
        const selected = await evaluate(
          `Boolean(document.querySelector('.gm-build-main[aria-pressed="true"][data-building=${JSON.stringify(other.id)}]'))`,
        );
        if ((await pinnedText()) !== null)
          fail("pin-town", "a click elsewhere left the card pinned");
        else if (selected)
          fail("pin-town", `the closing click also selected ${other.id}`);
        else note(`pin-town: the closing click did not select ${other.id}`);
      }
      await escape(); // the Build dialog
      await sleep(300);
    }
    await park();
    if (want("pin-dwelling")) {
      await clickFirst('.gm-town-act[data-action="recruit"]');
      await sleep(400);
      await pinShot("pin-dwelling", ".mu-lot.mu-chosen", 80, 200);
      await escape();
      await sleep(200);
      await escape(); // the Recruit dialog
      await sleep(300);
    }
    await escape();
    await waitFor("!document.querySelector('.gm-town')", "town closed");
  }
  const menus = await evaluate("window.__menus");
  if (menus.open > 0)
    fail(
      "pin",
      `${menus.open} of ${menus.seen} right-clicks left the browser menu on`,
    );
  else note(`pin: ${menus.seen} right-clicks, the browser menu never allowed`);
}

/** A site or dwelling within today's reach, so its dialog opens. */
async function siteScreen() {
  if (!want("site")) return;
  // Clear the guards, reveal the map and refill the hero's movement.
  await editSave(
    "s.monsters = {}; s.players[0].explored = s.players[0].explored.map(() => true); for (const h of s.heroes) { h.pendingLevelUps = 0; if (h.owner === 0) h.mp = h.maxMp; }",
  );
  await continueSaved();
  await idle();
  const site = await evaluate(`(async () => {
    const m = await import('/src/core/game/site-state.ts');
    const sites = await import('/src/core/game/sites.ts');
    const g = window.__bmGame;
    const s = g.state();
    const hero = s.heroes.find((h) => h.id === g.selectedHero());
    const byId = new Map(s.map.objects.map((o) => [o.id, o]));
    // Entered (not a pickup) and with something to choose: a dialog opens.
    const ok = g.targets().filter((t) => t.today &&
      ['dwelling', 'site', 'bank'].includes(t.kind) && byId.has(t.id) &&
      !m.isPickup(byId.get(t.id)) && sites.siteOptions(s, hero, byId.get(t.id)).length > 0);
    return ok.find((t) => t.kind === 'dwelling') ?? ok.find((t) => t.kind === 'site') ?? ok[0] ?? null;
  })()`);
  if (site === null)
    return fail("site", "no site with a choice in today's reach");
  note(`site: ${site.id} (${site.kind}, cost ${site.cost})`);
  await game(`click(${site.x}, ${site.y})`);
  await sleep(200);
  await game(`click(${site.x}, ${site.y})`);
  const open = await waitMaybe("document.querySelector('.gm-modal')", 10000);
  await sleep(400);
  await shot("site");
  if (!open) fail("site", `no dialog after walking to ${site.id}`);
  await escape();
  await sleep(300);
}

/**
 * Magic made visible (bead bzc.81): the hero placed next to a human town
 * with guild levels 1-2 and Storm and Bloom rank 1 steps in: the learn
 * dialog, then the Magic Guild dialog and a built guild level in Build; a hero with
 * no school steps in: the one-time explanation; a Roadside Inn and a buried
 * cache by the hero: the bought rumour's dialog and its area on the map.
 */
const MAGIC_SETUP = `
  s.monsters = {};
  s.players[0].explored = s.players[0].explored.map(() => true);
  s.players[0].resources.gold = 20000;
  const h = s.heroes.find((x) => x.owner === 0 && x.alive);
  for (const x of s.heroes) x.pendingLevelUps = 0;
  h.mp = h.maxMp = 2000;
  h.pages = []; h.feats = [];
  const occupied = (x, y) =>
    s.map.objects.some((o) => (o.x === x && o.y === y && o.kind !== 'buried') || o.blocked.some(([bx, by]) => bx === x && by === y)) ||
    s.heroes.some((o) => o.alive && o !== h && o.x === x && o.y === y);
  const passable = (x, y) => {
    const c = s.map.cells[y * s.map.width + x];
    return c && c.obstacle === 'none' && c.terrain !== 'water' && !occupied(x, y);
  };
  const near = (x, y) => [[0,1],[1,0],[-1,0],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]
    .map(([dx, dy]) => [x + dx, y + dy]).find(([a, b]) => passable(a, b)) ?? null;
`;

async function magicScreens() {
  if (!wantFamily("magic")) return;
  // The learn dialog, the guild dialog and a guild level's detail.
  await editSave(`${MAGIC_SETUP}
    const t = Object.values(s.towns).find((x) => x.faction === 'humans');
    const o = s.map.objects.find((x) => x.id === t.id);
    t.owner = 0;
    for (const b of ['magic-guild-1', 'magic-guild-2']) if (!t.buildings.includes(b)) t.buildings.push(b);
    h.skills = [{ id: 'stormcalling', rank: 1 }, { id: 'greencraft', rank: 1 }];
    const spot = near(o.x, o.y);
    h.x = spot[0]; h.y = spot[1];
    window.__magic = { town: t.id, x: o.x, y: o.y, spot };
  `);
  const at = await evaluate("window.__magic");
  note(`magic town: ${JSON.stringify(at)}`);
  await continueSaved();
  await quiet();
  await game(`click(${at.x}, ${at.y})`);
  await sleep(700); // past the double-click window: a walk, not "open"
  await game(`click(${at.x}, ${at.y})`);
  if (!(await waitMaybe("document.querySelector('.gm-modal')", 10000))) {
    await shot("magic-failure");
    note(
      `hero now: ${JSON.stringify(await evaluate("(() => { const s = window.__bmGame.state(); const h = s.heroes.find((x) => x.owner === 0 && x.alive); return [h.x, h.y, h.mp, h.pages.length]; })()"))}`,
    );
    return fail("magic-learn", "no learn dialog on entering the town");
  }
  await sleep(500);
  if (want("magic-learn")) await shot("magic-learn");
  await key("Enter");
  await waitFor("document.querySelector('.gm-town')", "town screen");
  await park();
  await sleep(400);
  if (want("magic-guild")) {
    if (await clickFirst('.gm-town-act[data-action="guild"]')) {
      await sleep(500);
      await stripFits("magic-guild", ".gm-guild-dialog");
      await shot("magic-guild");
      await escape();
      await sleep(300);
    } else fail("magic-guild", "no Magic Guild button");
  }
  if (want("magic-guild-pane")) {
    // Level 2 stands: the card offers level 3, a level button shows it.
    await key("b");
    await sleep(400);
    await clickFirst('.gm-build-main[data-building="magic-guild-3"]');
    await clickText(".gm-build-level", "2");
    await park();
    await sleep(400);
    await shot("magic-guild-pane");
    await escape();
    await sleep(300);
  }
  await escape();
  await waitFor("!document.querySelector('.gm-town')", "town closed");

  // A hero with no school: the one-time explanation. A hero of another
  // faction than the town's, since every hero learns its own faction's
  // spells by level alone (bead bzc.303).
  if (want("magic-noschool")) {
    await editSave(`${MAGIC_SETUP}
      const t = s.towns[${JSON.stringify(at.town)}];
      const { NAMED_HEROES } = await import('/src/data/classes.ts');
      const other = Object.values(NAMED_HEROES).find((d) => d.faction === 'goblins');
      h.defId = other.id; h.heroClass = other.heroClass; h.name = other.name;
      h.skills = [];
      const spot = near(${at.x}, ${at.y});
      h.x = spot[0]; h.y = spot[1];
    `);
    await continueSaved();
    await quiet();
    await game(`click(${at.x}, ${at.y})`);
    await sleep(700);
    await game(`click(${at.x}, ${at.y})`);
    if (
      await waitMaybe("document.querySelector('.gm-noschool-dialog')", 10000)
    ) {
      await sleep(500);
      await shot("magic-noschool");
      await key("Enter");
      await waitMaybe("document.querySelector('.gm-town')", 5000);
      await escape();
      await sleep(300);
    } else fail("magic-noschool", "no explanation for a hero with no school");
  }

  // A Roadside Inn and a buried cache beside the hero: the rumour.
  if (!want("magic-rumour") && !want("magic-rumour-map")) return;
  await editSave(`${MAGIC_SETUP}
    const inn = near(h.x, h.y);
    s.map.objects.push({ id: 'tour-inn', kind: 'site', x: inn[0], y: inn[1], footprint: { w: 1, h: 1 }, blocked: [], data: { type: 'roadside-inn' } });
    let cache = null;
    for (let r = 4; r < 9 && cache === null; r++)
      for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, -r]]) {
        if (passable(h.x + dx, h.y + dy)) { cache = [h.x + dx, h.y + dy]; break; }
      }
    s.map.objects.push({ id: 'tour-cache', kind: 'buried', x: cache[0], y: cache[1], footprint: { w: 1, h: 1 }, blocked: [], data: { type: 'buried-cache', prize: { gold: 2000 } } });
    window.__inn = { x: inn[0], y: inn[1], cache };
  `);
  const inn = await evaluate("window.__inn");
  note(`rumour inn: ${JSON.stringify(inn)}`);
  await continueSaved();
  await quiet();
  await game(`click(${inn.x}, ${inn.y})`);
  await sleep(200);
  await game(`click(${inn.x}, ${inn.y})`);
  if (!(await waitMaybe("document.querySelector('.gm-site-dialog')", 10000)))
    return fail("magic-rumour", "no inn dialog");
  await sleep(300);
  // The one open choice (Buy a rumour) is the default: Enter.
  await key("Enter");
  if (!(await waitMaybe("document.querySelector('.gm-result-dialog')", 5000)))
    return fail("magic-rumour", "no rumour dialog after buying");
  await sleep(500);
  if (want("magic-rumour")) await shot("magic-rumour");
  await key("s");
  await sleep(1800);
  if (want("magic-rumour-map")) await shot("magic-rumour-map");
}

async function laterScreens() {
  if (wantFamily("levelup")) {
    await editSave(
      "const h = s.heroes.find((x) => x.owner === 0 && x.alive); h.pendingLevelUps = 1; h.levelUpStep = 'skill';",
    );
    await continueSaved();
    await waitFor("document.querySelector('.lu-dialog')", "draft");
    await sleep(600);
    if (want("levelup")) await shot("levelup");
    await hoverShot("levelup-hover", ".lu-card", 40, 30);
  }
  for (const status of ["won", "lost"]) {
    if (!want(`end-${status}`)) continue;
    await editSave("for (const h of s.heroes) h.pendingLevelUps = 0;");
    await continueSaved();
    await idle();
    await game(`previewEnd(${status === "won"})`);
    await waitFor("document.querySelector('.gm-end')", "end screen");
    await sleep(500);
    await shot(`end-${status}`);
  }
}

/** Centres of the hexes with a stack on them, in page pixels. */
const hexPoints = () =>
  evaluate(`(async () => {
    const g = await import('/src/render/battle/geometry.ts');
    const canvas = document.querySelector('.bm-battle canvas');
    const rect = canvas.getBoundingClientRect();
    const v = canvas.dataset;
    const view = { zoom: Number(v.zoom ?? rect.width / g.STAGE_W), x: Number(v.x ?? 0), y: Number(v.y ?? 0) };
    return window.__bmBattle.state().stacks.filter((s) => s.count > 0).map(({ hex }) => {
      const p = g.stageToView(g.hexToStage(hex), view);
      return { ...hex, x: Math.round(rect.left + p.x), y: Math.round(rect.top + p.y) };
    });
  })()`);

/**
 * A castable battle page (greyed ones carry aria-disabled since bzc.63)
 * that is aimed: since bzc.234 a page with no target casts on its click.
 */
const READY_PAGE =
  "button.bm-spell.bm-st-ready:not([aria-disabled='true']):not([data-aim='none'])";

/** What the pointer shows while a spell is chosen. */
const castHover = () =>
  evaluate(`(() => {
    const tip = document.querySelector('.bm-tip');
    const text = tip && !tip.hidden ? tip.innerText : '';
    // Bead bzc.234: the forecast is the target's tooltip, ending in "Click to cast".
    return { text, hovered: /Click to cast/.test(text), refused: /^Cannot:/m.test(text) };
  })()`);

/**
 * Battle with a spell chosen: the first ready pages in turn, each swept over
 * the stacks (pointer moves only, never a click) for a valid target and a
 * target that would have no effect. Escape cancels each cast.
 */
async function battleSpell() {
  const ready = await evaluate(
    `[...document.querySelectorAll(${JSON.stringify(READY_PAGE)})].filter((b) => !b.disabled).length`,
  );
  if (ready === 0) return skip("battle-spell", "no ready page in the book");
  let first = true;
  let valid = !want("battle-spell-hover") || TOUCH;
  let none = !want("battle-spell-noeffect") || TOUCH;
  for (let i = 0; i < Math.min(ready, 8) && (first || !(valid && none)); i++) {
    if (!(await evaluate("Boolean(document.querySelector('button.bm-spell'))")))
      await key("b");
    await sleep(200);
    const name = await evaluate(`(() => {
      const b = [...document.querySelectorAll(${JSON.stringify(READY_PAGE)})].filter((x) => !x.disabled)[${i}];
      if (!b) return null;
      b.click();
      return b.dataset.spell ?? b.querySelector('.bm-spell-name')?.textContent ?? '?';
    })()`);
    if (name === null) break;
    await park();
    await sleep(500);
    if (first) {
      first = false;
      note(`battle spell chosen: ${name}`);
      if (want("battle-spell")) await shot("battle-spell");
    }
    // The field comes near again when the book closes: only now.
    for (const p of await hexPoints()) {
      if (valid && none) break;
      await mouse(p.x, p.y, 30);
      const h = await castHover();
      if (!none && /no effect/i.test(h.text)) {
        none = true;
        await sleep(300);
        note(`no-effect target: ${name} at ${p.col},${p.row}`);
        await shot("battle-spell-noeffect");
      } else if (!valid && h.hovered && !h.refused) {
        valid = true;
        await sleep(300);
        note(`valid target: ${name} at ${p.col},${p.row}`);
        await shot("battle-spell-hover");
      }
    }
    await escape(); // cancel the cast
    await park();
    await sleep(200);
  }
  if (!valid) skip("battle-spell-hover", "no valid target found");
  if (!none) skip("battle-spell-noeffect", "no no-effect target found");
}

/**
 * Right-click in battle (UI2-18): a book page pins its card (Escape closes
 * the card and leaves the book open); a stack still opens its info panel;
 * the browser menu never opens.
 */
async function pinBattle() {
  await watchMenus();
  await park();
  if (await pinShot("pin-battle", ".bm-spell", 24, 24)) {
    await escape();
    await sleep(200);
    const book = await evaluate(
      "Boolean([...document.querySelectorAll('.bm-spell')].find((b) => b.offsetParent !== null))",
    );
    if ((await pinnedText()) !== null)
      fail("pin-battle", "Escape left the card pinned");
    else if (!book) fail("pin-battle", "Escape closed the book too");
  }
  const menus = await evaluate("window.__menus");
  if (menus.open > 0)
    fail("pin-battle", `${menus.open} right-clicks left the browser menu on`);
  await park();
}

/** With the book open nobody stands under it (bead bzc.322.3). */
async function armiesInView(name) {
  const top = await evaluate(
    "document.querySelector('.bm-book').getBoundingClientRect().top",
  );
  const under = (await hexPoints()).filter((p) => p.y > top);
  if (under.length > 0)
    fail(name, `${under.length} stacks stand under the open book`);
}

async function battleScreens() {
  const battles = [
    ["battle", "view=battle&scenario=realm&steps=0"],
    [
      "battle-hover",
      "view=battle&scenario=touch&steps=0&active=a0&hover=melee",
    ],
    // The top bar at its longest: who wins if time runs out.
    ["battle-late", "view=battle&scenario=realm&steps=0&round=13"],
    ["battle-info", "view=battle&scenario=horde&steps=0&info=d1"],
    [
      "battle-book",
      "view=battle&scenario=restless&magic=1&items=1&steps=0&book=1",
    ],
    ["battle-result", "view=battle&scenario=realm&auto=1&speed=4"],
    // Losses per unit type with split stacks (bead bzc.92).
    ["battle-result-split", "view=battle&scenario=split&auto=1&speed=4"],
  ];
  for (const [name, q] of battles) {
    const spell = name === "battle-book" && wantFamily("battle-spell");
    const pinBook = name === "battle-book" && want("pin-battle") && !TOUCH;
    if (
      name.startsWith("battle-result")
        ? !named(name)
        : !want(name) && !spell && !pinBook
    )
      continue;
    await go(`?mute=1&${q}`);
    await waitFor(
      "document.querySelector('.bm-battle canvas')",
      "battle",
      30000,
    );
    if (name.startsWith("battle-result")) {
      await waitFor(
        "document.querySelector('.bm-ok')",
        "battle result",
        120000,
      );
    }
    await sleep(2500);
    // Each picture is of what its name says.
    const shows = {
      "battle-late": "document.querySelector('.bm-round-warning')",
      battle: "!document.querySelector('.bm-ok')",
      "battle-hover":
        "!document.querySelector('.bm-ok') && !(document.querySelector('.bm-tip')?.hidden ?? true)",
      "battle-info": "document.querySelector('.bm-info')?.checkVisibility()",
      "battle-book": "document.querySelector('button.bm-spell')",
    }[name];
    if (shows && !(await evaluate(`Boolean(${shows})`)))
      fail(name, "the screen does not show it");
    if (name === "battle-book" && want(name)) {
      await stripFits(name, ".bm-book");
      await armiesInView(name);
    }
    if (want(name)) await shot(name);
    // With a full hero (items=1&magic=1) everything on the rail has its own
    // place: inside the rail or a hero's frame, and nothing over another.
    if (name === "battle-book" && want(name)) {
      // The book lies over the rail: put it away, look, and take it again.
      await key("b");
      await sleep(300);
      const wrong = await evaluate(`(() => {
        const out = [];
        const rail = document.querySelector('.bm-actionbar').getBoundingClientRect();
        const wide = document.querySelector('.bm-battle').classList.contains('bm-wide');
        const parts = [...document.querySelectorAll('.bm-hero, .bm-act, .bm-sys-btn, .bm-active' + (wide ? ', .bm-status' : ''))]
          .map((n) => ({ n: n.dataset.key ?? n.className, r: n.getBoundingClientRect() }));
        const over = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
        parts.forEach((p, i) => {
          if (p.r.width === 0) out.push(p.n + ' is not shown');
          if (p.r.left < rail.left - 1 || p.r.right > rail.right + 1 || p.r.bottom > rail.bottom + 1)
            out.push(p.n + ' stands off the rail');
          for (const q of parts.slice(i + 1))
            if (over(p.r, q.r) && !/bm-active|bm-status/.test(p.n + q.n)) out.push(p.n + ' over ' + q.n);
        });
        const cut = document.querySelector('.bm-status-text');
        if (cut.scrollHeight > cut.clientHeight + 1) out.push('the status line is cut');
        return out;
      })()`);
      if (wrong.length > 0) fail(name, `the rail: ${wrong.join(", ")}`);
      else note("the rail: everything in its place");
      await key("b");
      await sleep(300);
    }
    if (pinBook) await pinBattle();
    if (spell) await battleSpell();
  }
}

/** The parts of the tour; each starts from nothing. */
const PARTS = {
  menu: [menuScreens, galleryScreens],
  hero: [newGame, adventureScreens, richSave, heroDialogs],
  towns: [newGame, richSave, meetingsAndTowns],
  visits: [newGame, richSave, siteScreen, magicScreens, laterScreens],
  battle: [battleScreens],
};

async function main(sizes) {
  const parts = flags.part ? flags.part.split(",") : Object.keys(PARTS);
  for (const size of sizes) {
    await setSize(size, flags.dpr ? Number(flags.dpr) : undefined);
    for (const part of parts) {
      if (PARTS[part] === undefined) throw new Error(`no part ${part}`);
      for (const step of PARTS[part]) await step();
    }
  }
}

await run("screens", main, { sizes: "1280x800,1920x1080", limit: 900 });
