/**
 * Touch support on every game screen (bead border_marches-bzc.223), the DOM
 * side of touch-input.ts. Installed once, ahead of the tooltip's listeners
 * (installTooltips calls it first), so it sees every press before a screen
 * does. The mouse passes through untouched: desktop input is unchanged.
 *
 * - A finger held still for LONG_PRESS_MS sends the pressed element a
 *   `contextmenu` event at the press point, exactly what a right-click
 *   sends, so every right-click card (a tooltip pinned by tooltip.ts, the
 *   map cell's card, a battle stack's info) opens on a long press too. The
 *   release and click that follow are eaten: a long press never presses a
 *   button or moves a hero. The browser's own long-press menu (Android) is
 *   suppressed.
 * - Two quick taps on one place send a `dblclick`, so what a double-click
 *   does on the desktop (open a town building, equip an item, pick a
 *   spell) works on every touch browser alike.
 * - A touch-first device shows no keyboard badges and names no keys until a
 *   real key is pressed (bead bzc.286): `keysShown()` is that switch.
 *   viewport.css hides the badges (.gm-kbd, .bm-act-key) and whatever is
 *   marked `bm-keys-only` while <html> lacks the class `bm-keyboard`, and
 *   `words(text)` rewrites every text; the element builders call it, so no
 *   screen has to.
 * - `isTouch(event)` tells a screen whether an event came from a finger,
 *   for the tap-to-preview, tap-again-to-confirm rules (TapConfirm).
 */
import {
  DoubleTap,
  LongPress,
  LONG_PRESS_MS,
  realKeyPress,
  touchWords,
  withoutKeys,
} from "./touch-input.ts";

/** Live: a tablet that gets a trackpad stops matching. */
const touchFirst =
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(hover: none) and (pointer: coarse)")
    : null;

let installed = false;
/**
 * The pointer type of the latest press ("mouse", "pen", "touch"). Before
 * any press, a touch-first device counts as touch, so the first status
 * line already says "tap" there.
 */
let lastType = touchFirst?.matches === true ? "touch" : "mouse";
/** A real key was pressed since the page loaded. */
let keyboard = false;
let lastDownAt = 0;
/** The element the long press started on. */
let pressTarget: Element | null = null;
let pressTimer = 0;
/** After a long press fired: eat its release and click. */
let eating = false;
const press = new LongPress();
const taps = new DoubleTap();
/** Events this module sent for a long press. */
const longPressEvents = new WeakSet<Event>();

/** The pointer type of the latest press. */
export function lastPointerType(): string {
  return lastType;
}

/**
 * Whether `e` came from a finger: its own pointer type when it has one
 * (pointer events, and clicks in most browsers), else the latest press's.
 */
export function isTouch(e?: Event | null): boolean {
  const type =
    e !== null && e !== undefined && "pointerType" in e
      ? (e as PointerEvent).pointerType
      : "";
  if (typeof type === "string" && type !== "") return type === "touch";
  return lastType === "touch";
}

/** Whether `e` is the `contextmenu` a long press sent. */
export function fromLongPress(e: Event): boolean {
  return longPressEvents.has(e);
}

/**
 * A touch-first device (a tablet or phone): no hover, a coarse pointer.
 * A laptop with a touch screen is not one (its mouse hovers).
 */
export function touchDevice(): boolean {
  return touchFirst?.matches === true;
}

/**
 * Whether the game shows its keys: always on a desktop, on a touch-first
 * device once a real key was pressed.
 */
export function keysShown(): boolean {
  return keyboard || !touchDevice();
}

/**
 * `text` for the input in use: "tap" for "click" by finger, and no keys
 * while none are shown. The element builders (dom.ts, dialog.ts and the
 * battle's) pass every text through here.
 */
export function words(text: string): string {
  const shown = keysShown() ? text : withoutKeys(text);
  return isTouch() ? touchWords(shown) : shown;
}

/** Any touch screen at all (the help panels list the touch controls). */
export function touchCapable(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(any-pointer: coarse)").matches
  );
}

