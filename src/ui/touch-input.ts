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
 * then opens the card and eats the release.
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
  return text
    .replace(/ or press Space\b/g, "")
    .replace(/\bRight-click\b/g, "Long-press")
    .replace(/\bright-click\b/g, "long-press")
    .replace(/\bHover\b/g, "Long-press")
    .replace(/\bhover\b/g, "long-press")
    .replace(/\bDouble-click\b/g, "Double-tap")
    .replace(/\bdouble-click\b/g, "double-tap")
    .replace(/\bClick\b/g, "Tap")
    .replace(/\bclick\b/g, "tap");
}
