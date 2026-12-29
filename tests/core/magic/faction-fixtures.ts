/**
 * What the faction spellbook tests share: a small field at Power 2 (a0 at
 * 1,5 leads with Speed 9, a1 at 1,6 beside it; d0 at 8,5 and d1 at 8,6),
 * strikes, rounds, and the question "does the battle AI cast this page?".
 */

import { applyAction, chooseAiAction } from "../../../src/core/battle/index.ts";
import type {
  BattleEvent,
  BattleState,
  MagicSetup,
} from "../../../src/core/battle/index.ts";
import { BOW, OGRE, battle, stack } from "./helpers.ts";
import type { Unit } from "./helpers.ts";

export const MINE: Unit[] = [
  { hex: { col: 1, row: 5 } },
  { hex: { col: 1, row: 6 } },
];
export const THEIRS: Unit[] = [
  { hex: { col: 8, row: 5 } },
  { hex: { col: 8, row: 6 } },
];

export function field(
  mine: readonly Unit[] = MINE,
  theirs: readonly Unit[] = THEIRS,
  magic: Partial<MagicSetup> = {},
): BattleState {
  return battle({ mine, theirs, magic });
}

export function patch(
  state: BattleState,
  id: string,
  p: Partial<BattleState["stacks"][number]>,
): BattleState {
  return {
    ...state,
    stacks: state.stacks.map((s) => (s.id === id ? { ...s, ...p } : s)),
  };
}

/** `id` attacks an enemy beside it: the damage done and the events. */
export function strike(
  state: BattleState,
  id: string,
  target: string,
): { hp: number; state: BattleState; events: readonly BattleEvent[] } {
  const at = { ...state, activeStackId: id };
  const step = applyAction(at, {
    type: "attack",
    stackId: id,
    targetId: target,
    from: stack(at, id).hex,
  });
  const hit = step.events.find(
    (e) => e.type === "damage" && e.targetId === target,
  );
  return {
    hp: hit?.type === "damage" ? hit.damage : 0,
    state: step.state,
    events: step.events,
  };
}

/** The active stack Defends, and so on until `rounds` more rounds began. */
export function defendRounds(
  state: BattleState,
  rounds: number,
): { state: BattleState; events: BattleEvent[] } {
  const events: BattleEvent[] = [];
  let s = state;
  const end = state.round + rounds;
  while (s.round < end && s.activeStackId !== null) {
    const step = applyAction(s, { type: "defend", stackId: s.activeStackId });
    events.push(...step.events);
    s = step.state;
  }
  return { state: s, events };
}

/** The stacks whose turns were skipped, in order. */
export function skipped(events: readonly BattleEvent[]): string[] {
  return events.flatMap((e) => (e.type === "turnSkipped" ? [e.stackId] : []));
}

/** Two armies in contact, both worth fighting over; one page at Power 5. */
export function clash(spell: string): BattleState {
  return field(
    [
      { creature: OGRE, count: 12, hex: { col: 6, row: 5 } },
      { creature: OGRE, count: 12, hex: { col: 6, row: 7 } },
      { creature: BOW, count: 40, hex: { col: 1, row: 6 } },
    ],
    [
      { creature: OGRE, count: 12, hex: { col: 7, row: 5 } },
      { creature: OGRE, count: 12, hex: { col: 7, row: 7 } },
      { creature: BOW, count: 40, hex: { col: 12, row: 6 } },
    ],
    { pages: [spell], power: 5 },
  );
}

/** Whether the battle AI casts `spell` now. */
export function casts(state: BattleState, spell: string): boolean {
  const a = chooseAiAction(state);
  return a.type === "heroAct" && a.act === spell;
}
