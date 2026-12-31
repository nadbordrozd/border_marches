// What the map says before a hero goes somewhere, and what it says when a
// hero finds something (bead border_marches-bzc.321.24). Not a simulation:
// one hand-built save, four short walks, no battle fought.
//
//   node tests/ui/discovery-check.mjs [--out=<dir>]
//            [--size=1440x900,1280x800,1024x768t]   (t: a touch screen)
//
//  - danger: a scroll that a deadly stack watches says so on its card, in
//    the status line and with the attack cursor, and a click only plans;
//  - free: an artifact whose place is free is worn at once, and the window
//    says so, with its picture once and its effect;
//  - swap: a better one names what comes off, and Swap swaps them;
//  - cursed: says so, and Enter keeps it in the backpack.
//
// Every object kind is tests/ui/danger.test.ts; the words tests/ui/find.test.ts.
import {
  TOUCH,
  check as fails,
  clickText,
  evaluate,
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
  waitFor,
} from "./harness.mjs";

const FIND = ".gm-find";
const check = (ok, what) => fails(ok, what) && note(`ok ${what}`);
const has = (selector) => `document.querySelector(${JSON.stringify(selector)})`;
const words = (selector) =>
  evaluate(`${has(selector)}?.innerText.replace(/\\s+/g, ' ').trim() ?? ''`);

/** A click or tap on a map cell; `click` false: the mouse only points. */
async function cell({ x, y }, click = true) {
  const p = await game(`cellToClient(${x}, ${y})`);
  if (TOUCH) {
    for (const [type, touchPoints] of [
      ["touchStart", [p]],
      ["touchEnd", []],
    ])
      await send("Input.dispatchTouchEvent", { type, touchPoints });
    return;
  }
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", ...p });
  if (!click) return;
  for (const type of ["mousePressed", "mouseReleased"])
    await send("Input.dispatchMouseEvent", {
      type,
      ...p,
      button: "left",
      clickCount: 1,
    });
}

/**
 * The first day on The Keepers' Toll, its guards gone, the hero on open
 * ground with a guarded scroll, a sabre, a better sword and a cursed thing
 * around; returns where they lie.
 */
const FIXTURE = `(async () => {
  const { newGame } = await import('/src/core/game/index.ts');
  const { buildNamedMap, NAMED_MAPS } = await import('/src/core/map/named.ts');
  const { ARTIFACT_LIST } = await import('/src/data/artifacts.ts');
  const { saveGame } = await import('/src/ui/save.ts');
  const def = NAMED_MAPS.find((d) => d.id === 'keepers-toll');
  const s = newGame(buildNamedMap(def), {
    seed: 11,
    players: def.factions.map((faction, i) => ({ kind: i === 0 ? 'human' : 'ai', faction: i === 0 ? 'humans' : 'undead' })),
  });
  const [guardId, guard] = Object.entries(s.monsters)[0];
  const stack = s.map.objects.find((o) => o.id === guardId);
  s.map.objects = s.map.objects.filter((o) => o.kind !== 'monster');
  s.monsters = {};
  s.players[0].explored = s.players[0].explored.map(() => true);
  const h = s.heroes.find((x) => x.owner === 0 && x.alive);
  h.mp = h.maxMp = 6000;
  h.worn = h.worn.map(() => null);
  h.backpack = [];
  const { width, height, cells } = s.map;
  // A meadow of its own: 11 x 9 land cells without a town, cleared.
  const inside = (o, x, y) => [[o.x, o.y], ...o.blocked].some(([a, b]) => Math.abs(a - x) <= 5 && Math.abs(b - y) <= 4);
  let at = null;
  for (let y = 6; y < height - 6 && !at; y++)
    for (let x = 7; x < width - 7 && !at; x++) {
      let ok = !s.map.objects.some((o) => o.kind === 'town' && inside(o, x, y));
      for (let dy = -4; dy <= 4; dy++)
        for (let dx = -5; dx <= 5; dx++) ok &&= cells[(y + dy) * width + x + dx].terrain !== 'water';
      if (ok) at = { x, y };
    }
  if (!at) return null;
  for (let dy = -4; dy <= 4; dy++)
    for (let dx = -5; dx <= 5; dx++) cells[(at.y + dy) * width + at.x + dx].obstacle = 'none';
  s.map.objects = s.map.objects.filter((o) => !inside(o, at.x, at.y));
  h.x = at.x; h.y = at.y;
  const put = (id, type, dx, dy, data) => {
    const o = { id, kind: 'site', x: at.x + dx, y: at.y + dy, footprint: { w: 1, h: 1 }, blocked: [], data: { type, ...data } };
    s.map.objects.push(o);
    return { x: o.x, y: o.y };
  };
  const cursed = ARTIFACT_LIST.find((a) => a.kind === 'worn' && a.cursed && a.slot !== 'weapon');
  const spots = {
    scroll: put('t-scroll', 'loose-scroll', 3, -1, { spell: 'regrow' }),
    sabre: put('t-sabre', 'loose-artifact', -2, 0, { artifact: 'tin-sabre' }),
    sword: put('t-sword', 'loose-artifact', -2, 2, { artifact: 'parade-sword' }),
    cursed: put('t-cursed', 'loose-artifact', 0, 3, { artifact: cursed.id }),
  };
  s.map.objects.push({ ...stack, x: at.x + 4, y: at.y - 2, blocked: [] });
  s.monsters[guardId] = { ...guard, creature: 'winder', count: 49, x: at.x + 4, y: at.y - 2 };
  return saveGame(localStorage, s) ? { ...spots, hero: h.id, cursedId: cursed.id } : null;
})()`;

