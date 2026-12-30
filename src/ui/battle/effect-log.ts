/**
 * The battle log's lines for what effects do outside Strikes (bead
 * bzc.307): damage and healing by conditions, abilities, hero items and
 * artifacts, and turns missed, each with the name of what did it.
 */
import {
  ARTIFACT_RULE,
  ability,
  act,
  conditionKind,
  getStack,
  groundKind,
  hasAbility,
  hasAct,
  hasConditionKind,
  hasGroundKind,
} from "../../core/battle/index.ts";
import { findFeat } from "../../data/feats.ts";
import type { BattleEvent, BattleState } from "../../core/battle/index.ts";
import { conjugate, creatureName } from "./preview.ts";

/** The name of the rule behind an event, or null for one without a name. */
export function ruleName(rule: string): string | null {
  if (rule.startsWith(ARTIFACT_RULE)) return rule.slice(ARTIFACT_RULE.length);
  const id = rule.slice(rule.indexOf(":") + 1);
  if (rule.startsWith("ability:"))
    return hasAbility(id) ? ability(id).name : null;
  if (rule.startsWith("ground:"))
    return hasGroundKind(id) ? groundKind(id).name : null;
  if (hasConditionKind(id)) return conditionKind(id).name;
  if (hasAct(id)) return act(id).name;
  if (hasAbility(id)) return ability(id).name;
  return findFeat(id)?.name ?? null;
}

/** The line of a heal, a harm or a missed turn; null for other events. */
export function effectLogLine(
  e: BattleEvent,
  before: BattleState,
): string | null {
  const who = (id: string): string => {
    const s = getStack(before, id);
    return creatureName(s.creature, s.count);
  };
  const does = (id: string, verb: string): string =>
    `${who(id)} ${conjugate(verb, getStack(before, id).count)}`;
  const by = (): string => {
    const name = ruleName(e.rule);
    return name === null ? "" : `${name}: `;
  };
  switch (e.type) {
    case "heal": {
      if (e.amount <= 0) return null;
      if (e.rule === "ability:regenerate")
        return `${does(e.stackId, "regenerate")} ${e.amount} HP`;
      const back = e.revived > 0 ? `, ${e.revived} back` : "";
      return `${by()}${does(e.stackId, "heal")} ${e.amount} HP${back}`;
    }
    case "harm": {
      // A tower's shot has its own line (siege-ui.ts).
      if (e.harm <= 0 || e.rule.startsWith("siege")) return null;
      if (e.redirectedTo !== null) return null;
      const killed =
        e.countAfter === 0
          ? ", all killed"
          : e.kills > 0
            ? `, ${e.kills} killed`
            : "";
      return `${by()}${does(e.targetId, "take")} ${e.harm} damage${killed}`;
    }
    case "turnSkipped":
      return e.condition === null
        ? `${who(e.stackId)} ${getStack(before, e.stackId).count === 1 ? "misses" : "miss"} a turn`
        : `${conditionKind(e.condition).name}: ${does(e.stackId, "skip")} a turn`;
    default:
      return null;
  }
}
