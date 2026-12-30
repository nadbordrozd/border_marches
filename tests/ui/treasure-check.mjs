/* global setTimeout */
// The treasure map of the obelisks and the marks of rumours (bead
// border_marches-bzc.325.2). Not a simulation: a hand-made save, a few
// steps, no battle.
//
//   node tests/ui/treasure-check.mjs [--out=<dir>]
//            [--size=1440x900,1280x800,1024x768t]   (t: a touch screen)
//
//  - the button is not there before the first piece, and is after it;
//  - the first obelisk opens the map with one piece; P opens it again with
//    half of them, and the last obelisk makes it whole, with its cross;
//  - "Show on map" goes to the cross on the adventure map;
//  - a rumour names a place, not coordinates, and leaves a ring.
//
// The words themselves: tests/core/game/places.test.ts.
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
  setSize,
  shot,
  waitFor,
} from "./harness.mjs";

const MAP = ".gm-treasure";
const BUTTON = ".gm-treasure-btn";
const check = (ok, what) => fails(ok, what) && note(`ok ${what}`);
const has = (selector) => `document.querySelector(${JSON.stringify(selector)})`;
const words = (selector) =>
  evaluate(`${has(selector)}?.innerText.replace(/\\s+/g, ' ').trim() ?? ''`);

/**
 * A new game on `map`: `seen` obelisks visited, the hero beside the next
 * one (or an inn, `inn`; `holes`: beside land dug in vain), no guards. Returns where that stands.
 */
const fixture = (map, seen, inn = false, holes = false) => `(async () => {
  const { newGame } = await import('/src/core/game/index.ts');
  const { buildNamedMap, NAMED_MAPS } = await import('/src/core/map/named.ts');
  const { saveGame } = await import('/src/ui/save.ts');
  const def = NAMED_MAPS.find((d) => d.id === '${map}');
  const s = newGame(buildNamedMap(def), {
    seed: 11,
    players: def.factions.map((faction, i) => ({ kind: i === 0 ? 'human' : 'ai', faction })),
  });
  s.map.objects = s.map.objects.filter((o) => o.kind !== 'monster');
  s.monsters = {};
  s.players[0].resources.gold = 9000;
  const { width, cells } = s.map;
  const h = s.heroes.find((x) => x.owner === 0 && x.alive);
  h.mp = h.maxMp = 6000;
  const taken = new Set(s.map.objects.flatMap((o) => [[o.x, o.y], ...o.blocked].map(([x, y]) => y * width + x)));
  const open = (x, y) => {
    const c = cells[y * width + x];
    return c !== undefined && c.terrain !== 'water' && c.obstacle === 'none' && c.prop !== true && !taken.has(y * width + x);
  };
  const obelisks = s.map.objects.filter((o) => o.data.type === 'obelisk');
  for (const o of obelisks.slice(0, ${seen})) s.sites[o.id] = { players: [0], seen: [0] };
  let goal = obelisks[${seen}] ?? null;
  if (${inn}) {
    const at = [1, 2, 3].flatMap((r) => [[r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, r]]).map(([dx, dy]) => [h.x + dx, h.y + dy]).find(([x, y]) => open(x, y));
    goal = { id: 't-inn', kind: 'site', x: at[0], y: at[1], footprint: { w: 1, h: 1 }, blocked: [], data: { type: 'roadside-inn' } };
    s.map.objects.push(goal);
    // An older tale of the land beside the hero, with two holes dug there.
    const cache = s.map.objects.find((o) => o.data.type === 'buried-cache');
    const holes = [];
    for (let y = h.y + 2; y < h.y + 7; y++)
      for (let x = h.x - 2; x < h.x + 3; x++)
        if (holes.length < 2 && open(x, y) && (x + y) % 3 === 0) holes.push([x, y]);
    if (${holes}) s.players[0].leads = [{ objectId: cache.id, x: h.x - 2, y: h.y + 2, w: 5, h: 5, holes }];
  } else if (goal !== null) {
    const at = [[0, 1], [1, 1], [-1, 1], [1, 0], [-1, 0], [0, -1]].map(([dx, dy]) => [goal.x + dx, goal.y + dy]).find(([x, y]) => open(x, y));
    h.x = at[0]; h.y = at[1];
  }
  const { revealDisc } = await import('/src/core/game/state.ts');
  revealDisc(s.map, s.players[0].explored, h.x, h.y, 7);
  return saveGame(localStorage, s) ? { x: goal?.x, y: goal?.y, of: obelisks.length } : null;
})()`;

