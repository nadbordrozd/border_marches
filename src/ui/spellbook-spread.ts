/**
 * What stands on the pages of the two spellbooks (Spellbook v3, bead
 * bzc.99; a painted book since bzc.322.3, painted-book.ts): each spell as a
 * picture with its name and mana, a silk bookmark per school down the right
 * edge ("every school" and the magic wheel above them), Combat and Adventure
 * bookmarks on the left. A spell of a school the hero has rank in has a gold
 * line round it. Spells that cannot be cast now are faded, with the reason in
 * two words on a tag. What a spell does stands on the strip of paper under
 * the pages, for the one pointed at.
 *
 * Shared by the adventure book (spellbook.ts, a painted screen) and the
 * battle book (battle/spellbook.ts, low, at the foot of the field). The pure
 * parts (filtering, paging, mastery) are exported for tests; `renderSpread`
 * draws the DOM.
 *
 * The magic wheel (magic-wheel.ts) hooks in with {@link setSchoolsOfMagic}:
 * the book then has its bookmark.
 */

import type { School } from "../core/battle/index.ts";
import { BOOK_CHART, BOOK_CORNERS } from "../assets/painted-ui.ts";
import { SCHOOL_NAMES } from "./battle/magic.ts";
import { el } from "./dom.ts";
import { iconElement } from "./icons.ts";
import {
  bookmark,
  miniature,
  paintedBook,
  turnLeaf,
  wheelSign,
  type BookShape,
} from "./painted-book.ts";
import { painted } from "./painted-scene.ts";
import frames from "./spell-frames.json";
import { setPinTip, setTip, tipCard } from "./tooltip.ts";
import { isTouch } from "./touch.ts";

/** The schools in book order (the ribbons, top to bottom, after All). */
export const BOOK_SCHOOLS: readonly School[] = [
  "bloom",
  "accord",
  "clock",
  "hush",
  "storm",
];

/** Which half of the book: battle spells or adventure-map spells. */
export type BookContext = "combat" | "adventure";
/** A ribbon: one school, or every spell. */
export type Ribbon = School | "all";
export const RIBBONS: readonly Ribbon[] = ["all", ...BOOK_SCHOOLS];

/** Spells side by side on a page, and the rows of each shape of the book. */
export const PAGE_COLS = 3;
export const PAGE_ROWS: Readonly<Record<BookShape, number>> = {
  full: 3,
  low: 2,
};

/** Spells on the two open pages. */
export function perSpread(shape: BookShape): number {
  return 2 * PAGE_COLS * PAGE_ROWS[shape];
}

/** One spell (or scroll, creature page or item act) in the book. */
export interface SpreadCard {
  /** Unique in the book. */
  readonly key: string;
  /** The spell or artifact id (icon and data-spell). */
  readonly id: string;
  readonly icon: "spell" | "artifact";
  readonly name: string;
  /** Null for an item act: no school, no frame of a school. */
  readonly school: School | null;
  readonly context: BookContext;
  readonly tier: number | null;
  /** "4 mana", "scroll", "scroll ×2", "item act". */
  readonly cost: string;
  /** A small tag over the name: "scroll", "Gravecallers", "item". */
  readonly note?: string | null;
  /** Why it cannot be cast now (dimmed), or null when it can. */
  readonly reason: string | null;
  /** The reason in two words, on the tag across the medallion. */
  readonly short?: string | null;
  /** Extra classes on the cell (the screens' own selectors). */
  readonly className?: string;
  /** Extra data-* attributes on the cell. */
  readonly data?: Readonly<Record<string, string>>;
  /** The right-click card (UI2-18). */
  readonly pin?: () => string | Node;
  /**
   * Dimmed only because it belongs to the other half of the book (a combat
   * spell in the adventure book): a lighter dim and no tag.
   */
  readonly away?: boolean;
}

