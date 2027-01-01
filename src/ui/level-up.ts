/**
 * A hero's new level (RULES_V2 3.3, 3.5; bead border_marches-bzc.322.7,
 * docs/art/classes/ui.md): one side of the hero's cabinet with the portrait,
 * the skills held and the four stats, what has grown in the light; beside it
 * three arches, each with one thing to choose. The arch itself is the button:
 * the picture in its sun, the name, the rank as studs, and one sentence for
 * what the hero gains now (src/data/gains.ts). The whole rule, with the other
 * ranks, is in the card on hover, a right-click or a long press.
 */
import {
  heroStats,
  levelStats,
  type GameState,
  type HeroState,
  type LevelUpOffer,
  type SkillOffer,
} from "../core/game/index.ts";
import { LEVEL_UP, STAT_EMBLEMS, TAVERN } from "../assets/painted-ui.ts";
import type { PaintedPicture } from "../assets/painted-ui.ts";
import type { IconKind } from "../assets/icons.ts";
import { PRIMARY_STATS, STAT_NAMES } from "../data/effects.ts";
import type { PrimaryStat } from "../data/effects.ts";
import { findFeat } from "../data/feats.ts";
import { featGain, skillGain, vowPrice } from "../data/gains.ts";
import { getHeroClass } from "../data/hero.ts";
import { findSkill, MAX_SKILLS, MAX_SKILL_RANK } from "../data/skills.ts";
import { countUp } from "./anim.ts";
import { dialog } from "./dialog.ts";
import { el, kbd } from "./dom.ts";
import { heroPortraitFrame, heroStoryCard } from "./hero-portrait.ts";
import {
  featTipCard,
  RANK_WORDS,
  skillTipCard,
  statTipCard,
} from "./hero-screen.ts";
import { iconElement } from "./icons.ts";
import { reducedMotion } from "./motion.ts";
import { atFirstMove, enterScene, painted } from "./painted-scene.ts";
import { setTip, type TipBody } from "./tooltip.ts";
import "./level-up.css";

const STAGE = { w: 936, h: 594 } as const;

/** What a stat does, as a card says it. */
const STAT_GAINS: Readonly<Record<PrimaryStat, string>> = {
  attack: "Every creature in your army hits harder.",
  defense: "Every creature in your army takes less damage.",
  power: "All your spells are stronger.",
  lore: "You have 10 more mana, and it comes back faster.",
};

/** One of the three things to choose (pure, unit-tested). */
export interface GainCard {
  /** Which arch it stands in. */
  readonly look: "skill" | "feat" | "vow";
  readonly icon: { readonly kind: IconKind; readonly id: string };
  readonly name: string;
  /** The skill's rank after the choice, 1 to 3; null for all else. */
  readonly rank: number | null;
  readonly gain: string;
  /** What a vow forbids for good. */
  readonly price: string | null;
  /** The place at the hero's side that it fills or raises. */
  readonly grows: string | null;
  readonly more: () => TipBody;
}

export function skillCard(o: SkillOffer, hero: HeroState): GainCard {
  if (o.kind === "stat")
    return {
      look: "skill",
      icon: { kind: "stat", id: o.stat },
      name: `+1 ${STAT_NAMES[o.stat]}`,
      rank: null,
      gain: STAT_GAINS[o.stat],
      price: null,
      grows: o.stat,
      more: () => statTipCard(o.stat),
    };
  const rank = o.kind === "new" ? 1 : o.rank;
  const held = hero.skills.findIndex((s) => s.id === o.skill);
  return {
    look: "skill",
    icon: { kind: "skill", id: o.skill },
    name: findSkill(o.skill)?.name ?? o.skill,
    rank,
    gain: skillGain(o.skill, rank),
    price: null,
    grows: `skill-${held >= 0 ? held : hero.skills.length}`,
    more: () => skillTipCard(o.skill, rank),
  };
}

export function featCard(id: string): GainCard {
  const price = vowPrice(id);
  const vow = price !== null;
  return {
    look: vow ? "vow" : "feat",
    icon: { kind: vow ? "vow" : "feat", id },
    name: findFeat(id)?.name ?? id,
    rank: null,
    gain: featGain(id),
    price,
    grows: null,
    more: () => featTipCard(id),
  };
}

export function gainCards(offer: LevelUpOffer, hero: HeroState): GainCard[] {
  return offer.step === "skill"
    ? offer.offers.map((o) => skillCard(o, hero))
    : offer.offers.map(featCard);
}

/** One to three studs, `rank` of them gold, the newest in the light. */
function studs(rank: number): HTMLElement {
  const row = el("span.lu-studs");
  for (let i = 1; i <= MAX_SKILL_RANK; i++) {
    const stud = el("i");
    if (i <= rank) stud.classList.add("lu-held");
    if (i === rank) stud.classList.add("lu-new");
    row.append(stud);
  }
  return row;
}

/** What stands in an arch. */
export function cardFace(card: GainCard): HTMLElement[] {
  const picture =
    card.icon.kind === "stat"
      ? painted(STAT_EMBLEMS[card.icon.id as PrimaryStat])
      : iconElement(card.icon.kind, card.icon.id, { scale: 2, framed: false });
  picture.removeAttribute("title");
  return [
    painted(LEVEL_UP[card.look], "lu-arch"),
    el("span.lu-picture", picture),
    el(
      "span.lu-name",
      el("b", card.name),
      card.rank === null ? null : studs(card.rank),
      card.price === null ? null : el("i", "A vow, for good"),
    ),
    el(
      "span.lu-gain",
      el("span", card.gain),
      card.price === null ? null : el("span.lu-price", card.price),
    ),
  ];
}

