// Screenshots of the town harbour on a hand-built naval save (bead
// border_marches-bzc.150). Not a simulation: one hand-built save, a town
// screen, one ship bought, no turn ends and no battles.
//
//   node tests/ui/harbour-check.mjs [--out=<dir>] [--size=1280x800]
//
// Headless system Chrome, muted (--mute-audio, ?mute=1), its own Vite,
// profile and DevTools port. Shots (file harbour-<name>-<W>x<H>.png):
//   coastal-top (the town as it opens, "Buy a ship" on its bar), coastal
//   (the Build dialog, its Harbour cards, the Royal Docks chosen and "Buy a
//   ship" ready), bought (the ship on the dock, the button greyed: the dock
//   is taken), landlocked (a town far from the sea: the harbour greyed "No
//   sea here", no ship to buy), map (the bought ship moored at the dock).
// Prints one JSON line; exits non-zero on a page error or a failed check.
import {
  check,
  evaluate,
  idle,
  key,
  openMenu,
  pressContinue,
  run,
  sleep,
  waitFor,
  shot as look,
} from "./harness.mjs";

const shot = async (name) => {
  await sleep(350);
  await look(`harbour-${name}`);
};
const clickSel = (sel) =>
  evaluate(`(() => {
    const n = document.querySelector(${JSON.stringify(sel)});
    if (!n) return false;
    n.click();
    return true;
  })()`);
const press = async (k) => {
  await key(k);
  await sleep(300);
};

/**
 * The hand-built naval save: a 26 x 18 map, a west island with two Realm
 * towns of the human (a coastal one with its Royal Docks and Harbour Light
 * built, and a landlocked one inland), a sea, and an east island of sand.
 * Built in the page from the game's own modules.
 */
const BUILD = `(async () => {
  const g = await import('/src/core/game/index.ts');
  const save = await import('/src/ui/save.ts');
  const W = 26, H = 18;
  const cells = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const sea = x >= 9 && x <= 17;
    const east = x > 17;
    cells.push(sea
      ? { terrain: 'water', obstacle: 'none', road: false, ...(x >= 11 && x <= 14 && y > 3 && y < 14 ? { deep: true } : {}) }
      : { terrain: east ? 'sand' : 'grass', obstacle: (x === 0 || x === W - 1 || y === 0 || y === H - 1) ? 'mountain' : 'none', road: false });
  }
  const obj = (id, kind, x, y, data, w = 1, h = 1, blocked = []) =>
    ({ id, kind, x, y, footprint: { w, h }, blocked, data });
  const town = (id, x, y) => obj(id, 'town', x, y, { faction: 'humans', owner: 0 }, 3, 2,
    [[x - 1, y - 1], [x, y - 1], [x + 1, y - 1], [x - 1, y], [x + 1, y]]);
  const map = {
    width: W, height: H, seed: 150, naval: true, cells,
    objects: [
      town('town-0', 6, 9),
      town('town-1', 2, 4),
      obj('hero-start-0', 'hero-start', 6, 12, { player: 0 }),
    ],
  };
  const s = g.newGame(map, { players: [{ kind: 'human', faction: 'humans' }] });
  s.players[0].explored = s.players[0].explored.map(() => true);
  s.players[0].resources = { gold: 20000, wood: 40, ore: 40, essence: 10 };
  const t = s.towns['town-0'];
  t.buildings = [...t.buildings, 'shipyard', 'lighthouse'];
  save.saveGame(localStorage, s);
  return {
    heroes: s.heroes.length,
    dock: g.townDock(s.map, 'town-0'),
    inland: g.townDock(s.map, 'town-1'),
  };
})()`;

async function main() {
  await openMenu();
  const built = await evaluate(BUILD);
  check(built.heroes === 1, "the naval save has one hero");
  check(built.dock !== null, `town-0 has a dock ${JSON.stringify(built.dock)}`);
  check(built.inland === null, "town-1 is landlocked");
  await openMenu();
  await pressContinue();
  await idle();

  // The coastal town: the Harbour cards and the Shipyard's detail.
  await evaluate("window.__bmGame.openTown('town-0')");
  await waitFor("document.querySelector('.gm-town')", "town screen");
  await shot("coastal-top");
  await press("b");
  const row = await evaluate(
    `[...document.querySelectorAll('[data-group="harbour"] .gm-build-main')].map((n) => n.dataset.building + ':' + n.dataset.tone)`,
  );
  check(
    JSON.stringify(row) ===
      JSON.stringify([
        "shipyard:built",
        "lighthouse:built",
        "admiralty:locked",
      ]),
    `harbour cards ${JSON.stringify(row)}`,
  );
  check(
    await clickSel('.gm-build-main[data-building="shipyard"]'),
    "the Royal Docks card",
  );
  const act = await evaluate(
    "(() => { const b = document.querySelector('.gm-build-act'); return b.textContent + (b.disabled ? ' (off)' : ''); })()",
  );
  check(/^Buy a ship/.test(act) && !/off/.test(act), `its button: ${act}`);
  await shot("coastal");

  // Buy one: the ship on the dock, then the bar's button refuses.
  check(await clickSel(".gm-build-act"), "the dialog's Buy a ship");
  await sleep(400);
  const after = await evaluate(`(() => {
    const s = window.__bmGame.state();
    const b = document.querySelector('.gm-town-act[data-action="ship"]');
    return { ships: s.ships, gold: s.players[0].resources.gold, wood: s.players[0].resources.wood, disabled: b.disabled, title: b.title };
  })()`);
  check(
    after.ships.length === 1 &&
      after.ships[0].x === built.dock.x &&
      after.ships[0].y === built.dock.y &&
      after.ships[0].owner === 0,
    `a ship on the dock ${JSON.stringify(after.ships)}`,
  );
  check(
    after.gold === 19000 && after.wood === 30,
    `paid 1000 gold and 10 wood ${after.gold} ${after.wood}`,
  );
  check(
    after.disabled && /dock is taken/.test(after.title),
    `refused: ${after.title}`,
  );
  await shot("bought");
  await press("Escape");
  await waitFor("!document.querySelector('.gm-town')", "town closed");

  // The landlocked town: the harbour shown greyed, no ship to buy.
  await evaluate("window.__bmGame.openTown('town-1')");
  await waitFor("document.querySelector('.gm-town')", "landlocked town");
  check(
    (await evaluate("document.querySelector('[data-action=\"ship\"]')")) ===
      null,
    "no ship button inland",
  );
  await press("b");
  check(
    await clickSel('.gm-build-main[data-building="shipyard"]'),
    "the landlocked Royal Docks card",
  );
  const land = await evaluate(`(() => {
    const cards = [...document.querySelectorAll('[data-group="harbour"] .gm-build-main')].map((n) => n.dataset.tone);
    const b = document.querySelector('.gm-build-act');
    return { cards, why: b.disabled ? b.textContent : null };
  })()`);
  check(
    land.cards.every((t) => t === "locked") && land.cards.length === 3,
    `landlocked cards ${JSON.stringify(land.cards)}`,
  );
  check(/No sea here/.test(land.why ?? ""), `detail: ${land.why}`);
  await shot("landlocked");
  await press("Escape");
  await press("Escape");
  await waitFor("!document.querySelector('.gm-town')", "town closed again");
  await idle();
  await shot("map");
}

await run("harbour", main);
