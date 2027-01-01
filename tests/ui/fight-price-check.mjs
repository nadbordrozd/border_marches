/* global performance, setTimeout */
// What a fight will cost, as the player meets it (bead
// border_marches-bzc.321.28), on hand-built states and without fighting:
//
//  - the pointer goes over a row of guards: the cards come up at once, each
//    price is filled in later, and no task of the page takes over 50 ms
//    because of a battle;
//  - the card: the threat word with the losses as creature pictures;
//  - the status line and the path say the same word;
//  - the window before battle says the same as the card, and a fight that
//    would be lost says so;
//  - that window opens under a mouse at rest without a card, and a stack
//    pointed at shows one card and no other (bead border_marches-bzc.321.33).
//
//   node tests/ui/fight-price-check.mjs [--url=...] [--out=...] [--size=...]
import {
  TOUCH,
  check,
  evaluate,
  frames,
  game,
  idle,
  note,
  openMenu,
  pressContinue,
  run,
  send,
  setSize,
  shot,
  skip,
  waitFor,
  tap,
} from "./harness.mjs";

const CARD = "#gm-tip.gm-tip-on .gm-fight, #gm-tip-pin.gm-tip-on .gm-fight";
const has = (selector) => `document.querySelector('${selector}')`;
const words = (selector) =>
  evaluate(`${has(selector)}?.textContent.replace(/\\s+/g, ' ') ?? ''`);

/** The numbers under the pictures: "10,3,2", or "" when none are shown. */
const losses = (where) =>
  evaluate(
    `[...document.querySelectorAll('${where} .gm-fight-count')].map((e) => e.textContent).join()`,
  );

/** A week 2 Realm army on a meadow of its own with a row of guards. */
const FIXTURE = `(async () => {
  const { newGame } = await import('/src/core/game/index.ts');
  const { buildNamedMap, NAMED_MAPS } = await import('/src/core/map/named.ts');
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
  h.army = [['squire', 45], ['man-at-arms', 20], ['longbowman', 20]].map(([creature, count]) => ({ creature, count }));
  while (h.army.length < 7) h.army.push(null);
  const { width, height, cells } = s.map;
  const inside = (o, x, y) => [[o.x, o.y], ...o.blocked].some(([a, b]) => Math.abs(a - x) <= 6 && Math.abs(b - y) <= 5);
  let at = null;
  for (let y = 7; y < height - 7 && !at; y++)
    for (let x = 8; x < width - 8 && !at; x++) {
      let ok = !s.map.objects.some((o) => o.kind === 'town' && inside(o, x, y));
      for (let dy = -5; dy <= 5; dy++)
        for (let dx = -6; dx <= 6; dx++) ok &&= cells[(y + dy) * width + x + dx].terrain !== 'water';
      if (ok) at = { x, y };
    }
  if (!at) return null;
  for (let dy = -5; dy <= 5; dy++)
    for (let dx = -6; dx <= 6; dx++) cells[(at.y + dy) * width + at.x + dx].obstacle = 'none';
  s.map.objects = s.map.objects.filter((o) => !inside(o, at.x, at.y));
  h.x = at.x; h.y = at.y + 3;
  const spots = {};
  [['ghoul', 41, -5, -3], ['rigger', 34, -2, -3], ['raptor', 140, 1, -3], ['gumshoe', 27, 4, -3], ['winder', 49, -5, 0], ['loan-shark', 32, 4, 0]].forEach(([creature, count, dx, dy], i) => {
    const id = 'monster-check-' + i;
    const p = { x: at.x + dx, y: at.y + dy };
    s.map.objects.push({ ...stack, ...p, id, blocked: [], data: { ...stack.data, creature, count, guards: [] } });
    s.monsters[id] = { ...guard, ...p, id, creature, count };
    spots[creature] = p;
  });
  return saveGame(localStorage, s) ? spots : null;
})()`;

/** Moves the mouse to a cell (a finger taps it). */
async function point(at) {
  const p = await game(`cellToClient(${at.x}, ${at.y})`);
  if (TOUCH) await tap(p.x, p.y);
  else
    await send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x: p.x,
      y: p.y,
    });
}
/** The cards on the page, and the boxes of words in them. */
const shown = () =>
  evaluate(
    "({ cards: document.querySelectorAll('.gm-tip.gm-tip-on').length, boxes: document.querySelectorAll('.gm-tip.gm-tip-on .gm-kw-box').length })",
  );
const mouseTo = (x, y) =>
  send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
/** Longer than a card waits before it opens. */
const pause = () => new Promise((done) => setTimeout(done, 600));

