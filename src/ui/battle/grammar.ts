/**
 * How the battle grammar is shown (RULES_V2.md 1.13): condition pips and
 * tooltips, links, ground, the timeline, the rehearsed step chain and enemy
 * intents, as plain data and text. Pure: the screen and renderer draw it.
 * Glyphs are placeholders until the UI polish pass.
 */

import {
  DECK_GUN_EFFECT,
  ability,
  act,
  aftersDue,
  conditionKind,
  conditionName,
  priceOf,
  pendingShells,
  getStack,
  groundKind,
  hasAbility,
  hasAct,
  hasConditionKind,
  hexIndex,
  isAlive,
  turnOrder,
} from "../../core/battle/index.ts";
import type {
  ActTarget,
  AttackPreview,
  BattleAction,
  BattleEvent,
  BattleSide,
  BattleState,
  Condition,
  GroundFeature,
  Hex,
  Intent,
  School,
  StackId,
} from "../../core/battle/index.ts";
import type { IntentBadge, IntentMark } from "../../render/battle/scene.ts";
import { dueEvent } from "./due.ts";
import type { DueEvent } from "./due.ts";
import { conjugate, creatureName } from "./preview.ts";

export {
  SCHOOL_COLORS,
  badgeAt,
  conditionPips,
  groundMarks,
  linkLines,
} from "../../render/battle/grammar-view.ts";
export type {
  ConditionPip,
  GroundMark,
  LinkLine,
} from "../../render/battle/grammar-view.ts";

const SCHOOL_NAMES: Readonly<Record<School, string>> = {
  bloom: "Bloom",
  accord: "Accord",
  clock: "Clock",
  hush: "Hush",
  storm: "Storm",
};

function abilityName(id: string): string {
  return hasAbility(id) ? ability(id).name : id;
}

function actName(id: string): string {
  return hasAct(id) ? act(id).name : id;
}

function clockLabel(clock: number | null): string {
  return clock === null
    ? "until the battle ends"
    : `${clock} round${clock === 1 ? "" : "s"} left`;
}

/**
 * "Venomed (Bloom bane, size 3, 2 rounds left): -3 Defense (never below 0)
 * for 2 rounds."
 */
export function conditionTooltip(state: BattleState, c: Condition): string {
  const p = conditionParts(state, c);
  return `${p.name} (${p.meta}): ${p.text}`;
}

/** A condition with its size, for a chip: "Lucky", "Burning 4", "−4 Defense". */
export function sizedName(c: Condition): string {
  const size = c.size !== 0 && priceOf(c) === null ? ` ${c.size}` : "";
  return `${conditionName(c)}${size}`;
}

/**
 * A condition's tooltip in parts: its name, the "Bloom bane, size 3, 2
 * rounds left" line and what it does now (with the far end of a link).
 */
export function conditionParts(
  state: BattleState,
  c: Condition,
): { readonly name: string; readonly meta: string; readonly text: string } {
  const def = conditionKind(c.kind);
  const price = priceOf(c);
  const bits =
    price === null
      ? [`${SCHOOL_NAMES[c.school]} ${c.polarity}`]
      : [`the price of ${price}`];
  if (c.hold) bits.push("Hold");
  if (c.size !== 0 && price === null) bits.push(`size ${c.size}`);
  bits.push(clockLabel(c.clock));
  if (c.gate)
    bits.push(
      c.gate.measure === "hp"
        ? `gate ${c.gate.max} HP`
        : `gate tier ${c.gate.max}`,
    );
  let text = def.text(c);
  if (c.link !== null) {
    const far = state.stacks.find((s) => s.id === c.link);
    if (far) text += ` Linked to ${creatureName(far.creature, far.count)}.`;
  }
  return { name: conditionName(c), meta: bits.join(", "), text };
}

export function groundTooltip(g: GroundFeature): string {
  const def = groundKind(g.kind);
  const clock = g.clock === null ? "" : ` (${clockLabel(g.clock)})`;
  return `${def.name}${clock}: ${def.text(g)}`;
}

export function groundAtIndex(
  state: BattleState,
  index: number,
): GroundFeature | null {
  return state.ground.find((g) => hexIndex(g.hex) === index) ?? null;
}

