/* global Buffer */
// Animation evidence (bead border_marches-bzc.26): frame strips of battle
// effects drawn by the `strip=` debug route (deterministic, manual clock),
// and timed screenshots of map and interface motion from a hand-built save.
// Not a simulation: no turn is ended and no AI plays.
//
//   node tests/ui/fx-check.mjs [--url=] [--out=] [--size=] [--only=names] [--battle]
//
// --only takes names, and "208-*" for every strip that starts so. --battle
// also plays a whole battle by the computer, a simulation: only when the user
// has authorised one.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  H,
  OUT,
  W,
  check,
  editSave,
  evaluate,
  fail,
  flags,
  game,
  go,
  idle,
  note,
  openMenu,
  pressContinue,
  run,
  shot,
  shots,
  sleep,
  waitFor,
} from "./harness.mjs";

const ONLY = flags.only ? new Set(flags.only.split(",")) : null;

/** The saved game, open. */
async function continueSaved() {
  await openMenu();
  await pressContinue();
}

// A name ending in "*" picks every strip that starts with it ("208-*").
const want = (name) =>
  ONLY === null ||
  ONLY.has(name) ||
  [...ONLY].some((o) => o.endsWith("*") && name.startsWith(o.slice(0, -1)));

/** A frame strip: the page draws it, then the strip canvas is captured. */
async function strip(name, query) {
  if (!want(name)) return;
  await go(`?mute=1&view=battle&${query}`);
  await waitFor("document.body.dataset.strip === 'done'", `strip ${name}`);
  const info = await evaluate(`(() => {
    const cs = [...document.querySelectorAll('canvas')];
    const c = cs[cs.length - 1];
    const pre = document.querySelector('pre');
    return { note: pre ? pre.textContent : '', png: c ? c.toDataURL('image/png') : null };
  })()`);
  note(info.note);
  // The page says so when the strip's action was refused.
  check(!/strip failed/.test(info.note), `${name}: ${info.note}`);
  if (info.png) {
    const file = join(OUT, `${name}.png`);
    writeFileSync(file, Buffer.from(info.png.split(",")[1], "base64"));
    shots.push(file);
  } else fail(`${name}: no strip was drawn`);
}

const REALM = "scenario=realm&magic=1&items=1";
const HORDE = "scenario=horde&magic=1";
const RESTLESS = "scenario=restless&magic=1";
// Stage crops (x, y, w, h) around the armies.
const FIELD = "crop=auto";
const ENEMY = "crop=auto";

