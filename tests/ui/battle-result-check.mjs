// The window after a battle tells the truth and offers a next step (bead
// border_marches-bzc.321.9). Not a simulation: hand-built saves with one
// tiny fight beside the hero, settled by Quick combat, a retreat, and two
// last blows whose result is written by hand.
//
//   node tests/ui/battle-result-check.mjs [--out=<dir>]
//            [--size=1440x900,1280x800,1024x768t]   (t: a touch screen)
//            [--only=guard,defeat]
//
// In every case the window stands in the game's frame, whole on the screen,
// every picture at its own size (one pixel size), and no message of the map
// hangs over the battle or the window; and
//  - victory: the hero, the experience the game then gives, the bar; the
//    losses of both sides; artifacts won are cards to inspect; a town taken
//    is named and shown; a level is announced and its choice follows; a
//    click puts the filling bar at its end;
//  - defeat and retreat: where the hero is now is where the game put them
//    (the common pool, the own tavern), and the next step can be done: its
//    button opens the tavern with a hero to hire, or leads another hero.
//
// The harness's own look at every picture comes on top (harness.mjs).
import {
  TOUCH,
  clickText,
  check as fails,
  evaluate,
  flags,
  game,
  idle,
  key,
  note,
  openMenu,
  pressContinue,
  run,
  send,
  setSize,
  shot,
  sleep,
  waitFor,
} from "./harness.mjs";

const ONLY = flags.only?.split(",") ?? null;
const WINDOW = ".gm-battle-result";
const TAVERN = ".gm-tavern-dialog";

/** A check that also says what it found when all is well. */
const check = (ok, what) => fails(ok, what) && note(`ok ${what}`);
const has = (selector) => `document.querySelector(${JSON.stringify(selector)})`;
const seen = (selector) => evaluate(`!!${has(selector)}`);
const words = (selector) =>
  evaluate(`${has(selector)}?.innerText.replace(/\\s+/g, ' ').trim() ?? ''`);
const opened = () => waitFor(has(WINDOW), "the window after the battle");
/** It has grown to its size. */
const settled = () =>
  waitFor(`${has(WINDOW)}.getAnimations().length === 0`, "the window to grow");
const closed = () =>
  waitFor(`!${has(`${WINDOW}`)}`, "the window after the battle to close");

/** A click or a tap in the middle of what `selector` finds. */
async function press(selector) {
  const p = await evaluate(`(() => {
    const r = ${has(selector)}?.getBoundingClientRect();
    return r && r.width > 0 ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
  })()`);
  if (p === null) throw new Error(`nothing to press: ${selector}`);
  if (TOUCH) {
    await send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [p],
    });
    await send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  } else
    for (const type of ["mousePressed", "mouseReleased"])
      await send("Input.dispatchMouseEvent", {
        type,
        ...p,
        button: "left",
        clickCount: 1,
      });
}

/** What the map said before the fight is not on the screen any more. */
async function noMapMessage(label, where) {
  const left = await evaluate(
    `[...document.querySelectorAll('.gm-toast, .gm-float, .gm-daybanner')].map((n) => n.textContent)`,
  );
  check(
    left.length === 0,
    `${label}: no message of the map over ${where} ${left.join(" | ")}`,
  );
}

/**
 * A first day on The Keepers' Toll with every guard gone, `edit` (a body
 * over the state `s`, the hero `h`, a second player's hero `foe` and
 * helpers) and the cell to attack returned by it.
 */
