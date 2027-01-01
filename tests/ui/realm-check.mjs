/* global console */
// Two things of a player's own realm (bead border_marches-bzc.322.7): the
// level-up, and the panel and bar round the adventure map, on hand-built
// states from the first day to six heroes and six towns.
//
//   node tests/ui/realm-check.mjs --only=level,side
import { legible } from "./contrast.mjs";
import {
  check,
  editSave,
  evaluate,
  flags,
  go,
  H,
  idle,
  key,
  pressContinue,
  openMenu,
  quiet,
  run,
  send,
  setSize,
  shot,
  sleep,
  TOUCH,
  W,
  waitFor,
} from "./harness.mjs";

const only = flags.only === undefined ? null : flags.only.split(",");
const want = (part) => only === null || only.includes(part);

const mouse = (type, x, y) =>
  send("Input.dispatchMouseEvent", {
    type,
    x,
    y,
    button: type === "mouseMoved" ? "none" : "left",
    clickCount: type === "mouseMoved" ? 0 : 1,
  });

/** A key as the browser hears it, so that Enter presses what has the focus. */
const press = async (k) => {
  const more =
    k === "Enter" ? { text: "\r", windowsVirtualKeyCode: 13, code: k } : {};
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: k, ...more });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: k, ...more });
};

const START = "?mute=1&seed=4242&size=M&players=2&faction=humans&autostart=1";

/** Six heroes of all peoples, six towns, full armies and dwellings. */
const LARGE = `
  const roster = await import('/src/data/players.ts');
  const tree = await import('/src/data/factions.ts');
  const { dwellingStrip } = await import('/src/ui/town-dwellings.ts');
  const p0 = s.players.find((p) => p.id === 0);
  Object.assign(p0.resources, { gold: 128450, wood: 104, ore: 96, essence: 38 });
  s.day = 38;
  const kinds = ['humans', 'undead', 'dwarves', 'candy', 'goblins', 'lost-world'];
  const names = ['Saint Elsewhere', 'Mourning Hill', 'Old Smokestack', 'Marzipan Mews', 'Kingsbridge', 'Toffee Hollow'];
  Object.values(s.towns).slice(0, 6).forEach((t, i) => {
    Object.assign(t, { owner: 0, faction: kinds[i], name: names[i], builtToday: i === 2, dwellings: {} });
    t.buildings = Object.keys(tree.townTree(kinds[i]).buildings).filter((id) => i !== 4 || !/fort-[23]|capitol/.test(id));
    dwellingStrip(t).forEach((d, k) => {
      if (i !== 3) t.dwellings[d.creature] = { available: k > i ? 0 : [14, 9, 128, 4, 3, 2, 1][k] ?? 1, remainder: 0 };
    });
    t.garrison = i % 3 === 2 ? t.garrison.map(() => null) : t.garrison.map((_, k) => (k > i + 1 ? null : { creature: dwellingStrip(t)[k % 6].creature, count: [240, 38, 17, 6, 4, 2, 1][k] }));
  });
  const h = s.heroes.find((x) => x.owner === 0 && x.alive);
  const spare = roster.HERO_ROSTER.filter((d) => d.id !== h.defId);
  const pick = kinds.map((k) => spare.filter((d) => d.faction === k).at(-1)).filter(Boolean);
  s.heroes = s.heroes.filter((x) => x.id === h.id);
  Object.assign(h, { level: 14, xp: 41500, attack: 11, defense: 8, power: 6, lore: 4, mp: 1420, maxMp: 1900, mana: 31 });
  h.army = [['squire', 124], ['longbowman', 66], ['squire', 1040], ['longbowman', 9], ['squire', 18], ['longbowman', 7], ['squire', 3]].map(([creature, count]) => ({ creature, count }));
  pick.slice(0, 5).forEach((d, i) => {
    s.heroes.push({ ...structuredClone(h), id: 'hero-' + d.id, defId: d.id, name: d.name, heroClass: d.heroClass, x: h.x, y: h.y,
      level: 2 + i * 2, mp: [1900, 0, 640, 1200, 60][i], mana: [40, 0, 12, 22, 5][i], pendingLevelUps: 0,
      army: h.army.map((a, k) => k <= i + 1 ? { ...a, count: a.count % 90 + 1 } : null) });
  });
`;

async function saved(body) {
  await go("?mute=1&seed=4242&size=L&players=6&faction=humans&autostart=1");
  await waitFor("window.__bmGame", "adventure map", 60000);
  await idle();
  await evaluate(`(async () => {
    const { saveGame } = await import('/src/ui/save.ts');
    const { browserStorage } = await import('/src/ui/save.ts');
    saveGame(window.__bmGame.state(), browserStorage());
  })()`);
  await editSave(body);
  await openMenu();
  await pressContinue();
}

const has = (selector) =>
  evaluate(`Boolean(document.querySelector(${JSON.stringify(selector)}))`);

/** The panel in its window: nothing scrolls, and every word can be read. */
async function panelWhole(name) {
  await shot(name);
  await legible(name, ".gm-side");
  await legible(name, ".gm-bar");
  const over = await evaluate(
    "(() => { const s = document.querySelector('.gm-side'); return s.scrollHeight - s.clientHeight; })()",
  );
  check(over <= 0, `${name} ${W}x${H}: the panel is ${over} px too high`);
}

