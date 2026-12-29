/**
 * The battle spellbook and the cast strip (DOM only; the rules are in
 * magic.ts and the input rules in cast-flow.ts). The book docks beside the
 * field (bead bzc.63, UI2-13) and is an open book since bzc.99
 * (spellbook-spread.ts): school ribbons, Combat and Adventure tabs, each
 * page on a medallion in its school's frame (gilded with rank) with its
 * name, cost and effect in a line, the castable ones first and the dimmed
 * ones saying why; then a detail strip with the pointed page's effect at
 * this cast's Power, its target, the reason it cannot be cast, and for a
 * spell with no target what the click will do. Scrolls, item acts and a
 * creature caster's own pages are tagged on their medallions.
 *
 * Then the cast strip (bead bzc.234) over the sky above the field: the
 * spell, what to click, the chips of a choice the field cannot show, the
 * Echo and Fuel switches, Back and Cancel. There is no Cast button: the
 * click on the target casts.
 */

import type { School } from "../../core/battle/index.ts";
import { iconElement } from "../icons.ts";
import { targetLine } from "../target-icon.ts";
import { spellTargetKind } from "./spell-targets.ts";
import { rulesText } from "../keywords.ts";
import { spellCard, spellLines, spellMeta } from "../spell-card.ts";
import type { SpellView } from "../spell-card.ts";
import { pinTipAt, setTip, tipCard } from "../tooltip.ts";
import { SCHOOL_COLOURS, SCHOOL_NAMES, castSteps, isOwnLoss } from "./magic.ts";
import type { BookEntry } from "./magic.ts";
import type { SwitchKind } from "./switches.ts";
import { spellOwner } from "../spell-owner.ts";
import { cardMeta, renderSpread } from "../spellbook-spread.ts";
import { isTouch, words } from "../touch.ts";
import type { SchoolRanks, SpreadCard } from "../spellbook-spread.ts";

/** No rank in any school: every frame plain. */
const NO_RANKS: SchoolRanks = {
  bloom: 0,
  accord: 0,
  clock: 0,
  hush: 0,
  storm: 0,
};

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  text = "",
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.textContent = words(text);
  return e;
}

export interface BookView {
  readonly title: string;
  /** "Mana 34 / 40 · cast this round: ready" and similar. */
  readonly status: string;
  readonly pages: readonly BookEntry[];
  readonly scrolls: readonly BookEntry[];
  /** Item acts of the hero's worn artifacts (once per battle each). */
  readonly items?: readonly BookEntry[];
  /** The active stack's own pages (creature caster), with its name. */
  readonly creature: {
    readonly name: string;
    readonly pages: readonly BookEntry[];
  } | null;
  /** The hero's school ranks: a rank gilds the school's frames (bzc.99). */
  readonly ranks?: SchoolRanks;
  /** The hero's adventure pages and scrolls, shown on the Adventure tab. */
  readonly adventure?: readonly AdventurePageRef[];
}

/** The groups of the book, in order: the five schools, then the rest. */
const SCHOOLS = ["bloom", "accord", "clock", "hush", "storm"] as const;

export interface BookGroup {
  /** "bloom" ... "storm", "scroll", "item" or "creature". */
  readonly key: string;
  /** The chip's words. */
  readonly label: string;
  /** The chip and tile border colour. */
  readonly colour: string;
  readonly entries: readonly BookEntry[];
}

/**
 * The book's groups (bead bzc.63): the schools with pages, then scrolls,
 * item acts and the active creature's own pages; empty ones are left out.
 */
export function bookGroups(view: BookView): BookGroup[] {
  const groups: BookGroup[] = SCHOOLS.map((school) => ({
    key: school,
    label: SCHOOL_NAMES[school],
    colour: SCHOOL_COLOURS[school],
    entries: view.pages.filter((p) => p.school === school),
  }));
  groups.push(
    {
      key: "scroll",
      label: "Scrolls",
      colour: "#c8b490",
      entries: view.scrolls,
    },
    {
      key: "item",
      label: "Items",
      colour: "#c9a227",
      entries: view.items ?? [],
    },
  );
  if (view.creature)
    groups.push({
      key: "creature",
      label: view.creature.name,
      colour: "#9fd0c0",
      entries: view.creature.pages,
    });
  return groups.filter((g) => g.entries.length > 0);
}

export interface BookTile {
  readonly entry: BookEntry;
  readonly group: BookGroup;
}