const FIXTURE = (edit) => `(async () => {
  const { newGame } = await import('/src/core/game/index.ts');
  const { buildNamedMap, NAMED_MAPS } = await import('/src/core/map/named.ts');
  const { xpForLevel } = await import('/src/core/game/progression.ts');
  const { saveGame } = await import('/src/ui/save.ts');
  const def = NAMED_MAPS.find((d) => d.id === 'keepers-toll');
  const s = newGame(buildNamedMap(def), {
    seed: 11,
    players: def.factions.map((faction, i) => ({ kind: i === 0 ? 'human' : 'ai', faction: i === 0 ? 'humans' : 'undead' })),
  });
  const guards = Object.entries(s.monsters);
  s.monsters = {};
  s.players[0].explored = s.players[0].explored.map(() => true);
  const h = s.heroes.find((x) => x.owner === 0 && x.alive);
  const foe = s.heroes.find((x) => x.owner === 1 && x.alive);
  h.mp = h.maxMp = 4000;
  const army = (...stacks) => Array.from({ length: 7 }, (_, i) => stacks[i] ? { creature: stacks[i][0], count: stacks[i][1] } : null);
  const free = (x, y) => {
    const c = s.map.cells[y * s.map.width + x];
    return c && c.obstacle === 'none' && c.terrain !== 'water' &&
      !s.map.objects.some((o) => (o.kind !== 'monster' || s.monsters[o.id]) && ((o.x === x && o.y === y) || o.blocked.some(([a, b]) => a === x && b === y))) &&
      !s.heroes.some((o) => o.alive && o.x === x && o.y === y);
  };
  const near = (x, y) => {
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [1, 1], [-1, 1], [0, -1], [1, -1], [-1, -1]])
      if (free(x + dx, y + dy)) return [x + dx, y + dy];
    throw new Error('no room');
  };
  // Out of the gate, so that a hero can be hired there.
  { const [x, y] = near(h.x, h.y); h.x = x; h.y = y; }
  const guard = (creature, count) => {
    const [id, m] = guards[0];
    const [x, y] = near(h.x, h.y);
    s.monsters[id] = { ...m, creature, count, x, y };
    const o = s.map.objects.find((q) => q.id === id);
    o.x = x; o.y = y;
    return { x, y };
  };
  const at = (() => { ${edit} })();
  const ok = saveGame(localStorage, s);
  return ok ? { at, hero: h.id, town: Object.values(s.towns).find((t) => t.owner === 0).id } : null;
})()`;

const CASES = [
  {
    name: "guard",
    edit: `h.army = army(['squire', 16], ['man-at-arms', 4]);
      h.xp = 300; return guard('raptor', 12);`,
  },
  {
    name: "level",
    edit: `h.army = army(['squire', 16], ['man-at-arms', 4]);
      h.xp = xpForLevel(2) - 40; return guard('raptor', 12);`,
  },
  {
    name: "hero",
    edit: `h.army = army(['squire', 26], ['longbowman', 6]);
      const [x, y] = near(h.x, h.y); foe.x = x; foe.y = y;
      foe.army = army(['skeleton', 20], ['ghoul', 5]);
      const pick = arts.ARTIFACT_LIST.filter((a) => a.kind === 'worn' && !a.cursed && !a.pieceOf).slice(0, 3).map((a) => a.id);
      foe.backpack = pick; return { x, y };`,
  },
  {
    name: "siege",
    edit: `h.army = army(['squire', 18], ['man-at-arms', 4]);
      const t = Object.values(s.towns).find((q) => q.owner === 1);
      const o = s.map.objects.find((q) => q.id === t.id);
      const [fx, fy] = near(h.x, h.y); foe.x = fx; foe.y = fy;
      t.garrison = army(['skeleton', 14], ['bomb-chucker', 5]);
      const [x, y] = near(o.x, o.y); h.x = x; h.y = y;
      return { x: o.x, y: o.y };`,
  },
  {
    name: "defeat",
    edit: `h.army = army(['squire', 4], ['longbowman', 2]); h.level = 5; h.xp = xpForLevel(5) + 200;
      s.players[0].resources.gold = 6000; return guard('goblin', 80);`,
  },
  {
    name: "defeat-poor",
    edit: `h.army = army(['squire', 4], ['longbowman', 2]);
      s.players[0].resources.gold = 900; return guard('goblin', 80);`,
  },
  {
    name: "defeat-hero",
    edit: `h.army = army(['squire', 4]); s.players[0].resources.gold = 900;
      h.backpack = arts.ARTIFACT_LIST.filter((a) => a.kind === 'worn' && !a.cursed && !a.pieceOf).slice(0, 2).map((a) => a.id);
      const def2 = roster.HERO_ROSTER.find((d) => !s.heroes.some((q) => q.defId === d.id) && !s.players.some((p) => p.tavern.offer.includes(d.id)));
      const [ox, oy] = near(h.x, h.y);
      s.heroes.push({ ...structuredClone(h), id: 'hero-' + def2.id, defId: def2.id, name: def2.name, heroClass: def2.heroClass, x: ox, y: oy, backpack: [], army: army(['squire', 20]) });
      s.pool = s.pool.filter((q) => q !== def2.id);
      const [x, y] = near(h.x, h.y); foe.x = x; foe.y = y;
      foe.army = army(['skeleton', 90]); return { x, y };`,
  },
  {
    name: "retreat",
    edit: `h.army = army(['squire', 18], ['longbowman', 6]);
      s.players[0].resources.gold = 6000;
      // Caught on its way: a guard it came for offers Step back instead.
      const at = guard('goblin', 80);
      s.pendingBattle = { kind: 'monster', objectId: Object.keys(s.monsters)[0], heroId: h.id };
      return at;`,
  },
];