/** The spells of a context under a ribbon, in the order given. */
export function spreadCards(
  cards: readonly SpreadCard[],
  context: BookContext,
  ribbon: Ribbon,
): SpreadCard[] {
  return cards.filter(
    (c) => c.context === context && (ribbon === "all" || c.school === ribbon),
  );
}

/** How many spreads `n` spells fill (at least one, even when empty). */
export function spreadCount(n: number, per: number): number {
  return Math.max(1, Math.ceil(n / per));
}

/** The spells on spread `i` (clamped), left page first. */
export function spreadAt<T>(list: readonly T[], i: number, per: number): T[] {
  const at = Math.max(0, Math.min(spreadCount(list.length, per) - 1, i));
  return list.slice(at * per, (at + 1) * per);
}

export type SchoolRanks = Readonly<Record<School, number>>;

/** Nobody's ranks. */
export const NO_RANKS: SchoolRanks = {
  bloom: 0,
  accord: 0,
  clock: 0,
  hush: 0,
  storm: 0,
};

/** Whether the hero has any rank in this school: its spells are gilded. */
export function mastered(ranks: SchoolRanks, school: School | null): boolean {
  return school !== null && (ranks[school] ?? 0) >= 1;
}

/** What a school rank gives (RULES_V2 2.2). */
const RANK_GIVES = [
  "",
  "learns levels 1-2",
  "learns levels 1-4, +2 Power",
  "learns levels 1-5, +4 Power",
];

/** What a rank in a school is good for (the bookmark's card). */
export function masteryText(school: School, rank: number): string {
  const name = SCHOOL_NAMES[school];
  if (rank <= 0)
    return `No ${name} rank. Pages already in the book still cast at the hero's Power.`;
  return `${name} rank ${rank}: ${RANK_GIVES[Math.min(3, rank)]}. Its spells have a gold line round them.`;
}

/** The manifest key of a school's frame, plain or gilded. */
export function frameKey(school: School, gilded: boolean): string {
  return `frame-spell-${school}${gilded ? "-gilded" : ""}`;
}

/** The frame's native size and each school's hole (the parchment). */
export const FRAME_SIZE = frames.size;
export const HOLES: Readonly<
  Record<School, { x: number; y: number; width: number; height: number }>
> = frames.holes;
// --------------------------------------------------------------- the hook

let schoolsOfMagic: ((ranks: SchoolRanks) => void) | null = null;

/**
 * Bead bzc.100's hook: with a handler, every book opened afterwards shows
 * a "Schools of magic" ribbon that calls it with the hero's school ranks
 * (the magic wheel, src/ui/magic-wheel.ts). Null removes it. The book
 * itself never builds the wheel.
 */
export function setSchoolsOfMagic(
  open: ((ranks: SchoolRanks) => void) | null,
): void {
  schoolsOfMagic = open;
}

// --------------------------------------------------------------- the DOM

export interface SpreadOptions {
  /** `full` on the lectern, `low` at the foot of the battlefield. */
  readonly shape: BookShape;
  /** Whose lectern a full book lies on. */
  readonly faction?: string;
  /** The hero's mana and the like, on the right page's head. */
  readonly status: Node | string;
  readonly cards: readonly SpreadCard[];
  readonly ranks: SchoolRanks;
  /** The context selected first (where the book is opened). */
  readonly context: BookContext;
  /** The tab's small count ("3 of 4 ready"); default the number of spells. */
  readonly tabCount?: (context: BookContext, cards: SpreadCard[]) => string;
  /** The empty page's words. */
  readonly empty: (context: BookContext, ribbon: Ribbon) => string;
  /**
   * A spell is pointed at, focused or tapped (null: none on the page): write
   * it on `slip`. `tapped`: a finger's first tap, the next one picks it.
   */
  readonly onShow: (
    card: SpreadCard | null,
    slip: HTMLElement,
    tapped: boolean,
  ) => void;
  /**
   * A castable spell is picked: clicked, or tapped twice. Return true when
   * its choice waits on the strip (an amount, a destination): the spell then
   * stays shown while the pointer crosses other spells, until another is
   * clicked.
   */
  readonly onPick: (card: SpreadCard) => boolean | undefined;
  /** Buttons on the right page's head (the battle book's switches). */
  readonly headExtra?: Node | null;
}

