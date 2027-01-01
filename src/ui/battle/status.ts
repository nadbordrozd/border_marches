/**
 * The battle status line (bead UI2-05, pure, unit tested): one sentence that
 * says what a click does right now, in every mode, as in Heroes' status
 * bar. "Move here (3 hexes)", "Attack Ogres: 52 damage, 2 killed · they
 * strike back: 30 damage, 1 killed", "Choose an enemy stack for Nettle (Esc
 * to cancel)", "Cast Nettle on Goblins · Goblins: −42 HP, 3 killed".
 *
 * The rules of the controls live in the battle's Keys help, not here.
 */

import {
  steamMax,
  activeStack,
  cannotWalk,
  getStack,
  steamOf,
  stokedSteam,
  stokesOnDefend,
} from "../../core/battle/index.ts";
import type { BattleStack, BattleState } from "../../core/battle/index.ts";
import type { HoverIntent } from "./intent.ts";
import type { CastPreview } from "./magic.ts";
import { canHearten } from "./targeting.ts";
import {
  conjugate,
  creatureName,
  strikeHeadline,
  summarizePreview,
} from "./preview.ts";

/**
 * The battle's Keys help (?): the controls, and the click rules the
 * bottom panel used to repeat.
 */
export const BATTLE_KEYS: ReadonlyArray<readonly [string, string]> = [
  [
    "Click",
    "What the status line says: a lit hex moves there; an enemy is attacked from the side the pointer is on, or shot; a ⇄ partner swaps places",
  ],
  ["Right-click", "A stack's details; leaves a chosen spell or act"],
  ["Hover", "An enemy shows the exact damage, kills and retaliation"],
  [
    "1–9, C, H",
    "The rail's pictures: abilities, pages, the Command, items, a Heartened stack's extra turn; point at one for its name and key",
  ],
  [
    "B",
    "Spellbook: a click on a spell with no target casts it; otherwise its targets glow and the click on one casts",
  ],
  [
    "E, F",
    "Echo or Fuel for the cast, as their buttons say (again over a target: the next effect on it)",
  ],
  ["W", "Wait: act again later this round"],
  [
    "D",
    "Defend: +30% Defense until the stack's next turn; a Deepforge native also Stokes: Steam +1, at most 3",
  ],
  ["U", "Take back the last action this round"],
  [
    "T",
    "Siege: aim the catapult (click a wall piece or the gate, or ↑ ↓ and Enter; 0 automatic)",
  ],
  ["Enter", "Use what is chosen; cast on the pointed target"],
  ["Backspace", "Back one target"],
  ["Esc", "Cancel the chosen spell or act; close a panel"],
  ["R", "Retreat: the army is lost, the hero waits in your tavern"],
  ["A", "Auto-combat on or off"],
  ["S", "Animation speed"],
  ["L", "What happened: the last blows and spells"],
  ["Space", "Skip the animation (so does a click)"],
  ["?", "This list"],
];

/**
 * The touch controls (bead bzc.223), listed on a touch screen above the
 * keys: a finger has no hover, so its first tap shows what a hover shows.
 */
export const BATTLE_TOUCH: ReadonlyArray<readonly [string, string]> = [
  [
    "Tap",
    "Show what it would do: the path, the side an attack comes from (tap another side of the enemy to change it), the damage, kills and retaliation",
  ],
  ["Tap again", "Do it: move, attack, shoot, use, cast on that target"],
  ["Long-press", "A stack's details, a button's card"],
  ["Drag", "Move a stack while deploying"],
];

/**
 * What the key list explains besides the keys, for a device without any
 * (bead bzc.286): the same rules under the names of the buttons.
 */