/** Writes the case's save, plays it to the window and returns its ids. */
async function play(scene) {
  // The page of the case before can write the next save too.
  if (!(await seen(".gm-game, .gm-menu"))) await openMenu();
  const edit = `const arts = MODS[0], roster = MODS[1];${scene.edit}`;
  const code = FIXTURE(edit).replace(
    "const guards =",
    "const MODS = [await import('/src/data/artifacts.ts'), await import('/src/data/players.ts')];\n  const guards =",
  );
  const set = await evaluate(code);
  if (set === null) throw new Error("the save was not written");
  await openMenu();
  await pressContinue();
  if (scene.name !== "retreat") {
    await idle();
    const { x, y } = set.at;
    // The first click plans and speaks, the second attacks.
    await game(`click(${x}, ${y})`);
    await sleep(150);
    if (!(await seen(".gm-battle-confirm"))) await game(`click(${x}, ${y})`);
  }
  await waitFor(has(".gm-battle-confirm"), "the dialog before the battle");
  await noMapMessage(scene.name, "the dialog before the battle");
  if (scene.name === "retreat") {
    await key("r");
    await waitFor(has(".gm-retreat-dialog"), "the retreat's warning");
    await clickText(".gm-retreat-dialog button", "Retreat anyway");
  } else await key("q");
  await opened();
  await noMapMessage(scene.name, "the window");
  return set;
}

/** What the window looks like: whole, framed, nothing cut or missing. */
const LOOK = `(() => {
  const box = document.querySelector('${WINDOW}');
  if (!box) return null;
  const r = box.getBoundingClientRect();
  const inside = (e) => { const q = e.getBoundingClientRect(); return q.left >= 0 && q.top >= 0 && q.right <= innerWidth && q.bottom <= innerHeight; };
  return {
    title: box.querySelector('.gm-modal-title').textContent,
    outcome: ['won', 'lost', 'retreated'].find((o) => box.classList.contains('br-' + o)),
    framed: box.matches('.gm-modal.gm-dialog') && getComputedStyle(box).boxShadow !== 'none',
    whole: inside(box) && box.scrollHeight <= box.clientHeight + 1,
    buttons: [...box.querySelectorAll('.gm-modal-buttons button')].map((b) => ({ text: b.firstChild.textContent, inside: inside(b), h: b.getBoundingClientRect().height })),
    scaled: [...box.querySelectorAll('.br-body img')].filter((i) => i.naturalWidth > 0 && (i.offsetWidth !== i.naturalWidth || i.offsetHeight !== i.naturalHeight)).map((i) => i.src.split('/').pop() + ' ' + i.naturalWidth + ' as ' + i.offsetWidth),
    own: [...box.querySelectorAll('.br-side-own .br-loss')].map((b) => [b.dataset.inspect.split(':')[1], Number(b.querySelector('b').textContent.slice(1))]),
    enemy: [...box.querySelectorAll('.br-side-enemy .br-loss')].map((b) => [b.dataset.inspect.split(':')[1], Number(b.querySelector('b').textContent.slice(1))]),
    portrait: !!box.querySelector('.br-portrait img'),
    gain: box.querySelector('.br-xp-gain')?.textContent ?? null,
    bar: box.querySelector('.br-bar-fill')?.style.width ?? null,
    level: box.querySelector('.br-level-word')?.textContent ?? null,
    items: [...box.querySelectorAll('.gm-result-icon')].map((b) => b.dataset.inspect),
    town: box.querySelector('.br-lead')?.textContent ?? null,
    townArt: Math.round(box.querySelector('.br-town .gm-pano-world')?.getBoundingClientRect().width ?? 0),
    fate: [...box.querySelectorAll('.br-fate p')].map((p) => p.textContent),
    time: box.querySelector('.br-note')?.textContent ?? null,
  };
})()`;