async function battleStrips() {
  // One cast per school, on an enemy or a friend.
  await strip(
    "cast-bloom-nettle",
    `${REALM}&strip=cast&spell=nettle&targets=d0&frames=8&t1=1050&${ENEMY}&label=Bloom: Nettle`,
  );
  await strip(
    "cast-bloom-regrow",
    `${REALM}&strip=cast&spell=bramble-row&targets=hex:7.4,hex:8.4,hex:9.4&frames=8&t1=1050&${ENEMY}&label=Bloom: Bramble Row`,
  );
  await strip(
    "cast-bloom-bramble-close",
    `${REALM}&strip=cast&spell=bramble-row&targets=hex:7.4,hex:8.4,hex:9.4&frames=4&t0=450&t1=1400&crop=auto&zoom=3&cols=2&label=Bramble Row, close (3x)`,
  );
  await strip(
    "cast-accord-sign-here",
    `${REALM}&strip=cast&spell=sign-here&targets=d0&frames=8&t1=1050&${ENEMY}&label=Accord: Sign Here`,
  );
  await strip(
    "cast-clock-appointment",
    `${REALM}&strip=cast&spell=late-bell&targets=d0&frames=8&t1=1050&${ENEMY}&label=Clock: Late Bell`,
  );
  await strip(
    "cast-hush-lullaby",
    `${REALM}&strip=cast&spell=lullaby&targets=d1&frames=8&t1=1050&${ENEMY}&label=Hush: Lullaby`,
  );
  await strip(
    "cast-storm-jolt",
    `${REALM}&strip=cast&spell=jolt&targets=d0&frames=8&t1=900&${ENEMY}&label=Storm: Jolt`,
  );
  await strip(
    "cast-storm-cold-snap",
    `${REALM}&strip=cast&spell=cold-snap&targets=d1&frames=8&t1=1050&${ENEMY}&label=Storm: Cold Snap`,
  );
  await strip(
    "cast-storm-wildfire",
    `${REALM}&strip=cast&spell=wildfire&targets=hex:9.5&frames=8&t1=1200&${ENEMY}&label=Storm: Wildfire`,
  );
  await strip(
    "cast-storm-thunderclap",
    `${REALM}&strip=cast&spell=thunderclap&targets=hex:9.5&frames=8&t1=1200&${ENEMY}&label=Storm: Thunderclap`,
  );
  await strip(
    "cast-accord-scapegoat-link",
    `${REALM}&strip=cast&spell=scapegoat&targets=a0,a2&frames=8&t1=1050&crop=auto&label=Accord: Scapegoat (a link)`,
  );
  await strip(
    "cast-clock-wave",
    `${REALM}&strip=cast&spell=quick-march&targets=none&frames=8&t1=1050&crop=0,60,420,380&label=Clock: Quick March (wave)`,
  );
  await strip(
    "cast-hush-pea-soup",
    `${REALM}&strip=cast&spell=pea-soup&targets=hex:10.5&frames=8&t1=1300&${ENEMY}&label=Hush: Pea Soup (mist)`,
  );
  // Strikes, a shot, a push, a death, a Command.
  await strip(
    "strike-melee",
    `${REALM}&active=a4&strip=attack&frames=8&t1=1300&${FIELD}&label=Melee strike and retaliation`,
  );
  await strip(
    "strike-shot",
    `${REALM}&active=a1&strip=shoot&target=d1&frames=8&t1=900&crop=auto&label=Longbow shot`,
  );
  await strip(
    "push-gust",
    `${REALM}&strip=cast&spell=gust&targets=d0&frames=8&t1=1000&${ENEMY}&label=Storm: Gust (a push)`,
  );
  await strip(
    "death-jolt",
    `${REALM}&strip=cast&spell=the-sky-falls&targets=hex:10.5&frames=8&t1=1600&${ENEMY}&label=Storm: The Sky Falls (deaths, remains)`,
  );
  await strip(
    "command",
    `${REALM}&strip=act&act=swear-in&targets=d0,d2&frames=6&t1=1000&crop=0,0,760,360&cols=3&label=Command banner`,
  );
  await strip(
    "reduced-jolt",
    `${REALM}&strip=cast&spell=jolt&targets=d0&frames=4&t1=600&reduced=1&${ENEMY}&label=Reduced motion: Jolt`,
  );
  await strip(
    "horde-launch",
    `${HORDE}&strip=cast&spell=thunderclap&targets=hex:6.4&frames=8&t1=1200&${FIELD}&label=Horde: Launched`,
  );
  await strip(
    "restless-deaths",
    `${RESTLESS}&strip=cast&spell=the-sky-falls&targets=hex:3.5&frames=10&t1=2600&cols=5&${FIELD}&label=Restless: deaths and remains`,
  );
  await strip(
    "restless-getup2",
    `${RESTLESS}&strip=cast&spell=the-sky-falls&targets=hex:3.5&until=getUp&frames=8&t1=1400&crop=auto&label=Restless: get-up from remains`,
  );
  await bzc208Strips();
}

const WORKSHOP = "scenario=workshop&magic=1";
const STRAYS = "scenario=strays&magic=1";

