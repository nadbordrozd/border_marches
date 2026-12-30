/**
 * The painted open book (bead border_marches-bzc.322.3,
 * docs/art/classes/ui.md): the object the map's spellbook, the battle's and
 * the Magic Guild's have in common. Two pages in a purple cover with gold
 * corners, silk bookmarks, and under them one strip of paper: the only place
 * where a spell is read, so that nothing else ever moves or covers a page.
 *
 * `full` lies on a lectern of the faction, a stage of a painted screen;
 * `low` is the same book opened flat at the foot of the battlefield. What
 * stands on the pages is the callers': spellbook-spread.ts (both
 * spellbooks) and town-guild.ts.
 */
import type { School } from "../core/battle/index.ts";
import {
  BOOK_RIBBONS,
  BOOK_SLIP,
  lecternLedge,
  OPEN_BOOK,
} from "../assets/painted-ui.ts";
import { SCHOOL_COLOURS } from "./battle/magic.ts";
import { el } from "./dom.ts";
import { iconElement } from "./icons.ts";
import { reducedMotion } from "./motion.ts";
import { painted, type StageSize } from "./painted-scene.ts";
import "./spellbook.css";

export type BookShape = "full" | "low";

/** The stage each shape is laid out on, in picture pixels. */
export const BOOK_STAGE: Readonly<Record<BookShape, StageSize>> = {
  full: { w: 996, h: 744 },
  low: { w: 996, h: 358 },
};

export interface PaintedBook {
  readonly root: HTMLElement;
  /** What stands on each page (absolutely placed by spellbook.css). */
  readonly pages: readonly [HTMLElement, HTMLElement];
  /** The strip of paper: {@link readOut} fills it. */
  readonly slip: HTMLElement;
}

/** The book without a word in it. `faction` names the lectern of a full one. */
export function paintedBook(shape: BookShape, faction?: string): PaintedBook {
  const pages = [
    el("div.sb-page.sb-page-left"),
    el("div.sb-page.sb-page-right"),
  ] as const;
  const slip = el("div.sb-slip-text");
  slip.setAttribute("aria-live", "polite");
  const root = el(
    "div.sb-book",
    shape === "full"
      ? painted(lecternLedge(faction ?? "humans"), "sb-ledge")
      : null,
    painted(OPEN_BOOK[shape], "sb-open"),
    ...pages,
    el("div.sb-slip", painted(BOOK_SLIP), slip),
  );
  root.dataset["shape"] = shape;
  return { root, pages, slip };
}

export type RibbonLook = keyof typeof BOOK_RIBBONS;

/** A silk bookmark: a button with its sign on it. */
export function bookmark(
  look: RibbonLook,
  sign: Node,
  label: string,
): HTMLButtonElement {
  const b = el(
    "button.sb-ribbon",
    painted(BOOK_RIBBONS[look], "sb-silk"),
    sign,
    el("span.sb-ribbon-name", label),
  );
  b.type = "button";
  for (const icon of b.querySelectorAll(".gm-icon"))
    icon.removeAttribute("title");
  return b;
}

/** The schools in their order on the wheel. */
const SCHOOLS_ROUND: readonly School[] = [
  "bloom",
  "accord",
  "clock",
  "hush",
  "storm",
];

/** The magic wheel's sign: the five school colours round a dark hub. */
export function wheelSign(): HTMLElement {
  const mark = el("span.sb-wheel-mark");
  const arc = 360 / SCHOOLS_ROUND.length;
  mark.style.background = `conic-gradient(from ${-arc / 2}deg, ${SCHOOLS_ROUND.map(
    (s, i) => `${SCHOOL_COLOURS[s]} ${i * arc}deg ${(i + 1) * arc}deg`,
  ).join(", ")})`;
  return mark;
}

export interface MiniatureOptions {
  readonly icon?: "spell" | "artifact";
  /** Null: an item act, of no school. */
  readonly school: School | null;
  /** The hero has rank in the school: its line is gold. */
  readonly gilded?: boolean;
  /** A few words on a tag over the picture's foot. */
  readonly tag?: string | null;
}

/**
 * A spell as the book shows it: its picture at its own size, painted on the
 * page inside a thin line of its school's colour.
 */
export function miniature(id: string, o: MiniatureOptions): HTMLElement {
  const icon = iconElement(o.icon ?? "spell", id, {
    scale: 2,
    className: "sb-icon",
    framed: false,
  });
  icon.removeAttribute("title");
  const m = el("span.sb-medal", icon);
  if (o.school !== null)
    m.style.setProperty("--school", SCHOOL_COLOURS[o.school]);
  if (o.gilded === true) m.classList.add("sb-gilded");
  if (o.tag) m.append(el("span.sb-why", o.tag));
  return m;
}

/** The hero's mana as a crystal and its figures. */
export function manaLeft(
  mana: number,
  max?: number,
  note?: string,
): HTMLElement {
  const crystal = iconElement("stat", "mana", { framed: false });
  crystal.removeAttribute("title");
  return el(
    "span.sb-mana",
    crystal,
    el("b", String(mana)),
    max === undefined ? null : ` / ${max}`,
    note === undefined ? null : el("span.sb-mana-note", note),
  );
}

/**
 * The book's name stands on its first page in one line: a long one is
 * written smaller. Call it once the window is on the page.
 */
export function fitTitle(stage: Element | null): void {
  const title = stage?.querySelector<HTMLElement>(".gm-modal-title");
  if (!title) return;
  for (let px = 20; title.scrollWidth > title.clientWidth && px > 13; px--)
    title.style.fontSize = `${px - 1}px`;
}

export interface Reading {
  readonly name: string;
  /** "Level 2 · Bloom · 7 mana". */
  readonly meta: string;
  /** Under the name: the target, or why not. */
  readonly side?: ReadonlyArray<Node | null>;
  /** The sentence, the details, what a click does. */
  readonly text: ReadonlyArray<Node | null>;
  /** Marks the strip (data-spell). */
  readonly spell?: string;
}

/** Writes a spell on the strip of paper. */
export function readOut(slip: HTMLElement, r: Reading): void {
  slip.replaceChildren(
    el(
      "div.sb-read-head",
      el("div.sb-read-name", r.name),
      el("div.sb-read-meta", r.meta),
      ...(r.side ?? []),
    ),
    el("div.sb-read-text", ...r.text),
  );
  if (r.spell !== undefined) slip.dataset["spell"] = r.spell;
}

/** How long a page takes to turn. */
const TURN_MS = 260;

/**
 * A page turns: a blank leaf swings over the spine, forwards (1) or back
 * (-1), over pages that already show what is new. Nothing waits for it, and
 * under reduced motion it does not happen.
 */
export function turnLeaf(root: HTMLElement, forwards: boolean): void {
  if (reducedMotion() || typeof root.animate !== "function") return;
  root.querySelector(".sb-leaf")?.remove();
  const leaf = el(`div.sb-leaf${forwards ? "" : ".sb-leaf-back"}`);
  root.append(leaf);
  const [from, to] = forwards ? [0, -180] : [0, 180];
  leaf
    .animate(
      [
        { transform: `perspective(1600px) rotateY(${from}deg)` },
        { transform: `perspective(1600px) rotateY(${to}deg)` },
      ],
      { duration: TURN_MS, easing: "ease-in-out" },
    )
    .finished.then(
      () => leaf.remove(),
      () => leaf.remove(),
    );
}