/** The checks every window passes. */
function sound(look, label) {
  const small = look.buttons.filter((b) => TOUCH && b.h < 44);
  check(
    look.framed && look.whole,
    `${label}: in the game's frame, whole on the screen`,
  );
  check(
    look.buttons.length > 0 &&
      look.buttons.every((b) => b.inside) &&
      small.length === 0 &&
      look.scaled.length === 0,
    `${label}: every button in reach, every picture at its own size ${look.scaled.join(" ")}`,
  );
}

const total = (rows) => rows.reduce((n, [, x]) => n + x, 0);
const state = (body) =>
  evaluate(`(() => { const s = window.__bmGame.state(); ${body} })()`);

async function scene(c) {
  const label = c.name;
  const set = await play(c);
  // The map still holds the state before the battle while the window shows.
  const before = await state(
    `const h = s.heroes.find((x) => x.id === '${set.hero}'); return { xp: h.xp, level: h.level, army: h.army.filter(Boolean).reduce((n, a) => n + a.count, 0), items: h.backpack.length };`,
  );
  if (c.name === "guard")
    // Left alone the bar comes to its end by itself.
    await waitFor(
      `${has(".br-xp-gain")}.textContent !== '+0' && !${has(".gm-counting")} && ${has(".br-bar-fill")}.getAnimations().length === 0`,
      "the bar to fill",
    );
  else {
    // The bar is still at its start: a click ends the show.
    const level = `getComputedStyle(${has(".br-level")}).visibility`;
    const early = c.name === "level" ? await evaluate(level) : null;
    await press(`${WINDOW} .gm-modal-title`);
    await waitFor(`!${has(".br-playing")}`, "a click to end the show");
    if (early !== null)
      check(
        early === "hidden" && (await evaluate(level)) === "visible",
        `${label}: a click skips the filling bar`,
      );
  }
  await settled();
  const look = await evaluate(LOOK);
  await shot(label);
  sound(look, label);
  const lost = c.name.startsWith("defeat") || c.name === "retreat";
  check(
    look.portrait &&
      look.title ===
        (c.name === "retreat" ? "Retreat" : lost ? "Defeat" : "Victory!"),
    `${label}: "${look.title}" with the hero's portrait`,
  );
  // What the finger or the mouse finds on a picture.
  const pick =
    look.items.length > 0
      ? ".gm-result-icon"
      : look.own.length + look.enemy.length > 0
        ? ".br-loss"
        : null;
  if (pick !== null) {
    await press(`${WINDOW} ${pick}`);
    await waitFor(has("#gm-tip-pin.gm-tip-on"), "the picture's card");
    const card = await words("#gm-tip-pin.gm-tip-on");
    check(
      card.length > 10,
      `${label}: a picture opens its card ("${card.slice(0, 40)}")`,
    );
    if (c.name === "hero") await shot("hero-card");
    await press(`${WINDOW} ${pick}`);
  }
  if (!lost) {
    check(
      look.enemy.length > 0,
      `${label}: the enemy's losses: ${JSON.stringify(look.enemy)}`,
    );
    await press(`${WINDOW} .gm-modal-buttons button`);
    await closed();
    if (look.level !== null)
      await waitFor(has(".hs-draft-dialog"), "the choice of a skill");
    else await idle();
    const after = await state(
      `const h = s.heroes.find((x) => x.id === '${set.hero}'); return { xp: h.xp, level: h.level, army: h.army.filter(Boolean).reduce((n, a) => n + a.count, 0), pack: h.backpack, pending: h.pendingLevelUps, towns: Object.values(s.towns).filter((t) => t.owner === 0).map((t) => t.name) };`,
    );
    check(
      look.gain === `+${after.xp - before.xp}`,
      `${label}: it said ${look.gain} experience and the hero got ${after.xp - before.xp}`,
    );
    check(
      total(look.own) > 0 && total(look.own) === before.army - after.army,
      `${label}: it said ${total(look.own)} lost and the army is ${before.army - after.army} smaller`,
    );
    check(
      (look.level === null) === (after.level === before.level) &&
        (look.level === null ||
          (look.level === `Level ${after.level}!` &&
            (await seen(".hs-draft-dialog")))),
      `${label}: ${look.level ?? "no new level"}, as the game has it`,
    );
    if (c.name === "hero") {
      check(
        look.items.length === 3 &&
          look.items.every((i) => after.pack.includes(i.split(":")[1])),
        `${label}: ${look.items.length} artifacts shown, all in the backpack`,
      );
      check(
        !(await seen(".gm-result-dialog")),
        `${label}: they are not announced a second time`,
      );
    }
    if (c.name === "siege")
      check(
        look.townArt >= 768 &&
          after.towns.some((t) => look.town === `${t} is yours!`),
        `${label}: "${look.town}", with its picture`,
      );
    return;
  }
  // ---- a defeat: where the hero is, and the next step
  const [next, close] = look.buttons;
  check(
    next !== undefined && close !== undefined && look.fate.length > 0,
    `${label}: "${look.fate.join(" ")}" and "${next?.text}"`,
  );
  await press(`${WINDOW} .gm-modal-buttons button`);
  await closed();
  await waitFor(
    c.name === "defeat-poor"
      ? has(".gm-town")
      : c.name === "defeat-hero"
        ? "!window.__bmGame.busy()"
        : has(TAVERN),
    `"${next?.text}" to be done`,
  );
  const now = await state(
    `const h = s.heroes.find((x) => x.id === '${set.hero}'); return { alive: h.alive, pool: s.pool.includes(h.defId), tavern: s.players[0].tavern.retreated.some((r) => r.heroId === h.id), items: h.backpack.length };`,
  );
  check(
    c.name === "retreat"
      ? !now.alive && now.tavern && /waits in your tavern/.test(look.fate[0])
      : !now.alive && now.pool && /got away/.test(look.fate[0]),
    `${label}: the hero is in ${now.tavern ? "the own tavern" : now.pool ? "the common pool" : "neither"}, as it said`,
  );
  if (c.name === "defeat-hero")
    check(
      look.items.length === before.items && now.items === 0,
      `${label}: the ${before.items} artifacts lost are shown`,
    );
  await shot(`${c.name}-next`);
  if (c.name === "defeat" || c.name === "retreat") {
    const hire = `[...document.querySelectorAll('.gm-tavern-dialog .tv-hire')].filter((b) => !b.disabled)`;
    check(
      (await seen(".gm-tavern-dialog")) &&
        (await evaluate(`${hire}.length`)) > 0,
      `${label}: "${next.text}" opens the tavern with a hero to hire`,
    );
    // The hero who came back from the battle sits in the first booth.
    await evaluate(`${hire}[0].click()`);
    await waitFor(`!${has(TAVERN)}`, "the tavern to close");
    await idle();
    const led = await state(
      `const own = s.heroes.filter((h) => h.owner === 0 && h.alive); return { n: own.length, same: own[0]?.id === '${set.hero}', led: window.__bmGame.selectedHero() === own[0]?.id, busy: window.__bmGame.busy() };`,
    );
    check(
      led.n === 1 && led.led && !led.busy && (c.name !== "retreat" || led.same),
      `${label}: one click hires ${led.same ? "the same hero back" : "a new hero"}, ready to lead`,
    );
  } else if (c.name === "defeat-hero") {
    const led = await state(
      `const h = s.heroes.find((x) => x.id === window.__bmGame.selectedHero()); return { name: h?.name, busy: window.__bmGame.busy() };`,
    );
    check(
      next.text === `Lead ${led.name}` && !led.busy,
      `${label}: "${next.text}" and the map is theirs`,
    );
  } else
    check(
      await seen(".gm-town"),
      `${label}: with too little gold, "${next.text}" opens the town`,
    );
}

