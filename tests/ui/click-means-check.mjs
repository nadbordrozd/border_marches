// A click means what it looks like it means (bead border_marches-bzc.321.27).
// Not a simulation: one attack in a hand-built battle, one walk on the map.
// About half a minute a size.
//
//   node tests/ui/click-means-check.mjs [--out=<dir>]
//            [--size=1280x800,1024x768t]   (t: a touch screen)
//
//  - figures: on the head and the body of an enemy, a tall one and a small
//    one, the pointer (or the first tap) means that enemy; beside the head,
//    where the hex behind shows, it means that hex; and the click on the tall
//    one's head attacks;
//  - command: the hero's Command says this hero's own number while it is aimed;
//  - back: a hero's planned walk is there again when the game is, and leads
//    to a guard; the window before the battle offers Step back, Esc takes it,
//    and the hero stands on the cell before.
//
// The rules are tests/ui/battle/intent.test.ts, tests/core/game/step-back.test.ts.
import {
  TOUCH,
  check as fails,
  evaluate,
  game,
  go,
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

/** A Spitter (active) beside a Late King, a Skeleton stack within reach. */
const FIELD =
  "?mute=1&view=battle&armies=lost-world,undead&seed=3&terrain=grass&steps=0&active=a1&at=a1:7-5,d5:8-5,d0:6-7,a5:3-3";
const AIM =
  "?mute=1&view=battle&armies=lost-world,undead&lean=magic&seed=3&terrain=grass&steps=0&active=a2&at=a2:7-5";
/** Stage pixels: the next row's hexes stand half a hex across, 1.5 r up. */
const HEX_SIZE = 32;
const HEX_W = Math.sqrt(3) * HEX_SIZE;

const check = (ok, what) => fails(ok, what) && note(`ok ${what}`);
const battle = (expression) => evaluate(`window.__bmBattle.${expression}`);

/** The pointer on a place, or a first tap there. */
async function point(p) {
  if (TOUCH) {
    // A tap elsewhere first: a second tap on the same thing would act.
    for (const at of [{ x: 6, y: p.y }, p]) await press(at);
    return;
  }
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", ...p });
  await sleep(120);
}
async function press({ x, y }) {
  if (TOUCH) {
    await send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y }],
    });
    await send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  } else
    for (const type of ["mousePressed", "mouseReleased"])
      await send("Input.dispatchMouseEvent", {
        type,
        x,
        y,
        button: "left",
        clickCount: 1,
      });
  await sleep(300);
}