export interface TimelineEntry {
  readonly kind: "stack" | "event";
  readonly id: string;
  readonly label: string;
  readonly side: BattleSide;
  readonly note: string;
  /**
   * A stack's round-end turn (Afters, FACTION_CANDY 5): its second slot at
   * the end of the round's turns, after its ordinary one.
   */
  readonly afters?: boolean;
  /** An extra turn granted and still to come (Hurry Up!), in its own slot. */
  readonly extra?: boolean;
  /**
   * A Mortar shell in the air (FACTION_DWARVES 5, Lob): where it lands, the
   * round at whose start it does and the Mortars that lobbed it.
   */
  readonly shell?: {
    readonly hex: Hex;
    readonly round: number;
    readonly stackId: StackId;
  };
  /**
   * A ship's deck gun (NAVAL.md 3.3): the round at whose start it fires
   * and its Harm, at the side's strongest enemy stack.
   */
  readonly deckGun?: { readonly round: number; readonly harm: number };
  /** Any other event: its words, its picture, and the round it opens. */
  readonly due?: DueEvent & { readonly opens: number | null };
}

/**
 * The turns still to come this round, the current one first: a stack with
 * an extra turn granted (Hurry Up!) has a slot for it besides its own.
 */
function turnSlots(
  state: BattleState,
): { readonly id: StackId; readonly extra: boolean }[] {
  const out: { id: StackId; extra: boolean }[] = [];
  const active = state.activeStackId;
  if (active !== null) out.push({ id: active, extra: false });
  for (const id of state.extraTurns)
    out.push({ id, extra: getStack(state, id).aftersRound !== state.round });
  for (const id of turnOrder({ ...state, activeStackId: null, extraTurns: [] }))
    if (id !== active || getStack(state, id).owedTurnRound === state.round)
      out.push({ id, extra: false });
  return out;
}

/**
 * The visible timeline of this round (1.6): stacks in the order they will
 * act (extra turns, then the queue and waiting stacks by timeline class),
 * then the round-end turns still due (Afters, `aftersDue`), then the
 * scheduled events still due this round.
 */
export function timelineEntries(state: BattleState): TimelineEntry[] {
  const out: TimelineEntry[] = [];
  for (const { id, extra } of turnSlots(state)) {
    const s = getStack(state, id);
    if (!isAlive(s)) continue;
    const notes: string[] = [];
    if (extra) notes.push("extra turn");
    if (state.waiting.includes(id)) notes.push("waiting");
    for (const c of s.conditions) {
      const t = conditionKind(c.kind).timelineClass;
      // Having waited, it is not first any more (resolve.ts orderOf).
      if (t === "last" || (t === "first" && !state.waiting.includes(id)))
        notes.push(conditionKind(c.kind).name);
    }
    out.push({
      kind: "stack",
      id,
      label: `${creatureName(s.creature, s.count)} ${s.count}`,
      side: s.side,
      note: notes.join(", "),
      ...(extra ? { extra } : {}),
    });
  }
  if (state.winner === null) {
    for (const id of aftersDue(state)) {
      const s = getStack(state, id);
      out.push({
        kind: "stack",
        id,
        label: `${creatureName(s.creature, s.count)} ${s.count}`,
        side: s.side,
        note: "Afters",
        afters: true,
      });
    }
  }
  const shells = new Map(pendingShells(state).map((p) => [p.id, p]));
  for (const e of state.scheduled) {
    const shell = shells.get(e.id);
    if (shell !== undefined) {
      const by = state.stacks.find((x) => x.id === shell.stackId);
      const who = by ? creatureName(by.creature, by.count) : "Mortars";
      out.push({
        kind: "event",
        id: `e${e.id}`,
        label: `${who}' shell`,
        side: e.side,
        note: "",
        shell: { hex: shell.hex, round: shell.round, stackId: shell.stackId },
      });
      continue;
    }
    if (e.effect.id === DECK_GUN_EFFECT) {
      const args = e.effect.args as { readonly harm?: unknown } | undefined;
      const harm = typeof args?.harm === "number" ? args.harm : 0;
      out.push({
        kind: "event",
        id: `e${e.id}`,
        label: "Deck gun",
        side: e.side,
        note: "",
        deckGun: { round: e.round, harm },
      });
      continue;
    }
    const due = dueEvent(state, e);
    if (due === null) continue;
    out.push({
      kind: "event",
      id: `e${e.id}`,
      label: due.name,
      side: e.side,
      note: due.text,
      due: { ...due, opens: e.phase === "start" ? e.round : null },
    });
  }
  return out;
}

/**
 * The condition that took HP by itself (Plague, The Long Night, Burning),
 * from the rule on the event: its name and school; else null.
 */
export function harmCause(
  e: Extract<BattleEvent, { type: "harm" }>,
): { readonly name: string; readonly school: School } | null {
  if (e.harm <= 0 || !e.rule.startsWith("condition:")) return null;
  const kind = e.rule.slice("condition:".length);
  return hasConditionKind(kind) ? conditionKind(kind) : null;
}

/** Names as the chain prints them, read from the state before the action. */
function namer(state: BattleState): (id: StackId) => string {
  return (id) => {
    const s = state.stacks.find((x) => x.id === id);
    return s ? creatureName(s.creature, Math.max(1, s.count)) : id;
  };
}

