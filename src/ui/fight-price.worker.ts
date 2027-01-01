/**
 * Works out a fight's price off the page's thread (fight-prices.ts): the
 * battle as Quick combat plays it, the battle AI's full mode included and
 * the hero's scrolls kept unless the fight is lost without them.
 */
import { createBattleResolver } from "../core/battle/index.ts";
import { fightPrice } from "../core/game/index.ts";
import type { BattleSetup } from "../core/game/index.ts";
import { registerSpells } from "../core/magic/index.ts";

registerSpells();
const resolver = createBattleResolver({
  ai: "full",
  thrifty: "attacker",
});

addEventListener("message", (e: MessageEvent<readonly BattleSetup[]>) => {
  try {
    postMessage(fightPrice(e.data, resolver));
  } catch {
    // The page falls back to the rating by fight value.
    postMessage(null);
  }
});
