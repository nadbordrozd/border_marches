/**
 * The one tooltip of the game screens (bead bzc.25): a single floating
 * panel, quick to appear, kept inside the viewport, in the game's frame
 * style. One rule everywhere (bead bzc.321.33): pointing at a thing shows one
 * card, its own, beside it; its coloured words are explained only when asked,
 * one at a time. Every hover text goes through it:
 *
 *   - `setTip(node, content)` gives an element rich content (a string, a
 *     node, or a function called on each hover, so the text is never stale);
 *   - a plain `title` attribute anywhere under the installed root is taken
 *     over on first hover (moved to `data-tip`), so old code and other
 *     beads' buttons get the same tooltip without changes;
 *   - `showTipAt(x, y, content)` / `hideTip()` drive it by hand (the
 *     adventure map canvas, battle hexes).
 *
 * Keyboard focus shows an element's tip below it; Escape or a click hides
 * it. `tipCard` builds the standard layout: a title, optional icon and
 * subtitle, then lines.
 *
 * Right-click keeps a card (UI2-18, bead bzc.68): right-clicking anything
 * with a tip pins its card in a second panel that takes the pointer, so its
 * coloured words can be pointed at (or clicked, or reached with Tab). The
 * word's box opens beside the card and stays until another word is asked
 * for, so the words in the box can be pointed at too. The card stays until
 * Escape or a click elsewhere; that closing click does nothing else (it
 * never plans a path or presses a button behind the card). While a card is
 * pinned, hovers outside it show nothing. `setPinTip` gives an element a
 * card for right-click only (a spellbook page, whose name is already
 * written under it); `pinTipAt` pins by hand (the adventure map). The
 * browser's own menu never opens on game screens (text fields keep it).
 *
 * Touch (bead bzc.223): a finger shows no hover card; a long press sends
 * the right-click's contextmenu (touch.ts), so it pins the same card, a tap
 * on a coloured word explains it, and a tap elsewhere closes the card.
 *
 * No card opens under a mouse at rest when a window opens or changes, nor
 * for the button a new window puts the focus on.
 */
import { el } from "./dom.ts";
import { keywordTip, lookUpSign, markKeywords } from "./keywords.ts";
import {
  MARGIN,
  MouseRest,
  placeBeside,
  placeCard,
  placeTip,
  type Box,
} from "./tip-rules.ts";
import { fromLongPress, installTouch, isTouch } from "./touch.ts";
import "./theme.css";

export type TipBody = string | Node;
export type TipContent = TipBody | (() => TipBody | null);

/** Delay before a tip shows; while one was just visible, tips show at once. */
export const TIP_DELAY_MS = 120;
const SKIM_MS = 400;
/** A word must be pointed at this long: the mouse crosses others on its way. */
const WORD_MS = 150;
/** The focus moved by a key this recently: its card shows. */
const KEY_MS = 250;
/** Air between a card and what it stands beside (setTipBeside). */
const GAP = 14;

const tips = new WeakMap<Element, TipContent>();
/** Cards shown on right-click only (no hover). */
const pins = new WeakMap<Element, TipContent>();
let panel: HTMLDivElement | null = null;
/** The pinned card's panel (UI2-18). */
let pinPanel: HTMLDivElement | null = null;
/** What the pinned card belongs to: it closes when that leaves the page. */
let pinAnchor: Element | null = null;
/** Until then, the rest of the click that closed a pinned card is eaten. */
let swallowUntil = 0;
/** How long after the closing press its release and click are eaten. */
const SWALLOW_MS = 1500;
let current: Element | null = null;
/** What a press or Escape hid the card of: it stays hidden until left. */
let dismissed: Element | null = null;
/** The visible card has no place of its own: it follows the pointer. */
let follows = false;
/** The word of the pinned card whose box is open, as `id:size`. */
let word: string | null = null;
/** The word the mouse is on, its box about to open. */
let waiting: HTMLElement | null = null;
let navigatedAt = -Infinity;
const mouse = new MouseRest();
let showTimer = 0;
let lastHidden = 0;
let installed = false;
let manual = false;

