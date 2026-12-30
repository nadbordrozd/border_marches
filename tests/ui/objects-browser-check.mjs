// Scripted (not AI) browser check of adventure-map objects, bead
// border_marches-bzc.13: hover text and visits of a few catalogue objects.
//
//   node tests/ui/objects-browser-check.mjs [--url=] [--out=] [--size=]
//
// Headless system Chrome, muted (--mute-audio, ?mute=1). Starts new games
// (size S) until the first hero can reach a few catalogue objects today,
// then for each: hover it (screenshot of the tooltip), walk onto it, and
// screenshot any dialog it opens (then "Leave"). No turn is ended, so no AI
// plays. Prints a JSON summary; exits non-zero when a step fails.
import {
  evaluate,
  game,
  go,
  note,
  openMenu,
  pressContinue,
  run,
  shot,
  sleep,
  waitFor,
} from "./harness.mjs";

const SITE_KINDS = new Set([
  "site",
  "dwelling",
  "bank",
  "artifact",
  "teleport",
]);

const modalOpen = () =>
  evaluate("Boolean(document.querySelector('.gm-modal'))");
/** Idle, or a dialog is waiting for an answer. */
const settled = () =>
  waitFor(
    "window.__bmGame && (!window.__bmGame.busy() || document.querySelector('.gm-modal'))",
    "idle or a dialog",
  );

async function newGame(seed) {
  await openMenu();
  await evaluate("localStorage.clear()");
  await go(`?seed=${seed}&size=S&autostart=1&mute=1`);
  await waitFor("window.__bmGame", "adventure screen", 60000);
  await settled();
}

async function main() {
  const visits = [];
  // A hand-built save from a new game: the map explored and the hero with
  // a long day's movement and the guards near home removed, so it
  // reaches several catalogue objects today.
  await newGame(4242);
  await evaluate(`(() => {
    const raw = JSON.parse(localStorage.getItem('border-marches.save'));
    const p = raw.state.players[0];
    p.explored = p.explored.map(() => true);
    p.resources.gold = 20000;
    const h = raw.state.heroes.find((x) => x.owner === 0);
    h.mp = 6000;
    // The guards near home step aside, so the hero can reach the sites.
    raw.state.monsters = Object.fromEntries(
      Object.entries(raw.state.monsters).filter(
        ([, m]) => Math.max(Math.abs(m.x - h.x), Math.abs(m.y - h.y)) > 14,
      ),
    );
    localStorage.setItem('border-marches.save', JSON.stringify(raw));
  })()`);
  await openMenu();
  await pressContinue();
  await settled();
  const sites = (await game("targets()")).filter(
    (t) => SITE_KINDS.has(t.kind) && t.today,
  );
  note(`${sites.length} catalogue objects reachable today`);
  if (sites.length === 0) throw new Error("no catalogue object reachable");

  const seen = new Set();
  for (let k = 0; k < 6; k++) {
    // Dialogs first, waystones last (they carry the hero away).
    const rank = (x) =>
      ["stray-hut", "faction-outpost", "arena", "tollhouse", "hermit"].includes(
        x.type,
      )
        ? 0
        : x.kind === "teleport"
          ? 2
          : 1;
    const t = (await game("targets()"))
      .filter(
        (x) =>
          SITE_KINDS.has(x.kind) &&
          x.kind !== "bank" &&
          x.today &&
          !seen.has(x.type),
      )
      .sort((a, b) => rank(a) - rank(b) || a.cost - b.cost)[0];
    if (!t) break;
    seen.add(t.type);
    const hover = await game(`hover(${t.x}, ${t.y})`);
    note(`hover ${t.type}: ${JSON.stringify(hover)}`);
    await shot(`hover-${t.type}`);
    const before = await game("state()");
    await game(`click(${t.x}, ${t.y})`);
    await sleep(250);
    await game(`click(${t.x}, ${t.y})`);
    await sleep(400);
    await settled();
    let dialog = null;
    let shots = 0;
    // Answer dialogs: a site's choice is screenshot and left; any other
    // (a level-up) takes its first offer.
    for (let d = 0; d < 4 && (await modalOpen()); d++) {
      const text = await evaluate(
        "document.querySelector('.gm-modal').innerText.slice(0, 400)",
      );
      const leave = await evaluate(`(() => {
        const bs = [...document.querySelectorAll('.gm-modal button')];
        const b = bs.find((n) => n.textContent.trim().startsWith('Leave'));
        return Boolean(b);
      })()`);
      if (leave) {
        dialog = text;
        await shot(`visit-${t.type}`);
        shots++;
      }
      await evaluate(`(() => {
        const bs = [...document.querySelectorAll('.gm-modal button')];
        const b =
          bs.find((n) => n.textContent.trim().startsWith('Leave')) ??
          bs.find((n) => !n.disabled);
        if (b) b.click();
      })()`);
      await sleep(400);
      await settled();
    }
    if (shots === 0) {
      await sleep(600);
      await shot(`visit-${t.type}`);
    }
    const after = await game("state()");
    const hero = after.heroes.find((h) => h.owner === 0 && h.alive);
    visits.push({
      type: t.type,
      id: t.id,
      hover,
      dialog,
      heroAt: hero ? [hero.x, hero.y] : null,
      siteMemory: after.sites[t.id] ?? null,
      collected: after.collected.includes(t.id),
      xpGained:
        (hero?.xp ?? 0) -
        (before.heroes.find((h) => h.id === hero?.id)?.xp ?? 0),
      battle: after.pendingBattle !== null,
    });
    if (after.pendingBattle !== null) break;
  }
  note(`visits: ${JSON.stringify(visits)}`);
  if (visits.length === 0) throw new Error("visited nothing");
}

await run("objects-browser", main);