/**
 * The pages shown under a chip (`"all"` or a group key): the ones that can
 * be cast now first, then the greyed ones, each in book order.
 */
export function bookOrder(
  groups: readonly BookGroup[],
  filter: string,
): BookTile[] {
  const shown = groups
    .filter((g) => filter === "all" || g.key === filter)
    .flatMap((group) => group.entries.map((entry) => ({ entry, group })));
  return [
    ...shown.filter((x) => x.entry.status === "ready"),
    ...shown.filter((x) => x.entry.status !== "ready"),
  ];
}

function costText(e: BookEntry): string {
  if (e.source === "item") return "item act";
  if (e.source === "page" || e.mana > 0) return `${e.mana} mana`;
  return e.source === "scroll" ? "scroll" : "page";
}

/** The words under a page's icon: its cost, or why it is greyed. */
export function pageCaption(e: BookEntry): string {
  switch (e.status) {
    case "ready":
      return e.source === "scroll" && e.count > 1
        ? `scroll ×${e.count}`
        : costText(e);
    case "spent":
      return "spent";
    case "mana":
      return "no mana";
    case "cast":
      return "cast this round";
    case "wait":
      return "not now";
    case "target":
      return /no effect/i.test(e.reason ?? "") ? "no effect" : "no target";
  }
}

const ITEM_USE = "Once per battle, before a friendly stack acts";

/** A page as the shared spell card shows it (bead bzc.313). */
function entryView(e: BookEntry): SpellView {
  return {
    ...e,
    cost:
      e.source === "creature"
        ? "the stack's action"
        : e.source === "scroll" && e.mana === 0
          ? "scroll, no mana"
          : costText(e),
  };
}

const nameOf = (e: BookEntry): string =>
  e.name + (e.count > 1 ? ` ×${e.count}` : "");

/**
 * A page's card, pinned by right-click (UI2-18): the spell card every
 * screen shows, with its target and why it cannot be cast.
 */
export function pageCard(e: BookEntry): HTMLElement {
  const kind = spellTargetKind(e.id);
  const extra = [
    kind ? targetLine(kind, "bm-spell-target") : null,
    e.reason ? el("div", "gm-tip-line gm-tip-bad", e.reason) : null,
  ];
  if (e.source !== "item") return spellCard(entryView(e), extra, nameOf(e));
  return tipCard(nameOf(e), [e.text, ...extra], {
    icon: iconElement("artifact", e.id),
    subtitle: ITEM_USE,
  });
}

/**
 * A page's effect in one line: the first sentence of its text (the whole
 * text when it is one sentence), for the book's cards.
 */