function editable(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

/** A field that opens the on-screen keyboard (a slider does not). */
function typesText(target: EventTarget | null): boolean {
  if (target instanceof HTMLInputElement)
    return !/^(?:range|checkbox|radio|button|submit|reset|color|file)$/.test(
      target.type,
    );
  return editable(target) && !(target instanceof HTMLSelectElement);
}

/** The first real key brings the badges and the key lists back. */
function onKeyDown(e: KeyboardEvent): void {
  if (keyboard || !e.isTrusted) return;
  if (!realKeyPress(e.key, typesText(e.target))) return;
  keyboard = true;
  document.documentElement.classList.add("bm-keyboard");
}

/** A timer this late (ms) says that the page was busy. */
const LATE_MS = 30;
/** What waited behind a busy page is heard within this time (ms). */
const CATCH_UP_MS = 120;

/**
 * The time of a hold is over. If the page was busy, the finger may have
 * lifted or moved meanwhile, and those events wait behind this timer: they
 * get a moment to come in, and end the press if there are any.
 */
function onPressTime(dueAt: number): void {
  const now = performance.now();
  pressTimer = window.setTimeout(
    () => {
      pressTimer = 0;
      fire(performance.now());
    },
    now - dueAt > LATE_MS ? CATCH_UP_MS : 0,
  );
}

/** Opens the card of the press if it was held long enough by `now`. */
function fire(now: number): void {
  const at = press.origin();
  const target = pressTarget;
  if (at === null || target === null || !target.isConnected) return;
  if (!press.due(now)) return;
  // A canvas holding the finger (a map drag) lets go of it: the press is
  // a look, not a pan.
  for (const id of capturedBy(target)) target.releasePointerCapture(id);
  const menu = new MouseEvent("contextmenu", {
    bubbles: true,
    cancelable: true,
    composed: true,
    clientX: at.x,
    clientY: at.y,
    button: 2,
    buttons: 0,
  });
  longPressEvents.add(menu);
  eating = true;
  target.dispatchEvent(menu);
}

/** The pointer ids `target` holds captured (at most the press's own). */
let pressPointer = -1;
function capturedBy(target: Element): number[] {
  return pressPointer >= 0 && target.hasPointerCapture(pressPointer)
    ? [pressPointer]
    : [];
}

function onDown(e: PointerEvent): void {
  lastType = e.pointerType || "mouse";
  lastDownAt = performance.now();
  // A new press: whatever a long press left to eat is over.
  eating = false;
  if (e.pointerType !== "touch") {
    press.cancel();
    return;
  }
  if (!e.isPrimary) {
    // A second finger: a pinch, not a hold.
    press.cancel();
    window.clearTimeout(pressTimer);
    return;
  }
  if (editable(e.target)) return;
  pressTarget = e.target instanceof Element ? e.target : null;
  pressPointer = e.pointerId;
  press.down(e.pointerId, e.clientX, e.clientY, e.timeStamp);
  window.clearTimeout(pressTimer);
  const dueAt = e.timeStamp + LONG_PRESS_MS;
  pressTimer = window.setTimeout(
    () => onPressTime(dueAt),
    Math.max(0, dueAt - performance.now()),
  );
}

function onMove(e: PointerEvent): void {
  if (e.pointerType !== "touch") return;
  press.move(e.pointerId, e.clientX, e.clientY);
  if (!press.pending()) {
    window.clearTimeout(pressTimer);
    pressTimer = 0;
  }
}

function onUp(e: PointerEvent): void {
  if (e.pointerType !== "touch") return;
  window.clearTimeout(pressTimer);
  pressTimer = 0;
  // Held long enough, on a page too busy to open the card meanwhile.
  fire(e.timeStamp);
  if (press.up(e.pointerId) || eating) {
    eating = true;
    e.preventDefault();
    e.stopImmediatePropagation();
  }
}

function onCancel(e: PointerEvent): void {
  if (e.pointerType !== "touch") return;
  window.clearTimeout(pressTimer);
  pressTimer = 0;
  press.cancel();
}

/** The compatibility mouse events and the click of a fired long press. */
function eat(e: Event): void {
  if (!eating) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (e.type === "click") eating = false;
}

/** The browser's own long-press menu (Android) never opens. */
function onNativeMenu(e: MouseEvent): void {
  if (!e.isTrusted || fromLongPress(e)) return;
  if (lastType !== "touch" || performance.now() - lastDownAt > 2500) return;
  if (editable(e.target)) return;
  e.preventDefault();
  e.stopImmediatePropagation();
}

/** Two taps in one place: a double-click, sent by us on every browser. */
function onTapClick(e: MouseEvent): void {
  if (!e.isTrusted || !isTouch(e)) return;
  if (!taps.tap(null, e.clientX, e.clientY, e.timeStamp)) return;
  const target = e.target;
  const { clientX, clientY } = e;
  // After this click has run its course, as a mouse's dblclick comes.
  window.setTimeout(() => {
    if (!(target instanceof Element) || !target.isConnected) return;
    target.dispatchEvent(
      new MouseEvent("dblclick", {
        bubbles: true,
        cancelable: true,
        composed: true,
        clientX,
        clientY,
        detail: 2,
      }),
    );
  }, 0);
}

/** The browser's own dblclick from a finger is replaced by ours. */
function onNativeDouble(e: MouseEvent): void {
  if (e.isTrusted && isTouch(e)) e.stopImmediatePropagation();
}

/** Installs the listeners once (idempotent). */
export function installTouch(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("pointerdown", onDown, true);
  window.addEventListener("pointermove", onMove, {
    capture: true,
    passive: true,
  });
  window.addEventListener("pointerup", onUp, true);
  window.addEventListener("pointercancel", onCancel, true);
  for (const type of ["mousedown", "mouseup", "click", "dblclick"])
    window.addEventListener(type, eat, true);
  window.addEventListener("click", onTapClick, true);
  window.addEventListener("dblclick", onNativeDouble, true);
  window.addEventListener("contextmenu", onNativeMenu, true);
}
