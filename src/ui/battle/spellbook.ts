/**
 * The battle spellbook and the cast strip (DOM only; the rules are in
 * magic.ts and the input rules in cast-flow.ts). The book is the painted one
 * (painted-book.ts, bead bzc.322.3), opened low at the foot of the field,
 * which draws back so that both armies stay in view above it: a picture, a
 * name and a cost for each spell, the castable ones first and the faded ones
 * with the reason on a tag; and the strip of paper with the pointed spell at
 * this cast's Power, its target, why it cannot be cast, and for a spell with
 * no target what the click will do. Scrolls, item acts and a creature
 * caster's own pages stand among the spells of their school.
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
import { SCENE_CLOSE } from "../../assets/painted-ui.ts";
import { readOut } from "../painted-book.ts";
import { painted } from "../painted-scene.ts";
import { spellCard, spellLines, spellMeta } from "../spell-card.ts";
import type { SpellView } from "../spell-card.ts";
import { slipButton, slipIcon } from "./actionbar.ts";
import { pinTipAt, setTip, tipCard } from "../tooltip.ts";
import { SCHOOL_COLOURS, SCHOOL_NAMES, castSteps, isOwnLoss } from "./magic.ts";
import type { BookEntry } from "./magic.ts";
import type { SwitchKind } from "./switches.ts";
import { spellOwner } from "../spell-owner.ts";
import { cardMeta, NO_RANKS, renderSpread } from "../spellbook-spread.ts";
import { isTouch, words } from "../touch.ts";
import type { SchoolRanks, SpreadCard } from "../spellbook-spread.ts";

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
  /** The hero's mana, and whether a cast is left this round. */
  readonly status: Node | string;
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
 * A spell with no target strikes a dozen stacks: the strip says in a breath
 * whom it kills and who comes back; what every one of them gets is in the
 * spell's own sentence. Lines about no stack (the ground burns, a fallen
 * stack returns) stay as they are. `lines`: CastPreview.summary.
 */
export function shortForecast(lines: readonly string[]): string {
  const kills: string[] = [];
  const back: string[] = [];
  const other: string[] = [];
  for (const line of lines) {
    const at = line.indexOf(": ");
    const who = line.slice(0, at);
    const killed = /(\d+) killed/.exec(line)?.[1];
    const risen = /(\d+) back/.exec(line)?.[1];
    if (killed) kills.push(`${who} ${killed}`);
    else if (risen) back.push(`${who} ${risen}`);
    else if (at < 0 || !/^: [+−-]/.test(line.slice(at))) other.push(line);
  }
  return [
    ...(kills.length > 0 ? [`Kills: ${kills.join(", ")}`] : []),
    ...(back.length > 0 ? [`Back: ${back.join(", ")}`] : []),
    ...other,
  ].join(". ");
}

/** What it costs your own stacks, those of one fate together. */
function lossLine(lines: readonly string[]): string {
  const names = new Map<string, string[]>();
  for (const line of lines) {
    const at = line.indexOf(": ");
    const who = names.get(line.slice(at)) ?? [];
    who.push(who.length === 0 ? line.slice(0, at) : line.slice(5, at));
    names.set(line.slice(at), who);
  }
  return [...names].map(([fate, who]) => who.join(", ") + fate).join("; ");
}

/**
 * A page on the strip of paper: its target or why it is greyed, and for a
 * ready spell with no target what the click does (`forecast`).
 */
function readPage(
  slip: HTMLElement,
  t: BookTile,
  forecast: readonly string[] | null,
  armed: readonly string[],
  tapped: boolean,
): void {
  const e = t.entry;
  const item = e.source === "item";
  const kind = spellTargetKind(e.id);
  const more: HTMLElement[] = [];
  if (!e.reason) {
    // What the lit Fuel or Echo does to this spell (bead bzc.313).
    for (const line of armed) more.push(el("div", "bm-cast-effect", line));
    // What it costs your own stacks first, in red (The Big Red Button).
    const own = (forecast ?? []).filter(isOwnLoss);
    const rest = (forecast ?? []).filter((s) => !isOwnLoss(s));
    if (tapped || forecast !== null) {
      const go = el(
        "div",
        "bm-book-go",
        tapped
          ? forecast === null
            ? "Tap again, then its target."
            : "Tap again to cast. "
          : isTouch()
            ? "Tap twice to cast. "
            : "Click to cast. ",
      );
      if (own.length > 0)
        go.append(el("span", "bm-book-loss", `${lossLine(own)}. `));
      if (rest.length > 0)
        go.append(el("span", "bm-book-forecast", shortForecast(rest)));
      more.push(go);
    }
  }
  readOut(slip, {
    name: nameOf(e),
    meta: item ? ITEM_USE : spellMeta(entryView(e)),
    side: [
      e.reason
        ? el("div", "sb-read-why", e.reason)
        : kind
          ? targetLine(kind, "sb-read-target", "")
          : null,
    ],
    text: [
      ...(item
        ? [rulesText(e.text, { tag: "div", className: "sb-read-line" })]
        : spellLines(
            entryView(e),
            { text: "sb-read-line", more: "sb-read-more" },
            true,
          )),
      ...more,
    ],
    spell: e.id,
  });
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
 * map. Keys map back to the tiles for the strip of paper.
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
  /** On the right page's head (the Echo and Fuel switches). */
  readonly head?: readonly Node[];
}

