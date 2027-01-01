/**
 * The action bar of the battle screen (pure, unit tested): every action the
 * active stack and its hero may take this turn, with an icon, a hotkey, the
 * exact rule text, its use state and why it is disabled.
 *
 * - The stack: its activated abilities (once per battle or every turn),
 *   a shot at a hex (Bomb), its creature pages, and the Extra turn switch.
 * - The hero: the spellbook, the Command (with C and whether it is used)
 *   and item acts.
 * - The turn: Wait, Defend, Undo and Retreat.
 *
 * Hotkeys: digits 1 to 9 in bar order for the stack's and items' actions,
 * C for the Command, H for the extra turn, B, W, D, U and R as before.
 */

import {
  ability as abilityDef,
  act as actDef,
  bears,
  canShoot,
  commandBonus,
  commandC,
  conditionKind,
  getStack,
  groundAt,
  groundKind,
  hasAct,
  heroActError,
  isAdjacent,
  isAlive,
  isRangedCreature,
  shootsAnyHex,
  steamMax,
  steamOf,
  stokedSteam,
  stokesOnDefend,
} from "../../core/battle/index.ts";
import type {
  BattleSide,
  BattleStack,
  BattleState,
} from "../../core/battle/index.ts";
import { hasRule } from "../../core/battle/rules.ts";
import type { IconKind } from "../../assets/icons.ts";
import { isBattleSpell, spellDef } from "../../core/magic/index.ts";
import { COMMANDS } from "../../data/classes.ts";
import { creatureBook, heroBook } from "./magic.ts";
import {
  castHasTarget,
  noTargetReason as spellNoTarget,
} from "./spell-targets.ts";
import { anyTarget, canHearten, startMode } from "./targeting.ts";
import type { ModeKind } from "./targeting.ts";
import type { DrawnIcon } from "./bar-icons.ts";
import { catapultBarAction } from "./siege-ui.ts";

export type ActionGroup = "stack" | "hero" | "siege" | "turn";

export type ActionIcon =
  | { readonly icon: IconKind; readonly id: string }
  | { readonly drawn: DrawnIcon };

export type ActionState =
  /** Can be used now. */
  | "ready"
  /** Spent for this battle (or this round). */
  | "used"
  /** Cannot be used now for another reason (see `reason`). */
  | "blocked";

export interface BarAction {
  /** Unique: "ability:hurl", "page:mend", "shoot-hex:bomb", "command:swear-in", "item:<act>", "spells", "hearten", "wait", "defend", "undo", "retreat". */
  readonly key: string;
  readonly group: ActionGroup;
  /** The full name (the hover card's title). */
  readonly label: string;
  /**
   * The button's label (UI2-05): shown whole, on at most two lines;
   * `actionBar` fills it from `label` (see `shortLabel`).
   */
  readonly short?: string;
  /** Key shown on the button and accepted by the screen ("1", "C", "W"). */
  readonly hotkey: string;
  readonly icon: ActionIcon;
  /** The exact rule text. */
  readonly rule: string;
  /**
   * How often it may be used and when, in plain words ("Once per battle,
   * from Wilhelmina's Pinch of Sand. Use it before this stack acts.").
   */
  readonly usage: string;
  readonly state: ActionState;
  /** Why it cannot be used now, or null. */
  readonly reason: string | null;
  /** A short badge: "once", "used", "every turn", a mana count. */
  readonly badge: string | null;
  /** For a toggle (the extra turn): whether it is on. */
  readonly on?: boolean;
  /** What pressing it starts: a targeting mode, a page cast, or a command. */
  readonly mode?: { readonly kind: ModeKind; readonly id: string };
  readonly page?: string;
}

