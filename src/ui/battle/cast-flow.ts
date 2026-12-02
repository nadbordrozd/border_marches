/**
 * The input rules of casting (bead bzc.234), free of the DOM so they can be
 * tested: what picking a page does, what a click or tap on the field or on
 * an option chip does, and the Echo and Fuel switches.
 *
 * The flow is open the book, pick a spell, click a target: the click casts.
 * There is no Cast button and no "are you sure":
 *
 * - A spell with no target (all your stacks, the stack about to act, all
 *   remains) casts when its page is picked.
 * - A spell with targets glows its valid targets on the field; hovering one
 *   shows the rehearsed effect; the click that completes the targets casts.
 *   A spell with two targets (Scapegoat) takes two clicks, a line (Bramble
 *   Row) its start and then its direction.
 * - A choice the field cannot show (a condition of a stack with several, or
 *   wind +2 / -2) is a row of chips in the cast strip: the chip that
 *   completes the cast casts. A stack with one condition takes it at once.
 * - By finger (bead bzc.223's rule, for targeted spells only): the tap that
 *   would cast first previews (the forecast shows), a second tap on the same
 *   target or chip casts. Taps that only pick an earlier target act at once.
 * - Echo and Fuel are switches armed before the last click (E and F, or the
 *   strip's toggles); the cast uses the switched-on option for the target it
 *   lands on, which the forecast names. E pressed again over a target with
 *   several options moves to the next one, then off.
 */

import type { ActTarget, StackId } from "../../core/battle/index.ts";
import type { CastChoice } from "./spell-targets.ts";

/** A targeting step of a spell (core/magic targetSteps). */
export type CastStep = "stack" | "hex" | "condition" | "choice";

/** What picking a page in the book does: cast now, or aim on the field. */
export function bookPick(steps: readonly CastStep[]): "cast" | "aim" {
  return steps.length === 0 ? "cast" : "aim";
}

/** The key a first tap arms for a cast through `targets` (TapConfirm). */
export function castKey(spell: string, targets: readonly ActTarget[]): string {
  return `cast:${spell}:${JSON.stringify(targets)}`;
}

/** What a click or tap in the cast does. */
export type CastInput =
  /** Nothing to pick there: the click is ignored. */
  | { readonly kind: "nothing" }
  /** A legal target on which the cast would change nothing. */
  | { readonly kind: "refused"; readonly reason: string }
  /** By finger: the cast through `targets` is previewed; `key` arms it. */
  | {
      readonly kind: "preview";
      readonly key: string;
      readonly targets: readonly ActTarget[];
    }
  /** An earlier target is chosen; the next step follows. */
  | { readonly kind: "next"; readonly targets: readonly ActTarget[] }
  /** A stack with several conditions: its chips are offered. */
  | { readonly kind: "options"; readonly stack: StackId }
  /** The targets are complete: cast now. */
  | { readonly kind: "cast"; readonly targets: readonly ActTarget[] };

export interface CastContext {
  readonly spell: string;
  readonly steps: readonly CastStep[];
  /** The targets chosen so far. */
  readonly targets: readonly ActTarget[];
  /**
   * The targets that follow by themselves once `targets` are chosen (a
   * line's third hex follows its second); empty for most spells.
   */
  readonly follow: (targets: readonly ActTarget[]) => readonly ActTarget[];
  /** By finger (a tap) rather than the mouse. */
  readonly touch: boolean;
  /** The key a first tap armed, or null. */
  readonly armed: string | null;
}

/** The last pick: cast with the mouse; by finger preview, then cast. */
function complete(ctx: CastContext, targets: readonly ActTarget[]): CastInput {
  if (targets.length < ctx.steps.length) return { kind: "next", targets };
  if (!ctx.touch) return { kind: "cast", targets };
  const key = castKey(ctx.spell, targets);
  return ctx.armed === key
    ? { kind: "cast", targets }
    : { kind: "preview", key, targets };
}

/**
 * A click or tap on a field hex while a spell is aimed. `here` holds the
 * legal choices of the next step on that hex (spell-targets.ts).
 */
export function fieldInput(
  ctx: CastContext,
  here: readonly CastChoice[],
): CastInput {
  const step = ctx.steps[ctx.targets.length];
  if (step === undefined || step === "choice") return { kind: "nothing" };
  const live = here.filter((c) => c.noEffect === null);
  const first = live[0];
  if (first === undefined) {
    const dull = here.find((c) => c.noEffect !== null);
    return dull?.noEffect
      ? { kind: "refused", reason: dull.noEffect }
      : { kind: "nothing" };
  }
  if (step === "condition" && live.length > 1 && "stack" in first.target)
    return { kind: "options", stack: first.target.stack };
  const picked = [...ctx.targets, first.target];
  return complete(ctx, [...picked, ...ctx.follow(picked)]);
}

/** One chip of the cast strip: the targets it completes up to. */
export interface CastOption {
  /** The chosen targets once the chip is picked. */
  readonly targets: readonly ActTarget[];
  /** Legal, but the cast would change nothing through it: why. */
  readonly noEffect: string | null;
}

/**
 * The chips of the next step when it is chosen off the field: the
 * conditions of the picked stack (each with +2 and -2 when the step after
 * is a choice, so Wind takes one chip), or the options of a choice step.
 * `choicesFor` gives the legal choices of the step after a prefix.
 */
export function castOptions(
  steps: readonly CastStep[],
  targets: readonly ActTarget[],
  pickFor: StackId | null,
  choicesFor: (prefix: readonly ActTarget[]) => readonly CastChoice[],
): CastOption[] {
  const step = steps[targets.length];
  const expand = (prefix: readonly ActTarget[], noEffect: string | null) => {
    if (steps[prefix.length] !== "choice")
      return [{ targets: prefix, noEffect }];
    return choicesFor(prefix).map((c) => ({
      targets: [...prefix, c.target],
      noEffect: c.noEffect,
    }));
  };
  if (step === "choice") return expand(targets, null);
  if (step !== "condition" || pickFor === null) return [];
  return choicesFor(targets)
    .filter(
      (c) =>
        "condition" in c.target &&
        "stack" in c.target &&
        c.target.stack === pickFor,
    )
    .flatMap((c) => expand([...targets, c.target], c.noEffect));
}

/** A click or tap on a chip of the cast strip. */
export function optionInput(ctx: CastContext, option: CastOption): CastInput {
  if (option.noEffect !== null)
    return { kind: "refused", reason: option.noEffect };
  return complete(ctx, option.targets);
}

/** An Echo or Fuel switch: off, or on with the option it uses. */
export interface CastSwitch {
  readonly on: boolean;
  /** Which of the target's options (0: the first). */
  readonly pick: number;
}

export const SWITCH_OFF: CastSwitch = { on: false, pick: 0 };

/** The strip's toggle: on (the first option) or off. */
export function toggleSwitch(s: CastSwitch): CastSwitch {
  return s.on ? SWITCH_OFF : { on: true, pick: 0 };
}

/**
 * The key (E or F) over a target with `count` options: off → the first →
 * the next … → off. With no options known it toggles.
 */
export function cycleSwitch(s: CastSwitch, count: number): CastSwitch {
  if (!s.on) return { on: true, pick: 0 };
  if (count <= 1 || s.pick >= count - 1) return SWITCH_OFF;
  return { on: true, pick: s.pick + 1 };
}

/** The option a switch uses among a target's options, or null. */
export function switchChoice<T>(
  s: CastSwitch,
  options: readonly T[],
): T | null {
  if (!s.on || options.length === 0) return null;
  return options[Math.min(s.pick, options.length - 1)] ?? null;
}