export const BATTLE_TOUCH_BUTTONS: ReadonlyArray<readonly [string, string]> = [
  [
    "Spells",
    "A tap on a spell with no target casts it; otherwise its targets glow: tap one to see the effect, again to cast",
  ],
  [
    "Echo, Fuel",
    "Before the target: Echo also makes one effect on it last longer; Fuel, once a battle, uses one up to double the spell",
  ],
  ["Wait", "Act again later this round"],
  [
    "Defend",
    "+30% Defense until the stack's next turn; a Deepforge native also Stokes: Steam +1, at most 3",
  ],
  ["Undo", "Take back the last action this round"],
  ["White flag", "Retreat: the army is lost, the hero waits in your tavern"],
  [
    "Catapult",
    "In a siege: aim it at a wall piece or the gate, or leave it on automatic",
  ],
  ["Back, Cancel", "Back one target; leave the chosen spell or act"],
  ["Auto", "The computer plays your side; tap again to take over"],
  ["Speed", "How fast the animations run; a tap on the field skips one"],
  ["Scroll", "What happened: the last blows and spells"],
];

/**
 * The keys to list: a touch-first device has no mouse, so its list leaves
 * out the mouse's rows (the touch controls above say the same by finger).
 */
export function battleKeys(
  touchFirst: boolean,
): ReadonlyArray<readonly [string, string]> {
  const mouse = new Set(["Click", "Right-click", "Hover"]);
  return touchFirst ? BATTLE_KEYS.filter(([k]) => !mouse.has(k)) : BATTLE_KEYS;
}

/** How the line is coloured. */
export type StatusTone =
  /** A click does something: move, cast, use. */
  | "go"
  /** A click attacks. */
  | "attack"
  /** Nothing to click here, or the click does nothing. */
  | "idle"
  /** The click is refused or changes nothing. */
  | "warn"
  /** The enemy (or the AI) is acting. */
  | "enemy";

export interface StatusLine {
  readonly text: string;
  readonly tone: StatusTone;
}

/**
 * A chosen spell, page, ability, Command or item act being aimed: what
 * the next click picks and what the pointer is on.
 */
export interface ActStatus {
  /** "Nettle", "Swear In", "Bomb". */
  readonly name: string;
  /** "Cast" for spells and pages; "Use" for abilities and acts. */
  readonly verb: "Cast" | "Use";
  /**
   * The next step's prompt ("Choose an enemy stack."), or null when every
   * target is chosen and the act waits for Enter.
   */
  readonly prompt: string | null;
  /**
   * Where the next pick is made: on the field, or on the parchment on the
   * rail (a spell's strip, bead bzc.234, or an act's box).
   */
  readonly pickIn: "field" | "strip" | "box";
  /** Valid targets of the next step on the field (0: nothing to aim at). */
  readonly valid: number | null;
  /** Why nothing can be aimed at, when `valid` is 0. */
  readonly noTarget: string | null;
  /** What the pointer is on. */
  readonly hover: ActHover;
}

export type ActHover =
  | { readonly kind: "none" }
  /**
   * A valid target: `what` names it ("Goblins", "this hex"); `preview` is
   * the rehearsal when this click completes the act, else null.
   */
  | {
      readonly kind: "target";
      readonly what: string;
      readonly preview: CastPreview | null;
      /** The click picks a stack whose condition is chosen next. */
      readonly thenCondition?: boolean;
    }
  /** A legal target on which the act would change nothing. */
  | {
      readonly kind: "no-effect";
      readonly what: string;
      readonly reason: string;
    }
  /** A hex that is no target of this step. */
  | { readonly kind: "invalid" };

/** What the screen is doing, for the status line. */
export type StatusMode =
  | { readonly kind: "over" }
  /** The enemy side's stack acts. */
  | { readonly kind: "enemy" }
  /** Auto-combat plays the player's side. */
  | { readonly kind: "auto" }
  /** The player's stack, but an animation is running. */
  | { readonly kind: "busy" }
  /** The player's turn, nothing chosen: the pointer's intent. */
  | {
      readonly kind: "turn";
      readonly intent: HoverIntent;
      /** A linked partner may be swapped with (Sworn). */
      readonly swaps: boolean;
      /** The attack is followed by a step (Hit and Run). */
      readonly stepAfter: number;
    }
  /** A spell or act is being aimed. */
  | { readonly kind: "act"; readonly act: ActStatus }
  /** Hit and Run: the step after the attack (hexes of the hovered step). */
  | { readonly kind: "after"; readonly hexes: number | null };