const numberIn = (at: HTMLElement, n: number, grown: number): void => {
  at.textContent = String(n);
  if (grown > 0) void countUp(at, n - grown, n, 700);
};

/** The hero's side: who it is, the skills held, the numbers. */
function heroSide(
  hero: HeroState,
  level: number,
  grown: readonly PrimaryStat[],
  tip: (node: HTMLElement, card: () => TipBody) => void,
): HTMLElement {
  const cls = getHeroClass(hero.heroClass);
  const stats = heroStats(hero);
  const portrait = heroPortraitFrame(hero.defId, hero.heroClass, "lu-portrait");
  tip(portrait, () => heroStoryCard(hero.defId, `Level ${level} ${cls.name}`));
  const side = el(
    "div.lu-side",
    painted(TAVERN.frame as PaintedPicture, "lu-frame"),
    portrait,
    el("span.lu-who", hero.name),
  );
  for (let i = 0; i < MAX_SKILLS; i++) {
    const held = hero.skills[i];
    const cell = el("span.lu-cell");
    cell.dataset["grow"] = `skill-${i}`;
    cell.style.setProperty("--at", String(i));
    if (held !== undefined) {
      const icon = iconElement("skill", held.id, { framed: false });
      icon.removeAttribute("title");
      cell.append(icon);
      cell.setAttribute(
        "aria-label",
        `${RANK_WORDS[held.rank - 1] ?? ""} ${findSkill(held.id)?.name ?? held.id}`,
      );
      tip(cell, () => skillTipCard(held.id, held.rank));
    } else cell.setAttribute("aria-label", "Empty skill slot");
    side.append(cell);
  }
  for (const stat of PRIMARY_STATS) {
    const more = grown.filter((s) => s === stat).length;
    const number = el("b");
    const disc = el(
      "span.lu-stat",
      painted(STAT_EMBLEMS[stat]),
      number,
      more > 0 ? el("span.lu-more", `+${more}`) : null,
    );
    disc.dataset["stat"] = stat;
    disc.dataset["grow"] = stat;
    if (more > 0) disc.classList.add("lu-grown");
    disc.setAttribute(
      "aria-label",
      `${STAT_NAMES[stat]} ${stats[stat]}${more > 0 ? `, ${more} more than before` : ""}`,
    );
    numberIn(number, stats[stat], more);
    tip(disc, () => statTipCard(stat));
    side.append(disc);
  }
  return side;
}

/**
 * Shows the level; resolves with the index of the thing chosen. There is no
 * way past it: a level is always taken.
 */
export async function levelUpDialog(
  _state: GameState,
  hero: HeroState,
  offer: LevelUpOffer,
): Promise<number> {
  const cls = getHeroClass(hero.heroClass);
  const cards = gainCards(offer, hero);
  // The stats grew with the skill's step; the feat's is the same level's.
  const grown = offer.step === "skill" ? levelStats(cls, offer.level) : [];
  const tips: Array<() => void> = [];
  const tip = (node: HTMLElement, card: () => TipBody): void => {
    tips.push(() => setTip(node, card));
  };
  const side = heroSide(hero, offer.level, grown, tip);
  const light = (grows: string | null): void => {
    for (const n of side.querySelectorAll<HTMLElement>("[data-grow]"))
      n.classList.toggle("lu-lit", n.dataset["grow"] === grows);
  };
  let leave = (): void => undefined;
  const choice = await dialog<number>({
    title: `Level ${offer.level}: choose a ${offer.step}`,
    className: "lu-dialog",
    body: el("div.lu", painted(LEVEL_UP.cabinet, "lu-cabinet"), side),
    buttons: cards.map((card, i) => ({
      label: card.name,
      value: i,
      key: String(i + 1),
    })),
    onOpen: (buttons) => {
      const body = side.closest<HTMLElement>(".lu");
      if (body === null) return;
      leave = enterScene(body, undefined, STAGE, null);
      cards.forEach((card, i) => {
        const b = buttons[i];
        if (b === undefined) return;
        const rank =
          card.rank === null ? "" : (RANK_WORDS[card.rank - 1] ?? "");
        b.className = `lu-card lu-${card.look}`;
        b.style.setProperty("--at", String(i));
        b.setAttribute(
          "aria-label",
          [`${rank} ${card.name}`.trim(), card.gain, card.price]
            .filter((t) => t !== null)
            .join(". "),
        );
        b.replaceChildren(...cardFace(card), kbd(String(i + 1)));
        tip(b, card.more);
        for (const on of ["pointerenter", "focus"])
          b.addEventListener(on, () => light(card.grows));
        for (const off of ["pointerleave", "blur"])
          b.addEventListener(off, () => light(null));
      });
      // Fewer than three to choose from: the other arches stand dark.
      for (let i = cards.length; i < 3; i++) {
        const dark = painted(LEVEL_UP[cards[0]?.look ?? "skill"], "lu-dark");
        dark.style.setProperty("--at", String(i));
        side.append(dark);
      }
      const box = body.closest<HTMLElement>(".gm-dialog");
      if (box === null) return;
      if (!reducedMotion()) box.classList.add("lu-playing");
      box.addEventListener("keydown", (e) => walk(e, buttons));
      atFirstMove(box, () => {
        for (const give of tips) give();
      });
    },
  });
  leave();
  return choice;
}

/**
 * Left and right go from arch to arch; Enter takes the one in the light, and
 * nothing before one is: a level is for good.
 */
function walk(e: KeyboardEvent, cards: readonly HTMLButtonElement[]): void {
  const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
  if (step === 0) return;
  e.preventDefault();
  const at = cards.findIndex((c) => c === document.activeElement);
  const to = at < 0 ? (step > 0 ? 0 : cards.length - 1) : at + step;
  cards[(to + cards.length) % cards.length]?.focus();
}