export interface BarContext {
  /** The player may act now (their stack's turn, input awaited). */
  readonly playerTurn: boolean;
  /** Why not, when not ("The enemy's turn", "Animating"). */
  readonly notTurnReason?: string;
  /** Take-back has something to undo. */
  readonly canUndo: boolean;
  /** The Extra turn switch: end Heartened for one after this action. */
  readonly heartenSpend: boolean;
  /** Why this side's hero cannot leave the battle, or null when it can. */
  readonly noRetreat: string | null;
  /** The hero's name, for tooltips. */
  readonly heroName?: string;
  /**
   * Whose bar it is: while the other side's stack acts it keeps this side's
   * hero and turn, so nothing on the rail jumps. Left out: the active side's.
   */
  readonly side?: BattleSide;
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Why the stack cannot shoot now, or null when it can. */
export function shotBlocker(state: BattleState, s: BattleStack): string | null {
  if (!isRangedCreature(s.creature)) return "Not a shooter";
  if (s.shotsLeft <= 0) return "No shots left";
  const held = s.conditions.find((c) => conditionKind(c.kind).cannotShoot);
  if (held) return `${conditionKind(held.kind).name} forbids shooting`;
  const g = groundAt(state, s.hex);
  if (g && groundKind(g.kind).cannotShoot)
    return `${groundKind(g.kind).name} underfoot forbids shooting`;
  const foe = state.stacks.some(
    (x) => isAlive(x) && x.side !== s.side && isAdjacent(x.hex, s.hex),
  );
  if (foe) return "An enemy stands adjacent";
  return canShoot(state, s.id) ? null : "Cannot shoot now";
}

/** A first refusal message for a mode with no valid target, for the tooltip. */
function noTargetReason(
  state: BattleState,
  kind: ModeKind,
  id: string,
): string {
  if (kind === "command" && id === "last-rites")
    return state.ground.some((g) => g.class === "remains")
      ? "No valid target"
      : "No remains on the field";
  if (kind === "ability") {
    const def = abilityDef(id);
    return def.moveFirst
      ? "No valid target within reach"
      : "No valid target in place";
  }
  if (kind === "item" && id === "a-pinch-of-sand")
    return "No stack of yours can take an extra turn";
  if (kind === "item" && id === "cider-flask")
    return "None of your stacks has lost health";
  if (kind === "page" && isBattleSpell(id))
    return spellNoTarget(spellDef(id).target);
  return "No valid target";
}

/** True when some target makes the act legal (the engine decides). */
export function hasTarget(
  state: BattleState,
  kind: ModeKind,
  id: string,
): boolean {
  try {
    return anyTarget(state, startMode(state, kind, id));
  } catch {
    return false;
  }
}

function abilityActions(
  state: BattleState,
  s: BattleStack,
  ctx: BarContext,
): BarAction[] {
  const out: BarAction[] = [];
  for (const a of s.creature.abilities) {
    const def = abilityDef(a);
    if (def.act === undefined || !hasAct(def.act)) continue;
    const every = def.everyTurn === true;
    const used = !every && s.abilitiesUsed.includes(a);
    const usage = `${every ? "Every turn" : "Once per battle"}, instead of attacking.${def.moveFirst ? " It may walk first." : ""}`;
    let reason: string | null = null;
    let st: ActionState = "ready";
    if (used) {
      st = "used";
      reason = "Used this battle";
    } else if (!ctx.playerTurn) {
      st = "blocked";
      reason = ctx.notTurnReason ?? "Not your turn";
    } else if (!hasTarget(state, "ability", a)) {
      st = "blocked";
      reason = noTargetReason(state, "ability", a);
    }
    out.push({
      key: `ability:${a}`,
      group: "stack",
      label: def.name,
      hotkey: "",
      icon: abilityIcon(a),
      rule: actDef(def.act).text,
      usage,
      state: st,
      reason,
      badge: every ? "every turn" : used ? "used" : "once",
      mode: { kind: "ability", id: a },
    });
  }
  return out;
}

/**
 * The icon of each activated ability: the content icon that shows what it
 * does (bead bzc.293; they drew text glyphs, most of them the same star).
 * Patch Up, Tend and Siren Song are the abilities creatures have now; the
 * others are read only by old battle saves.
 */
export const ABILITY_ICONS: Readonly<
  Record<string, { readonly icon: IconKind; readonly id: string }>
> = {
  "patch-up": { icon: "ground", id: "wreck" },
  tend: { icon: "artifact", id: "watering-can" },
  "siren-song": { icon: "artifact", id: "mermaids-comb" },
  hurl: { icon: "spell", id: "gust" },
  attend: { icon: "condition", id: "heartened" },
  mesmerise: { icon: "condition", id: "turned" },
  "sugar-rush": { icon: "condition", id: "hastened" },
  "reel-in": { icon: "spell", id: "tow-line" },
  bomb: { icon: "spell", id: "set-off" },
  lob: { icon: "spell", id: "broadside" },
  stamp: { icon: "artifact", id: "notarys-seal" },
  "cold-front": { icon: "spell", id: "cold-snap" },
  "wind-up": { icon: "spell", id: "wind" },
  extra: { icon: "spell", id: "quick-march" },
  "takes-the-blame": { icon: "spell", id: "scapegoat" },
  advance: { icon: "artifact", id: "iou-pad" },
  tow: { icon: "spell", id: "tow-line" },
  carry: { icon: "artifact", id: "the-bellhops-cap" },
  breath: { icon: "spell", id: "wildfire" },
};

/** An activated ability's icon; the sword of the Attack stat if unlisted. */
export function abilityIcon(id: string): ActionIcon {
  return ABILITY_ICONS[id] ?? { icon: "stat", id: "attack" };
}

function shootHexAction(
  state: BattleState,
  s: BattleStack,
  ctx: BarContext,
): BarAction | null {
  if (!shootsAnyHex(s)) return null;
  const id = s.creature.abilities.find(
    (a) => abilityDef(a).shootAnyHex === true,
  ) as string;
  const def = abilityDef(id);
  const blocker = shotBlocker(state, s);
  const reason = !ctx.playerTurn
    ? (ctx.notTurnReason ?? "Not your turn")
    : blocker;
  return {
    key: `shoot-hex:${id}`,
    group: "stack",
    label: `${def.name} a hex`,
    hotkey: "",
    icon: abilityIcon(id),
    rule: def.description,
    usage: `Uses one of its shots (${s.shotsLeft} of ${s.creature.shots ?? 0} left). Aim at any hex, empty or not; to bomb an enemy, just click it.`,
    state: reason === null ? "ready" : s.shotsLeft <= 0 ? "used" : "blocked",
    reason,
    badge: `${s.shotsLeft}`,
    mode: { kind: "shootHex", id },
  };
}

function pageActions(state: BattleState, ctx: BarContext): BarAction[] {
  return creatureBook(state).map((e) => {
    const reason =
      e.status !== "ready"
        ? e.reason
        : !ctx.playerTurn
          ? (ctx.notTurnReason ?? "Not your turn")
          : !castHasTarget(state, e)
            ? spellNoTarget(spellDef(e.id).target)
            : null;
    return {
      key: `page:${e.id}`,
      group: "stack" as const,
      label: e.name,
      hotkey: "",
      icon: { icon: "spell" as const, id: e.id },
      rule: e.text,
      usage: `Once per battle, the stack casts this page itself, instead of attacking. Power ${e.power}.`,
      state:
        e.status === "spent"
          ? ("used" as const)
          : reason === null
            ? ("ready" as const)
            : ("blocked" as const),
      reason,
      badge: e.status === "spent" ? "used" : `P${e.power}`,
      page: e.id,
    };
  });
}

function heartenAction(
  state: BattleState,
  s: BattleStack,
  ctx: BarContext,
): BarAction | null {
  if (!canHearten(state)) return null;
  const c = s.conditions.find((x) => x.kind === "heartened");
  const text = c ? conditionKind(c.kind).text(c) : "";
  return {
    key: "hearten",
    group: "stack",
    label: ctx.heartenSpend
      ? "Extra turn: after this action"
      : "Extra turn: saved for later",
    short: "Extra turn",
    hotkey: "H",
    icon: { icon: "condition", id: "heartened" },
    rule: text,
    usage: ctx.heartenSpend
      ? "On: when this action is done the stack acts once more, and Heartened ends. Press again to save it for later."
      : "Off: the stack acts once, as usual, and stays Heartened. Press before its action to have it act once more afterwards.",
    state: ctx.playerTurn ? "ready" : "blocked",
    reason: ctx.playerTurn ? null : (ctx.notTurnReason ?? "Not your turn"),
    badge: ctx.heartenSpend ? "on" : "off",
    on: ctx.heartenSpend,
  };
}

function heroActions(
  state: BattleState,
  side: BattleSide,
  ctx: BarContext,
): BarAction[] {
  const sideState = state.sides[side];
  const hero = sideState.hero;
  const out: BarAction[] = [];
  const heroName = ctx.heroName ?? "the hero";
  // The spellbook.
  const pages = heroBook(state, side).filter((p) => p.source !== "item");
  const own = creatureBook(state);
  const magic = sideState.magic;
  const castThisRound = sideState.castRound === state.round;
  let spellReason: string | null = null;
  if (!ctx.playerTurn) spellReason = ctx.notTurnReason ?? "Not your turn";
  else if (pages.length === 0 && own.length === 0)
    spellReason = hero === null ? "No hero leads this army" : "No spellbook";
  out.push({
    key: "spells",
    group: "hero",
    label: "Spells",
    hotkey: "B",
    icon: { drawn: "book" },
    rule: "The hero casts one page or scroll a round, before this stack acts; a creature caster's own pages are in the book too.",
    usage: magic
      ? `Mana ${magic.mana} · ${castThisRound ? "the hero has cast this round" : "one cast this round"}`
      : "Opens the spellbook",
    state: spellReason === null ? "ready" : "blocked",
    reason: spellReason,
    badge: magic ? `${magic.mana}` : null,
  });
  if (hero === null) return out;
  // The Command.
  if (hero.command !== undefined && hasAct(hero.command)) {
    const def = actDef(hero.command);
    const rule = COMMANDS[def.id]?.rule(
      commandC(state, side),
      commandBonus(state, side),
    );
    const err = heroActError(state, side, def.id);
    // And Again! gives the first use back.
    const again = sideState.rulesUsed?.includes("and-again") === true;
    const twice = !again && hasRule(state, side, "and-again");
    const uses = again ? "Once more this" : twice ? "Twice per" : "Once per";
    let reason: string | null = null;
    let st: ActionState = "ready";
    if (sideState.commandUsed) {
      st = "used";
      reason = "Used this battle (once per battle)";
    } else if (err !== null) {
      st = "blocked";
      reason = cap(err);
    } else if (!ctx.playerTurn) {
      st = "blocked";
      reason = ctx.notTurnReason ?? "Not your turn";
    } else if (!hasTarget(state, "command", def.id)) {
      st = "blocked";
      reason = noTargetReason(state, "command", def.id);
    }
    out.push({
      key: `command:${def.id}`,
      group: "hero",
      label: def.name,
      hotkey: "C",
      icon: { icon: "skill", id: "banner" },
      rule: rule ?? def.text,
      usage: `${uses} battle, ${heroName}'s Command. Use it before this stack acts.`,
      state: st,
      reason,
      badge: sideState.commandUsed
        ? "used"
        : again
          ? "1 left"
          : twice
            ? "twice"
            : "once",
      mode: { kind: "command", id: def.id },
    });
  }
  // Item acts.
  for (const id of hero.itemActs ?? []) {
    if (!hasAct(id)) continue;
    const def = actDef(id);
    const used = sideState.itemActsUsed.includes(id);
    const err = heroActError(state, side, id);
    let reason: string | null = null;
    let st: ActionState = "ready";
    if (used) {
      st = "used";
      reason = "Used this battle (once per battle)";
    } else if (err !== null) {
      st = "blocked";
      reason = cap(err);
    } else if (!ctx.playerTurn) {
      st = "blocked";
      reason = ctx.notTurnReason ?? "Not your turn";
    } else if (!hasTarget(state, "item", id)) {
      st = "blocked";
      reason = noTargetReason(state, "item", id);
    }
    out.push({
      key: `item:${id}`,
      group: "hero",
      label: def.name,
      hotkey: "",
      icon: { icon: "artifact", id },
      rule: def.text,
      usage: `Once per battle, from ${heroName}'s ${shortLabel(def.name)}. Use it before this stack acts.`,
      state: st,
      reason,
      badge: used ? "used" : null,
      mode: { kind: "item", id },
    });
  }
  return out;
}

/**
 * The Defend button: a stack that Stokes (FACTION_DWARVES 3: a Deepforge
 * native) shows it as Stoke, with the
 * Steam it would reach.
 */
function defendLook(
  state: BattleState,
  s: BattleStack | null,
): { label: string; rule: string } {
  const plain = "End the turn: +30% Defense until the stack's next turn.";
  if (s === null || !stokesOnDefend(s)) return { label: "Defend", rule: plain };
  const n = steamOf(s);
  const max = steamMax(state, s);
  const next = stokedSteam(state, s);
  return {
    label: "Stoke",
    rule:
      n >= max
        ? `Defend: +30% Defense until the stack's next turn. Its Steam is already ${max}, the most it holds.`
        : `Defend and stoke: +30% Defense until the stack's next turn, and Steam ${n === 0 ? "1" : `${n} grows to ${next}`} (at most ${max}). Its next Strike, a retaliation too, is x${100 + 50 * next}%.`,
  };
}

function turnActions(
  state: BattleState,
  s: BattleStack | null,
  ctx: BarContext,
): BarAction[] {
  const not = ctx.notTurnReason ?? "Not your turn";
  const defend = defendLook(state, s);
  let waitReason: string | null = null;
  if (!ctx.playerTurn) waitReason = not;
  else if (s?.waitedThisRound) waitReason = "Already waited this round";
  else if (s?.owedTurnRound === state.round)
    waitReason = "An extra turn: its own turn is still to come";
  else if (s && bears(s, "cannotWait")) {
    const c = s.conditions.find((x) => conditionKind(x.kind).cannotWait);
    waitReason = `${c ? conditionKind(c.kind).name : "An effect"} forbids waiting`;
  }
  return [
    {
      key: "wait",
      group: "turn",
      label: "Wait",
      hotkey: "W",
      icon: { drawn: "wait" },
      rule: "Act again later this round, after every stack that has not acted (slowest waiting stack first).",
      usage: "Once per round",
      state: waitReason === null ? "ready" : "blocked",
      reason: waitReason,
      badge: null,
    },
    {
      key: "defend",
      group: "turn",
      label: defend.label,
      hotkey: "D",
      icon: { drawn: "shield" },
      rule: defend.rule,
      usage: "Ends the turn",
      state: ctx.playerTurn ? "ready" : "blocked",
      reason: ctx.playerTurn ? null : not,
      badge: null,
    },
    {
      key: "undo",
      group: "turn",
      label: "Undo",
      hotkey: "U",
      icon: { drawn: "undo" },
      rule: "Take back your last action this round. Never across a round start, and never past an enemy hero's decision.",
      usage: "This round only",
      state: ctx.playerTurn && ctx.canUndo ? "ready" : "blocked",
      reason: !ctx.playerTurn
        ? not
        : ctx.canUndo
          ? null
          : "Nothing to take back this round",
      badge: null,
    },
    {
      key: "retreat",
      group: "turn",
      label: "Retreat",
      hotkey: "R",
      icon: { drawn: "retreat" },
      rule: "The hero leaves the army behind and waits in your tavern, artifacts and all.",
      usage: "Ends the battle as lost. You are asked first.",
      state: ctx.playerTurn && ctx.noRetreat === null ? "ready" : "blocked",
      reason: ctx.noRetreat ?? (ctx.playerTurn ? null : not),
      badge: null,
    },
  ];
}

/**
 * The action bar for the active stack: its own actions, its hero's, then
 * the turn's. Digits are given in bar order to the stack's and items'
 * actions (up to 9).
 */
export function actionBar(state: BattleState, ctx: BarContext): BarAction[] {
  const id = state.activeStackId;
  const s = id === null || state.winner !== null ? null : getStack(state, id);
  const out: BarAction[] = [];
  if (s !== null && ctx.side !== undefined && s.side !== ctx.side)
    out.push(...heroActions(state, ctx.side, ctx));
  else if (s !== null) {
    out.push(...abilityActions(state, s, ctx));
    const hex = shootHexAction(state, s, ctx);
    if (hex) out.push(hex);
    out.push(...pageActions(state, ctx));
    const h = heartenAction(state, s, ctx);
    if (h) out.push(h);
    out.push(...heroActions(state, s.side, ctx));
    // A siege's catapult (bead bzc.256): aimed on an attacker's turn.
    const cat = catapultBarAction(state, ctx);
    if (cat) out.push(cat);
  }
  out.push(...turnActions(state, s, ctx));
  let digit = 1;
  return out.map((a) => ({
    ...a,
    short: a.short ?? shortLabel(a.label),
    ...(a.hotkey === "" && digit <= 9 ? { hotkey: String(digit++) } : {}),
  }));
}

/** The longest line of a button label, in characters (UI2-05). */
export const LABEL_LINE = 11;

/**
 * A button's label from an action's full name (UI2-05): the name without
 * a leading article ("A Pinch of Sand" -> "Pinch of Sand", "The Bellhop's
 * Cap" -> "Bellhop's Cap"). The button wraps it at word breaks on at most
 * two lines of LABEL_LINE characters, so it is never cut; the full name is
 * in the hover card.
 */
export function shortLabel(name: string): string {
  const bare = name.replace(/^(A|An|The) (?=\S)/, "");
  return labelLines(bare).length <= 2 ? bare : name;
}

/** The label's lines when wrapped at word breaks to LABEL_LINE characters. */
export function labelLines(label: string): string[] {
  const lines: string[] = [];
  for (const word of label.split(" ")) {
    const last = lines[lines.length - 1];
    if (last !== undefined && last.length + 1 + word.length <= LABEL_LINE)
      lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

/** The bar action a key press means (case-insensitive), or null. */
export function actionForKey(
  bar: readonly BarAction[],
  key: string,
): BarAction | null {
  const k = key.toUpperCase();
  return bar.find((a) => a.hotkey === k) ?? null;
}

/** The tooltip lines of a bar action: rule, usage, then the reason. */
export function actionTooltip(a: BarAction): {
  readonly title: string;
  readonly lines: readonly string[];
  readonly reason: string | null;
} {
  return {
    title: `${a.label}${a.hotkey ? ` (${a.hotkey})` : ""}`,
    lines: [a.rule, a.usage].filter((x) => x !== ""),
    reason: a.reason,
  };
}
