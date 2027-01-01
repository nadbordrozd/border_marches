/**
 * The mana and the scrolls a fight uses up, as pictures to stand beside the
 * creatures it costs (bead border_marches-bzc.321.32): in the forecast and
 * in the window after the battle.
 */
import { iconFor } from "../assets/icons.ts";
import { el } from "./dom.ts";
import { iconElement } from "./icons.ts";

export interface Spent {
  readonly mana: number;
  /** Spell ids, one for each scroll. */
  readonly scrolls: readonly string[];
}

export const NOTHING_SPENT: Spent = { mana: 0, scrolls: [] };

export const spentNothing = (s: Spent): boolean =>
  s.mana === 0 && s.scrolls.length === 0;

/** In words: "12 mana", "a scroll of Nettle". */
export function spentWords(s: Spent): string[] {
  return [
    ...(s.mana > 0 ? [`${s.mana} mana`] : []),
    ...s.scrolls.map((id) => `a scroll of ${iconFor("spell", id).name}`),
  ];
}

function tile(picture: HTMLElement, under: string, words: string): HTMLElement {
  picture.removeAttribute("title");
  const box = el(
    "div.gm-spent",
    el("span.gm-spent-picture", picture),
    el("b.gm-spent-count", under),
  );
  box.setAttribute("aria-label", words);
  if (!/\d/.test(under)) box.classList.add("gm-spent-word");
  return box;
}

/**
 * A tile for the mana, when any was spent, and one for each scroll; `sign`
 * stands before the mana, as before the creatures lost.
 */
export function spentTiles(s: Spent, sign = ""): HTMLElement[] {
  const words = spentWords(s);
  const out: HTMLElement[] = [];
  if (s.mana > 0)
    out.push(
      tile(
        iconElement("stat", "mana", { framed: false }),
        `${sign}${s.mana}`,
        words[0] ?? "",
      ),
    );
  for (const id of s.scrolls)
    out.push(tile(iconElement("spell", id), "scroll", words[out.length] ?? ""));
  return out;
}