/**
 * "Wolf Riders walk into fire, take" for Harm dealt by hazard ground a move
 * entered (the rule is `ground:<kind>`, the cause the move); else null.
 */
function hazardEntered(
  before: BattleState,
  events: readonly BattleEvent[],
  e: Extract<BattleEvent, { type: "harm" }>,
): string | null {
  if (!e.rule.startsWith("ground:") || e.cause === null) return null;
  const move = events.find((x) => x.index === e.cause);
  if (!move || move.type !== "move" || move.stackId !== e.targetId) return null;
  const ground = groundKind(e.rule.slice("ground:".length)).name.toLowerCase();
  const s = before.stacks.find((x) => x.id === e.targetId);
  const count = Math.max(1, s?.count ?? 1);
  const who = s ? creatureName(s.creature, count) : e.targetId;
  const take = conjugate("take", count);
  switch (move.mode) {
    case "walk":
      return `${who} ${conjugate("walk into", count)} ${ground}, ${take}`;
    case "push":
    case "pull":
      return `${who} ${move.mode}ed into ${ground}, ${take}`;
    case "teleport":
    case "swap":
      return `${who} ${conjugate("land in", count)} ${ground}, ${take}`;
  }
}

/**
 * The chain of an attack preview; when no strike lands it ends so ("Wolf
 * Riders walk into fire, take 20 Harm, all killed → Wolf Riders destroyed
 * → ... → no attack").
 */
export function attackChainLines(
  before: BattleState,
  preview: AttackPreview,
): string[] {
  const lines = chainLines(before, preview.chain);
  if (preview.noStrike === null) return lines;
  return [...lines, preview.action.type === "shoot" ? "no shot" : "no attack"];
}

/**
 * One line per step of a rehearsed chain, e.g. "Trolls strike Triceratops
 * 140 → link → Ogres". Engine bookkeeping (turn starts) is left out.
 */
export function chainLines(
  before: BattleState,
  events: readonly BattleEvent[],
): string[] {
  const name = namer(before);
  const out: string[] = [];
  for (const e of events) {
    switch (e.type) {
      case "damage": {
        const verb = e.kind === "retaliation" ? "retaliate on" : "strike";
        let line = `${name(e.sourceId)} ${verb} ${name(e.targetId)} ${e.damage}`;
        if (e.redirectedTo !== null)
          line += ` → link → ${name(e.redirectedTo)}`;
        else if (e.countAfter === 0) line += `, all killed`;
        else if (e.kills > 0) line += `, ${e.kills} killed`;
        out.push(line);
        break;
      }
      case "harm": {
        let line = `${name(e.targetId)} take ${e.harm} Harm`;
        const entered = hazardEntered(before, events, e);
        if (entered !== null) line = `${entered} ${e.harm} Harm`;
        if (e.redirectedTo !== null)
          line += ` → link → ${name(e.redirectedTo)}`;
        else if (e.countAfter === 0) line += `, all killed`;
        else if (e.kills > 0) line += `, ${e.kills} killed`;
        out.push(line);
        break;
      }
      case "linkTransfer":
        out.push(
          e.excess > 0
            ? `link carries ${e.amount} to ${name(e.farId)}; ${e.excess} comes back`
            : `link carries ${e.amount} to ${name(e.farId)}`,
        );
        break;
      case "death":
        out.push(`${name(e.stackId)} destroyed`);
        break;
      case "condition": {
        const kind = conditionName(e.condition);
        const who = name(e.stackId);
        const text: Record<typeof e.change, string> = {
          landed: `${kind} on ${who}`,
          merged: `${kind} on ${who} refreshed`,
          displaced: `${kind} pushed off ${who}`,
          refused: `${kind} refused by ${who}${e.detail ? ` (${e.detail})` : ""}`,
          moved: `${kind} moves to ${who}`,
          copied: `${kind} copied to ${who}`,
          fed: `${kind} on ${who} grows to ${e.condition.size}`,
          wound: `${kind} on ${who} now lasts ${e.condition.clock === null ? "the whole battle" : `${e.condition.clock} round${e.condition.clock === 1 ? "" : "s"}`}`,
          setOff: `${kind} on ${who} set off`,
          expired: `${kind} on ${who} expires`,
          ended: `${kind} on ${who} ends`,
        };
        out.push(text[e.change]);
        break;
      }
      case "heal":
        out.push(
          `${name(e.stackId)} healed ${e.amount}${e.revived > 0 ? `, ${e.revived} back` : ""}`,
        );
        break;
      case "wary":
        out.push(`${name(e.stackId)} Wary for ${e.rounds - 1} more rounds`);
        break;
      case "extraTurn":
        out.push(
          e.granted
            ? `${name(e.stackId)} gain an extra turn`
            : `${name(e.stackId)}: no second extra turn`,
        );
        break;
      case "ground":
        if (e.change !== "ended")
          out.push(
            `${groundKind(e.feature.kind).name} ${e.change} at ${e.feature.hex.col},${e.feature.hex.row}`,
          );
        break;
      case "summon":
        out.push(`summoned: ${e.stackId}`);
        break;
      case "contentError":
        out.push(`content error: ${e.message}`);
        break;
      case "move": {
        const n = e.path.length;
        const hexes = `${n} hex${n === 1 ? "" : "es"}`;
        if (e.mode === "push" || e.mode === "pull")
          out.push(
            n === 0
              ? `${name(e.stackId)} cannot be ${e.mode}ed`
              : `${name(e.stackId)} ${e.mode}ed ${hexes}`,
          );
        else if (e.mode === "swap") {
          // A swap emits one move per stack: name the pair once.
          const other = events.find(
            (x) =>
              x !== e &&
              x.type === "move" &&
              x.mode === "swap" &&
              x.index === e.index + 1,
          );
          if (other && other.type === "move")
            out.push(
              `${name(e.stackId)} swap places with ${name(other.stackId)}`,
            );
        } else if (e.mode === "teleport")
          out.push(`${name(e.stackId)} teleport`);
        else if (e.rule === "engine:walk-after")
          out.push(`${name(e.stackId)} step away ${hexes}`);
        break;
      }
      case "ability":
        out.push(`${name(e.stackId)}: ${abilityName(e.ability)}`);
        break;
      case "heroAct":
        if (!e.cast) out.push(`${actName(e.act)}`);
        break;
      case "shootHex":
        out.push(`${name(e.stackId)} bomb ${e.at.col},${e.at.row}`);
        break;
      case "getUp":
        out.push(`${name(e.stackId)} get up (${e.count})`);
        break;
      default:
        break;
    }
  }
  return out;
}