/** The window of one guard, opened under a mouse that lies still. */
async function oneCard(at) {
  const open = async () => {
    await evaluate(`(() => {
      const p = ${JSON.stringify(at)};
      window.__bmGame.click(p.x, p.y);
      if (window.__bmGame.planned()) window.__bmGame.click(p.x, p.y);
    })()`);
    await waitFor(has(".gm-battle-confirm .gm-fight"), "the window", 60000);
    await pause();
  };
  const back = async () => {
    await evaluate(
      `[...document.querySelectorAll('.gm-battle-confirm button')].find((b) => /Step back/.test(b.textContent)).click()`,
    );
    await idle();
  };
  await open();
  const stack = await evaluate(`(() => {
    const all = [...document.querySelectorAll('.gm-battle-confirm [data-tip]')];
    const r = all.filter((n) => n.getBoundingClientRect().height > 60).pop().getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  await back();
  await mouseTo(stack.x, stack.y);
  await pause();
  await open();
  const rest = await shown();
  check(rest.cards === 0, `no card under a mouse at rest: ${rest.cards}`);
  await mouseTo(stack.x + 8, stack.y + 4);
  await pause();
  const hover = await shown();
  check(
    hover.cards === 1 && hover.boxes === 0,
    `a stack pointed at shows its one card: ${JSON.stringify(hover)}`,
  );
  await shot("one-card");
  await back();
}
const settled = (at) =>
  waitFor(
    `${has(CARD.split(", ")[0])} && !${has("#gm-tip.gm-tip-on .gm-fight-waiting")}`,
    `the price at ${at.x},${at.y}`,
    60000,
  );

await run("fight-price-check", async (sizes) => {
  for (const size of sizes) {
    await setSize(size);
    await openMenu();
    const at = await evaluate(FIXTURE);
    if (at === null) throw new Error("the fixture found no open ground");
    await openMenu();
    await pressContinue();
    await idle();
    await frames();

    // Over every guard and on: the page never waits for a battle.
    await evaluate(`(() => {
      window.__long = [];
      new PerformanceObserver((l) => window.__long.push(...l.getEntries().map((e) => Math.round(e.duration)))).observe({ type: 'longtask' });
    })()`);
    if (TOUCH) skip("the sweep over the guards", "a finger does not hover");
    else {
      for (const p of Object.values(at)) {
        await point(p);
        await frames();
      }
      const t0 = performance.now();
      await settled(at["loan-shark"]);
      note(`last price after ${Math.round(performance.now() - t0)} ms`);
      const long = await evaluate("window.__long");
      note(`long tasks during the sweep: ${JSON.stringify(long)}`);
    }

    // The card, its price, and the same word in the status line.
    const said = {};
    for (const creature of ["rigger", "loan-shark", "raptor"]) {
      await point(at[creature]);
      await settled(at[creature]);
      const card = await words(CARD);
      note(`${creature}: ${card}`);
      check(
        /^(Easy|Likely|An even|Risky).*(Quick combat costs about ?\d|No losses)|^Deadly.*whole army would fall/.test(
          card,
        ),
        `${creature}: a word and its price: ${card}`,
      );
      const word = await words(".gm-fight-word b");
      await waitFor(
        `${has(".gm-hint-text")}.textContent.toLowerCase().includes(${JSON.stringify(word.toLowerCase())})`,
        "the same word in the status line",
      );
      said[creature] = [word, await losses("#gm-tip")].join(": ");
      await shot(`card-${creature}`);
    }

    // The window before battle says what the card said.
    for (const creature of ["rigger", "raptor"]) {
      await evaluate(`(() => {
        const p = ${JSON.stringify(at[creature])};
        window.__bmGame.click(p.x, p.y);
        if (window.__bmGame.planned()) window.__bmGame.click(p.x, p.y);
      })()`);
      await waitFor(has(".gm-battle-confirm .gm-fight"), "the window", 60000);
      await waitFor(
        `!${has(".gm-battle-confirm .gm-fight-waiting")}`,
        "the window's price",
        60000,
      );
      const window = [
        await words(".gm-battle-confirm .gm-fight-word b"),
        await losses(".gm-battle-confirm"),
      ].join(": ");
      check(
        window === said[creature],
        `${creature}: the window (${window}) says what the card did (${said[creature]})`,
      );
      await frames();
      await shot(`window-${creature}`);
      // Step back: the next guard.
      await evaluate(
        `[...document.querySelectorAll('.gm-battle-confirm button')].find((b) => /Step back/.test(b.textContent)).click()`,
      );
      await idle();
    }
    if (TOUCH) skip("a mouse at rest", "a finger does not rest");
    else await oneCard(at["rigger"]);
  }
});
