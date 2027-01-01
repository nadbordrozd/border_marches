/**
 * What falls due at the start of a round, in words and as a picture (bead
 * border_marches-bzc.321.32): an Appointment, a stack that gets up. Shells
 * and deck guns have cards of their own (grammar.ts). Pure; the turn order,
 * the mark on the stack and its card all ask here, and whatever has no
 * words of its own gets plain ones, never the effect's id.
 */
import {
  GET_UP_EFFECT,
  appointmentOf,
  isAlive,
} from "../../core/battle/index.ts";
import type {
  BattleState,
  ScheduledEvent,
  StackId,
} from "../../core/battle/index.ts";
import { conjugate, creatureName } from "./preview.ts";

export interface DueEvent {
  /** "Appointment". */
  readonly name: string;
  /** "The Winders take 86 damage when round 2 starts." */
  readonly text: string;
  /** The stack it happens to. */
  readonly stackId: StackId | null;
  /** Its picture: a spell's icon, a creature's face, or the hourglass. */
  readonly picture: {
    readonly kind: "spell" | "creature";
    readonly id: string;
  } | null;
}

/** "when round 2 starts". */
const when = (e: ScheduledEvent): string =>
  `when round ${e.round} ${e.phase === "start" ? "starts" : "ends"}`;

/** What `e` will do; null when its stack is gone and nothing will happen. */
export function dueEvent(
  state: BattleState,
  e: ScheduledEvent,
): DueEvent | null {
  const due = appointmentOf(e);
  if (due !== null) {
    const s = state.stacks.find((x) => x.id === due.stackId);
    if (s === undefined || !isAlive(s)) return null;
    return {
      name: "Appointment",
      text: `The ${creatureName(s.creature, s.count)} ${conjugate("take", s.count)} ${due.harm} damage ${when(e)}.`,
      stackId: s.id,
      picture: { kind: "spell", id: "appointment" },
    };
  }
  if (e.effect.id === GET_UP_EFFECT) {
    const args = e.effect.args as { readonly stackId?: unknown } | undefined;
    const s = state.stacks.find((x) => x.id === args?.stackId);
    if (s === undefined || isAlive(s)) return null;
    const n = s.initialCount;
    return {
      name: `${creatureName(s.creature, n)} ${conjugate("rise", n)} again`,
      text: `The ${creatureName(s.creature, n)} ${conjugate("get", n)} up ${when(e)}, if their remains are still there.`,
      stackId: null,
      picture: { kind: "creature", id: s.creature.id },
    };
  }
  return {
    name: "Something is coming",
    text: `It happens ${when(e)}.`,
    stackId: null,
    picture: null,
  };
}

/** The Appointments a stack still has to keep, soonest first. */
export function appointmentsOf(
  state: BattleState,
  id: StackId,
): readonly (DueEvent & { readonly key: number })[] {
  return state.scheduled
    .filter((e) => appointmentOf(e)?.stackId === id)
    .sort((a, b) => a.round - b.round)
    .flatMap((e) => {
      const due = dueEvent(state, e);
      return due === null ? [] : [{ ...due, key: e.id }];
    });
}
