/**
 * The scheduled Harm of Appointment (CONTENT_SPELLS 3.3): the spell books it
 * for the start of the next round, and the forecast and the battle AI read
 * it here before it lands (bead border_marches-bzc.306).
 */
import type { ScheduledEvent, StackId } from "./types.ts";

export const APPOINTMENT_EFFECT = "spell:appointment";

export interface AppointmentArgs {
  readonly target: StackId;
  /** The Harm before Fuel. */
  readonly x: number;
  readonly fuelled: boolean;
}

/** The stack a scheduled Appointment will hit, and the Harm; else null. */
export function appointmentOf(
  e: ScheduledEvent,
): { readonly stackId: StackId; readonly harm: number } | null {
  if (e.effect.id !== APPOINTMENT_EFFECT) return null;
  const a = e.effect.args as unknown as AppointmentArgs;
  return { stackId: a.target, harm: a.fuelled ? 2 * a.x : a.x };
}