export interface SpreadHandle {
  readonly root: HTMLElement;
  /** The current context, ribbon and spread. */
  state(): { context: BookContext; ribbon: Ribbon; spread: number };
  setContext(context: BookContext): void;
  setRibbon(ribbon: Ribbon): void;
  turn(delta: number): void;
}

/** The line under the name: level, school and cost, as on the spell card. */
export function cardMeta(card: SpreadCard): string {
  return [
    ...(card.tier === null ? [] : [`Level ${card.tier}`]),
    ...(card.school === null ? [] : [SCHOOL_NAMES[card.school]]),
    card.cost,
  ].join(" · ");
}

const CONTEXTS = ["combat", "adventure"] as const;
const CONTEXT_NAMES = { combat: "Combat", adventure: "Adventure" } as const;

/** Draws the book into `host` (replacing its children). */
export function renderSpread(
  host: HTMLElement,
  options: SpreadOptions,
): SpreadHandle {
  const { cards, ranks, shape } = options;
  const per = perSpread(shape);
  const perPage = per / 2;
  let context: BookContext = options.context;
  let ribbon: Ribbon = "all";
  let spread = 0;
  let shown: HTMLElement | null = null;
  /** A picked spell whose choice waits on the strip. */
  let held: HTMLElement | null = null;
  /** The key of the spell a finger has tapped once. */
  let tapped: string | null = null;

  const { root, pages, slip } = paintedBook(shape, options.faction);
  const title = el("span.sb-page-title");
  const note = el("span.sb-page-note");
  const grids = [el("div.sb-grid"), el("div.sb-grid")] as const;
  const folios = [el("span.sb-folio"), el("span.sb-folio")] as const;
  const turner = (forwards: boolean): HTMLButtonElement => {
    const b = el(
      `button.sb-turn.sb-turn-${forwards ? "next" : "back"}`,
      painted(BOOK_CORNERS[forwards ? "next" : "back"], "sb-corner"),
      el("span.sb-arrow", forwards ? "▶" : "◀"),
    );
    b.type = "button";
    b.setAttribute(
      "aria-label",
      forwards ? "Next pages (Page Down)" : "Previous pages (Page Up)",
    );
    b.setAttribute("aria-keyshortcuts", forwards ? "PageDown" : "PageUp");
    return b;
  };
  const back = turner(false);
  const next = turner(true);
  const chart = painted(BOOK_CHART, "sb-chart");
  pages[0].append(
    el("div.sb-head", title, note),
    grids[0],
    el("div.sb-foot", back, folios[0]),
  );
  pages[1].append(
    chart,
    el("div.sb-head", options.status, options.headExtra ?? null),
    grids[1],
    el("div.sb-foot", folios[1], next),
  );

  const ribbons = el("div.sb-ribbons");
  ribbons.setAttribute("role", "tablist");
  ribbons.setAttribute("aria-orientation", "vertical");
  ribbons.setAttribute("aria-label", "Schools of magic");
  const wheel = wheelBookmark(ranks);
  if (wheel !== null) root.append(wheel);
  const ribbonButtons = new Map<Ribbon, HTMLButtonElement>();
  for (const r of RIBBONS) {
    const rank = r === "all" ? 0 : ranks[r];
    const b = bookmark(
      r,
      r === "all"
        ? iconElement("stat", "spellbook", { className: "sb-ribbon-icon" })
        : iconElement("school", r, {
            className: "sb-ribbon-icon",
            framed: false,
          }),
      r === "all" ? "All" : SCHOOL_NAMES[r],
    );
    b.dataset["ribbon"] = r;
    b.setAttribute("role", "tab");
    if (rank > 0) {
      const pips = el("span.sb-pips");
      for (let i = 0; i < Math.min(3, rank); i++)
        pips.append(el("span.sb-pip"));
      b.append(pips);
    }
    setTip(b, () =>
      r === "all"
        ? "Every school's spells"
        : tipCard(`${SCHOOL_NAMES[r]} spells`, [masteryText(r, rank)]),
    );
    b.setAttribute(
      "aria-label",
      r === "all"
        ? "All schools"
        : `${SCHOOL_NAMES[r]}${rank > 0 ? `, rank ${rank}` : ", no rank"}`,
    );
    b.addEventListener("click", () => {
      if (ribbon !== r) setRibbon(r);
    });
    ribbonButtons.set(r, b);
    ribbons.append(b);
  }

  const tabs = el("div.sb-tabs");
  tabs.setAttribute("role", "tablist");
  tabs.setAttribute("aria-label", "Combat or adventure spells");
  const tabButtons = new Map<BookContext, HTMLButtonElement>();
  const countOf = (t: BookContext): string => {
    const all = spreadCards(cards, t, "all");
    return options.tabCount?.(t, all) ?? String(all.length);
  };
  for (const t of CONTEXTS) {
    const b = bookmark(
      "tab",
      iconElement("stat", t === "combat" ? "attack" : "movement", {
        className: "sb-ribbon-icon",
      }),
      `${CONTEXT_NAMES[t]} ${countOf(t)}`,
    );
    b.classList.add("sb-tab");
    b.dataset["tab"] = t;
    b.setAttribute("role", "tab");
    b.addEventListener("click", () => setContext(t));
    setTip(b, () =>
      tipCard(`${CONTEXT_NAMES[t]} spells`, [
        t === "combat" ? "Cast in battle." : "Cast on the map.",
        countOf(t),
      ]),
    );
    tabButtons.set(t, b);
    tabs.append(b);
  }
  root.append(tabs, ribbons);
  host.replaceChildren(root);

  const show = (cell: HTMLElement, card: SpreadCard, tap = false): void => {
    if (shown === cell && !tap && tapped === null) return;
    shown?.classList.remove("sb-shown");
    cell.classList.add("sb-shown");
    shown = cell;
    tapped = tap ? card.key : null;
    options.onShow(card, slip, tap);
  };

  const cell = (card: SpreadCard): HTMLButtonElement => {
    const off = card.reason !== null;
    const gilded = mastered(ranks, card.school);
    const b = el("button.sb-cell");
    if (card.className) b.className += ` ${card.className}`;
    b.type = "button";
    b.dataset["spell"] = card.id;
    b.dataset["key"] = card.key;
    if (card.school !== null) b.dataset["school"] = card.school;
    b.dataset["mastered"] = String(gilded);
    for (const [k, v] of Object.entries(card.data ?? {})) b.dataset[k] = v;
    if (off) {
      b.classList.add("sb-off");
      if (card.away) b.classList.add("sb-away");
      b.setAttribute("aria-disabled", "true");
    }
    b.setAttribute(
      "aria-label",
      `${card.name}${card.note ? ` (${card.note})` : ""}, ${cardMeta(card)}` +
        (off ? `. ${card.reason}` : ""),
    );
    b.append(
      miniature(card.id, {
        icon: card.icon,
        school: card.school,
        gilded,
        tag: off && !card.away ? (card.short ?? null) : null,
      }),
      el(
        `span.sb-name${card.name.length > 15 ? ".sb-name-long" : ""}`,
        card.name,
      ),
      el("span.sb-meta", card.cost),
    );
    if (card.pin) setPinTip(b, card.pin);
    b.addEventListener("pointerenter", (e) => {
      if (held === null && !isTouch(e)) show(b, card);
    });
    b.addEventListener("focus", () => {
      if (held === null || held === b) show(b, card, tapped === card.key);
    });
    b.addEventListener("click", (e) => {
      held = null;
      // A finger never hovered: its first tap reads, the second casts.
      if (!off && isTouch(e) && e.detail !== 0 && tapped !== card.key)
        return show(b, card, true);
      if (off || shown !== b) show(b, card);
      if (!off && options.onPick(card) === true) held = b;
    });
    return b;
  };

  const fill = (): void => {
    const focused = document.activeElement;
    const hadCellFocus =
      focused instanceof HTMLElement &&
      focused.classList.contains("sb-cell") &&
      root.contains(focused);
    root.dataset["context"] = context;
    root.dataset["ribbon"] = ribbon;
    const list = spreadCards(cards, context, ribbon);
    const total = spreadCount(list.length, per);
    spread = Math.max(0, Math.min(total - 1, spread));
    const here = spreadAt(list, spread, per);
    shown = null;
    held = null;
    tapped = null;
    grids[0].replaceChildren(...here.slice(0, perPage).map(cell));
    grids[1].replaceChildren(...here.slice(perPage).map(cell));
    if (list.length === 0)
      grids[0].append(el("div.sb-empty", options.empty(context, ribbon)));
    // A page without a spell shows the drawing of the five schools.
    chart.hidden = here.length > perPage;
    title.textContent =
      ribbon === "all"
        ? `${CONTEXT_NAMES[context]} spells`
        : `${SCHOOL_NAMES[ribbon]}, ${context}`;
    note.textContent =
      ribbon === "all"
        ? list.length === 0
          ? ""
          : countOf(context)
        : ranks[ribbon] > 0
          ? `rank ${ranks[ribbon]}`
          : "no rank";
    folios[0].textContent = String(spread * 2 + 1);
    // The low book has one number for both pages.
    folios[1].textContent =
      shape === "low"
        ? `${spread + 1} of ${total}`
        : `${spread * 2 + 2} of ${total * 2}`;
    back.disabled = spread === 0;
    next.disabled = spread >= total - 1;
    back.hidden = total === 1;
    next.hidden = total === 1;
    for (const f of folios) f.hidden = total === 1;
    for (const [r, b] of ribbonButtons) {
      const on = r === ribbon;
      b.setAttribute("aria-selected", String(on));
      b.tabIndex = on ? 0 : -1;
      b.classList.toggle("sb-on", on);
      const n = spreadCards(cards, context, r).length;
      b.classList.toggle("sb-ribbon-empty", n === 0);
      b.dataset["count"] = String(n);
    }
    for (const [t, b] of tabButtons) {
      const on = t === context;
      b.setAttribute("aria-selected", String(on));
      b.classList.toggle("sb-on", on);
    }
    // Show the first castable spell, else the first; none on an empty page.
    const ready = here.findIndex((c) => c.reason === null);
    const at = ready >= 0 ? ready : 0;
    const pick = root.querySelectorAll<HTMLElement>(".sb-cell")[at];
    const c = here[at];
    if (pick && c) show(pick, c);
    else options.onShow(null, slip, false);
    // A turned page took the focused spell with it: focus the shown one.
    if (hadCellFocus) (pick ?? next).focus();
  };

  const setContext = (t: BookContext): void => {
    if (t === context) return;
    const forwards = CONTEXTS.indexOf(t) > CONTEXTS.indexOf(context);
    context = t;
    spread = 0;
    fill();
    turnLeaf(root, forwards);
  };
  const setRibbon = (r: Ribbon): void => {
    const forwards = RIBBONS.indexOf(r) > RIBBONS.indexOf(ribbon);
    ribbon = r;
    spread = 0;
    fill();
    turnLeaf(root, forwards);
  };
  const turn = (delta: number): void => {
    const n = spreadCards(cards, context, ribbon).length;
    const to = Math.max(0, Math.min(spreadCount(n, per) - 1, spread + delta));
    if (to === spread) return;
    spread = to;
    fill();
    turnLeaf(root, delta > 0);
  };
  back.addEventListener("click", () => turn(-1));
  next.addEventListener("click", () => turn(1));

  // Keyboard (focus inside the book): arrows move between spells, between
  // ribbons and between the tabs; Page Up and Page Down turn the pages.
  root.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target as HTMLElement;
    let done = true;
    if (
      (e.key === "Enter" || e.key === " ") &&
      target instanceof HTMLButtonElement
    ) {
      // The focused button's own activation; the screen's keys stay out.
      e.stopPropagation();
      return;
    }
    if (e.key === "PageDown") turn(1);
    else if (e.key === "PageUp") turn(-1);
    else if (target.dataset["ribbon"]) {
      const i = RIBBONS.indexOf(target.dataset["ribbon"] as Ribbon);
      const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
      if (d === 0) done = false;
      else {
        const r = RIBBONS[(i + d + RIBBONS.length) % RIBBONS.length] ?? "all";
        setRibbon(r);
        ribbonButtons.get(r)?.focus();
      }
    } else if (target.dataset["tab"]) {
      if (/^Arrow(Left|Right|Up|Down)$/.test(e.key)) {
        const t = context === "combat" ? "adventure" : "combat";
        setContext(t);
        tabButtons.get(t)?.focus();
      } else done = false;
    } else if (target.classList.contains("sb-cell")) {
      const cells = [...root.querySelectorAll<HTMLElement>(".sb-cell")];
      const to = arrowTarget(cells.indexOf(target), e.key, perPage);
      if (to === null) done = false;
      else if (to === "next") turn(1);
      else if (to === "back") turn(-1);
      else cells[to]?.focus();
    } else done = false;
    if (done) {
      e.preventDefault();
      e.stopPropagation();
    }
  });

  fill();
  return {
    root,
    state: () => ({ context, ribbon, spread }),
    setContext,
    setRibbon,
    turn,
  };
}