/**
 * What each enemy would do, in words ("attack → Raptors 42", "Sting →
 * Ogres") and as the small mark the field shows (null for a move, a Wait, a
 * Defend or a missed turn: nothing to warn of).
 */
export function intentMarkers(
  state: BattleState,
  intents: readonly Intent[],
): IntentBadge[] {
  const name = namer(state);
  return intents.map((it) => {
    const a = it.action;
    if (a === null || it.rehearsal === null) {
      return {
        stackId: it.stackId,
        target: null,
        text:
          it.skippedBy === null
            ? "misses its turn"
            : `${conditionKind(it.skippedBy).name}: skips`,
        mark: null,
      };
    }
    if (a.type === "attack" || a.type === "shoot") {
      const hit = it.rehearsal.steps.find(
        (e) => e.type === "damage" && e.sourceId === it.stackId,
      );
      const dmg = hit && hit.type === "damage" ? ` ${hit.damage}` : "";
      return {
        stackId: it.stackId,
        target: a.targetId,
        text: `${a.type === "shoot" ? "shoot" : "attack"} → ${name(a.targetId)}${dmg}`,
        mark: a.type,
      };
    }
    const { act, on } = intentAct(a);
    return {
      stackId: it.stackId,
      target: on,
      text: on === null ? act : `${act} → ${name(on)}`,
      mark: intentMark(a),
    };
  });
}

/** The mark of an intent that is no plain attack or shot. */
function intentMark(a: BattleAction): IntentMark | null {
  switch (a.type) {
    case "creatureCast":
    case "heroAct":
    case "ability":
      return "act";
    case "shootHex":
      return "shoot";
    default:
      return null;
  }
}

/**
 * An intent that is no plain attack or shot: the spell's or the ability's
 * own name and the one stack it is aimed at (null: none, or several).
 */
function intentAct(a: BattleAction): {
  readonly act: string;
  readonly on: StackId | null;
} {
  const aimed = (targets: readonly ActTarget[]): StackId | null => {
    const [t] = targets;
    return targets.length === 1 && t !== undefined && "stack" in t
      ? t.stack
      : null;
  };
  switch (a.type) {
    case "creatureCast":
      return { act: actName(a.spell), on: aimed(a.targets) };
    case "heroAct":
      return { act: actName(a.act), on: aimed(a.targets) };
    case "ability":
      return { act: abilityName(a.ability), on: aimed(a.targets) };
    case "attack":
      return { act: "attack", on: a.targetId };
    case "shoot":
      return { act: "shoot", on: a.targetId };
    case "shootHex":
      return { act: "shoot at a hex", on: null };
    case "aimCatapult":
      return { act: "aim the catapult", on: null };
    case "move":
    case "wait":
    case "defend":
    case "retreat":
      return { act: a.type, on: null };
  }
}
