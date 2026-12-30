// Screenshots of Water in new-game setup and a new Islands game (bead
// border_marches-bzc.155). Not a simulation: the setup screen, one new
// game started, no turn ends and no battles.
//
//   node tests/ui/water-check.mjs [--out=<dir>] [--size=1280x800]
//
// Headless system Chrome, muted (--mute-audio, ?mute=1), its own Vite,
// profile and DevTools port. Shots (file water-<name>-<W>x<H>.png): setup
// (the Water row with Islands chosen on a Medium map), game (the start of
// the Islands game: the start town on its shore with its boat at the dock).
// Prints one JSON line; exits non-zero on a page error or a failed check.
import {
  check,
  evaluate,
  go,
  idle,
  run,
  sleep,
  waitFor,
  shot as look,
} from "./harness.mjs";

const shot = async (name) => {
  await sleep(350);
  await look(`water-${name}`);
};

async function main() {
  await go("?mute=1&size=M&players=2&seed=11&water=islands");
  await waitFor("document.querySelector('.gm-menu-new')", "the setup screen");
  const row = await evaluate(`(() => {
    const field = document.querySelector('.gm-water');
    if (!field) return null;
    return [...field.querySelectorAll('button')].map((b) => b.textContent + (b.classList.contains('gm-selected') ? '*' : '') + (b.disabled ? '-' : ''));
  })()`);
  check(
    JSON.stringify(row) ===
      JSON.stringify(["None", "Coast", "Inland Sea", "Islands*"]),
    `water row ${JSON.stringify(row)}`,
  );
  await evaluate(`(() => {
    const field = document.querySelector('.gm-water');
    field.scrollIntoView({ block: 'center' });
  })()`);
  await shot("setup");
  await evaluate("document.querySelector('.gm-menu-new').click()");
  await waitFor("window.__bmGame", "adventure screen", 60000);
  await idle();
  const s = await evaluate(`(() => {
    const s = window.__bmGame.state();
    const mine = Object.values(s.towns).filter((t) => t.owner === 0);
    return { naval: s.map.naval === true, ships: (s.ships ?? []).length, shipyard: mine.every((t) => t.buildings.includes('shipyard')) };
  })()`);
  check(s.naval, "a naval map");
  check(s.ships >= 2, `boats at the docks ${s.ships}`);
  check(s.shipyard, "the start town's Shipyard built");
  await shot("game");
}

await run("water", main);