/** Bead bzc.208: a projectile per shooter, blows, areas, buffs, debuffs. */
async function bzc208Strips() {
  const s = (name, query) => strip(name, `${query}&frames=8&crop=auto&cols=4`);
  // Shots and throws: the whole flight, then a 3x close-up half way.
  const SHOTS = [
    ["arrow", `${REALM}&active=a1&target=d1`, "Longbowman: arrow", 240],
    [
      "peppermint",
      `${WORKSHOP}&active=d1&target=a1`,
      "Peppermint Archer: striped arrow",
      240,
    ],
    [
      "rivet",
      `${WORKSHOP}&active=a1&target=d1`,
      "Rivet Gunner: hot rivet (and Burning)",
      180,
    ],
    [
      "mortar",
      `${WORKSHOP}&active=a2&target=d1`,
      "Mortar: shell lob, Shellburst area",
      360,
    ],
    [
      "cannonball",
      `${WORKSHOP}&active=a4&target=d0`,
      "Ironclad: cannonball",
      220,
    ],
    [
      "newspaper",
      `${STRAYS}&active=a0&target=d4`,
      "Newsie: thrown newspaper",
      280,
    ],
    [
      "notes-debuff",
      `${STRAYS}&active=a1&target=d3`,
      "Crooner: sung note, Mollified (debuff)",
      300,
    ],
    ["spanner", `${STRAYS}&active=a2&target=d4`, "Rigger: thrown spanner", 260],
    [
      "bullet-debuff",
      `${STRAYS}&active=a3&target=d3`,
      "Gumshoe: pistol shot, Venomed (debuff)",
      150,
    ],
    [
      "bomb",
      `${STRAYS}&active=d4&target=a5`,
      "Bomb Chucker: lit bomb, Splash Bomb area",
      320,
    ],
    [
      "wail",
      `${RESTLESS}&active=a2&target=d1`,
      "Banshee: wail, Wail area",
      280,
    ],
  ];
  for (const [kind, where, label, flight] of SHOTS) {
    const long = kind.endsWith("debuff") ? 900 : 640;
    await s(
      `208-shot-${kind}`,
      `${where}&strip=shoot&from=shoot&t1=${long}&label=${label}`,
    );
    await s(
      `208-close-${kind}`,
      `${where}&strip=shoot&from=shoot&crop=mid&zoom=3&frames=4&t0=${Math.round(flight * 0.2)}&t1=${Math.round(flight * 0.8)}&label=${label} (3x, in flight)`,
    );
  }
  // Melee.
  await s(
    "208-melee-thrust-counter",
    `${REALM}&active=a4&strip=attack&from=attack&t1=900&label=Knight: lance thrust, the counter`,
  );
  await s(
    "208-melee-gang-up",
    `${STRAYS}&active=d0&strip=attack&target=a4&from=attack&t1=700&label=Goblins gang up (slash)`,
  );
  await s(
    "208-melee-shield-wall",
    `${REALM}&active=d1&strip=attack&target=a4&from=attack&t1=700&label=Wolf Riders bite, Shield Wall`,
  );
  await s(
    "208-melee-cleave",
    `${STRAYS}&active=d2&strip=attack&target=a4&from=attack&t1=700&label=Orc Warboss: Cleave area`,
  );
  await s(
    "208-melee-fire-breath",
    `${STRAYS}&active=a4&strip=attack&target=d2&from=attack&t1=700&label=Fire-Eater: Fire Breath area`,
  );
  await s(
    "208-melee-crystal-breath-sticky",
    `${WORKSHOP}&active=d3&strip=attack&target=a3&from=attack&t1=700&label=Rock Candy Dragon: bite, Crystal Breath, Sticky`,
  );
  await s(
    "208-melee-claw",
    `${RESTLESS}&active=a1&strip=attack&from=attack&t1=700&label=Ghoul: claws`,
  );
  // Each blow at 3x, as it lands.
  const BLOWS = [
    ["thrust", `${REALM}&active=a4`, "Knight: lance thrust"],
    ["slash", `${STRAYS}&active=d0&target=a4`, "Goblins: slash, Gang Up"],
    ["bite", `${REALM}&active=d1&target=a4`, "Wolf Riders: bite, Shield Wall"],
    ["claw", `${RESTLESS}&active=a1`, "Ghoul: claws"],
    ["bash", `${HORDE}&active=a4`, "Ogres: bash"],
  ];
  for (const [style, where, label] of BLOWS)
    await s(
      `208-close-blow-${style}`,
      `${where}&strip=attack&from=damage&t0=0&t1=240&crop=target&zoom=3&frames=4&label=${label} (3x)`,
    );
  // Buffs, debuffs, Stoke, an ability, an area spell.
  await s(
    "208-buff-thornskin",
    `${REALM}&strip=cast&spell=thornskin&targets=a0&from=condition&t0=-80&t1=480&label=Buff: Thornskin`,
  );
  await s(
    "208-debuff-bad-omen",
    `${REALM}&strip=cast&spell=bad-omen&targets=d0&from=condition&t0=-80&t1=480&label=Debuff: Bad Omen`,
  );
  await s(
    "208-stoke",
    `${WORKSHOP}&active=a0&strip=defend&from=condition&t0=-40&t1=520&label=Stoke: Defend gains Steam (buff)`,
  );
  await s(
    "208-ability-patch-up",
    `${WORKSHOP}&active=a0&strip=ability&ability=patch-up&targets=a3&from=ability&t1=600&label=Tinker: Patch Up`,
  );
  await s(
    "208-area-thunderclap",
    `${REALM}&strip=cast&spell=thunderclap&targets=hex:9.5&from=heroAct&t0=100&t1=900&label=Area spell: Thunderclap`,
  );
  await s(
    "208-death-rise-again",
    `${RESTLESS}&strip=cast&spell=the-sky-falls&targets=hex:3.5&until=getUp&t1=1400&label=Death and Rise Again`,
  );
}