/** Gives `node` a tooltip (replacing any `title`); returns the node. */
export function setTip<T extends Element>(node: T, content: TipContent): T {
  tips.set(node, content);
  node.removeAttribute("title");
  if (typeof content === "string") {
    node.setAttribute("data-tip", content);
    if (!node.hasAttribute("aria-label") && node.textContent?.trim() === "")
      node.setAttribute("aria-label", content.split("\n")[0] ?? content);
  } else node.setAttribute("data-tip", "");
  return node;
}

/**
 * Makes `node` inspectable (bead bzc.108): hover and keyboard focus show its
 * card, as any tip; a click, a tap or Enter pins the card (as a right-click
 * does) so it can be read on a touch screen too, and a second click closes
 * it. The click goes no further (a choice row or a level-up card holding
 * the node is not picked). `node` is focusable and marked `data-inspect`.
 */
export function setInspect<T extends HTMLElement>(
  node: T,
  content: TipContent,
  what = "",
): T {
  setTip(node, content);
  node.dataset["inspect"] = what;
  if (!(node.tabIndex >= 0)) node.tabIndex = 0;
  const pin = (e: Event): void => {
    e.preventDefault();
    e.stopPropagation();
    const r = node.getBoundingClientRect();
    pinTipAt(r.left + Math.min(24, r.width / 2), r.bottom - 6, content, node);
  };
  node.addEventListener("click", pin);
  // A button clicks itself on Enter; any other node is given the key.
  if (node.tagName !== "BUTTON")
    node.addEventListener("keydown", (e) => {
      const key = (e as KeyboardEvent).key;
      if (key === "Enter" || key === " ") pin(e);
    });
  return node;
}

export interface TipCardOptions {
  icon?: Node | null;
  subtitle?: string | null;
  /** Extra classes on the card, e.g. "gm-tip-warn". */
  className?: string;
}

/** The standard tooltip layout: title, optional icon and subtitle, lines. */
export function tipCard(
  title: string,
  lines: ReadonlyArray<string | Node | null | undefined | false>,
  options: TipCardOptions = {},
): HTMLElement {
  const head = el(
    "div.gm-tip-head",
    options.icon ?? null,
    el(
      "div.gm-tip-headtext",
      el("div.gm-tip-title", title),
      options.subtitle ? el("div.gm-tip-sub", options.subtitle) : null,
    ),
  );
  const card = el("div.gm-tip-card", head);
  if (options.className) card.classList.add(...options.className.split(" "));
  for (const line of lines) {
    if (line === null || line === undefined || line === false) continue;
    card.append(typeof line === "string" ? el("div.gm-tip-line", line) : line);
  }
  return card;
}

/**
 * A taken-over `title`: one line stays plain text; several lines become a
 * card with the first line as its title.
 */
export function titleCard(text: string): TipBody {
  const lines = text.split("\n").filter((l) => l.trim() !== "");
  if (lines.length < 2) return text;
  const [head = "", ...rest] = lines;
  return tipCard(head, rest);
}

function ensurePanel(): HTMLDivElement {
  if (panel !== null && panel.isConnected) return panel;
  panel = el("div.gm-tip");
  panel.setAttribute("role", "tooltip");
  panel.id = "gm-tip";
  document.body.append(panel);
  return panel;
}

function resolve(content: TipContent): TipBody | null {
  const body = typeof content === "function" ? content() : content;
  if (body === null) return null;
  if (typeof body === "string" && body.trim() === "") return null;
  return body;
}

/**
 * Gives `node` a card shown on right-click only (the hover shows nothing
 * new); returns the node. A tip set with `setTip` is pinned as it is.
 */
export function setPinTip<T extends Element>(node: T, content: TipContent): T {
  pins.set(node, content);
  node.setAttribute("data-pin-tip", "");
  return node;
}

