// Scripted (not AI) browser check of the game loop, bead border_marches-xaj.10.
//
//   node tests/ui/browser-check.mjs [--url=] [--out=] [--size=] [--play]
//
// New game (seed 4242, size S) -> walk to a pickup -> town: build, recruit;
// no day ends, no AI plays and no battle is fought. Screenshots of the
// adventure and the town.
//
// With --play it plays on: AI turns for up to six days to a hand-built save
// (the hero 5 XP short of level 2, RULES_V2 3.2) -> battle (opened, then
// auto-combat) -> level-up dialog. That is a simulation, so it runs only when
// the user has authorised one.
import {
  clickText,
  evaluate,
  flags,
  game,
  go,
  idle,
  note,
  quiet,
  openMenu,
  run,
  send,
  shot,
  sleep,
  waitFor,
} from "./harness.mjs";
import { xpForLevel } from "../../src/core/game/progression.ts";

const NEARLY_LEVEL_2 = xpForLevel(2) - 5;
const TOWN_ONLY = flags.play === undefined;

const step = note;

async function main() {
  // 1. New game.
  await openMenu();
  await evaluate("localStorage.clear()");
  await go("?mute=1&seed=4242&size=S&autostart=1");
  await waitFor("window.__bmGame", "adventure screen", 60000);
  await idle();
  const s0 = await game("state()");
  step(`new game: day ${s0.day}, hero at ${s0.heroes[0].x},${s0.heroes[0].y}`);
  const saved = await evaluate(
    "localStorage.getItem('border-marches.save') !== null",
  );
  if (!saved) throw new Error("no save after new game");

  // 2. Walk to the nearest pickup reachable today.
  const targets = await game("targets()");
  const pickup = targets.find((t) => t.kind === "pickup" && t.today);
  if (!pickup) throw new Error("no pickup reachable today");
  await game(`click(${pickup.x}, ${pickup.y})`);
  await sleep(300);
  await game(`click(${pickup.x}, ${pickup.y})`);
  await sleep(300);
  await idle();
  // A chest asks first: take the gold.
  if (await evaluate("Boolean(document.querySelector('.gm-modal'))")) {
    await clickText(".gm-modal button", "1000 gold");
    await idle();
  }
  const s1 = await game("state()");
  if (!s1.collected.includes(pickup.id)) {
    throw new Error(`pickup ${pickup.id} not collected`);
  }
  step(`walked to ${pickup.id} and collected it`);
  // Plan a path to the next target for the screenshot.
  const next = (await game("targets()"))[0];
  if (next) await game(`click(${next.x}, ${next.y})`);
  await evaluate(
    "document.querySelector('.gm-map').dispatchEvent(new PointerEvent('pointermove', {clientX: 640, clientY: 380, bubbles: true}))",
  );
  await quiet();
  await shot("adventure");
  // Real key presses: zoom in twice, pan, then zoom back out.
  const press = async (key, code) => {
    await send("Input.dispatchKeyEvent", { type: "keyDown", key, code });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key, code });
  };
  await press("+", "Equal");
  await press("+", "Equal");
  await press("ArrowLeft", "ArrowLeft");
  await sleep(500);
  await shot("adventure-zoom");
  await press("-", "Minus");
  await press("-", "Minus");

  // 3. Town: build, recruit.
  await game("key('t')");
  await waitFor("document.querySelector('.gm-town')", "town screen");
  const townId = Object.values(s1.towns).find((t) => t.owner === 0).id;
  // The Build dialog opens on the first building buildable today.
  await evaluate(
    "window.dispatchEvent(new KeyboardEvent('keydown', {key: 'b'}))",
  );
  await waitFor("document.querySelector('.gm-build-act')", "Build dialog");
  const built = await clickText(".gm-build-act", "Build");
  if (!built) throw new Error("nothing to build");
  const s2 = await game("state()");
  if (!s2.towns[townId].builtToday) throw new Error("build did not happen");
  step(`built: ${s2.towns[townId].buildings.join(", ")}`);
  if (
    !(await evaluate(
      "(() => { const b = document.querySelector('.gm-town-act[data-action=recruit]'); if (!b) return false; b.click(); return true; })()",
    ))
  ) {
    throw new Error("no recruit button");
  }
  await waitFor("document.querySelector('.gm-recruit-card')", "recruit dialog");
  await evaluate(
    "(() => { const s = document.querySelector('.gm-modal .gm-slider'); s.value = String(Math.min(5, Number(s.max))); s.dispatchEvent(new Event('input')); })()",
  );
  await clickText(".gm-recruit-act", "Recruit");
  const s3 = await game("state()");
  const before = s2.heroes[0].army.reduce((n, s) => n + (s?.count ?? 0), 0);
  const after = s3.heroes[0].army.reduce((n, s) => n + (s?.count ?? 0), 0);
  const garrisonOf = (s) =>
    s.towns[townId].garrison.reduce((n, g) => n + (g?.count ?? 0), 0);
  const garrison = garrisonOf(s3);
  // The town starts with a garrison: count it on both sides.
  if (after + garrison <= before + garrisonOf(s2))
    throw new Error("recruit did not happen");
  step(`recruited: army ${before} -> ${after}, garrison ${garrison}`);
  // The Recruit dialog stays open for the next creature: close it, then
  // the town.
  await evaluate(
    "window.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}))",
  );
  await sleep(300);
  await shot("town");
  await evaluate(
    "window.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}))",
  );
  await waitFor("!document.querySelector('.gm-town')", "town closed");
  if (TOWN_ONLY) {
    step("stopped after the town: no turn ended, no battle fought");
    return;
  }

  // 4. End the day (auto-save), then a hand-built save: 5 XP short of level 2.
  await game("key('e')");
  await sleep(200);
  const s4 = await game("state()");
  if (s4.day !== 2) throw new Error("end turn did not advance the day");
  step("ended the day; auto-saved day 2");
  await evaluate(`(() => {
    const raw = JSON.parse(localStorage.getItem('border-marches.save'));
    if (raw.state.day !== 2) throw new Error('save is not day 2');
    raw.state.heroes[0].xp = ${NEARLY_LEVEL_2};
    localStorage.setItem('border-marches.save', JSON.stringify(raw));
  })()`);
  await openMenu();
  if (!(await clickText(".gm-menu-main", "Continue (day 2)"))) {
    throw new Error("no Continue button");
  }
  await waitFor("window.__bmGame", "adventure screen");
  await idle();
  step(`continued the saved game (hero XP ${NEARLY_LEVEL_2})`);

  // 5. Battle: walk to a monster over up to 6 days.
  let fought = false;
  for (let day = 0; day < 6 && !fought; day++) {
    const monster = (await game("targets()")).find((t) => t.kind === "monster");
    if (monster) {
      await game(`click(${monster.x}, ${monster.y})`);
      await sleep(200);
      await game(`click(${monster.x}, ${monster.y})`);
      await sleep(300);
      for (let i = 0; i < 150; i++) {
        if (await evaluate("Boolean(document.querySelector('.gm-modal'))"))
          break;
        if (!(await game("busy()"))) break;
        await sleep(100);
      }
      if (await evaluate("Boolean(document.querySelector('.gm-modal'))")) {
        // A chest on the way: take the gold.
        if (await clickText(".gm-modal button", "1000 gold")) {
          await idle();
        } else {
          fought = true;
          step(
            `battle offered: ${await evaluate("document.querySelector('.gm-battle-confirm .gm-modal-title').textContent")}`,
          );
          break;
        }
      }
    } else {
      // Nothing in reach: walk toward the nearest pickup to explore.
      const p = (await game("targets()"))[0];
      if (p) {
        await game(`click(${p.x}, ${p.y})`);
        await sleep(200);
        await game(`click(${p.x}, ${p.y})`);
        await sleep(300);
        await idle();
        if (await clickText(".gm-modal button", "1000 gold")) await idle();
      }
    }
    if (!fought) {
      await game("key('e')");
      await sleep(300);
    }
  }
  if (!fought) throw new Error("no battle within 6 days");
  await clickText(".gm-modal button", "Fight");
  await waitFor("document.querySelector('.bm-battle canvas')", "battle screen");
  await sleep(2500);
  await shot("battle");
  await evaluate(
    "[...document.querySelectorAll('.bm-battle button')].find((b) => /^Auto/.test(b.textContent)).click()",
  );
  await waitFor("document.querySelector('.bm-ok')", "battle result", 120000);
  const won = await evaluate("Boolean(document.querySelector('.bm-won'))");
  step(`battle over: ${won ? "won" : "lost"}`);
  await evaluate("document.querySelector('.bm-ok').click()");
  if (!won) throw new Error("the scripted battle was lost");

  // 6. Level-up.
  // The skill draft (RULES_V2 3.3): take the first card (the guarantee).
  await waitFor("document.querySelector('.hs-draft-dialog')", "level-up draft");
  await sleep(600);
  await shot("levelup");
  while (
    await evaluate("Boolean(document.querySelector('.hs-draft-dialog'))")
  ) {
    await evaluate(
      "document.querySelector('.hs-draft-dialog .hs-card').click()",
    );
    await sleep(400);
  }
  await idle();
  const s6 = await game("state()");
  if (s6.heroes[0].pendingLevelUps !== 0 || s6.heroes[0].level < 2) {
    throw new Error("level-up not applied");
  }
  step(
    `level-up: level ${s6.heroes[0].level}, skills ${JSON.stringify(s6.heroes[0].skills)}`,
  );
  await sleep(2500);
  await shot("after-battle");
}

await run("browser", main, { sizes: "1440x900" });
