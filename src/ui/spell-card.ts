/**
 * The one spell card (bead bzc.313): what every screen that shows a spell
 * says of it, for a player who has never seen the grammar. Name, level,
 * school and cost; the sentence with the numbers of the hero looking; the
 * details line; and beside the card at most two boxes for the effects those
 * lines name. Fuel and Echo are not here: they are explained on their own
 * buttons in battle (battle/switches.ts).
 *
 * `spellTip` is the hover card of guilds, shrines, scrolls, tomes, Read the
 * Seal and the gallery; the spellbooks' panes and cards are built from the
 * same view (`spellMeta`, `spellLines`, `spellCard`).
 */
import type { School } from "../core/battle/index.ts";
import type { HeroState } from "../core/game/index.ts";
import {
  adventureManaCost,
  adventurePower,
  adventureSpell,
  battlePageMana,
  battlePagePower,
  isAdventureSpell,
  isBattleSpell,
  isFreeAdventureCast,
  spellDef,
} from "../core/magic/index.ts";
import { SCHOOL_NAMES } from "./battle/magic.ts";
import { el } from "./dom.ts";
import { iconElement } from "./icons.ts";
import { markSpellCard, spellText } from "./keywords.ts";
import { spellOwner } from "./spell-owner.ts";
import { tipCard } from "./tooltip.ts";

/** What a card needs of a spell, already with somebody's numbers. */
export interface SpellView {
  readonly id: string;
  readonly name: string;
  readonly school: School;
  readonly tier: number;
  /** "7 mana", "scroll, no mana", "4 mana · 100 movement". */
  readonly cost: string;
  readonly text: string;
  readonly more?: string | undefined;
}

let reader: (() => HeroState | null) | null = null;

/**
 * Whose numbers a card shows when its caller names no hero: the game screen
 * sets its selected hero (null outside a game).
 */
export function setSpellReader(source: (() => HeroState | null) | null): void {
  reader = source;
}

/** The numbers of a spell nobody looks at: Power 1, the listed cost. */
export const NO_HERO = "Shown at Power 1; numbers grow with the hero's Power.";

/** "Level 2 · Clock · 7 mana · Goblin Horde". */
export function spellMeta(v: SpellView): string {
  const owner = spellOwner(v.id);
  return [
    `Level ${v.tier}`,
    SCHOOL_NAMES[v.school],
    v.cost,
    ...(owner === null ? [] : [owner]),
  ].join(" · ");
}

/**
 * The sentence, then the details line if there is one. `classes` name the
 * two lines' styles; with `hover` an effect word shows its box when pointed
 * at (the books' panes, which have no boxes beside them).
 */
export function spellLines(
  v: SpellView,
  classes: { readonly text: string; readonly more: string },
  hover = false,
): HTMLElement[] {
  return [
    spellText(v.text, { className: classes.text, hover }),
    ...(v.more ? [spellText(v.more, { className: classes.more, hover })] : []),
  ];
}

/** The card: `extra` lines (a target, why not) come last. */
export function spellCard(
  v: SpellView,
  extra: ReadonlyArray<Node | null> = [],
  name = v.name,
): HTMLElement {
  const card = tipCard(
    name,
    [
      ...spellLines(v, {
        text: "gm-tip-line",
        more: "gm-tip-line gm-tip-more",
      }),
      ...extra,
    ],
    {
      icon: iconElement("spell", v.id),
      subtitle: spellMeta(v),
    },
  );
  return markSpellCard(card, [v.text, v.more ?? ""]);
}

export interface SpellTipOptions {
  /** Whose numbers: a hero, or null for nobody's (the gallery). */
  readonly hero?: HeroState | null;
  /** Cast from a scroll: at the scroll's Power, for no mana. */
  readonly scroll?: boolean;
}

/** A spell as `hero` (null: nobody) would cast it, or null if unknown. */
export function spellView(
  id: string,
  hero: HeroState | null,
  scroll = false,
): SpellView | null {
  if (isBattleSpell(id)) {
    const d = spellDef(id);
    const power = hero === null ? 1 : battlePagePower(hero, id, scroll);
    return {
      id,
      name: d.name,
      school: d.school,
      tier: d.tier,
      cost: scroll
        ? "scroll, no mana"
        : `${hero === null ? d.mana : battlePageMana(hero, id)} mana`,
      text: d.text(power),
      more: d.more?.(power),
    };
  }
  if (!isAdventureSpell(id)) return null;
  const a = adventureSpell(id);
  const power = hero === null ? 1 : adventurePower(hero, id, scroll);
  const mana = scroll
    ? "scroll, no mana"
    : hero === null
      ? `${a.mana} mana`
      : isFreeAdventureCast(hero, id)
        ? "free"
        : `${adventureManaCost(hero, id)} mana`;
  const move =
    a.moveCost === undefined || a.moveCost === 0
      ? ""
      : a.moveCost === "all"
        ? " · all movement"
        : ` · ${a.moveCost} movement`;
  return {
    id,
    name: a.name,
    school: a.school,
    tier: a.tier,
    cost: `${mana}${move}`,
    text: a.text(power),
    more: a.more?.(power),
  };
}

/** A spell's hover card, with the numbers of the hero looking. */
export function spellTip(
  id: string,
  options: SpellTipOptions = {},
): HTMLElement | string {
  const hero = options.hero === undefined ? (reader?.() ?? null) : options.hero;
  const v = spellView(id, hero, options.scroll);
  if (v === null) return id;
  const dim = (text: string): HTMLElement =>
    el("div.gm-tip-line.gm-tip-dim", text);
  const map = isAdventureSpell(id) ? adventureSpell(id) : null;
  // "Numbers grow" only where nobody is looking and one does grow.
  const lines = (p: number): string => {
    const d = map ?? spellDef(id);
    return `${d.text(p)} ${d.more?.(p) ?? ""}`;
  };
  const grows = lines(1) !== lines(9);
  return spellCard(v, [
    map === null ? null : dim("Cast on the map, from the spellbook (M)."),
    map?.deferred === undefined ? null : dim(map.deferred),
    hero === null && grows ? dim(NO_HERO) : null,
  ]);
}
