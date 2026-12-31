/**
 * What the recruiting yard of a town (town-recruit.ts) and the hire window
 * of a dwelling on the map (site-hire.ts) share: the creatures as they
 * stand and wait, and the scroll with the one question "how many", beside
 * the red plaque that takes them (docs/art/classes/ui.md, the yard).
 */
import { TAVERN, WAR_TABLE } from "../assets/painted-ui.ts";
import type { PaintedPicture } from "../assets/painted-ui.ts";
import { unitArt } from "../assets/unit-art.ts";
import { getCreature } from "../data/creatures.ts";
import { RESOURCE_IDS } from "../data/economy.ts";
import type { CreatureId, ResourceAmounts, Resources } from "../data/types.ts";
import { button, costView, el, img, resourceIcon } from "./dom.ts";
import { painted } from "./painted-scene.ts";
import { setTip, tipCard } from "./tooltip.ts";
import "./muster.css";

/** How many figures stand for `waiting` creatures: a few, a group, a crowd. */
export function companySize(waiting: number): 1 | 2 | 3 {
  return waiting >= 10 ? 3 : waiting >= 4 ? 2 : 1;
}

/** Where they stand round the front one: sideways, and further back. */
const PLACES = [
  { x: 0, y: 0 },
  { x: -34, y: -14 },
  { x: 36, y: -18 },
] as const;

/**
 * `waiting` creatures standing on the ground line of the box: the battle
 * sprites at their own size, the front one last. With none waiting, the
 * dark shape of one.
 */
export function company(creature: CreatureId, waiting: number): HTMLElement {
  const { key, anchor, feet } = unitArt(creature);
  const box = el("span.mu-company");
  for (const place of PLACES.slice(0, companySize(waiting)).reverse()) {
    const figure = el("span.mu-figure");
    figure.style.left = `${place.x - anchor.x}px`;
    figure.style.top = `${place.y - feet.contactY}px`;
    const shadow = el("i.mu-shadow");
    const w = feet.baseRight - feet.baseLeft + 12;
    shadow.style.width = `${w}px`;
    shadow.style.left = `${feet.baseLeft - 6}px`;
    shadow.style.top = `${feet.contactY - 6}px`;
    // Two of it: the upper part breathes (painted-scene.css).
    figure.append(shadow, el("span.ps-alive", img(key), img(key)));
    if (place.y < 0) figure.classList.add("mu-behind");
    box.append(figure);
  }
  box.dataset["n"] = String(companySize(waiting));
  if (waiting < 1) box.classList.add("mu-nobody");
  return box;
}

/**
 * What the player owns, on a small dark plaque: a price is read against it.
 * With `price`, only what that is paid in.
 */
export function treasury(
  have: Resources,
  price: ResourceAmounts | null = null,
): HTMLElement {
  const plaque = el(
    "div.mu-purse",
    ...RESOURCE_IDS.filter(
      (r) => price === null || r === "gold" || (price[r] ?? 0) > 0,
    ).map((r) => el("span", resourceIcon(r), el("b", String(have[r])))),
  );
  plaque.setAttribute("role", "group");
  plaque.setAttribute("aria-label", "Your treasury");
  return plaque;
}

/** One creature to recruit, as the scroll and the plaque put it. */
export interface MusterOffer {
  readonly creature: CreatureId;
  readonly waiting: number;
  /** Under the name: when more come, and how many. */
  readonly note: string;
  /** The price of one. */
  readonly each: ResourceAmounts;
  readonly have: Resources;
  /** The most that can be taken now; 0 with the `reason`. */
  readonly max: number;
  readonly reason: string | null;
  /** The Drills they have learnt. */
  readonly learnt?: ReadonlyArray<{
    readonly name: string;
    readonly text: string;
  }>;
}

export interface MusterDesk {
  readonly sheet: HTMLElement;
  readonly act: HTMLButtonElement;
}

/** Shrinks what an element says until it fits its width. */
export function fitWords(node: HTMLElement, from: number, least = 13): void {
  for (let px = from; px >= least; px--) {
    node.style.fontSize = `${px}px`;
    if (node.scrollWidth <= node.clientWidth) return;
  }
}

/**
 * The scroll (name, how many wait, the price of one, and how many to take)
 * and the red plaque with what that many cost. It starts at `count`, or at
 * all of them: taking all is one click.
 */
export function musterDesk(
  offer: MusterOffer,
  paper: PaintedPicture,
  count: number | undefined,
  ask: (n: number) => void,
  take: (n: number) => void,
  words: { readonly verb: string; readonly small?: boolean },
): MusterDesk {
  const { max, each, have } = offer;
  const c = getCreature(offer.creature);
  let n = Math.max(0, Math.min(count ?? max, max));

  const free = !RESOURCE_IDS.some((r) => (each[r] ?? 0) > 0);
  const price = el("span.mu-each", costView(each, have), free ? null : " each");
  const sheet = el(
    "section.mu-sheet",
    painted(paper),
    el(
      "div.mu-head",
      el("h3.gm-recruit-name", c.plural),
      ...(offer.learnt ?? []).map(({ name, text }) =>
        setTip(el("span.mu-learnt", name), () => tipCard(name, [text])),
      ),
      el("span.mu-waiting", el("b", String(offer.waiting)), " waiting"),
    ),
    el("div.mu-facts", el("span.mu-note", offer.note), price),
  );
  const act = el("button.mu-act.gm-recruit-act");
  act.type = "button";
  const label = el("span.mu-act-word");
  act.append(painted(words.small ? TAVERN.hire : WAR_TABLE.start), label);
  if (words.small === true) act.classList.add("mu-act-small");
  if (max === 0) {
    act.disabled = true;
    label.append(el("b", words.verb));
    sheet.append(el("p.mu-why", offer.reason ?? ""));
    return { sheet, act };
  }

  const slider = el("input.mu-slider");
  slider.type = "range";
  slider.min = "0";
  slider.max = String(max);
  slider.setAttribute("aria-label", `${c.plural} to recruit`);
  const step = (text: string, aria: string, to: () => number) => {
    const b = button(text, () => set(to()), "mu-step");
    b.setAttribute("aria-label", aria);
    return b;
  };
  const minus = step("−", `One ${c.name} fewer`, () => n - 1);
  const plus = step("+", `One ${c.name} more`, () => n + 1);
  const most = step("All", `As many ${c.plural} as possible`, () => max);
  most.classList.add("mu-most");
  act.addEventListener("click", () => take(n));
  const show = (): void => {
    slider.value = String(n);
    slider.style.setProperty("--fill", `${(100 * n) / max}%`);
    minus.disabled = n <= 0;
    plus.disabled = n >= max;
    most.disabled = n >= max;
    act.disabled = n < 1;
    const total: ResourceAmounts = {};
    for (const r of RESOURCE_IDS)
      if ((each[r] ?? 0) > 0) total[r] = (each[r] ?? 0) * n;
    label.replaceChildren(
      el("b", n < 1 ? words.verb : `${words.verb} ${n}`),
      ...(n < 1 ? [] : [costView(total)]),
    );
  };
  const set = (to: number): void => {
    n = Math.max(0, Math.min(max, to));
    ask(n);
    show();
  };
  slider.addEventListener("input", () => set(Number(slider.value)));
  show();
  sheet.append(el("div.mu-pick", minus, slider, plus, most));
  return { sheet, act };
}