/**
 * Where an arrow key goes from cell `i`: the two pages are one field of six
 * columns; past its sides the page turns. -1: nowhere; null: not an arrow.
 */
export function arrowTarget(
  i: number,
  key: string,
  perPage: number,
): number | "next" | "back" | null {
  const page = i >= perPage ? 1 : 0;
  const j = i - page * perPage;
  const col = page * PAGE_COLS + (j % PAGE_COLS);
  const row = Math.floor(j / PAGE_COLS);
  const rows = perPage / PAGE_COLS;
  const at = (c: number, r: number): number =>
    r < 0 || r >= rows
      ? -1
      : (c >= PAGE_COLS ? perPage : 0) + r * PAGE_COLS + (c % PAGE_COLS);
  switch (key) {
    case "ArrowRight":
      return col < 2 * PAGE_COLS - 1 ? at(col + 1, row) : "next";
    case "ArrowLeft":
      return col > 0 ? at(col - 1, row) : "back";
    case "ArrowDown":
      return at(col, row + 1);
    case "ArrowUp":
      return at(col, row - 1);
    default:
      return null;
  }
}

/** The bookmark that opens the magic wheel, or null without one. */
export function wheelBookmark(ranks: SchoolRanks): HTMLButtonElement | null {
  if (schoolsOfMagic === null) return null;
  const open = schoolsOfMagic;
  const b = bookmark("wheel", wheelSign(), "Schools of magic");
  b.classList.add("sb-ribbon-wheel");
  b.addEventListener("click", () => open(ranks));
  setTip(b, () => {
    const card = tipCard("Schools of magic", [
      "The wheel: which schools are allied and which opposed, and where each faction's Magic Guild leans.",
    ]);
    // One card, no keyword boxes beside it (as the wheel's own cards).
    card.setAttribute("data-kw-skip", "");
    return card;
  });
  return b;
}
