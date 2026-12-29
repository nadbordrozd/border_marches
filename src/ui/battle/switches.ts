/**
 * Fuel and Echo in plain words (bead bzc.313), kept free of the DOM: the
 * one sentence each button says of itself, why a button is greyed, and what
 * an armed one does to the chosen spell. The rules are the core's
 * (core/battle/magic.ts); the word here is "effect", never "condition".
 */

import {
  alliedSchools,
  echoError,
  fuelError,
  getStack,
  heroCastPower,
  isAlive,
  act as actDef,
  opposedSchools,
  schoolRelation,
  touchedStacks,
} from "../../core/battle/index.ts";
import { hasRule } from "../../core/battle/rules.ts";
import type {
  ActTarget,
  BattleSide,
  BattleState,
  ConditionRef,
  School,
  StackId,
} from "../../core/battle/index.ts";
import { fuelChange } from "../../core/magic/helpers.ts";
import type { BookEntry } from "./magic.ts";
import { SCHOOL_NAMES } from "./magic.ts";
import { castReaches } from "./spell-targets.ts";

export type SwitchKind = "echo" | "fuel";
export const SWITCH_NAMES: Readonly<Record<SwitchKind, string>> = {
  echo: "Echo",
  fuel: "Fuel",
};

type Entry = Pick<BookEntry, "id" | "source" | "power" | "fuel">;

const plural = (n: number, word: string): string =>
  `${n} ${word}${n === 1 ? "" : "s"}`;

/** How many times its size a Fuelled spell has: 2, or 3 with Bonfire. */
export function fuelTimes(state: BattleState, side: BattleSide): 2 | 3 {
  return hasRule(state, side, "fuel-triples") ? 3 : 2;
}

/** The button's own sentence. */
export function switchRule(
  state: BattleState,
  side: BattleSide,
  kind: SwitchKind,
): string {
  const magic = state.sides[side].magic;
  if (kind === "echo")
    return `Echo: also makes one effect on the target last ${plural(magic?.echoRounds ?? 1, "round")} longer.`;
  const max = magic?.fuelMax ?? 1;
  const often =
    max === 1
      ? "once a battle"
      : max === 2
        ? "twice a battle"
        : `${max} times a battle`;
  const left = max > 1 ? ` (${max - (magic?.fuelUsed ?? 0)} left)` : "";
  return `Fuel, ${often}${left}: uses up one effect on the target to ${fuelTimes(state, side) === 3 ? "triple" : "double"} the spell.`;
}

/** Any effect on the living stacks that a spell of `school` could take. */
function takes(state: BattleState, kind: SwitchKind, school: School): boolean {
  const want = kind === "echo" ? "allied" : "opposed";
  return state.stacks.some(
    (s) =>
      isAlive(s) &&
      s.conditions.some((c) => schoolRelation(school, c.school) === want),
  );
}

/** The effects a cast through `targets` could Echo or use as Fuel. */
export function switchRefs(
  state: BattleState,
  kind: SwitchKind,
  spell: string,
  targets: readonly ActTarget[],
): ConditionRef[] {
  const actor = state.activeStackId;
  if (actor === null) return [];
  const side = getStack(state, actor).side;
  const def = actDef(spell);
  return touchedStacks(state, def, actor, targets)
    .flatMap((stack: StackId) =>
      getStack(state, stack).conditions.map((c) => ({
        stack,
        condition: c.uid,
      })),
    )
    .filter(
      (ref) =>
        (kind === "echo"
          ? echoError(state, def, actor, targets, ref)
          : fuelError(state, side, def, actor, targets, ref)) === null,
    );
}

function isHeroSpell(e: Pick<Entry, "source">): boolean {
  return e.source === "page" || e.source === "scroll";
}

function canUse(
  state: BattleState,
  kind: SwitchKind,
  e: Entry,
  chosen: readonly ActTarget[],
): boolean {
  if (!isHeroSpell(e) || (kind === "fuel" && e.fuel === null)) return false;
  const school = actDef(e.id).school;
  if (!school || !takes(state, kind, school)) return false;
  return castReaches(
    state,
    e,
    chosen,
    (targets) => switchRefs(state, kind, e.id, targets).length > 0,
  );
}

function used(state: BattleState, side: BattleSide): string | null {
  const magic = state.sides[side].magic;
  return magic && magic.fuelUsed >= magic.fuelMax
    ? "Fuel is used up for this battle."
    : null;
}

/** Why the switch can do nothing for this spell on any target, or null. */
export function spellSwitchOff(
  state: BattleState,
  side: BattleSide,
  kind: SwitchKind,
  e: Entry,
  chosen: readonly ActTarget[] = [],
): string | null {
  if (kind === "fuel") {
    const gone = used(state, side);
    if (gone !== null) return gone;
    if (e.fuel === null) return "Fuel: this spell has no number to double.";
  }
  if (canUse(state, kind, e, chosen)) return null;
  const school = actDef(e.id).school;
  const name = SWITCH_NAMES[kind];
  if (!school) return `${name}: only for the hero's spells.`;
  const schools = (kind === "echo" ? alliedSchools : opposedSchools)(school)
    .map((s) => SCHOOL_NAMES[s])
    .join(" or ");
  const a = /^[AEIOU]/.test(schools) ? "an" : "a";
  return `${name}: no stack this spell can reach has ${a} ${schools} effect ${kind === "echo" ? "to make longer" : "to use up"}.`;
}

/** Why the switch can do nothing for any spell of the open book, or null. */
export function bookSwitchOff(
  state: BattleState,
  side: BattleSide,
  kind: SwitchKind,
  entries: readonly BookEntry[],
): string | null {
  if (kind === "fuel") {
    const gone = used(state, side);
    if (gone !== null) return gone;
  }
  const name = SWITCH_NAMES[kind];
  if (!state.stacks.some((s) => isAlive(s) && s.conditions.length > 0))
    return `${name}: no stack has an effect on it yet.`;
  if (entries.some((e) => e.status === "ready" && canUse(state, kind, e, [])))
    return null;
  return `${name}: no spell you can cast now ${kind === "echo" ? "can make an effect on the field longer" : "can use up an effect on the field"}.`;
}

/** What an armed switch will do to the spell, before a target is pointed at. */
export function switchPlan(
  state: BattleState,
  side: BattleSide,
  kind: SwitchKind,
  e: Entry,
): string {
  if (kind === "echo" || e.fuel === null) {
    const rounds = state.sides[side].magic?.echoRounds ?? 1;
    return `Echo: one effect on the target lasts ${plural(rounds, "round")} longer.`;
  }
  return `Fuel: ${fuelChange(e.fuel, fuelTimes(state, side), e.power)}, and one effect on the target ends.`;
}

/** An armed switch with nothing to work on through the pointed target. */
export function switchIdle(kind: SwitchKind): string {
  return kind === "echo"
    ? "Echo: no effect here it can make longer."
    : "Fuel: no effect here it can use up.";
}

/** The Power the hero casts a spell at, for the Fuel sentence. */
export function castPowerNow(
  state: BattleState,
  side: BattleSide,
  spell: string,
  scroll: boolean,
): number {
  const magic = state.sides[side].magic;
  return magic ? heroCastPower(magic, actDef(spell), scroll) : 1;
}