/** Every hero's name, and the longest lines of the bar, each in its place. */
async function longWords() {
  const bad = await evaluate(`(async () => {
    const { NAMED_HEROES, HERO_CLASSES } = await import('/src/data/classes.ts');
    const { touchWords, withoutKeys } = await import('/src/ui/touch-input.ts');
    const out = [];
    const facts = document.querySelector('.gm-hero-stats');
    const name = facts.querySelector('.gm-hero-name');
    const cls = facts.querySelector('.gm-hero-class');
    const was = [name.textContent, cls.textContent];
    const classes = Object.values(HERO_CLASSES).map((c) => c.name);
    cls.textContent = 'Level 30 ' + classes.sort((a, b) => b.length - a.length)[0];
    for (const h of NAMED_HEROES) {
      name.textContent = h.name;
      // The parts one under another, the last of them inside the frame (5 px).
      const parts = [...facts.children].map((n) => n.getBoundingClientRect());
      const foot = facts.getBoundingClientRect().bottom - 5;
      const over = Math.max(
        name.scrollWidth - name.clientWidth,
        ...parts.map((r, k) => r.bottom - (parts[k + 1]?.top ?? foot)),
      );
      if (over > 0.5) out.push(h.name + ' ' + over);
    }
    window.__longest = () => {
      name.textContent = 'The Dowager Countess Agatha';
      cls.textContent = 'Level 30 ' + classes[0];
    };
    [name.textContent, cls.textContent] = was;
    const line = document.querySelector('.gm-hint-text');
    const said = line.textContent;
    for (const t of [
      'Click to plan a path; hover for details.',
      'Tired for today. H selects the next hero; E ends the turn.',
      "No heroes: hire one in a town's tavern (T opens the town).",
      'Something lies buried right here. Rest, and dig tomorrow (G).',
      'Click the target again or press Space to walk: arrives tomorrow.',
    ]) {
      line.textContent = ${TOUCH} ? withoutKeys(touchWords(t)) : t;
      if (line.scrollHeight > line.clientHeight + 1) out.push(line.textContent);
    }
    line.textContent = said;
    return out;
  })()`);
  await evaluate("window.__longest()");
  await shot("side-longest-name");
  check(
    bad.length === 0,
    `every hero's name and the bar's lines are whole at ${W}x${H}: ${bad.join(" | ")}`,
  );
}

async function sidePanel() {
  await go(START);
  await waitFor("window.__bmGame", "adventure map", 60000);
  await quiet();
  await panelWhole("side-first-day");
  await longWords();
  // Every command by a press of its picture, and what it opens.
  for (const [what, opens] of [
    ['[data-command="kingdom"]', ".kd-dialog"],
    ['[data-command="log"]', ".gm-modal"],
    ['[data-command="menu"]', ".gm-menu-dialog"],
    [".gm-hero-sheet", ".hs-sheet"],
    [".gm-town-item", ".gm-town"],
  ]) {
    await evaluate(`document.querySelector(${JSON.stringify(what)}).click()`);
    await waitFor(
      `document.querySelector(${JSON.stringify(opens)})`,
      `${what} opens ${opens}`,
      8000,
    );
    await sleep(300);
    await key("Escape");
    await waitFor(
      `!document.querySelector(${JSON.stringify(`${opens}:not(.gm-closing *)`)})`,
      `${opens} closes`,
    );
  }
  if (!TOUCH) {
    const names = await evaluate(`(async () => {
      const out = [];
      for (const b of document.querySelectorAll('.gm-side-command, .gm-end-turn')) {
        const r = b.getBoundingClientRect();
        b.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse', clientX: r.left + 9, clientY: r.top + 9 }));
        await new Promise((go) => setTimeout(go, 600));
        out.push([...document.querySelectorAll('.gm-tip')].map((t) => t.textContent).join(' '));
      }
      return out;
    })()`);
    const want = ["(H)", "(K)", "(M)", "(G)", "(L)", "(O)", "(E)"];
    check(
      want.every((k, i) => names[i]?.includes(k)),
      `the cards name each command and its key: ${names.join(" | ")}`,
    );
    await shot("side-end-card");
  }
  await saved(LARGE);
  await quiet();
  await panelWhole("side-six");
  // Another player's turn: the plaque rests and says whose.
  await evaluate(`(() => {
    const b = document.querySelector('.gm-end-turn');
    b.classList.add('gm-turn-ai');
    b.firstElementChild.textContent = 'Turquoise is moving';
    b.querySelector('kbd')?.remove();
  })()`);
  await panelWhole("side-other-turn");
  // No town left.
  await saved(
    `for (const t of Object.values(s.towns)) if (t.owner === 0) t.owner = null;`,
  );
  await quiet();
  await panelWhole("side-no-town");
  check(await has(".gm-town-none"), "no town: it says what that means");
}