const lowerFirst = (s: string): string =>
  s.charAt(0).toLowerCase() + s.slice(1);
const plural = (n: number, one: string, many = `${one}s`): string =>
  `${n} ${n === 1 ? one : many}`;
const ESC = "(Esc to cancel)";

/** "Ogres ×12": the stack by name and count. */
function stackLabel(state: BattleState, id: string): string {
  const s = getStack(state, id);
  return `${creatureName(s.creature, s.count)} ×${s.count}`;
}

/**
 * What D does besides Defend for a stack that Stokes (FACTION_DWARVES 3):
 * "; D stokes: Steam 1 to 2", or that its Steam is full; "" for others.
 */
function stokeHint(state: BattleState, a: BattleStack): string {
  if (!stokesOnDefend(a)) return "";
  const n = steamOf(a);
  if (n >= steamMax(state, a)) return `; Steam ${n} is full, D only Defends`;
  return n === 0
    ? "; D stokes: Steam 1"
    : `; D stokes: Steam ${n} to ${stokedSteam(state, a)}`;
}

/** The sentence for the player's turn with nothing chosen. */
function turnLine(
  state: BattleState,
  mode: Extract<StatusMode, { kind: "turn" }>,
): StatusLine {
  const it = mode.intent;
  const a = activeStack(state);
  const who = a ? stackLabel(state, a.id) : "";
  switch (it.kind) {
    case "move": {
      const n = it.path.length;
      return { text: `Move here (${plural(n, "hex", "hexes")})`, tone: "go" };
    }
    case "swap":
      return {
        text: `Swap places with the ${creatureName(it.partner.creature, it.partner.count)} (in place of the walk; ends the turn)`,
        tone: "go",
      };
    case "attack": {
      const s = summarizePreview(state, it.preview);
      const parts: string[] = [];
      let head = `${s.verb} ${s.target}`;
      if (it.action.swapWith !== undefined) {
        const p = getStack(state, it.action.swapWith);
        head = `Swap with the ${creatureName(p.creature, p.count)}, then ${lowerFirst(head)}`;
      }
      const target = getStack(state, it.action.targetId);
      const they = target.count === 1 ? "it" : "they";
      const strikes = conjugate("strike", target.count);
      const opening =
        s.firstStrike && s.retaliation
          ? `${they} ${strikes} first: ${strikeHeadline(s.retaliation)}`
          : null;
      if (s.strike === null) {
        parts.push(head);
        if (opening !== null) parts.push(opening);
        parts.push(s.noStrike ?? "it never lands");
        return { text: parts.join(" · "), tone: "warn" };
      }
      if (opening !== null)
        parts.push(head, opening, `then ${strikeHeadline(s.strike)}`);
      else {
        parts.push(`${head}: ${strikeHeadline(s.strike)}`);
        if (s.retaliation)
          parts.push(
            `${they} ${strikes} back: ${strikeHeadline(s.retaliation)}`,
          );
        else parts.push(s.noRetaliation ?? "No retaliation");
      }
      // The status line is one line: several are only counted (the tooltip
      // lists them).
      if (s.others.length === 1) parts.push(...s.others);
      else if (s.others.length > 1)
        parts.push(`${s.others.length} more stacks struck`);
      const first = s.statuses[0];
      if (first !== undefined) parts.push(first);
      if (s.returns) parts.push("then runs back");
      if (it.action.type === "attack" && mode.stepAfter > 0)
        parts.push("then choose where to step");
      return { text: parts.join(" · "), tone: "attack" };
    }
    case "out-of-reach":
      return {
        text: `${stackLabel(state, it.stack.id)}: out of reach this turn`,
        tone: "warn",
      };
    case "inspect":
      return {
        text: `${stackLabel(state, it.stack.id)} · right-click for details`,
        tone: "idle",
      };
    case "none":
      // A Stuck stack, or the Dragons' Afters turn, cannot walk.
      if (a !== null && cannotWalk(state, a))
        return {
          text: `${who}: ${a.aftersRound === state.round ? "Afters, no walking" : "cannot walk this turn"}; click an enemy to attack${stokeHint(state, a)}`,
          tone: "idle",
        };
      return {
        text: `${who}: click a lit hex to move or an enemy to attack${mode.swaps ? ", or a ⇄ partner to swap" : ""}${a !== null ? stokeHint(state, a) : ""}${canHearten(state) ? "; Extra turn lets it act twice" : ""}`,
        tone: "idle",
      };
  }
}