function fill(
  body: TipBody,
  p: HTMLDivElement = ensurePanel(),
  sign = true,
): HTMLDivElement {
  const pinned = p === pinPanel;
  let node: Node;
  let framed = false;
  if (typeof body === "string") node = el("div.gm-tip-text", body);
  else {
    node = body;
    if (node instanceof Element) {
      // A word's own box brings its frame.
      framed = node.classList.contains("gm-kw-col");
      // The sign of an earlier showing (a card that is kept, a copy of it).
      for (const old of node.querySelectorAll(".gm-tip-look")) old.remove();
      if (markKeywords(node) && sign)
        (framed ? (node.lastElementChild ?? node) : node).append(
          lookUpSign(pinned),
        );
    }
  }
  p.classList.toggle("gm-tip-kw", framed);
  p.replaceChildren(node);
  p.classList.add("gm-tip-on");
  if (pinned) wakeWords(p);
  return p;
}

/** Every coloured word in `p` may be pointed at, tapped or clicked. */
function wakeWords(p: HTMLElement): void {
  for (const kw of p.querySelectorAll<HTMLElement>(".gm-kw[data-kw]"))
    kw.dataset["kwTip"] = "";
}

/** What a node's card stands to the left of, or under. */
const besides = new WeakMap<Element, Element>();

/**
 * `node`'s card opens to the left of `anchor`, at its top, instead of at the
 * pointer, so it covers neither the node nor its neighbours (the war table's
 * players and factions); with no room on the left it opens under `anchor`,
 * and with none there either as usual.
 */
export function setTipBeside<T extends Element>(node: T, anchor: Element): T {
  besides.set(node, anchor);
  return node;
}

/** The part of `node` under (x, y): a word may run over two lines. */
function boxOf(node: Element, x: number, y: number): Box {
  for (const r of node.getClientRects())
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return r;
  return node.getBoundingClientRect();
}

/** Whether `node` stands in a row of things (a stack of an army, a word). */
function inRow(node: Element): boolean {
  let at: Element | null = node;
  for (let n = 0; n < 3 && at !== null; n++, at = at.parentElement) {
    if (at.classList.contains("gm-kw")) return true;
    const beside = at.nextElementSibling ?? at.previousElementSibling;
    if (beside === null) continue;
    const a = at.getBoundingClientRect();
    const b = beside.getBoundingClientRect();
    return (
      Math.abs(a.top - b.top) < 8 &&
      (b.left >= a.right - 1 || b.right <= a.left + 1)
    );
  }
  return false;
}

/**
 * Puts a card beside its thing: `box`, else `node`; at the pointer when it
 * has neither or there is no room beside it. Returns whether the card is at
 * the pointer.
 */
function position(
  p: HTMLElement,
  x: number,
  y: number,
  node: Element | null = null,
  box: Box | null = null,
): boolean {
  const r = p.getBoundingClientRect();
  const { innerWidth: vw, innerHeight: vh } = window;
  const put = (left: number, top: number): void => {
    p.style.left = `${Math.round(left)}px`;
    p.style.top = `${Math.round(top)}px`;
  };
  const anchor = node === null ? undefined : besides.get(node);
  if (anchor !== undefined) {
    const at = anchor.getBoundingClientRect();
    const left = at.left - GAP - r.width;
    if (left >= MARGIN) {
      const lowest = vh - MARGIN - r.height;
      put(left, Math.max(MARGIN, Math.min(at.top, lowest)));
      return false;
    }
    const under = at.bottom + MARGIN;
    if (under + r.height <= vh - MARGIN) {
      const right = vw - MARGIN - r.width;
      put(Math.max(MARGIN, Math.min(x - r.width / 2, right)), under);
      return false;
    }
  }
  const thing = box ?? (node === null ? null : boxOf(node, x, y));
  // A word of a card that is no tip (a stack's, in battle): beside that card.
  const card = node?.closest("[data-tip-card]")?.getBoundingClientRect();
  if (card !== undefined && thing !== null) {
    const { left, right } = card;
    const at = { left, right, top: thing.top, bottom: thing.bottom };
    const spot = placeBeside(at, r.width, r.height, vw, vh);
    put(spot.left, spot.top);
    return false;
  }
  const beside =
    thing === null || thing.right <= thing.left
      ? null
      : placeCard(thing, r.width, r.height, vw, vh, {
          row: box === null && node !== null && inRow(node),
          x,
        });
  const spot = beside ?? placeTip(x, y, r.width, r.height, vw, vh);
  put(spot.left, spot.top);
  return beside === null;
}