const holds = (hero) =>
  game(
    `state().heroes.filter((h) => h.id === ${JSON.stringify(hero)}).map((h) => ({ worn: h.worn.filter(Boolean), pack: h.backpack }))[0]`,
  );

/** Walks to a find and waits for its window to stand still. */
async function find(at) {
  await cell(at);
  await waitFor(
    `/^Pick up.*again/.test(${has(".gm-hint-text")}?.textContent)`,
    "the walk to be planned",
  );
  await cell(at);
  await waitFor(has(FIND), "the find's window", 20000);
  await waitFor(
    `${has(FIND)}.getAnimations({ subtree: true }).every((a) => a.effect.getTiming().iterations === Infinity)`,
    "the find to stand still",
  );
  check(
    (await evaluate(
      `document.querySelectorAll('${FIND} .gf-found .gf-icon').length`,
    )) === 1,
    "the thing is shown once",
  );
  return words(FIND);
}
/** On the side panel: at the map's edge the mouse would scroll it. */
const panelPoint = () =>
  evaluate(`(() => {
    const r = ${has(".gm-side")}.getBoundingClientRect();
    return { x: r.x + 40, y: r.y + r.height * 0.6 };
  })()`);
const closed = () => waitFor(`!${has(FIND)}`, "the find's window to close");

await run("discovery-check", async (sizes) => {
  for (const size of sizes) {
    await setSize(size);
    await openMenu();
    const at = await evaluate(FIXTURE);
    if (at === null) throw new Error("the fixture found no open ground");
    await openMenu();
    await pressContinue();
    await idle();

    // Danger.
    if (!TOUCH) {
      await cell(at.scroll, false);
      await waitFor(has(".gm-map-card, .gm-tip"), "the scroll's card");
      // The word follows the fight's price, worked out off the page.
      await waitFor(
        `${has(".gm-map-card .gm-fight")} && !${has(".gm-fight-waiting")}`,
        "the fight's price",
      );
      const card = await words(".gm-map-card, .gm-tip");
      check(/guarded by.*49.*deadly/i.test(card), `danger: the card: ${card}`);
      await shot("danger-card");
    }
    await cell(at.scroll);
    await waitFor(
      `/deadly/i.test(${has(".gm-hint-attack")}?.textContent)`,
      "the attack and its word in the status line",
    );
    const line = await words(".gm-hint-line");
    check(
      /fight 49 Winders first \(deadly\).*again/i.test(line),
      `danger: the line: ${line}`,
    );
    if (!TOUCH)
      await send("Input.dispatchMouseEvent", {
        type: "mouseMoved",
        ...(await panelPoint()),
      });
    await shot("danger-path");

    // A free place: worn at once.
    const free = await find(at.sabre);
    check(/Tin Sabre.*\+1 Attack.*wears it now/i.test(free), `free: ${free}`);
    check((await holds(at.hero)).worn[0] === "tin-sabre", "free: it is worn");
    await shot("find-free");
    await key("Enter");
    await closed();
    await idle();

    // A better one: what comes off is named, and Swap swaps.
    const swap = await find(at.sword);
    check(
      /Parade Sword.*\+2 Attack.*Now worn: Tin Sabre.*\+1 Attack/i.test(swap),
      `swap: ${swap}`,
    );
    await shot("find-swap");
    await clickText("button", "Swap");
    await closed();
    await idle();
    const after = await holds(at.hero);
    check(
      after.worn[0] === "parade-sword" && after.pack.includes("tin-sabre"),
      `swap: done ${JSON.stringify(after)}`,
    );

    // A curse is said, and Enter does not put it on.
    const cursed = await find(at.cursed);
    check(/Cursed: once worn/.test(cursed), `cursed: ${cursed}`);
    await shot("find-cursed");
    await key("Enter");
    await closed();
    check(
      (await holds(at.hero)).pack.includes(at.cursedId),
      "cursed: it is in the backpack",
    );
    await idle();
  }
});