/** "Click an enemy stack for Nettle", or "Nettle: click a stack, then ...". */
function promptFor(name: string, prompt: string): string {
  const p = prompt.replace(/[.:]\s*$/, "");
  // A plain "Choose X" or "Click X" reads best with the act's name after it.
  if (/^(Choose|Click) [^,:;.]+$/.test(p) && !/ It may /.test(p))
    return `${p} for ${name}`;
  return `${name}: ${lowerFirst(p)}`;
}

function actLine(a: ActStatus): StatusLine {
  const h = a.hover;
  if (a.prompt === null)
    return {
      text: `Enter: ${lowerFirst(a.verb)} ${a.name} (Backspace goes back, Esc cancels)`,
      tone: "go",
    };
  if (a.valid === 0 && a.pickIn === "field")
    return {
      text: `${a.name} has nothing to aim at: ${a.noTarget ?? "No valid target"} ${ESC}`,
      tone: "warn",
    };
  if (h.kind === "no-effect")
    return {
      text: `No effect on ${h.what}: ${h.reason}`,
      tone: "warn",
    };
  if (h.kind === "target") {
    if (h.thenCondition)
      return {
        text: `Pick ${h.what}, then one effect on it, for ${a.name}`,
        tone: "go",
      };
    if (h.preview === null)
      return {
        text: `Pick ${h.what} for ${a.name}, then the next target`,
        tone: "go",
      };
    if (!h.preview.legal)
      return {
        text: `Cannot ${lowerFirst(a.verb)} ${a.name} on ${h.what}: ${h.preview.message ?? "refused"}`,
        tone: "warn",
      };
    const effect = h.preview.summary.slice(0, 2).join("; ");
    const on = h.what === "" ? "" : ` on ${h.what}`;
    return {
      text: `${a.verb} ${a.name}${on}${effect ? ` · ${effect}` : ""}`,
      tone: "go",
    };
  }
  // Bead bzc.234: say what to do, not where a panel is ("tap" by finger).
  const where = a.pickIn === "field" ? "" : ": click one on the parchment";
  // A pick on the field names the click itself ("tap" by finger).
  const prompt =
    a.pickIn === "field" ? a.prompt.replace(/^Choose /, "Click ") : a.prompt;
  return {
    text: `${promptFor(a.name, prompt)}${where} ${ESC}`,
    tone: "idle",
  };
}

/** How to skip what plays while the player has no order to give (bzc.299). */
const SKIP_HINT = " · click or Space skips the animation";

/** The status line for the screen's mode. */
export function statusLine(state: BattleState, mode: StatusMode): StatusLine {
  const a = activeStack(state);
  switch (mode.kind) {
    case "over":
      return { text: "The battle is over.", tone: "idle" };
    case "enemy":
      return {
        text: `Enemy turn${a ? `: ${stackLabel(state, a.id)}` : ""}${SKIP_HINT}`,
        tone: "enemy",
      };
    case "auto":
      return {
        text: `Auto-combat plays your side${a ? `: ${stackLabel(state, a.id)}` : ""} (A takes over)${SKIP_HINT}`,
        tone: "enemy",
      };
    case "busy":
      return {
        text: "Wait for the animation (click or Space skips it)",
        tone: "idle",
      };
    case "turn":
      return turnLine(state, mode);
    case "act":
      return actLine(mode.act);
    case "after":
      return mode.hexes === null
        ? {
            text: "Click a green hex to step there after the attack, or Enter to stay (Esc cancels the attack)",
            tone: "idle",
          }
        : {
            text: `Attack, then step here (${plural(mode.hexes, "hex", "hexes")})`,
            tone: "attack",
          };
  }
}
