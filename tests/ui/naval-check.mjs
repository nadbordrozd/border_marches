// Screenshots of a hero boarding, sailing and landing on a hand-built naval
// map (bead border_marches-bzc.149). Not a simulation: one hand-built
// save, a few clicks, no turn ends and no battles.
//
//   node tests/ui/naval-check.mjs [--out=<dir>] [--size=1280x800]
//
// Headless system Chrome, muted (--mute-audio, ?mute=1), its own Vite,
// profile and DevTools port. Shots (file naval-<name>-<W>x<H>.png):
//   start (the hero on the shore beside a neutral boat), plan-board (the
//   anchor of the boarding), sailing (the hero on deck at sea), plan-land
//   (the landing ring and "lands: day ends"), landed (ashore, the ship
//   moored in the player's colour), hover-ship (the ship's card).
// Prints one JSON line; exits non-zero on a page error or a failed check.
import {
  check,
  evaluate,
  idle,
  openMenu,
  pressContinue,
  run,
  sleep,
  shot as look,
} from "./harness.mjs";

const shot = async (name) => {
  await sleep(350);
  await look(`naval-${name}`);
};

/**
 * The hand-built naval save: a 26 x 18 map, a west island with the
 * human's town and hero at the shore beside a neutral boat, a sea, and an
 * east island of sand. Built in the page from the game's own modules.
 */
const BUILD = `(async () => {
  const g = await import('/src/core/game/index.ts');
  const save = await import('/src/ui/save.ts');
  const W = 26, H = 18;
  const cells = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const sea = x >= 8 && x <= 17;
    const east = x > 17;
    cells.push(sea
      ? { terrain: 'water', obstacle: 'none', road: false, ...(x >= 11 && x <= 14 && y > 3 && y < 14 ? { deep: true } : {}) }
      : { terrain: east ? 'sand' : 'grass', obstacle: (x === 0 || x === W - 1 || y === 0 || y === H - 1) ? 'mountain' : 'none', road: false });
  }
  const obj = (id, kind, x, y, data, w = 1, h = 1, blocked = []) =>
    ({ id, kind, x, y, footprint: { w, h }, blocked, data });
  const map = {
    width: W, height: H, seed: 149, naval: true, cells,
    objects: [
      obj('town-0', 'town', 4, 9, { faction: 'lost-world', owner: 0 }, 3, 2,
        [[3, 8], [4, 8], [5, 8], [3, 9], [5, 9]]),
      obj('hero-start-0', 'hero-start', 7, 7, { player: 0 }),
      obj('boat-1', 'boat', 8, 7, {}),
      obj('boat-2', 'boat', 16, 12, {}),
      obj('gold-1', 'pickup', 21, 5, { resource: 'gold', amount: 500 }),
    ],
  };
  const s = g.newGame(map);
  s.players[0].explored = s.players[0].explored.map(() => true);
  save.saveGame(localStorage, s);
  return s.heroes.length;
})()`;

async function main() {
  await openMenu();
  check((await evaluate(BUILD)) === 1, "the naval save has one hero");
  await openMenu();
  await pressContinue();
  await idle();
  await shot("start");
  // Plan to open sea: board the boat, then sail.
  await evaluate("window.__bmGame.click(12, 7)");
  await sleep(300);
  check(
    (await evaluate("JSON.stringify(window.__bmGame.planned())")) ===
      JSON.stringify({ x: 12, y: 7 }),
    "a plan to the sea cell",
  );
  await shot("plan-board");
  await evaluate("window.__bmGame.click(12, 7)");
  await sleep(400);
  await idle();
  const afloat = await evaluate(`(() => {
    const s = window.__bmGame.state();
    const h = s.heroes.find((x) => x.owner === 0);
    const ship = (s.ships || []).find((x) => x.x === h.x && x.y === h.y);
    return { x: h.x, y: h.y, ship: ship ? ship.owner : 'none', mp: h.mp };
  })()`);
  check(
    afloat.x === 12 && afloat.ship === 0,
    `afloat on its ship ${JSON.stringify(afloat)}`,
  );
  await shot("sailing");
  // Plan ashore on the east island: the landing ends the day.
  await evaluate("window.__bmGame.click(20, 8)");
  await sleep(300);
  await shot("plan-land");
  await evaluate("window.__bmGame.click(20, 8)");
  await sleep(400);
  await idle();
  const landed = await evaluate(`(() => {
    const s = window.__bmGame.state();
    const h = s.heroes.find((x) => x.owner === 0);
    return { x: h.x, y: h.y, mp: h.mp, ships: s.ships };
  })()`);
  check(landed.x === 18 && landed.mp === 0, `landed ${JSON.stringify(landed)}`);
  await shot("landed");
  const own = (landed.ships ?? []).find((s) => s.owner === 0);
  check(own !== undefined && own.x === 17, `the ship moored at the shore`);
  const tip = await evaluate(
    `window.__bmGame.hover(${own?.x ?? 17}, ${own?.y ?? 8})`,
  );
  check(
    typeof tip === "string" && tip.includes("Your Ship"),
    `ship card: ${tip}`,
  );
  await shot("hover-ship");
}

await run("naval", main);
