/**
 * Touch input rules (bead border_marches-bzc.223), free of the DOM so they
 * can be tested in node. A touch screen has no hover, so:
 *
 * - TapConfirm: on the battle field and for map spells, the first tap on a
 *   target previews it (what the mouse hover shows: path, damage forecast,
 *   the side an attack comes from) and a second tap on the same target
 *   confirms; a tap on anything else previews that instead.
 * - LongPress: a finger held still for LONG_PRESS_MS opens what a
 *   right-click opens (the card a hover shows on the desktop); the release
 *   that follows does nothing else.
 * - DoubleTap: two taps on one element in quick succession are a
 *   double-click, whatever the browser does with them.
 * - The keys a text or a badge names are hidden from a tablet until a real
 *   key is pressed (withoutKeys, realKeyPress; the switch is in touch.ts).
 * - The map's own pan and pinch zoom live with its other input rules
 *   (src/render/map/input.ts: TOUCH_SLOP_PX, PinchSteps).
 *
 * The mouse never goes through any of this: desktop input is unchanged.
 */
import { TOUCH_SLOP_PX } from "../render/map/input.ts";

export { TOUCH_SLOP_PX };

/** How long a still finger takes to open a card (ms). */
export const LONG_PRESS_MS = 450;
/** Two taps on one element within this many ms are a double tap. */
export const DOUBLE_TAP_MS = 400;
/** And no farther apart than this (CSS px). */
export const DOUBLE_TAP_PX = 24;

/** What a tap on a target does. */
export type TapStep = "preview" | "confirm" | "none";

/**
 * Tap to preview, tap again to confirm. A target is any string key that
 * names exactly what a confirm would do (the action, the attack side), so
 * a tap that would do something different previews again.
 */
export class TapConfirm {
  private armed: string | null = null;

  /** The previewed target, or null. */
  current(): string | null {
    return this.armed;
  }

  /**
   * A tap on `key` (null: nothing to act on there). The first tap on a key
   * previews it; a second tap on the same key confirms and disarms.
   */
  tap(key: string | null): TapStep {
    if (key === null) {
      this.armed = null;
      return "none";
    }
    if (key === this.armed) {
      this.armed = null;
      return "confirm";
    }
    this.armed = key;
    return "preview";
  }

  /** Forgets the preview (a turn passes, a mode closes). */
  reset(): void {
    this.armed = null;
  }
}

interface Press {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly t: number;
}

/**
 * A long press: down, then `due(now)` once LONG_PRESS_MS have passed with
 * the finger still (moves within TOUCH_SLOP_PX). It fires once; the caller
 * then opens the card and eats the release. The times are those of the touch
 * events themselves (`timeStamp`), not of their handlers: a slow page hears
 * of a finger late, and a tap must stay a tap there (bead bzc.325.3).
 */
export class LongPress {
  private press: Press | null = null;
  private fired = false;

  constructor(
    private readonly ms = LONG_PRESS_MS,
    private readonly slop = TOUCH_SLOP_PX,
  ) {}

  /** A finger went down (a second finger cancels: a pinch). */
  down(id: number, x: number, y: number, t: number): void {
    if (this.press !== null && this.press.id !== id) {
      this.cancel();
      return;
    }
    this.press = { id, x, y, t };
    this.fired = false;
  }

  /** The finger moved; past the slop the press is a drag, not a hold. */
  move(id: number, x: number, y: number): void {
    const p = this.press;
    if (p === null || p.id !== id) return;
    if (Math.hypot(x - p.x, y - p.y) > this.slop) this.press = null;
  }

  /** The finger lifted; true when the press had fired (eat the release). */
  up(id: number): boolean {
    if (this.press !== null && this.press.id !== id) return false;
    const fired = this.fired;
    this.press = null;
    this.fired = false;
    return fired;
  }

  cancel(): void {
    this.press = null;
    this.fired = false;
  }

  /** Whether a press is held and has not fired yet. */
  pending(): boolean {
    return this.press !== null && !this.fired;
  }

  /** Where the held press started, or null. */
  origin(): { x: number; y: number } | null {
    return this.press === null ? null : { x: this.press.x, y: this.press.y };
  }

  /** True once, when the held press reaches its time. */
  due(now: number): boolean {
    const p = this.press;
    if (p === null || this.fired || now - p.t < this.ms) return false;
    this.fired = true;
    return true;
  }
}

/** Two taps on the same thing, close in time and place, are a double tap. */
export class DoubleTap {
  private last: { target: unknown; x: number; y: number; t: number } | null =
    null;