/**
 * Shows `content` until hideTip (map canvas, a town's picture): beside `box`,
 * the thing it is about, else at page point (x, y).
 */
export function showTipAt(
  x: number,
  y: number,
  content: TipContent,
  box: Box | null = null,
): void {
  window.clearTimeout(showTimer);
  // A pinned card has the stage: no hover card beside it.
  if (tipPinned()) return;
  const body = resolve(content);
  if (body === null) {
    hideTip();
    return;
  }
  manual = true;
  current = null;
  follows = position(fill(body), x, y, null, box);
}

/**
 * Whether something changed under a mouse that lies still: a canvas that
 * shows its own cards opens none until the hand moves it.
 */
export function mouseRests(): boolean {
  return mouse.resting();
}

/** Moves a visible tip that has no place of its own with the pointer. */
export function moveTip(x: number, y: number): void {
  if (follows && panel?.classList.contains("gm-tip-on") === true)
    follows = position(panel, x, y, current);
}

export function hideTip(): void {
  window.clearTimeout(showTimer);
  if (panel?.classList.contains("gm-tip-on") === true) lastHidden = Date.now();
  panel?.classList.remove("gm-tip-on", "gm-tip-word");
  current = null;
  manual = false;
  word = null;
}

/**
 * Shows `node`'s card again after a click changed what it says (every press
 * hides it): at the mouse, or under the node after a key press (no point).
 */
export function retip(node: Element, x?: number, y?: number): void {
  const r = node.getBoundingClientRect();
  showFor(
    node,
    x ?? r.left + Math.min(24, r.width / 2),
    y ?? r.bottom - 6,
    true,
  );
}

/** Whether a tip is showing (tests, the browser check). */
export function tipVisible(): boolean {
  return panel?.classList.contains("gm-tip-on") === true;
}

// ------------------------------------------------------- pinned card

/**
 * What a press does while a card is pinned: inside the card, nothing; a
 * left press elsewhere closes it and is eaten (with its release and click);
 * any other press (the right button) closes it and goes on, so a
 * right-click on something else pins that instead.
 */
export function pinPress(
  pinned: boolean,
  insideCard: boolean,
  button: number,
): "none" | "close" | "close-eat" {
  if (!pinned || insideCard) return "none";
  return button === 0 ? "close-eat" : "close";
}

/** Whether a card is pinned. */
export function tipPinned(): boolean {
  return pinPanel?.classList.contains("gm-tip-on") === true;
}

function ensurePinPanel(): HTMLDivElement {
  if (pinPanel !== null && pinPanel.isConnected) return pinPanel;
  pinPanel = el("div.gm-tip.gm-tip-pin");
  pinPanel.id = "gm-tip-pin";
  pinPanel.setAttribute("role", "dialog");
  pinPanel.setAttribute("aria-label", "Details (Escape closes)");
  document.body.append(pinPanel);
  return pinPanel;
}

/**
 * Pins `content` beside `box`, else beside `anchor`, else at page point
 * (x, y), until Escape or a click elsewhere; `anchor` is what it belongs to
 * (it closes when that leaves the page). Returns whether a card was pinned
 * (false when the content is empty).
 */
export function pinTipAt(
  x: number,
  y: number,
  content: TipContent,
  anchor: Element | null = null,
  box: Box | null = null,
): boolean {
  hideTip();
  // A static node may be showing in the hover panel too: pin a copy.
  const raw = resolve(content);
  const body = raw instanceof Node ? raw.cloneNode(true) : raw;
  if (body === null) {
    unpinTip();
    return false;
  }
  position(fill(body, ensurePinPanel()), x, y, anchor, box);
  pinAnchor = anchor;
  return true;
}