/** Two last blows by hand over the map: time runs out, a town falls. */
async function byHand() {
  await play({ ...CASES[0], name: "by-hand" });
  await key("Enter");
  await closed();
  await idle();
  for (const name of ["round-limit", "garrison"]) {
    const label = name;
    await evaluate(`(async () => {
      const { showResult } = await import('/src/ui/battle/result-window.ts');
      const { resultModel } = await import('/src/ui/battle/result.ts');
      const { battleSetup, applyBattleResult } = await import('/src/core/game/index.ts');
      const s = structuredClone(window.__bmGame.state());
      const h = s.heroes.find((x) => x.owner === 0 && x.alive);
      const foe = s.heroes.find((x) => x.owner === 1 && x.alive);
      const town = Object.values(s.towns).find((t) => t.owner === 0);
      const none = () => Array.from({ length: 7 }, () => null);
      const late = '${name}' === 'round-limit';
      h.army = none(); h.army[0] = { creature: 'squire', count: 20 }; h.army[1] = { creature: 'longbowman', count: 9 };
      foe.army = none(); foe.army[0] = { creature: 'skeleton', count: 40 }; foe.army[1] = { creature: 'ghoul', count: 12 };
      town.garrison = none(); town.garrison[0] = { creature: 'squire', count: 14 };
      s.pendingBattle = late
        ? { kind: 'hero', objectId: foe.id, heroId: h.id }
        : { kind: 'town', objectId: town.id, heroId: foe.id };
      if (!late) s.currentPlayer = 1;
      const setup = battleSetup(s);
      const result = late
        ? { winner: 'defender', attacker: setup.attacker.stacks.map(() => 0), defender: setup.defender.stacks.map((x) => x.count - 3) }
        : { winner: 'attacker', attacker: setup.attacker.stacks.map((x) => x.count - 2), defender: setup.defender.stacks.map(() => 0) };
      const applied = applyBattleResult(s, result);
      if (!applied.ok) throw new Error(applied.message);
      void showResult(resultModel({
        setup, result, side: late ? 'attacker' : 'defender',
        time: late ? { own: 812, enemy: 2140 } : null,
        game: { before: s, after: applied.state, events: applied.events, player: 0 },
      }));
    })()`);
    await opened();
    await settled();
    const look = await evaluate(LOOK);
    await shot(name);
    sound(look, label);
    if (name === "round-limit")
      check(
        /812.*2140/.test(look.time ?? "") && total(look.own) === 29,
        `${label}: "${look.time}"`,
      );
    else
      check(
        /has fallen to/.test(look.town ?? "") && look.buttons.length === 1,
        `${label}: "${look.town}", and no step to take on another's turn`,
      );
    await key("Escape");
    await closed();
  }
}

const wanted = (name) => ONLY === null || ONLY.includes(name);

await run(
  "battle-result",
  async (sizes) => {
    for (const size of sizes) {
      await setSize(size);
      for (const c of CASES) if (wanted(c.name)) await scene(c);
      if (wanted("by-hand")) await byHand();
    }
  },
  { sizes: "1440x900,1280x800,1024x768t" },
);
