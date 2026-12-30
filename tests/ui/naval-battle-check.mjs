// Screenshots of the naval battlefields (bead border_marches-bzc.153) in
// the battle debug view: one sample battle per layout of NAVAL.md 3.2,
// opened at a stepped debug state (?view=battle&naval=<layout>&steps=N),
// never played on. Not a simulation.
//
//   node tests/ui/naval-battle-check.mjs [--out=<dir>] [--size=1280x800]
//
// Headless system Chrome, muted (--mute-audio, ?mute=1), its own Vite,
// profile and DevTools port. Shots (file naval-battle-<name>-<W>x<H>.png):
//   <layout>-start (the opening field: deck, water, gangplanks, masts,
//   deck guns, the layout's banner), <layout>-stepped (after a few AI
//   actions: swimmers in the water, the deck gun's tile on the timeline).
// Prints one JSON line; exits non-zero on a page error or a failed check.
import { go, run, sleep, waitFor, shot as look } from "./harness.mjs";

const shot = async (name) => {
  await sleep(350);
  await look(`naval-battle-${name}`);
};

const LAYOUTS = ["deck", "open-water", "pier-deck", "pier-water", "beach"];

async function main() {
  for (const layout of LAYOUTS) {
    for (const [name, steps] of [
      ["start", 0],
      ["stepped", 9],
    ]) {
      await go(`?mute=1&view=battle&naval=${layout}&seed=7&steps=${steps}`);
      await waitFor(
        "document.querySelector('canvas') && document.querySelector('.bm-queue')",
        `${layout} battle screen`,
      );
      await sleep(name === "start" ? 900 : 1400);
      await shot(`${layout}-${name}`);
    }
  }
}

await run("naval-battle", main);