/**
 * Fills `box` with the book. Clicking a bright page picks it (bead bzc.234:
 * a page with no target casts on that click); a finger's first tap only
 * reads it. `refresh` writes the strip again (a switch changed what the
 * spell does).
 */
export function renderBook(
  box: HTMLElement,
  view: BookView,
  onPick: (e: BookEntry) => void,
  onClose: () => void,
  options: BookOptions = {},
): { refresh(): void } {
  const close = el("button", "gm-btn ps-close bm-book-close");
  close.type = "button";
  close.setAttribute("aria-label", "Close (Esc)");
  close.append(painted(SCENE_CLOSE));
  close.addEventListener("click", onClose);
  const head = el("span", "bm-book-headbox");
  head.append(...(options.head ?? []));
  const { cards, tiles } = battleCards(view);
  let again: (() => void) | null = null;
  const host = el("div", "bm-book-spread");
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", view.title);
  box.replaceChildren(host, close);
  renderSpread(host, {
    shape: "low",
    status: view.status,
    cards,
    ranks: view.ranks ?? NO_RANKS,
    context: "combat",
    headExtra: head,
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
    onShow: (card, slip, tapped) => {
      const t = card === null ? undefined : tiles.get(card.key);
      again = null;
      if (card === null) slip.replaceChildren();
      else if (t === undefined)
        readOut(slip, {
          name: card.name,
          meta: cardMeta(card),
          text: [el("div", "sb-read-line", card.reason ?? "")],
          spell: card.id,
        });
      else {
        again = () =>
          readPage(
            slip,
            t,
            t.entry.status === "ready"
              ? (options.forecast?.(t.entry) ?? null)
              : null,
            options.armed?.(t.entry) ?? [],
            tapped,
          );
        again();
      }
    },
    onPick: (card) => {
      const t = tiles.get(card.key);
      if (t?.entry.status === "ready") onPick(t.entry);
      return undefined;
    },
  });
  return { refresh: () => again?.() };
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
 * Fills `box`, the parchment on the rail, with the cast being aimed (bead
 * bzc.234): the spell and its cost; below, what it does, or the chips of a
 * choice, what the pointed chip does, why a click was refused, what an armed
 * switch does; at the right Echo and Fuel, Back and Cancel.
 */
export function renderCastStrip(
  box: HTMLElement,
  m: CastStripModel,
  h: CastStripHandlers,
): void {
  box.replaceChildren();
  const item = m.entry.source === "item";
  box.dataset["spell"] = m.entry.id;
  const icon = slipIcon(
    { icon: item ? "artifact" : "spell", id: m.entry.id },
    m.entry.name,
    m.entry.text,
  );
  const head = el("div", "bm-slip-head");
  head.append(
    el("span", "bm-cast-name", m.entry.name),
    el(
      "span",
      "bm-strip-cost",
      m.entry.source === "creature" ? "the stack's action" : costText(m.entry),
    ),
  );
  setTip(head, () => tipCard(m.entry.name, [m.entry.text]));
  const more = el("div", "bm-slip-more");
  if (m.options) {
    if (m.options.length === 0)
      more.append(el("span", "bm-slip-note", "Nothing there to choose."));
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
  const notes: HTMLElement[] = [];
  if (m.forecast !== null && m.forecast.length > 0)
    notes.push(el("span", "bm-cast-sum", m.forecast.join("; ")));
  if (m.notice) notes.push(el("span", "bm-cast-refused", m.notice));
  for (const s of [m.echo, m.fuel])
    if (s?.on && s.off === null && s.effect)
      notes.push(el("span", "bm-cast-effect", s.effect));
  // The status line says what to click; here is what the spell does.
  if (notes.length === 0 && m.options === null)
    notes.push(
      rulesText(m.entry.text, {
        tag: "span",
        className: "bm-slip-rule",
        hover: true,
      }),
    );
  more.append(...notes);
  box.classList.toggle("bm-many", (m.options?.length ?? 0) > 3);
  const buttons = el("div", "bm-slip-buttons");
  const pair = el("span", "bm-slip-switches");
  if (m.echo) pair.append(switchButton("echo", m.echo, h.onEcho));
  if (m.fuel) pair.append(switchButton("fuel", m.fuel, h.onFuel));
  if (pair.childElementCount > 0) buttons.append(pair);
  if (m.canBack) buttons.append(slipButton("back", h.onBack));
  const cancel = slipButton("cancel", h.onCancel);
  cancel.classList.add("bm-strip-cancel");
  buttons.append(cancel);
  box.append(icon, head, more, buttons);
}