async function main() {
  await battleStrips();
  if (want("battle-live")) {
    // The live screen: turn glow, link pulses, idle sparkles.
    await go(`?mute=1&view=battle&${REALM}`);
    await waitFor("document.querySelector('.bm-canvas')", "battle");
    await sleep(1500);
    await shot("battle-live");
  }
  if (flags.battle !== undefined) {
    // Auto (instant, a quick battle) must reach its result.
    await go(`?mute=1&view=battle&${REALM}&auto=1`);
    await waitFor(
      "document.querySelector('.bm-debug-result, .bm-result')",
      "auto result",
      60000,
    );
    await shot("battle-auto-instant");
  }
  await mapAndUi();
}

/**
 * Freezes every CSS and Web Animation on the page at `t` ms and takes a
 * clipped screenshot: a deterministic frame of interface motion.
 */
async function frameAt(name, t, clip) {
  await evaluate(`(() => {
    for (const a of document.getAnimations()) { a.pause(); a.currentTime = ${t}; }
  })()`);
  await sleep(60);
  await shot(name, { clip, audit: false });
}

/** Timed screenshots of canvas motion (it runs on the real clock). */
async function burstShots(prefix, n, gap, clip) {
  for (let i = 0; i < n; i++) {
    await shot(`${prefix}-${String(i + 1).padStart(2, "0")}`, {
      clip,
      audit: false,
    });
    await sleep(gap);
  }
}

