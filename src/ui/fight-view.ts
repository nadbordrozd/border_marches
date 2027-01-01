/**
 * A fight's threat word and its price as small creature pictures (bead
 * bzc.321.28), the same on the map's cards and in the window before battle.
 * While the price is being worked out the place is kept;
 * {@link fillFights} puts it into every open card, pinned ones too.
 */
import { creatureAsset } from "../render/map/scene.ts";
import { el, img } from "./dom.ts";
import { aboutLost, oddsWord, priceOdds } from "./fight-odds.ts";
import type { FightOdds } from "./fight-odds.ts";
import { creatureCount, listWords } from "./format.ts";
import type { ArmyLike } from "./hints.ts";
import { spentNothing, spentTiles, spentWords } from "./spent.ts";
import type { FightPrice } from "../core/game/index.ts";
import "./fight.css";

function priceRow(
  price: FightPrice,
  army: ReadonlyArray<ArmyLike | null>,
): HTMLElement {
  if (!price.win)
    return el("div.gm-fight-line.gm-fight-lost", "Your whole army would fall.");
  const lost = aboutLost(price, army);
  const free = lost.length === 0;
  if (free && spentNothing(price))
    return el("div.gm-fight-line.gm-fight-free", "No losses in quick combat.");
  const row = el(
    "div.gm-fight-row",
    ...lost.map((s) =>
      el(
        "div.gm-fight-stack",
        img(creatureAsset(s.creature).portrait, "gm-card-portrait"),
        el("b.gm-fight-count", String(s.count)),
      ),
    ),
    ...spentTiles(price),
  );
  row.setAttribute("role", "img");
  row.setAttribute(
    "aria-label",
    listWords([
      ...lost.map((s) => creatureCount(s.creature, s.count)),
      ...spentWords(price),
    ]),
  );
  return el(
    "div.gm-fight-cost",
    free
      ? el(
          "div.gm-fight-line.gm-fight-free",
          "No losses; quick combat uses about",
        )
      : el("div.gm-card-label", "Quick combat costs about"),
    row,
  );
}

function parts(
  fight: FightOdds,
  army: ReadonlyArray<ArmyLike | null>,
  who: string,
): HTMLElement[] {
  const head =
    fight.odds === null
      ? el("div.gm-fight-word.gm-tip-dim", "Weighing the fight…")
      : el(
          "div.gm-fight-word",
          el(`b.gm-odds-${fight.odds}`, oddsWord(fight.odds)),
          who === "" ? null : el("span.gm-tip-dim", ` for ${who}`),
        );
  return fight.price === null ? [head] : [head, priceRow(fight.price, army)];
}

/** The armies the waiting cards were drawn for, by price id. */
const waiting = new Map<string, ReadonlyArray<ArmyLike | null>>();

/** Whether a card on the page still waits for this price. */
export function fightShown(id: string): boolean {
  return document.querySelector(`[data-fight="${id}"]`) !== null;
}

/** The word and the price; `who` names the hero it is for ("" for none). */
export function fightView(
  fight: FightOdds,
  army: ReadonlyArray<ArmyLike | null>,
  who = "",
): HTMLElement {
  const box = el("div.gm-fight.gm-card-threat", ...parts(fight, army, who));
  // The words are a readout, not rules: no keyword boxes.
  box.dataset["kwSkip"] = "";
  if (fight.odds === null && fight.id !== null) {
    box.classList.add("gm-fight-waiting");
    box.dataset["fight"] = fight.id;
    box.dataset["who"] = who;
    waiting.set(fight.id, army);
  }
  return box;
}

/**
 * Fills the price `id` into every card that waits for it; without a price
 * (it could not be worked out) `odds` rates the fight.
 */
export function fillFights(id: string, fight: FightOdds): void {
  const army = waiting.get(id);
  waiting.delete(id);
  if (army === undefined) return;
  const settled: FightOdds =
    fight.price === null ? fight : { ...fight, odds: priceOdds(fight.price) };
  for (const box of document.querySelectorAll<HTMLElement>(
    `[data-fight="${id}"]`,
  )) {
    box.replaceChildren(...parts(settled, army, box.dataset["who"] ?? ""));
    box.classList.remove("gm-fight-waiting");
    delete box.dataset["fight"];
  }
}