  constructor(
    private readonly ms = DOUBLE_TAP_MS,
    private readonly px = DOUBLE_TAP_PX,
  ) {}

  /** A tap; true when it completes a double tap (which then starts over). */
  tap(target: unknown, x: number, y: number, t: number): boolean {
    const l = this.last;
    if (
      l !== null &&
      l.target === target &&
      t - l.t <= this.ms &&
      Math.hypot(x - l.x, y - l.y) <= this.px
    ) {
      this.last = null;
      return true;
    }
    this.last = { target, x, y, t };
    return false;
  }

  reset(): void {
    this.last = null;
  }
}

/**
 * The words of a status line or toast for a touch screen: "Click again"
 * becomes "Tap again", "Right-click" and "hover" become "long-press", the
 * Space key is left out, and so on.
 */
export function touchWords(text: string): string {
  return (
    text
      .replace(/ or press Space\b/g, "")
      // Half a stack goes with the Shift key held: no finger does that.
      .replace(/ Shift-click[^.]*\./g, "")
      .replace(/\bRight-click\b/g, "Long-press")
      .replace(/\bright-click\b/g, "long-press")
      .replace(/\bHover\b/g, "Long-press")
      .replace(/\bhover\b/g, "long-press")
      .replace(/\bDouble-click\b/g, "Double-tap")
      .replace(/\bdouble-click\b/g, "double-tap")
      .replace(/\bClick\b/g, "Tap")
      .replace(/\bclick\b/g, "tap")
  );
}

/**
 * What becomes of the keys a text names on a device without a keyboard
 * (bead border_marches-bzc.286): where a button does the same, the button
 * is named; else the mention goes. Applied in this order.
 */
const KEY_WORDS: ReadonlyArray<readonly [RegExp, string]> = [
  // A button does the same.
  [/^Enter: \w+ (.+) \(Backspace goes back, Esc cancels\)$/, "$1: tap Use"],
  [/ Enter uses it now\./, " Tap Use to use it now."],
  [/, or Enter to stay \(Esc cancels the attack\)/, ", or tap Stay"],
  [/\bPress H to /g, "Tap it to "],
  [/\bPress E to end the turn\b/, "Tap End turn"],
  [/ H selects the next hero; E ends/, " Pick another hero or end"],
  [/; D stokes\b/, "; Defend stokes"],
  [/, D only Defends\b/, ", so Defend only defends"],
  [/ \(A takes over\)/, " (tap Auto to take over)"],
  [/ Esc cancels\.$/, " Tap Spells to cancel."],
  [/, or Esc to cancel\./, ", or tap Spells to cancel."],
  [/^Point at or Tab to (.+) for details; .+$/, "Tap $1 for details."],
  // Nothing to press instead: the mention goes.
  [/^Keys and how\b/, "How"],
  [/,? or ↑ ↓ and Enter(?:; 0 for automatic)?/g, ""],
  [/ or press (?:Space|[A-Z])\b/g, ""],
  [/,? or Esc\b/g, ""],
  [/ or Space (?=skips\b)/, " "],
  [/ \((?:Esc|Enter|Space|↑ ↓)[^)]*\)/g, ""],
  [/ \([A-Z] (?:opens|ends) [^)]*\)/g, ""],
  [/ \([A-Z?]\)/g, ""],
  // A button's own label, and the rows of the catapult's list.
  [/ (?:Esc|⌫|⏎)$/, ""],
  [/(?:^| · )key \d$/, ""],
];

/** `text` for a device without a keyboard: it names no keys. */
export function withoutKeys(text: string): string {
  let out = text;
  for (const [key, instead] of KEY_WORDS) out = out.replace(key, instead);
  return out;
}

/** Keys with a name rather than a character that only a keyboard sends. */
const NAMED_KEYS =
  /^(?:Escape|Enter|Tab|Backspace|Delete|Home|End|PageUp|PageDown|Arrow(?:Up|Down|Left|Right)|F\d{1,2})$/;

/**
 * Whether a key press shows that the device has a real keyboard. A key that
 * goes into a text field may come from the on-screen keyboard, which opens
 * for nothing else, so it does not count; nor do a tablet's own buttons
 * (volume, back), whose key names are not listed here.
 *
 * What this cannot tell: a real keyboard used only to type into a field
 * goes unnoticed until its first press elsewhere, and an on-screen keyboard
 * that some tool keeps open without a field counts as real.
 */
export function realKeyPress(key: string, inTextField: boolean): boolean {
  return !inTextField && ([...key].length === 1 || NAMED_KEYS.test(key));
}
