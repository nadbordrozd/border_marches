/**
 * The adventure spellbook (RULES_V2 2.8): a painted screen (bead
 * bzc.322.3), the open book on a lectern of the hero's faction. Two halves,
 * Adventure and Battle, the castable adventure pages first and the faded
 * ones saying why in two words. Pointing at a spell writes it on the strip
 * of paper: the effect at the hero's Power, the target type and the full
 * reason it cannot be cast (no valid target included, bead bzc.47).
 *
 * A click on a castable page picks it (bead bzc.234, no Cast button; a
 * finger's first tap reads it): a spell with no target is cast at once; one
 * aimed on the map (a neutral stack within 2 cells, an enemy hero or sealed
 * site, an explored cell) closes the book and its valid targets glow for the
 * next click, which casts. Only a spell with a second choice keeps the book
 * open: an amount (Saved Hour) or a destination (Tow Line) is chosen on the
 * strip. Battle pages are for reference: they are cast in battle.
 */

import type { School } from "../core/battle/index.ts";
import type { GameState, HeroState } from "../core/game/index.ts";
import { tomeSpells } from "../core/game/tomes.ts";
import {
  ADVENTURE_SPELLS,
  adventureManaCost,
  adventurePower,
  battlePageMana,
  heroMagic,
  isAdventureSpell,
  isBattleSpell,
  isFreeAdventureCast,
  spellDef,
  spellInfo,
  storeOf,
} from "../core/magic/index.ts";
import type {
  AdventureSpellDef,
  AdventureTarget,
} from "../core/magic/index.ts";
import { getHeroClass } from "../data/classes.ts";
import { el, modal } from "./dom.ts";
import { setTip } from "./tooltip.ts";
import { isTouch } from "./touch.ts";
import { BOOK_STAGE, fitTitle, manaLeft, readOut } from "./painted-book.ts";
import { enterScene } from "./painted-scene.ts";
import { targetLine } from "./target-icon.ts";
import { spellTargetKind } from "./battle/spell-targets.ts";
import { adventureTargetKind, adventureUsable } from "./adventure-targets.ts";
import type { AdventureAim, AdventureUsable } from "./adventure-targets.ts";
import { spellLines, spellMeta, spellTip, spellView } from "./spell-card.ts";
import { SCHOOL_NAMES } from "./battle/magic.ts";
import { spellOwner } from "./spell-owner.ts";
import { renderSpread } from "./spellbook-spread.ts";
import type { BookContext, SpreadCard } from "./spellbook-spread.ts";

const SCHOOLS: readonly School[] = [
  "bloom",
  "accord",
  "clock",
  "hush",
  "storm",
];
const NAMES = SCHOOL_NAMES;

export type BookChoice =
  | {
      readonly kind: "cast";
      readonly spell: string;
      readonly scroll: boolean;
      readonly target: AdventureTarget;
    }
  /**
   * Aimed on the map: the valid targets glow and the next map click on
   * one casts (bead bzc.47).
   */
  | {
      readonly kind: "aim";
      readonly spell: string;
      readonly scroll: boolean;
      readonly aims: readonly AdventureAim[];
    }
  | null;

/** Target kinds aimed on the map rather than chosen in the book. */
const AIMED_ON_MAP: ReadonlySet<string> = new Set([
  "nearbyMonster",
  "sealed",
  "exploredCell",
  "ship",
]);

export type BookTab = "adventure" | "battle";

/** One page or scroll of the book. */
export interface BookPage {
  readonly id: string;
  readonly name: string;
  readonly school: School;
  readonly tier: number;
  readonly scroll: boolean;
  /** "4 mana", "scroll". */
  readonly cost: string;
  /**
   * Adventure pages: whether it can be cast now and its targets. Battle
   * pages: null (they are cast in battle).
   */
  readonly usable: AdventureUsable | null;
  /** Lent by a worn tome, not in the hero's own book. */
  readonly lent?: true;
}

/** Whether a page can be cast from the book now. */
export function castable(p: BookPage): boolean {
  return p.usable !== null && p.usable.reason === null;
}

/** The tab the book opens on: spells for battle when there are no others. */
export function openingTab(pages: {
  readonly adventure: readonly BookPage[];
  readonly battle: readonly BookPage[];
}): BookContext {
  return pages.adventure.length === 0 && pages.battle.length > 0
    ? "combat"
    : "adventure";
}