async function begin(map, seen, inn, holes) {
  await openMenu();
  const at = await evaluate(fixture(map, seen, inn, holes));
  if (at === null) throw new Error("the game could not be saved");
  await openMenu();
  await pressContinue();
  await idle();
  return at;
}
const stepOn = async ({ x, y }) => {
  await game(`click(${x}, ${y})`);
  await waitFor(`window.__bmGame.planned() !== null`, "a path");
  await game(`click(${x}, ${y})`);
};
const still = () =>
  waitFor(
    `${has(MAP)}.querySelector('.tm-scrap') === null && ${has(MAP)}.getAnimations({ subtree: true }).every((a) => a.playState === 'finished')`,
    "the pieces to lie still",
  );
const closed = () => waitFor(`!${has(MAP)}`, "the map to close");
const buttonShown = () =>
  evaluate(`${has(BUTTON)}?.getBoundingClientRect().width > 0`);

await run("treasure-check", async (sizes) => {
  for (const size of sizes) {
    await setSize(size);
    for (const map of ["keepers-toll", "hourglass-marches"]) {
      const first = await begin(map, 0);
      check(!(await buttonShown()), `${map}: no button before the first piece`);
      await key("p");
      check(
        !(await evaluate(`Boolean(${has(MAP)})`)),
        `${map}: P does nothing`,
      );
      await stepOn(first);
      await waitFor(has(MAP), "the treasure map", 20000);
      if (map === "keepers-toll") {
        await waitFor(has(`${MAP} .tm-scrap`), "a scrap");
        // Held in the air for the picture.
        await evaluate(
          `${has(MAP)}.getAnimations({ subtree: true }).forEach((a) => { a.pause(); a.currentTime = 700; })`,
        );
        await shot(`${map}-falling`);
      }
      await still();
      check(
        (await words(".tm-heading")) === `Piece 1 of ${first.of}`,
        `${map}: the first piece`,
      );
      await shot(`${map}-one`);
      await key("Enter");
      await closed();
      await idle();
      check(await buttonShown(), `${map}: the button after it`);
      await shot(`${map}-button`);

      await begin(map, Math.ceil(first.of / 2));
      if (TOUCH) await evaluate(`${has(BUTTON)}.click()`);
      else await key("p");
      await waitFor(has(MAP), "the treasure map again");
      await still();
      await shot(`${map}-half`);
      await key("Escape");
      await closed();

      const last = await begin(map, first.of - 1);
      await stepOn(last);
      await waitFor(has(MAP), "the whole map", 20000);
      await still();
      check(
        (await words(".tm-heading")) === "The map is whole" &&
          (await evaluate(`Boolean(${has(".tm-cross")})`)),
        `${map}: whole, with its cross`,
      );
      await shot(`${map}-whole`);
      await clickText("button", "Show on map");
      await closed();
      await new Promise((r) => setTimeout(r, 1500));
      await idle();
      await shot(`${map}-cross`);
    }

    // A rumour: its words, and what stays on the map.
    const inn = await begin("keepers-toll", 0, true);
    await stepOn(inn);
    await waitFor(has(".gm-site-dialog"), "the inn", 20000);
    await key("Enter");
    await waitFor(has(".gm-result-dialog"), "the rumour");
    const told = await words(".gm-result-dialog .gm-dialog-sentence");
    check(/ of [A-Z].*, /.test(told) && !/\d/.test(told), `rumour: ${told}`);
    await shot("rumour");
    await clickText("button", "Show on map");
    await new Promise((r) => setTimeout(r, 7000));
    await idle();
    await shot("rumour-map");
    await begin("keepers-toll", 0, true, true);
    await shot("rumour-holes");
  }
});