/** Opens a level-up over the map for a copy of the first hero. */
const openLevel = (change, offer) =>
  evaluate(`(async () => {
    const { levelUpDialog } = await import('/src/ui/level-up.ts');
    const { levelUpOffer } = await import('/src/core/game/index.ts');
    const s = structuredClone(window.__bmGame.state());
    const h = s.heroes.find((x) => x.owner === 0);
    Object.assign(h, { level: 3, pendingLevelUps: 1, levelUpStep: 'skill' }, ${change});
    window.__chosen = null;
    void levelUpDialog(s, h, ${offer ?? "levelUpOffer(s, h.id)"}).then((i) => { window.__chosen = i; });
  })()`);

async function level() {
  await go(START);
  await waitFor("window.__bmGame", "adventure map", 60000);
  await quiet();
  const closed = () =>
    waitFor("!document.querySelector('.lu-dialog')", "the level-up gone");
  // A mouse that rests where the cards will be opens none of them.
  if (!TOUCH) await mouse("mouseMoved", W / 2, H / 2);
  for (const step of ["skill", "feat"]) {
    await openLevel(`{ levelUpStep: '${step}' }`);
    await sleep(1300);
    check(
      !(await evaluate(
        "Boolean(document.querySelector('.gm-tip:not([hidden])')?.checkVisibility())",
      )),
      `level-up ${step}: no card opens by itself`,
    );
    await shot(`level-${step}`);
    await legible(`level-up ${step}`);
    if (TOUCH) {
      await evaluate("document.querySelectorAll('.lu-card')[1].click()");
    } else {
      const at = await evaluate(`(() => {
        const r = document.querySelectorAll('.lu-card')[1].getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 3 };
      })()`);
      await mouse("mouseMoved", at.x, at.y);
      await mouse("mouseMoved", at.x + 3, at.y);
      await sleep(700);
      await shot(`level-${step}-hover`);
      if (step === "skill")
        check(
          (await evaluate("document.querySelectorAll('.lu-lit').length")) === 1,
          "level-up: the arch under the mouse lights its place",
        );
      await mouse("mousePressed", at.x + 3, at.y);
      await mouse("mouseReleased", at.x + 3, at.y);
      await mouse("mouseMoved", 5, 5);
    }
    await closed();
    check(
      (await evaluate("window.__chosen")) === 1,
      `level-up ${step}: one press on the arch takes it`,
    );
  }
  for (const [keys, takes] of [
    [["3"], 2],
    // Enter alone takes nothing: a level is for good.
    [["Enter", "ArrowRight", "Enter"], 0],
    [["ArrowLeft", "ArrowLeft", "Enter"], 1],
  ]) {
    await openLevel("{}");
    await sleep(300);
    for (const k of keys) await press(k);
    await closed();
    const took = await evaluate("window.__chosen");
    check(took === takes, `level-up: ${keys.join(", ")} took ${took}`);
  }
  await everyGain();
}

/** Every skill at every rank, every feat and vow, on its arch: all whole. */
async function everyGain() {
  await openLevel(
    "{ name: 'The Dowager Countess Agatha' }",
    "{ step: 'skill', level: 9, offers: [{ kind: 'stat', stat: 'power' }] }",
  );
  await sleep(600);
  const bad = await evaluate(`(async () => {
    const { cardFace, skillCard, featCard } = await import('/src/ui/level-up.ts');
    const { SKILLS } = await import('/src/data/skills.ts');
    const { FEATS } = await import('/src/data/feats.ts');
    const hero = window.__bmGame.state().heroes[0];
    const b = document.querySelector('.lu-card');
    const cards = [
      ...['attack', 'defense', 'power', 'lore'].map((stat) => skillCard({ kind: 'stat', stat }, hero)),
      ...Object.values(SKILLS).flatMap((s) => [1, 2, 3].map((rank) => skillCard(rank === 1 ? { kind: 'new', skill: s.id } : { kind: 'upgrade', skill: s.id, rank }, hero))),
      ...Object.keys(FEATS).map(featCard),
    ];
    const out = [];
    const range = document.createRange();
    const look = (box, name) => {
      const r = box.getBoundingClientRect();
      range.selectNodeContents(box);
      for (const t of range.getClientRects())
        if (t.left < r.left - 0.5 || t.right > r.right + 0.5 || t.top < r.top - 0.5 || t.bottom > r.bottom + 0.5) { out.push(name); return; }
    };
    for (const card of cards) {
      b.className = 'lu-card lu-' + card.look;
      b.replaceChildren(...cardFace(card));
      for (const box of b.querySelectorAll('.lu-name, .lu-gain')) look(box, card.name + ' ' + (card.rank ?? '') + ' ' + box.className);
    }
    look(document.querySelector('.lu-who'), 'the longest name');
    return [...new Set(out)];
  })()`);
  check(
    bad.length === 0,
    `level-up: every text on its sheet ${bad.join("; ")}`,
  );
  await shot("level-longest-name");
  await press("1");
}

await run(
  "realm",
  async (sizes) => {
    for (const size of sizes) {
      await setSize(size);
      if (want("level")) await level();
      if (want("side")) await sidePanel();
    }
    console.log("done");
  },
  { sizes: "1440x900", limit: 240 },
);