/**
 * The hero's pages and scrolls on each tab: adventure ones with the
 * castable first (then by school and tier), battle ones by school.
 */
export function bookPages(
  state: GameState,
  hero: HeroState,
): Record<BookTab, BookPage[]> {
  const m = heroMagic(hero);
  const lent = new Set(tomeSpells(hero));
  const known = new Set([...m.knownSpells, ...lent]);
  // Adventure pages an artifact grants (the Ship in a Bottle, NAVAL 7.4).
  const adventureKnown = new Set(known);
  for (const s of ADVENTURE_SPELLS)
    if (isFreeAdventureCast(hero, s.id)) adventureKnown.add(s.id);
  const scrolls = new Set(m.scrolls);
  const adventure: BookPage[] = [];
  for (const school of SCHOOLS)
    for (const s of ADVENTURE_SPELLS) {
      if (s.school !== school) continue;
      for (const scroll of [false, true]) {
        if (!(scroll ? scrolls : adventureKnown).has(s.id)) continue;
        adventure.push({
          id: s.id,
          name: s.name,
          school: s.school,
          tier: s.tier,
          scroll,
          cost: scroll
            ? "scroll"
            : isFreeAdventureCast(hero, s.id)
              ? "free"
              : `${adventureManaCost(hero, s.id)} mana`,
          usable: adventureUsable(state, hero, s.id, scroll),
        });
      }
    }
  const battle: BookPage[] = [];
  for (const school of SCHOOLS)
    for (const scroll of [false, true])
      for (const id of scroll ? scrolls : known) {
        if (!isBattleSpell(id)) continue;
        const d = spellDef(id);
        if (d.school !== school) continue;
        battle.push({
          id,
          name: d.name,
          school: d.school,
          tier: d.tier,
          scroll,
          cost: scroll ? "scroll" : `${battlePageMana(hero, id)} mana`,
          ...(!scroll && lent.has(id) ? { lent: true as const } : {}),
          usable: null,
        });
      }
  return {
    adventure: [
      ...adventure.filter(castable),
      ...adventure.filter((p) => !castable(p)),
    ],
    battle,
  };
}

/** Two words under a greyed adventure page: why it cannot be cast. */
export function shortReason(reason: string): string {
  if (/no effect/i.test(reason)) return "no effect";
  if (/mana/i.test(reason)) return "no mana";
  if (/today/i.test(reason)) return "cast today";
  // "Needs Bloom Magic 1": a rank of the school's skill.
  if (/^needs [A-Z]\w+ Magic \d$/i.test(reason)) return "needs rank";
  if (/not on this map/i.test(reason)) return "not here";
  if (/pylon/i.test(reason)) return "needs pylon";
  if (/movement/i.test(reason)) return "no movement";
  return "no target";
}

/** A page's key in the book: its half, id and whether it is a scroll. */
export function pageKey(p: BookPage): string {
  return `${p.usable === null ? "combat" : "adventure"}:${p.id}${p.scroll ? ":scroll" : ""}`;
}

/** Why a combat page is dimmed in the adventure book. */
export const IN_BATTLE =
  "A combat spell: cast it in battle (B opens the book there).";

/**
 * The book's spells (bead bzc.99): the adventure pages, castable or dimmed
 * with their reason, and the combat pages, dimmed lightly because they
 * are cast in battle. `pin` gives a page its right-click card.
 */
export function bookCards(
  pages: Record<BookTab, BookPage[]>,
  pin?: (p: BookPage) => () => string | Node,
): SpreadCard[] {
  const card = (p: BookPage, context: BookContext): SpreadCard => {
    const reason =
      context === "combat" ? IN_BATTLE : (p.usable?.reason ?? null);
    return {
      key: pageKey(p),
      id: p.id,
      icon: "spell",
      name: p.name,
      school: p.school,
      context,
      tier: p.tier,
      cost: p.cost,
      note: p.scroll
        ? "scroll"
        : p.lent === true
          ? "from a tome"
          : spellOwner(p.id),
      reason,
      short: reason === null ? null : shortReason(reason),
      away: context === "combat",
      className: `gm-book-cell${reason !== null ? " gm-book-off" : ""}`,
      data: {
        ...(p.scroll ? { scroll: "true" } : {}),
        aim: pickKind(p),
      },
      ...(pin ? { pin: pin(p) } : {}),
    };
  };
  return [
    ...pages.adventure.map((p) => card(p, "adventure")),
    ...pages.battle.map((p) => card(p, "combat")),
  ];
}