async function openBattle(search) {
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

async function figures() {
  await openBattle(FIELD);
  const { scale, stacks } = await battle("marks()");
  for (const [id, what] of [
    ["d5", "tall"],
    ["d0", "small"],
  ]) {
    const { hex, head } = stacks.find((s) => s.id === id);
    const crown = { x: head.x + head.w / 2, y: head.y + head.h / 2 };
    await point(crown);
    check((await battle("intent()")) === "attack", `${what}: its head`);
    if (TOUCH)
      check(
        (await battle("armed()")) !== null,
        `${what}: the first tap shows the attack and does not strike`,
      );
    await shot(`figure-${what}`);
    await point({ x: hex.x, y: hex.y });
    check((await battle("intent()")) === "attack", `${what}: its body`);
    // The two hexes behind, each at its corner away from the figure.
    const free = [];
    for (const side of [-1, 1]) {
      const at = {
        x: hex.x + side * (HEX_W / 2 + 18) * scale,
        y: hex.y - 1.5 * HEX_SIZE * scale,
      };
      await point(at);
      free.push(await battle("intent()"));
    }
    check(
      free.every((x) => x === "move"),
      `${what}: the hexes behind, beside it: ${free}`,
    );
  }
  const king = stacks.find((s) => s.id === "d5");
  const p = {
    x: king.head.x + king.head.w / 2,
    y: king.head.y + king.head.h / 2,
  };
  await point(p);
  await press(p);
  await waitFor("!window.__bmBattle.animating()", "the blow", 20000);
  const from = await battle("state().stacks.find((s) => s.id === 'a1').hex");
  check(
    from.col === 7 && from.row === 5,
    `the click strikes from where it stands: ${JSON.stringify(from)}`,
  );
  check(
    (await battle("state().activeStackId")) !== "a1",
    "the click was the attack: the turn is over",
  );
}

async function command() {
  await openBattle(AIM);
  const c = await battle("state().sides.attacker.hero.commandC");
  await key("c");
  await waitFor(
    "document.querySelector('.bm-cast')?.innerText.includes('Tame')",
    "the Command's window",
  );
  const text = await evaluate("document.querySelector('.bm-cast').innerText");
  check(
    c > 1 && text.includes(`at most ${60 + 60 * c} HP`),
    `the Command's own number (C ${c}): ${text.replace(/\s+/g, " ")}`,
  );
  // Aimed, a figure is a target to the top of its head just the same.
  const { stacks } = await battle("marks()");
  const { head } = stacks.find((s) => s.id === "d4");
  await point({ x: head.x + head.w / 2, y: head.y + 3 });
  const line = await evaluate(
    "document.querySelector('.bm-status-text').textContent",
  );
  check(/^Use Tame on the Vampires/.test(line), `aimed at a head: ${line}`);
  await shot("command");
}

/** A game saved with a walk planned to a guard, on ground made for it. */
const FIXTURE = `(async () => {
  const { newGame } = await import('/src/core/game/index.ts');
  const { buildNamedMap, NAMED_MAPS } = await import('/src/core/map/named.ts');
  const { saveGame } = await import('/src/ui/save.ts');
  const def = NAMED_MAPS.find((d) => d.id === 'keepers-toll');
  const s = newGame(buildNamedMap(def), {
    seed: 11,
    players: def.factions.map((faction, i) => ({ kind: i === 0 ? 'human' : 'ai', faction: i === 0 ? 'humans' : 'undead' })),
  });
  const [id, guard] = Object.entries(s.monsters)[0];
  const stack = s.map.objects.find((o) => o.id === id);
  s.map.objects = s.map.objects.filter((o) => o.kind !== 'monster');
  s.players[0].explored = s.players[0].explored.map(() => true);
  const h = s.heroes.find((x) => x.owner === 0 && x.alive);
  h.mp = h.maxMp = 6000;
  const { width, height, cells } = s.map;
  const near = (o, x, y) => [[o.x, o.y], ...o.blocked].some(([a, b]) => Math.abs(a - x) <= 4 && Math.abs(b - y) <= 2);
  for (let y = 6; y < height - 6; y++)
    for (let x = 7; x < width - 7; x++) {
      let ok = !s.map.objects.some((o) => o.kind === 'town' && near(o, x, y));
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -4; dx <= 4; dx++) ok &&= cells[(y + dy) * width + x + dx].terrain !== 'water';
      if (!ok) continue;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -4; dx <= 4; dx++) cells[(y + dy) * width + x + dx].obstacle = 'none';
      s.map.objects = s.map.objects.filter((o) => !near(o, x, y));
      h.x = x - 3; h.y = y;
      const at = { x: x + 1, y };
      h.goal = at;
      s.map.objects.push({ ...stack, ...at, blocked: [] });
      s.monsters = { [id]: { ...guard, creature: 'winder', count: 9, ...at } };
      return saveGame(localStorage, s) ? { hero: h.id, at } : null;
    }
  return null;
})()`;

async function back() {
  await openMenu();
  const made = await evaluate(FIXTURE);
  if (made === null) throw new Error("the fixture found no open ground");
  const { hero, at } = made;
  await openMenu();
  await pressContinue();
  await idle();
  const plan = await game("planned()");
  check(
    plan?.x === at.x && plan?.y === at.y,
    `the planned walk is there again: ${JSON.stringify(plan)}`,
  );
  await key(" ");
  await waitFor(
    "document.querySelector('.gm-battle-confirm')",
    "the window before the battle",
    20000,
  );
  const labels = await evaluate(
    "[...document.querySelectorAll('.gm-battle-confirm button')].map((b) => b.innerText.replace(/\\s+/g, ' ')).join(' | ')",
  );
  check(
    /Fight.*Quick combat.*Step back/.test(labels) && !/Retreat/.test(labels),
    `the way out: ${labels}`,
  );
  await shot("step-back");
  const cell = () =>
    game(
      `state().heroes.filter((h) => h.id === ${JSON.stringify(hero)}).map((h) => ({ x: h.x, y: h.y, mp: h.mp, men: h.army.filter(Boolean).reduce((n, a) => n + a.count, 0) }))[0]`,
    );
  const met = await cell();
  await key("Escape");
  await waitFor(
    "!document.querySelector('.gm-battle-confirm') && window.__bmGame.state().pendingBattle === null",
    "the hero to step back",
  );
  await idle();
  const now = await cell();
  check(
    met.x === at.x - 1 &&
      now.x === at.x - 2 &&
      now.mp === met.mp &&
      now.men === met.men,
    `the hero is a cell back: ${JSON.stringify([met, now])}`,
  );
  await shot("stepped-back");
}

await run(
  "click-means-check",
  async (sizes) => {
    for (const size of sizes) {
      await setSize(size);
      await figures();
      if (!TOUCH) await command();
      await back();
    }
  },
  { sizes: "1280x800,1024x768t", limit: 240 },
);