export function effectLine(text: string): string {
  const t = text.trim().replace(/\s+/g, " ");
  const m = /^.+?[.!?](?=\s+[A-Z(]|$)/.exec(t);
  return m ? m[0] : t;
}

/**
 * The detail strip: the whole page, its target, why it is greyed, and for
 * a ready spell with no target what the click does (`forecast`).
 */
function pageDetail(
  box: HTMLElement,
  t: BookTile,
  forecast: readonly string[] | null,
  armed: readonly string[],
  tapped = false,
): void {
  const e = t.entry;
  const item = e.source === "item";
  box.replaceChildren();
  box.style.setProperty("--school", t.group.colour);
  box.dataset["spell"] = e.id;
  const head = el("div", "bm-spell-head");
  head.append(
    iconElement(item ? "artifact" : "spell", e.id, {
      className: "bm-spell-icon",
    }),
    el("span", "bm-spell-name", nameOf(e)),
    el("span", "bm-spell-meta", item ? ITEM_USE : spellMeta(entryView(e))),
  );
  box.append(
    head,
    ...(item
      ? [rulesText(e.text, { tag: "div", className: "bm-spell-text" })]
      : spellLines(
          entryView(e),
          { text: "bm-spell-text", more: "bm-spell-more" },
          true,
        )),
  );
  const kind = spellTargetKind(e.id);
  if (kind) box.append(targetLine(kind, "bm-spell-target"));
  // What the lit Fuel or Echo does to this spell (bead bzc.313).
  if (!e.reason)
    for (const line of armed) box.append(el("div", "bm-cast-effect", line));
  if (e.reason) box.append(el("div", "bm-spell-why", e.reason));
  else if (forecast !== null) {
    const go = el(
      "div",
      "bm-book-go",
      tapped
        ? "No aiming: tap it again to cast. "
        : "No aiming: the click casts it. ",
    );
    // What it costs your own stacks first, in red (The Big Red Button).
    const own = forecast.filter(isOwnLoss);
    const rest = forecast.filter((s) => !isOwnLoss(s));
    if (own.length > 0)
      go.append(el("span", "bm-book-loss", `${own.join("; ")}. `));
    if (rest.length > 0)
      go.append(el("span", "bm-book-forecast", rest.join("; ")));
    box.append(go);
  }
}

/** An adventure page the hero knows, listed (dimmed) on the Adventure tab. */
export interface AdventurePageRef {
  readonly id: string;
  readonly name: string;
  readonly school: School;
  readonly tier: number;
  readonly mana: number;
  readonly scroll: boolean;
}

/** Why an adventure page is dimmed in the battle book. */
export const ON_THE_MAP =
  "An adventure spell: cast it on the adventure map (M), not in battle.";

/**
 * The book's spells (bead bzc.99): the combat pages castable first, each
 * with its group (school, scroll, item act or the creature's own page),
 * then the hero's adventure pages, dimmed lightly: they are cast on the
 * map. Keys map back to the tiles for the detail strip.
 */
export function battleCards(view: BookView): {
  cards: SpreadCard[];
  tiles: Map<string, BookTile>;
} {
  const tiles = new Map<string, BookTile>();
  const cards: SpreadCard[] = bookOrder(bookGroups(view), "all").map((t, i) => {
    const e = t.entry;
    const item = e.source === "item";
    const key = `combat:${t.group.key}:${e.id}:${i}`;
    tiles.set(key, t);
    const ready = e.status === "ready";
    return {
      key,
      id: e.id,
      icon: item ? "artifact" : "spell",
      name: e.name,
      school: item ? null : e.school,
      context: "combat",
      tier: item ? null : e.tier,
      cost: ready ? pageCaption(e) : costText(e),
      line: effectLine(e.text),
      // Bead bzc.234: a page with no target casts on its click.
      data: { aim: item || castSteps(e.id).length > 0 ? "field" : "none" },
      note:
        t.group.key === "scroll"
          ? "scroll"
          : t.group.key === "creature"
            ? t.group.label
            : item
              ? "item"
              : spellOwner(e.id),
      reason: ready ? null : (e.reason ?? pageCaption(e)),
      short: ready ? null : pageCaption(e),
      className: `bm-spell bm-st-${e.status}${item ? " bm-item" : ""}`,
      pin: () => pageCard(e),
    };
  });
  for (const p of view.adventure ?? [])
    cards.push({
      key: `adventure:${p.id}${p.scroll ? ":scroll" : ""}`,
      id: p.id,
      icon: "spell",
      name: p.name,
      school: p.school,
      context: "adventure",
      tier: p.tier,
      cost: p.scroll ? "scroll" : `${p.mana} mana`,
      note: p.scroll ? "scroll" : null,
      reason: ON_THE_MAP,
      short: "on the map",
      away: true,
    });
  return { cards, tiles };
}

export interface BookOptions {
  /**
   * What casting a ready page with no target would do (the rehearsed
   * summary), or null for a page that is aimed (bead bzc.234).
   */
  readonly forecast?: (e: BookEntry) => readonly string[] | null;
  /** What the lit Echo and Fuel will do to a ready page. */
  readonly armed?: (e: BookEntry) => readonly string[];
  /** Controls beside Close in the head (the Echo and Fuel switches). */
  readonly head?: readonly Node[];
}

/**
 * Fills `box` with the book (bead bzc.99): the open book with its school
 * ribbons and Combat / Adventure tabs, and the detail strip of the pointed
 * page (the first castable one until the pointer moves). Clicking a bright
 * page picks it (bead bzc.234: a page with no target casts on that click).
 * `refresh` redraws the detail strip (a switch changed its forecast).
 */
export function renderBook(
  box: HTMLElement,
  view: BookView,
  onPick: (e: BookEntry) => void,
  onClose: () => void,
  options: BookOptions = {},
): { refresh(): void } {
  const close = el("button", "bm-btn bm-book-close", "Close (Esc)");
  close.type = "button";
  close.addEventListener("click", onClose);
  const headBox = el("span", "bm-book-headbox");
  headBox.append(...(options.head ?? []), close);
  let shownTile: BookTile | null = null;
  /** The costly page a finger has tapped once (bead bzc.309). */
  let tapped: string | null = null;
  const forecastOf = (t: BookTile): readonly string[] | null =>
    t.entry.status === "ready" ? (options.forecast?.(t.entry) ?? null) : null;
  const armedOf = (t: BookTile): readonly string[] =>
    options.armed?.(t.entry) ?? [];
  const { cards, tiles } = battleCards(view);
  const host = el("div", "bm-book-spread");
  const detail = el("div", "bm-book-detail");
  box.replaceChildren(host, detail);
  renderSpread(host, {
    title: view.title,
    status: view.status,
    cards: cards.map((c) => ({
      ...c,
      loss: () => {
        const t = tiles.get(c.key);
        const own = t ? (forecastOf(t) ?? []).filter(isOwnLoss) : [];
        return own.length > 0 ? own.join("; ") : null;
      },
    })),
    ranks: view.ranks ?? NO_RANKS,
    context: "combat",
    mode: "hover",
    headExtra: headBox,
    tabCount: (t, list) =>
      t === "combat" && list.length > 0
        ? `${list.filter((c) => c.reason === null).length} of ${list.length} ready`
        : String(list.length),
    empty: (t, ribbon) =>
      t === "adventure"
        ? "No adventure spells in the book."
        : ribbon === "all"
          ? "No pages, no scrolls."
          : `No ${SCHOOL_NAMES[ribbon]} pages or scrolls.`,
    onShow: (card) => {
      const t = card === null ? undefined : tiles.get(card.key);
      shownTile = t ?? null;
      tapped = null;
      if (t) {
        detail.hidden = false;
        pageDetail(detail, t, forecastOf(t), armedOf(t));
      } else if (card !== null) {
        detail.hidden = false;
        const head = el("div", "bm-spell-head");
        head.append(
          iconElement("spell", card.id, { className: "bm-spell-icon" }),
          el("span", "bm-spell-name", card.name),
          el("span", "bm-spell-meta", cardMeta(card)),
        );
        detail.replaceChildren(
          head,
          el("div", "bm-spell-why", card.reason ?? ""),
        );
        detail.style.setProperty(
          "--school",
          card.school ? SCHOOL_COLOURS[card.school] : "#c9a227",
        );
      } else detail.hidden = true;
    },
    onPick: (card) => {
      const t = tiles.get(card.key);
      if (!t || t.entry.status !== "ready") return undefined;
      // A finger never hovered: a page that costs its own side (The Big Red
      // Button) shows what first, and casts on the second tap.
      const forecast = forecastOf(t) ?? [];
      if (isTouch() && tapped !== card.key && forecast.some(isOwnLoss)) {
        tapped = card.key;
        pageDetail(detail, t, forecast, armedOf(t), true);
        return undefined;
      }
      onPick(t.entry);
      return undefined;
    },
  });
  return {
    refresh: () => {
      if (shownTile !== null)
        pageDetail(
          detail,
          shownTile,
          forecastOf(shownTile),
          armedOf(shownTile),
          tapped !== null,
        );
    },
  };
}

/** A chip of the strip: a condition, +2 or -2, or both. */
export interface StripOption {
  readonly label: string;
  /** Why it is greyed ("No effect: ..."), or null. */
  readonly why: string | null;
}

/** The Echo or Fuel switch of the strip, or null when the cast has none. */
export interface StripSwitch {
  readonly on: boolean;
  /** What it does, in one sentence (its card). */
  readonly rule: string;
  /** Why it can do nothing for this cast, or null: greyed with it. */
  readonly off: string | null;
  /** What it does for the target under the pointer, when known. */
  readonly effect: string | null;
}

export interface CastStripModel {
  readonly entry: BookEntry;
  /** What to click now: "Click an enemy stack". */
  readonly prompt: string;
  /** Why the last click was refused, or null. */
  readonly notice: string | null;
  /** The chips of a choice the field cannot show, or null. */
  readonly options: readonly StripOption[] | null;
  /** The chip pointed at or tapped once (by finger), or null. */
  readonly optionOn: number | null;
  /** What the pointed chip would do (its rehearsal summary), or null. */
  readonly forecast: readonly string[] | null;
  readonly echo: StripSwitch | null;
  readonly fuel: StripSwitch | null;
  /** A target is already chosen (Back steps back to it). */
  readonly canBack: boolean;
}

export interface CastStripHandlers {
  /** A chip clicked, or tapped (`touch`). */
  onOption(i: number, touch: boolean): void;
  /** The mouse points at a chip (null: left it); a finger never hovers. */
  onOptionHover(i: number | null): void;
  onEcho(): void;
  onFuel(): void;
  onBack(): void;
  onCancel(): void;
}

/**
 * The Echo or Fuel button, of the strip and of the book's head: its card is
 * its one sentence. Greyed, the card is the reason, and a press shows it
 * (a finger has no hover; a disabled button would show nothing).
 */
export function switchButton(
  kind: SwitchKind,
  s: Pick<StripSwitch, "on" | "rule" | "off">,
  press: () => void,
): HTMLButtonElement {
  const b = el(
    "button",
    "bm-toggle bm-cast-switch",
    kind === "echo" ? "Echo (E)" : "Fuel (F)",
  );
  b.type = "button";
  b.dataset["switch"] = kind;
  const { off } = s;
  b.classList.toggle("bm-on", s.on && off === null);
  b.classList.toggle("bm-off", off !== null);
  if (off !== null) b.setAttribute("aria-disabled", "true");
  setTip(b, off ?? s.rule);
  b.addEventListener("click", () => {
    if (off === null) return press();
    const r = b.getBoundingClientRect();
    pinTipAt(r.left + 24, r.bottom - 6, off, b);
  });
  return b;
}

/**
 * Fills `box` with the cast strip (bead bzc.234): one line with the spell,
 * its cost, what to click, the Echo and Fuel switches, Back and Cancel;
 * a second line only when needed: the chips of a choice, what the pointed
 * chip does, why a click was refused, what an armed switch does.
 */
export function renderCastStrip(
  box: HTMLElement,
  m: CastStripModel,
  h: CastStripHandlers,
): void {
  box.replaceChildren();
  const item = m.entry.source === "item";
  box.style.setProperty(
    "--school",
    item ? "#c9a227" : SCHOOL_COLOURS[m.entry.school],
  );
  box.dataset["spell"] = m.entry.id;
  const head = el("div", "bm-strip-head");
  head.append(
    iconElement(item ? "artifact" : "spell", m.entry.id, {
      className: "bm-spell-icon",
    }),
    el("span", "bm-cast-name", m.entry.name),
    el(
      "span",
      "bm-strip-cost",
      m.entry.source === "creature" ? "the stack's action" : costText(m.entry),
    ),
    el("span", "bm-cast-prompt", m.prompt),
  );
  const buttons = el("span", "bm-strip-buttons");
  if (m.echo) buttons.append(switchButton("echo", m.echo, h.onEcho));
  if (m.fuel) buttons.append(switchButton("fuel", m.fuel, h.onFuel));
  if (m.canBack) {
    const back = el("button", "bm-btn", "Back ⌫");
    back.type = "button";
    back.addEventListener("click", h.onBack);
    buttons.append(back);
  }
  const cancel = el("button", "bm-btn bm-strip-cancel", "Cancel Esc");
  cancel.type = "button";
  cancel.addEventListener("click", h.onCancel);
  buttons.append(cancel);
  head.append(buttons);
  box.append(head);
  const more = el("div", "bm-cast-toggles bm-strip-more");
  if (m.options) {
    if (m.options.length === 0)
      more.append(el("span", "bm-dim", "Nothing there to choose."));
    m.options.forEach((o, i) => {
      const b = el("button", "bm-toggle", o.label);
      b.type = "button";
      b.dataset["option"] = String(i);
      b.disabled = o.why !== null;
      if (o.why !== null) b.title = o.why;
      b.classList.toggle("bm-on", m.optionOn === i);
      b.addEventListener("click", (e) => h.onOption(i, isTouch(e)));
      b.addEventListener("pointerenter", (e) => {
        if (e.pointerType !== "touch") h.onOptionHover(i);
      });
      b.addEventListener("pointerleave", (e) => {
        if (e.pointerType !== "touch") h.onOptionHover(null);
      });
      more.append(b);
    });
  }
  if (m.forecast !== null && m.forecast.length > 0)
    more.append(el("span", "bm-cast-sum", m.forecast.join("; ")));
  if (m.notice) more.append(el("span", "bm-cast-refused", m.notice));
  for (const s of [m.echo, m.fuel])
    if (s?.on && s.off === null && s.effect)
      more.append(el("span", "bm-cast-effect", s.effect));
  if (more.childElementCount > 0) box.append(more);
}