async function mapAndUi() {
  if (
    ![
      "map-pickup",
      "map-levelup",
      "ui-dialog",
      "map-banner",
      "map-flag",
      "ui-book",
    ].some(want)
  )
    return;
  await openMenu();
  await evaluate("localStorage.clear()");
  await go("?mute=1&seed=4242&size=S&players=3&faction=humans&autostart=1");
  await waitFor("window.__bmGame", "adventure screen");
  await idle();
  await sleep(2400);

  if (want("map-pickup")) {
    // The nearest pickup reachable today: plan, then walk; shots as it goes.
    const t = (await game("targets()")).find(
      (x) => x.kind === "pickup" && x.today,
    );
    if (t) {
      await game(`click(${t.x}, ${t.y})`);
      await sleep(300);
      const pos = await game(`cellToClient(${t.x}, ${t.y})`);
      void game(`click(${t.x}, ${t.y})`);
      const clip = pos ? { x: 0, y: 0, width: W, height: H } : undefined;
      await burstShots("map-pickup", 10, 70, clip);
      // A chest asks what to take from it.
      await evaluate(
        "document.querySelector('.gm-modal-buttons .gm-primary')?.click()",
      );
      await idle();
      await shot("map-pickup-after");
    } else note("  no pickup in reach today");
  }

  if (want("map-flag")) {
    const s = await game("state()");
    const mine = s.map.objects.find(
      (o) =>
        o.kind === "mine" && s.players[0].explored[o.y * s.map.width + o.x],
    );
    const town = s.map.objects.find(
      (o) => o.kind === "town" && s.towns[o.id]?.owner === 0,
    );
    const target = town ?? mine;
    if (target) {
      // Give it to the player and replay the raise there.
      const pos = await game(`cellToClient(${target.x}, ${target.y})`);
      await game(`raiseFlag(${JSON.stringify(target.id)})`);
      const clip = pos
        ? {
            x: Math.max(0, pos.x - 120),
            y: Math.max(0, pos.y - 120),
            width: 240,
            height: 200,
          }
        : undefined;
      await burstShots("map-flag", 6, 70, clip);
    }
  }

  if (want("map-banner")) {
    await evaluate(
      `import('/src/ui/anim.ts').then((m) => { m.dayBanner('Week 2', 'Creatures grow, taverns refresh', 'week'); })`,
    );
    await sleep(50);
    for (const t of [0, 150, 320, 900, 2300])
      await frameAt(`map-banner-week-${t}ms`, t, {
        x: 320,
        y: 60,
        width: 800,
        height: 260,
      });
    await evaluate("for (const a of document.getAnimations()) a.finish()");
  }

  if (want("ui-dialog")) {
    await game("key('o')");
    await sleep(20);
    for (const t of [0, 40, 80, 140])
      await frameAt(`ui-dialog-open-${t}ms`, t, {
        x: 320,
        y: 100,
        width: 800,
        height: 620,
      });
    await evaluate("for (const a of document.getAnimations()) a.finish()");
    await game("key('Escape')");
    await evaluate(
      "window.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}))",
    );
    await sleep(10);
    for (const t of [20, 60, 100])
      await frameAt(`ui-dialog-close-${t}ms`, t, {
        x: 320,
        y: 100,
        width: 800,
        height: 620,
      });
    await evaluate("for (const a of document.getAnimations()) a.finish()");
    await sleep(300);
  }

  if (want("ui-book")) {
    await game("key('m')");
    await sleep(30);
    for (const t of [0, 100, 200, 400]) await frameAt(`ui-book-${t}ms`, t);
    await evaluate("for (const a of document.getAnimations()) a.finish()");
    await evaluate(
      "window.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}))",
    );
    await sleep(300);
  }

  if (want("map-levelup")) {
    const id = await game("selectedHero()");
    const h = (await game("state()")).heroes.find((x) => x.id === id);
    const pos = h ? await game(`cellToClient(${h.x}, ${h.y})`) : null;
    await game(`levelBurst(${JSON.stringify(id)})`);
    await burstShots(
      "map-levelup-burst",
      6,
      60,
      pos
        ? {
            x: Math.max(0, pos.x - 150),
            y: Math.max(0, pos.y - 150),
            width: 300,
            height: 260,
          }
        : undefined,
    );
    await editSave(
      "const h = s.heroes.find((x) => x.owner === 0 && x.alive); h.pendingLevelUps = 1; h.levelUpStep = 'skill';",
    );
    await continueSaved();
    await waitFor("document.querySelector('.lu-card')", "draft");
    for (const t of [0, 120, 240, 360, 520])
      await frameAt(`map-levelup-cards-${t}ms`, t);
  }
}

await run("fx", main, { sizes: "1440x900", limit: 900 });