/**
 * What a click on an adventure page does (bead bzc.234): "cast" at once
 * (no target), "map" (aim on the map), "pane" (a second choice in the
 * pane: an amount or a destination); "battle" for a combat page.
 */
export function pickKind(p: BookPage): "cast" | "map" | "pane" | "battle" {
  if (p.usable === null || !isAdventureSpell(p.id)) return "battle";
  const s = ADVENTURE_SPELLS.find((x) => x.id === p.id);
  if (!s || s.target === "none") return "cast";
  return AIMED_ON_MAP.has(s.target) ? "map" : "pane";
}

export interface AdventureBookOptions {
  /**
   * Reading only (bead bzc.82: the hero sheet's book when the hero cannot
   * cast now, such as another player's turn): the cast buttons are off and
   * the pane says where spells are cast.
   */
  readonly readOnly?: boolean;
}

/** Opens the book; resolves with the chosen cast, or null. */
export function openAdventureBook(
  state: GameState,
  hero: HeroState,
  options: AdventureBookOptions = {},
): Promise<BookChoice> {
  const readOnly = options.readOnly === true;
  const m = heroMagic(hero);
  const cast = storeOf(state, hero.id).castToday;
  const pages = bookPages(state, hero);
  return new Promise((resolve) => {
    let done: ((c: BookChoice) => void) | null = null;
    const finish = (c: BookChoice): void => done?.(c);
    const tired =
      cast.length === 0
        ? ""
        : ` Cast today: ${cast.map((id) => spellInfo(id).name).join(", ")}.`;
    const mana = manaLeft(m.mana, m.maxMana);
    setTip(
      mana,
      `Mana ${m.mana} of ${m.maxMana}. Power ${m.power}. Scrolls ${m.scrolls.length} of ${m.scrollCase}.${tired}`,
    );

    /** What the strip holds for a spell with a second choice. */
    const choice = (s: AdventureSpellDef, p: BookPage): HTMLElement => {
      const box = el("div.gm-book-actions");
      if (s.target === "amount") {
        const power = adventurePower(hero, s.id, p.scroll);
        const input = el("input.gm-book-amount");
        input.type = "number";
        input.min = "1";
        const max = Math.min(hero.mp, 200 + 50 * power);
        input.max = String(max);
        input.value = String(max);
        input.setAttribute("aria-label", "Movement to save");
        const b = el("button.gm-btn.gm-book-cast", "Save");
        b.type = "button";
        b.disabled = max < 1;
        b.addEventListener("click", () =>
          finish({
            kind: "cast",
            spell: s.id,
            scroll: p.scroll,
            target: { amount: Number(input.value) },
          }),
        );
        box.append(input, b);
      }
      // Destinations may lie anywhere on the map: chosen by their place.
      if (s.target === "pylon") {
        box.append("To the pylon at");
        for (const o of p.usable?.aims ?? []) {
          const b = el(
            "button.gm-btn.gm-book-cast",
            o.label.replace(/^pylon at /, ""),
          );
          b.type = "button";
          b.setAttribute("aria-label", `To the ${o.label}`);
          b.addEventListener("click", () =>
            finish({
              kind: "cast",
              spell: s.id,
              scroll: p.scroll,
              target: o.target,
            }),
          );
          box.append(b);
        }
      }
      return box;
    };

    /** What a click on a castable page does, in a line. */
    const how = (p: BookPage, tapped: boolean): string => {
      const again = tapped ? "Tap again" : isTouch() ? "Tap twice" : "Click";
      const n = p.usable?.aims?.length ?? 0;
      switch (pickKind(p)) {
        case "cast":
          return `${again} to cast.`;
        case "map":
          return ADVENTURE_SPELLS.find((x) => x.id === p.id)?.target ===
            "exploredCell"
            ? `${again}, then a glowing cell on the map.`
            : `${again}, then ${n === 1 ? "the" : "a"} glowing target on the map.`;
        case "pane":
          return `${again} to choose.`;
        case "battle":
          return "";
      }
    };

    /** The page whose second choice the strip holds. */
    let choosing: BookPage | null = null;
    const read = (slip: HTMLElement, p: BookPage, tapped: boolean): void => {
      const view = spellView(p.id, hero, p.scroll);
      if (view === null) return;
      const s =
        p.usable === null
          ? undefined
          : ADVENTURE_SPELLS.find((x) => x.id === p.id);
      const reason = s === undefined ? null : (p.usable?.reason ?? null);
      const kind =
        s === undefined ? spellTargetKind(p.id) : adventureTargetKind(s.target);
      const foot =
        s === undefined
          ? null
          : readOnly
            ? "Cast it on the map, on your turn."
            : reason !== null
              ? null
              : how(p, tapped);
      readOut(slip, {
        name: p.name + (p.scroll ? " (scroll)" : ""),
        meta: spellMeta(view),
        side: [
          reason !== null
            ? el("div.sb-read-why", reason)
            : kind
              ? targetLine(kind, "sb-read-target", "")
              : null,
        ],
        text: [
          // A choice takes the place of the details.
          ...spellLines(
            view,
            { text: "sb-read-line", more: "sb-read-more" },
            true,
          ).slice(0, choosing === p ? 1 : undefined),
          s !== undefined && choosing === p
            ? choice(s, p)
            : foot === null
              ? null
              : el(
                  `div.sb-read-how${s !== undefined && !readOnly ? ".sb-read-act" : ""}`,
                  foot,
                ),
        ],
        spell: p.id,
      });
    };

    const pageOf = new Map<string, BookPage>();
    for (const t of ["adventure", "battle"] as const)
      for (const p of pages[t]) pageOf.set(pageKey(p), p);
    const faction = getHeroClass(hero.heroClass).faction;
    const body = el("div.gm-book");
    let strip: HTMLElement | null = null;
    renderSpread(body, {
      shape: "full",
      faction,
      status: mana,
      cards: bookCards(
        pages,
        (p) => () => spellTip(p.id, { hero, scroll: p.scroll }),
      ),
      ranks: m.schoolRanks,
      context: openingTab(pages),
      tabCount: (t, list) =>
        t === "adventure" && list.length > 0
          ? `${list.filter((c) => c.reason === null).length} of ${list.length} ready`
          : String(list.length),
      empty: (t, ribbon) =>
        ribbon !== "all"
          ? `No ${NAMES[ribbon]} ${t === "combat" ? "combat" : "adventure"} spells in the book.`
          : t === "adventure"
            ? "No adventure spells yet: a Magic Guild or a shrine teaches them."
            : "No combat spells yet: a Magic Guild or a shrine teaches them.",
      onShow: (card, slip, tapped) => {
        strip = slip;
        choosing = null;
        const p = card === null ? undefined : pageOf.get(card.key);
        if (p) read(slip, p, tapped);
        else slip.replaceChildren();
      },
      onPick: (card) => {
        const p = pageOf.get(card.key);
        if (!p || readOnly || !castable(p)) return false;
        switch (pickKind(p)) {
          case "cast":
            finish({ kind: "cast", spell: p.id, scroll: p.scroll, target: {} });
            return false;
          case "map":
            finish({
              kind: "aim",
              spell: p.id,
              scroll: p.scroll,
              aims: p.usable?.aims ?? [],
            });
            return false;
          case "pane":
            // An amount or a destination: the strip holds the choice.
            choosing = p;
            if (strip !== null) read(strip, p, false);
            strip?.querySelector<HTMLElement>(".gm-book-amount")?.focus();
            return true;
          case "battle":
            return false;
        }
      },
    });

    let picked: BookChoice = null;
    let leave: () => void = () => undefined;
    void modal<BookChoice>({
      title: `${hero.name}'s spellbook`,
      className: "gm-book-dialog",
      body,
      // Not primary: Enter belongs to the focused spell or button.
      buttons: [{ label: "Close", value: null }],
      cancel: null,
      onOpen: (buttons) => {
        leave = enterScene(body, buttons[0], BOOK_STAGE.full, faction);
        fitTitle(body.closest(".ps-stage"));
        done = (c) =>
          buttons[0]?.dispatchEvent(new CustomEvent("bm-pick", { detail: c }));
        buttons[0]?.addEventListener("bm-pick", (ev) => {
          const c = (ev as CustomEvent<BookChoice>).detail;
          picked = c;
          buttons[0]?.click();
        });
        // Keyboard: start on the shown spell (arrows move, Page keys turn).
        body.querySelector<HTMLElement>(".sb-cell.sb-shown")?.focus();
      },
    }).then(() => {
      leave();
      resolve(picked);
    });
  });
}
