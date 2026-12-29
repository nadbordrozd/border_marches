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
  /** What Fuel multiplies it by: 1 without Fuel, 2, or 3 with Bonfire. */
  readonly fuel: number;
}

/** The booked args; a battle saved before `fuel` kept a yes/no `fuelled`. */
export function appointmentArgs(args: unknown): AppointmentArgs {
  const a = args as Omit<AppointmentArgs, "fuel"> & {
    readonly fuel?: number;
    readonly fuelled?: boolean;
  };
  const fuel = a.fuel ?? (a.fuelled === true ? 2 : 1);
  return { target: a.target, x: a.x, fuel };
}

/** The stack a scheduled Appointment will hit, and the Harm; else null. */
export function appointmentOf(
  e: ScheduledEvent,
): { readonly stackId: StackId; readonly harm: number } | null {
  if (e.effect.id !== APPOINTMENT_EFFECT) return null;
  const a = appointmentArgs(e.effect.args);
  return { stackId: a.target, harm: a.fuel * a.x };
}