/**
 * Closes the pinned card; with `anchor`, only a card that belongs to it
 * (the map drops its own card when its input turns off).
 */
export function unpinTip(anchor?: Element): void {
  if (anchor !== undefined && pinAnchor !== anchor) return;
  if (pinPanel?.classList.contains("gm-tip-on") === true) {
    pinPanel.classList.remove("gm-tip-on");
    pinPanel.replaceChildren();
    hideTip();
  }
  pinAnchor = null;
}

/** Closes the hover tip and the pinned card (a screen opens or closes). */
export function closeTips(): void {
  hideTip();
  unpinTip();
}

/** In the pinned card, or in the box of its word. */
function inPin(target: EventTarget | null): boolean {
  if (!(target instanceof Node)) return false;
  if (pinPanel?.contains(target) === true) return true;
  return word !== null && panel?.contains(target) === true;
}

// ------------------------------------------------- the words of a card

const wordAt = (target: EventTarget | null): HTMLElement | null =>
  target instanceof Element
    ? target.closest<HTMLElement>(".gm-kw[data-kw-tip]")
    : null;

/** Opens the box of `span`, a word of the pinned card or of a word's box. */
function showWord(span: HTMLElement): void {
  window.clearTimeout(showTimer);
  if (pinPanel === null || !tipPinned() || !span.isConnected) return;
  const key = `${span.dataset["kw"] ?? ""}:${span.dataset["kwEffect"] ?? ""}`;
  if (key === word) return;
  for (const lit of pinPanel.querySelectorAll(".gm-kw-lit"))
    lit.classList.remove("gm-kw-lit");
  span.classList.add("gm-kw-lit");
  const p = fill(keywordTip(span), ensurePanel(), false);
  wakeWords(p);
  p.classList.add("gm-tip-word");
  const r = p.getBoundingClientRect();
  const { left, top } = placeBeside(
    pinPanel.getBoundingClientRect(),
    r.width,
    r.height,
    window.innerWidth,
    window.innerHeight,
  );
  p.style.left = `${left}px`;
  p.style.top = `${top}px`;
  current = null;
  manual = true;
  follows = false;
  word = key;
}

/** The mouse is over `target` in the pinned card: a word opens its box. */
function pointWord(target: EventTarget | null, moved: boolean): void {
  const span = wordAt(target);
  if (span === waiting) return;
  window.clearTimeout(showTimer);
  waiting = moved ? span : null;
  if (span === null || !moved) return;
  showTimer = window.setTimeout(() => showWord(span), WORD_MS);
}
/** Tab goes from word to word of the pinned card. */
function nextWord(back: boolean): boolean {
  const all = [
    ...(pinPanel?.querySelectorAll<HTMLElement>(".gm-kw[data-kw-tip]") ?? []),
  ];
  if (all.length === 0) return false;
  const at = all.findIndex((w) => w.classList.contains("gm-kw-lit"));
  const step = back ? -1 : 1;
  const next = all[at < 0 ? 0 : (at + step + all.length) % all.length];
  if (next !== undefined) showWord(next);
  return true;
}

/**
 * A click on a word of the pinned card, or a finger's tap on a word written
 * on a screen (the mouse points at those): its box. A word on a button is
 * part of the button.
 */
function onWordClick(e: MouseEvent): void {
  const span = wordAt(e.target);
  if (span === null) return;
  const mine = inPin(span);
  if (
    !mine &&
    (!isTouch(e) ||
      span.closest("button, a, label, [role=button], [role=radio]") !== null)
  )
    return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (mine) showWord(span);
  else pinTipAt(e.clientX, e.clientY, () => keywordTip(span), span);
}

/** Text fields keep the browser's menu (paste, spelling). */
function editable(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

/**
 * The element whose card a right-click on `target` pins: the innermost one
 * with a tip or a right-click card.
 */
function pinTarget(target: EventTarget | null): Element | null {
  const tipped = tipTarget(target);
  const pinned =
    target instanceof Element ? target.closest("[data-pin-tip]") : null;
  if (pinned === null || !pins.has(pinned)) return tipped;
  if (tipped === null || tipped.contains(pinned)) return pinned;
  return tipped;
}

/**
 * Right-clicking `node` calls `act` instead of pinning its card (the
 * setup's crests: the previous faction). A long press still pins the card.
 */
export function setRightClick<T extends HTMLElement>(
  node: T,
  act: (e: MouseEvent) => void,
): T {
  node.dataset["ownMenu"] = "";
  node.addEventListener("contextmenu", (e) => {
    if (!fromLongPress(e)) act(e);
  });
  return node;
}

/** Right-click (or the menu key) on the page: pin the card under it. */
function onContextMenu(e: MouseEvent): void {
  if (editable(e.target)) return;
  e.preventDefault();
  if (
    e.target instanceof Element &&
    e.target.closest("[data-own-menu]") !== null &&
    !fromLongPress(e)
  )
    return;
  if (inPin(e.target)) return;
  const node = pinTarget(e.target);
  // Nothing with a card: the canvases (map, battle) handle their own.
  if (node === null) return;
  const content = pins.get(node) ?? tips.get(node);
  if (content === undefined) return;
  let { clientX: x, clientY: y } = e;
  // The menu key: no pointer, so under the element.
  if (x === 0 && y === 0) {
    const r = node.getBoundingClientRect();
    x = r.left + Math.min(24, r.width / 2);
    y = r.bottom - 6;
  }
  pinTipAt(x, y, content, node);
}

function onPress(e: PointerEvent): void {
  swallowUntil = 0;
  if (tipPinned() && inPin(e.target)) return;
  dismissed = tipTarget(e.target);
  hideTip();
  const what = pinPress(tipPinned(), inPin(e.target), e.button);
  if (what === "none") return;
  unpinTip();
  if (what === "close-eat") {
    swallowUntil = Date.now() + SWALLOW_MS;
    e.preventDefault();
    e.stopImmediatePropagation();
  }
}

/** The release and click of the press that closed a pinned card. */
function eatRest(e: Event): void {
  if (swallowUntil === 0) return;
  if (Date.now() > swallowUntil) {
    swallowUntil = 0;
    return;
  }
  // A keyboard "click" (Enter on a button) is not the closing click.
  if (e.type === "click" && e instanceof MouseEvent && e.detail === 0) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (e.type === "click") swallowUntil = 0;
}

// ------------------------------------------------------------ targets

/** The element under `target` that has a tip, taking over `title`s. */
function tipTarget(target: EventTarget | null): Element | null {
  if (!(target instanceof Element)) return null;
  let node = target.closest("[data-tip], [title], [data-kw-tip]");
  if (node === null) return null;
  // A content icon inside something with a richer card (a spell page)
  // shows that card, not just its own name.
  if (node.classList.contains("gm-icon")) {
    const outer = node.parentElement?.closest("[data-tip]") ?? null;
    if (outer !== null && tips.has(outer)) node = outer;
  }
  // A hoverable keyword in rules text: its glossary box.
  if (node instanceof HTMLElement && node.dataset["kwTip"] !== undefined) {
    const span = node;
    if (span.dataset["kw"] !== undefined && !tips.has(span)) {
      tips.set(span, () => keywordTip(span));
      node.setAttribute("data-tip", "");
    }
    return node;
  }
  const title = node.getAttribute("title");
  if (title !== null) {
    node.removeAttribute("title");
    if (title.trim() !== "" && !tips.has(node)) {
      if (!node.hasAttribute("aria-label") && node.textContent?.trim() === "")
        node.setAttribute("aria-label", title.split("\n")[0] ?? title);
      setTip(node, () => titleCard(title));
    }
  }
  return tips.has(node) ? node : null;
}

function contentOf(node: Element): TipContent | null {
  return tips.get(node) ?? null;
}

function showFor(node: Element, x: number, y: number, now: boolean): void {
  window.clearTimeout(showTimer);
  const content = contentOf(node);
  if (content === null) return;
  current = node;
  const go = (): void => {
    if (current !== node || !node.isConnected) return;
    const body = resolve(content);
    if (body === null) return;
    manual = false;
    follows = position(fill(body), x, y, node);
  };
  if (now || Date.now() - lastHidden < SKIM_MS || tipVisible()) go();
  else showTimer = window.setTimeout(go, TIP_DELAY_MS);
}

/**
 * Installs the delegated listeners once (idempotent). The game app and the
 * battle debug view call it at start.
 */
export function installTooltips(): void {
  if (installed || typeof document === "undefined") return;
  installed = true;
  // Touch first: its long press and eaten releases come before the tips'.
  installTouch();
  // A finger has no hover: its cards open on a long press (touch.ts sends
  // the right-click's contextmenu), never in passing on a tap.
  const onPoint = (e: PointerEvent): void => {
    if (e.pointerType === "touch") return;
    const moved = mouse.event(e.clientX, e.clientY, e.timeStamp);
    // While a card is pinned, only the words in it open anything.
    if (tipPinned()) {
      pointWord(inPin(e.target) ? e.target : null, moved);
      return;
    }
    const node = tipTarget(e.target);
    if (node !== dismissed) dismissed = null;
    if (node !== null && node === current) {
      if (!manual) moveTip(e.clientX, e.clientY);
    } else if (node === null || !moved || node === dismissed) {
      if (!manual && current !== null) hideTip();
    } else showFor(node, e.clientX, e.clientY, false);
  };
  // On the window, ahead of every screen's own listeners.
  for (const type of ["pointerover", "pointermove"] as const)
    window.addEventListener(type, onPoint, { capture: true, passive: true });
  document.addEventListener(
    "pointerout",
    (e) => {
      if (manual || current === null) return;
      const to = e.relatedTarget;
      if (to instanceof Node && current.contains(to)) return;
      if (to instanceof Element && tipTarget(to) === current) return;
      hideTip();
    },
    true,
  );
  window.addEventListener("pointerdown", onPress, true);
  for (const type of ["pointerup", "mousedown", "mouseup", "click", "dblclick"])
    window.addEventListener(type, eatRest, true);
  window.addEventListener("click", onWordClick, true);
  window.addEventListener("contextmenu", onContextMenu, true);
  document.addEventListener(
    "focusin",
    (e) => {
      if (!(e.target instanceof HTMLElement)) return;
      if (!e.target.matches(":focus-visible")) return;
      // A window that opens puts the focus somewhere: nobody asked yet.
      if (performance.now() - navigatedAt > KEY_MS) return;
      const node = tipTarget(e.target);
      if (node === null) return;
      const r = node.getBoundingClientRect();
      showFor(node, r.left + Math.min(24, r.width / 2), r.bottom - 6, true);
    },
    true,
  );
  document.addEventListener("focusout", () => {
    if (!manual) hideTip();
  });
  window.addEventListener(
    "keydown",
    (e) => {
      if (/^(?:Tab|Arrow|Home|End|Page)/.test(e.key))
        navigatedAt = performance.now();
      if (e.key === "Tab" && tipPinned() && nextWord(e.shiftKey)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      if (e.key !== "Escape") return;
      // Escape closes the pinned card and nothing else (not the screen).
      if (tipPinned()) {
        e.preventDefault();
        e.stopImmediatePropagation();
        unpinTip();
        return;
      }
      dismissed = current;
      hideTip();
    },
    true,
  );
  // A screen that closes under the pointer takes its tip with it.
  const sweep = new MutationObserver(() => {
    if (current !== null && !current.isConnected) hideTip();
    if (pinAnchor !== null && !pinAnchor.isConnected) unpinTip();
  });
  sweep.observe(document.body, { childList: true, subtree: true });
}
