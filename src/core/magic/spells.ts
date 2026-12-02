/**
 * The battle spells of CONTENT_SPELLS.md section 3 (fifty, ten per school),
 * the naval Tidal Wave (NAVAL 7.2, bead bzc.154; drawn only on naval maps)
 * plus the faction pages the faction documents define by their RULES_V2
 * 2.4 budget (Mend, Thunderclap, War Paint, Last Breath; not in the guild
 * pool). Each spell is data (school, tier, mana, target rule, what Fuel
 * doubles, its Power scaling) plus a resolve function written only in the
 * verbs of the grammar ({@link Effects}).
 *
 * Spells are registered as acts of kind "cast" under their own id
 * (registry.ts), so hero pages, scrolls and creature casters all cast the
 * same definition. {@link registerSpells} is idempotent.
 */

import {
  conditionKind,
  getStack,
  groundAt,
  hasAct,
  isAlive,
  neighbors,
  registerAct,
  registerEffect,
  stepHex,
} from "../battle/index.ts";
import type {
  ActTarget,
  BattleState,
  CastContext,
  Effects,
  Gate,
  Hex,
  School,
  StackId,
} from "../battle/index.ts";
import { CONCH_SUMMON_HP } from "../../data/naval.ts";
import {
  HERMIT_CRAB,
  MAX_SIZE,
  SHADE,
  SEEDLING,
  registerMagicKinds,
} from "./kinds.ts";
import {
  AREA_RADIUS,
  TARGET_COUNT,
  adjacentStacks,
  casterSide,
  conditionOf,
  choiceOf,
  discHexes,
  findCondition,
  hexOf,
  isBlockingHex,
  linkedStacks,
  isFreeHex,
  isFreeHexFor,
  ownRemains,
  ruleCandidates,
  ruleTouches,
  rowHexes,
  sideStacks,
  stackOf,
  stacksOn,
  targetRuleError,
} from "./targets.ts";
import type { TargetRule } from "./targets.ts";

/** One battle spell (RULES_V2 2.2). */
export interface SpellDef {
  readonly id: string;
  readonly name: string;
  readonly school: School;
  readonly tier: 1 | 2 | 3 | 4 | 5;
  readonly mana: number;
  readonly target: TargetRule;
  /** What Fuel doubles ("The Harm"), or null: it cannot be Fuelled. */
  readonly fuel: string | null;
  /** One of the five condition tools (RULES_V2 2.7). */
  readonly tool?: boolean;
  /** In the guild and shrine pool (default true). */
  readonly pool?: boolean;
  /** Drawn only on naval maps (NAVAL 7.5, bead bzc.154). */
  readonly naval?: boolean;
  /** The scaling number as base + per x P, for display. */
  readonly scale?: { readonly base: number; readonly per: number };
  /**
   * The effect at Power `p` in one short plain sentence with its numbers
   * (bead bzc.235): what every card and list shows.
   */
  text(p: number): string;
  /**
   * The details behind {@link text}, for the full card: condition and
   * keyword names, riders, revives, gates. Absent when the sentence says
   * it all.
   */
  more?(p: number): string;
  /** Requirements beyond the target rule (law 3). */
  check?(
    state: BattleState,
    actorId: StackId,
    targets: readonly ActTarget[],
  ): string | null;
  /** Stacks touched, when not the target rule's default. */
  touches?(
    state: BattleState,
    actorId: StackId,
    targets: readonly ActTarget[],
  ): StackId[];
  resolve(
    fx: Effects,
    actorId: StackId,
    targets: readonly ActTarget[],
    cast: CastContext,
  ): void;
}

/** base + per x P. */
export function scaled(base: number, per: number, p: number): number {
  return base + per * p;
}

/** A Fuelled size: doubled, or tripled with Bonfire (fuel-triples). */
function dbl(x: number, c: CastContext): number {
  return c.fuelled ? (c.fuelFactor ?? 2) * x : x;
}

function bears(fx: Effects, id: StackId, kind: string): boolean {
  return fx.stack(id).conditions.some((c) => c.kind === kind);
}

function endKind(fx: Effects, id: StackId, kind: string): void {
  const c = fx.stack(id).conditions.find((x) => x.kind === kind);
  if (c) fx.endCondition(id, c.uid);
}

function hpGate(max: number): Gate {
  return { measure: "hp", max };
}

/** A Hold's gate: base, doubled by Fuel. */
function holdGate(base: number, c: CastContext): Gate {
  return hpGate(dbl(base, c));
}

function capped(kind: string, size: number): number {
  const m = MAX_SIZE[kind];
  return m === undefined ? size : Math.min(m, size);
}

/** Adds a sized condition; the size counts Fuel and the kind's cap. */
function addSized(
  fx: Effects,
  target: StackId,
  kind: string,
  size: number,
  clock: number,
): void {
  const s = capped(kind, size);
  const m = MAX_SIZE[kind];
  fx.addCondition(target, {
    kind,
    size: s,
    clock,
    ...(m !== undefined ? { maxSize: m } : {}),
  });
}

function summonBudget(
  creature: { readonly hp: number },
  budget: number,
): number {
  return Math.max(1, Math.floor(budget / creature.hp));
}

function freeNow(fx: Effects, h: Hex): boolean {
  return isFreeHex(fx.state, h);
}

const n = scaled;

// ---------------------------------------------------------------------------
// Bloom: healing, summoning, effects that grow

const BLOOM: SpellDef[] = [
  {
    id: "poultice",
    name: "Poultice",
    school: "bloom",
    tier: 1,
    mana: 4,
    target: "stack",
    fuel: "The heal",
    scale: { base: 20, per: 10 },
    text: (p) => `Heals one stack for ${n(20, 10, p)} HP.`,
    more: () => "Also cures Venomed. It does not revive dead creatures.",
    resolve(fx, _a, t, c) {
      const id = stackOf(t[0]);
      fx.heal(id, dbl(n(20, 10, c.power), c));
      endKind(fx, id, "venomed");
    },
  },
  {
    id: "thornskin",
    name: "Thornskin",
    school: "bloom",
    tier: 1,
    mana: 4,
    target: "stack",
    fuel: "Thorned's size",
    scale: { base: 6, per: 3 },
    text: (p) =>
      `For 3 rounds, anything that hits one stack in melee takes ${n(6, 3, p)} damage back.`,
    more: (p) => `The stack is Thorned ${n(6, 3, p)}.`,
    resolve(fx, _a, t, c) {
      addSized(fx, stackOf(t[0]), "thorned", dbl(n(6, 3, c.power), c), 3);
    },
  },
  {
    id: "nettle",
    name: "Nettle",
    school: "bloom",
    tier: 1,
    mana: 4,
    target: "stack",
    fuel: "The Harm",
    scale: { base: 12, per: 6 },
    text: (p) =>
      `Deals ${n(12, 6, p)} damage to one stack and lowers its Defense by 2 for 3 rounds.`,
    more: () => "The Defense loss is Venomed 2.",
    resolve(fx, _a, t, c) {
      const id = stackOf(t[0]);
      fx.harm(id, n(12, 6, c.power), { fuelled: c.fuelled });
      if (fx.isAlive(id)) addSized(fx, id, "venomed", 2, 3);
    },
  },
  {
    id: "feed",
    name: "Feed",
    school: "bloom",
    tier: 2,
    mana: 7,
    target: "condition",
    fuel: null,
    tool: true,
    text: () => "The number of one condition grows by half.",
    more: () =>
      "Condition tool: its size grows by half, rounded up, never past its maximum. Not Holds.",
    check(state, _a, t) {
      const ref = conditionOf(t[0]);
      const c = findCondition(state, ref.stack, ref.uid);
      if (!c || c.size <= 0) return "choose a condition with a size";
      return c.hold ? "a Hold cannot be fed" : null;
    },
    resolve(fx, _a, t) {
      const ref = conditionOf(t[0]);
      fx.feedCondition(ref.stack, ref.uid);
    },
  },
  {
    id: "regrow",
    name: "Regrow",
    school: "bloom",
    tier: 2,
    mana: 8,
    target: "stack",
    fuel: "The heal",
    scale: { base: 30, per: 15 },
    text: (p) =>
      `Heals one stack for ${n(30, 15, p)} HP and brings back dead creatures.`,
    more: () => "It revives: fallen creatures of the stack come back.",
    resolve(fx, _a, t, c) {
      fx.heal(stackOf(t[0]), dbl(n(30, 15, c.power), c), { revive: true });
    },
  },
  {
    id: "sprout",
    name: "Sprout",
    school: "bloom",
    tier: 2,
    mana: 7,
    target: "freeHex",
    fuel: "The summon budget",
    scale: { base: 30, per: 15 },
    text: (p) =>
      `Summons ${Math.max(1, Math.floor(n(30, 15, p) / SEEDLING.hp))} Seedlings on an empty hex to fight for you.`,
    more: (p) => `Seedlings worth ${n(30, 15, p)} HP, ${SEEDLING.hp} HP each.`,
    resolve(fx, _a, t, c) {
      const budget = dbl(n(30, 15, c.power), c);
      fx.summon(SEEDLING, summonBudget(SEEDLING, budget), hexOf(t[0]), {
        side: c.side,
      });
    },
  },
  {
    id: "bramble-row",
    name: "Bramble Row",
    school: "bloom",
    tier: 3,
    mana: 10,
    target: "line3",
    fuel: "The brambles' size",
    scale: { base: 9, per: 4 },
    text: (p) =>
      `Grows brambles on 3 hexes in a line for 3 rounds: ${n(9, 4, p)} damage to any stack that steps in.`,
    more: () =>
      "A stack in the brambles also loses 1 Speed (Slowed 1), and is hurt again if it starts its turn there.",
    resolve(fx, _a, t, c) {
      const size = dbl(n(9, 4, c.power), c);
      for (const target of t)
        fx.addGround({ hex: hexOf(target), kind: "brambles", size, clock: 3 });
    },
  },
  {
    id: "ripen",
    name: "Ripen",
    school: "bloom",
    tier: 3,
    mana: 9,
    target: "stack",
    fuel: "Ripening's size",
    text: () =>
      "One stack deals 20% more damage for 3 rounds, growing by 10% each turn.",
    more: () => "The stack is Ripening 20.",
    resolve(fx, _a, t, c) {
      addSized(fx, stackOf(t[0]), "ripening", dbl(20, c), 3);
    },
  },
  {
    id: "orchard-day",
    name: "Orchard Day",
    school: "bloom",
    tier: 4,
    mana: 14,
    target: "allFriendly",
    fuel: "Mending's size",
    scale: { base: 10, per: 4 },
    text: (p) =>
      `All your stacks heal ${n(10, 4, p)} HP at the start of each of their turns, for 3 rounds.`,
    more: (p) => `Mending ${n(10, 4, p)}: the healing revives dead creatures.`,
    resolve(fx, _a, _t, c) {
      const size = dbl(n(10, 4, c.power), c);
      for (const id of sideStacks(fx.state, c.side))
        addSized(fx, id, "mending", size, 3);
    },
  },
  {
    id: "second-spring",
    name: "Second Spring",
    school: "bloom",
    tier: 5,
    mana: 20,
    target: "allFriendly",
    fuel: "The heal",
    scale: { base: 54, per: 21 },
    text: (p) =>
      `All your stacks heal ${n(54, 21, p)} HP and bring back dead creatures.`,
    more: () => "A stack with Mending heals twice as much.",
    resolve(fx, _a, _t, c) {
      const x = dbl(n(54, 21, c.power), c);
      for (const id of sideStacks(fx.state, c.side)) {
        fx.heal(id, bears(fx, id, "mending") ? 2 * x : x, { revive: true });
      }
    },
  },
];

// ---------------------------------------------------------------------------
// Accord: links, Turned, guarding, swaps

function friendlyAdjacent(
  state: BattleState,
  id: StackId,
  side: string,
): StackId[] {
  return adjacentStacks(state, id).filter(
    (x) => getStack(state, x).side === side,
  );
}

const ACCORD: SpellDef[] = [
  {
    id: "close-ranks",
    name: "Close Ranks",
    school: "accord",
    tier: 1,
    mana: 4,
    // Bead bzc.235: friendly stacks only (was any stack).
    target: "friendly",
    fuel: "Shielded's size",
    text: () =>
      "Your stack and your stacks next to it get +2 Defense for 3 rounds.",
    more: () => "They are Shielded 2.",
    touches(state, a, t) {
      const id = stackOf(t[0]);
      return [id, ...friendlyAdjacent(state, id, casterSide(state, a))];
    },
    resolve(fx, _a, t, c) {
      const id = stackOf(t[0]);
      const ids = [id, ...friendlyAdjacent(fx.state, id, c.side)];
      for (const x of ids) addSized(fx, x, "shielded", dbl(2, c), 3);
    },
  },
  {
    id: "change-places",
    name: "Change Places",
    school: "accord",
    tier: 1,
    mana: 5,
    target: "twoFriendly",
    fuel: null,
    text: () => "Two of your stacks swap places.",
    resolve(fx, _a, t) {
      fx.swap(stackOf(t[0]), stackOf(t[1]));
    },
  },
  {
    id: "soft-words",
    name: "Soft Words",
    school: "accord",
    tier: 1,
    mana: 4,
    // Bead bzc.235: moved from tier 2 (mana 6, Mollified 30, any stack) to
    // be Accord's plain level-1 weakening page; tier 1's percentage is 25.
    target: "enemy",
    fuel: "Mollified's size",
    text: () =>
      "An enemy stack deals 25% less damage with its attacks for 3 rounds.",
    more: () => "It is Mollified 25.",
    resolve(fx, _a, t, c) {
      addSized(fx, stackOf(t[0]), "mollified", dbl(25, c), 3);
    },
  },
  {
    id: "scapegoat",
    name: "Scapegoat",
    school: "accord",
    // Bead bzc.235: moved up from tier 1 (mana 4): a two-pick link is not a
    // first page.
    tier: 2,
    mana: 7,
    target: "twoFriendly",
    fuel: null,
    text: () =>
      "For 3 rounds, damage to one of your stacks hits another of your stacks instead.",
    more: () =>
      "Pick the stack to protect, then the one that takes its blows (a Scapegoat link); the blows arrive as Harm.",
    resolve(fx, _a, t) {
      fx.link(stackOf(t[0]), stackOf(t[1]), {
        kind: "scapegoat",
        clock: 3,
      });
    },
  },
  {
    id: "share",
    name: "Share",
    school: "accord",
    tier: 2,
    mana: 7,
    target: "share",
    fuel: null,
    tool: true,
    text: () =>
      "Copies a condition from a linked stack onto every stack it is linked to.",
    more: () => "Condition tool. Not Holds or links.",
    resolve(fx, _a, t) {
      const ref = conditionOf(t[0]);
      for (const to of linkedStacks(fx.state, ref.stack))
        fx.copyCondition(ref.stack, ref.uid, to);
    },
  },
  {
    id: "sign-here",
    name: "Sign Here",
    school: "accord",
    tier: 2,
    mana: 8,
    target: "enemy",
    fuel: "The gate",
    scale: { base: 75, per: 25 },
    text: (p) =>
      `An enemy stack of up to ${n(75, 25, p)} HP fights for you for 1 round.`,
    more: (p) =>
      `It is Turned, a Hold; a bigger stack is not affected (gate ${n(75, 25, p)} HP).`,
    resolve(fx, _a, t, c) {
      fx.addCondition(stackOf(t[0]), {
        kind: "turned",
        clock: 1,
        gate: holdGate(n(75, 25, c.power), c),
      });
    },
  },
  {
    id: "sanctuary-oath",
    name: "Sanctuary Oath",
    school: "accord",
    tier: 3,
    mana: 10,
    target: "stack",
    fuel: "Warded's size",
    text: () =>
      "One stack and your stacks next to it take 30% less damage from spells and fire for 3 rounds.",
    more: () => "They are Warded 30: it cuts Harm, not attacks.",
    touches(state, a, t) {
      const id = stackOf(t[0]);
      return [id, ...friendlyAdjacent(state, id, casterSide(state, a))];
    },
    resolve(fx, _a, t, c) {
      const id = stackOf(t[0]);
      const ids = [id, ...friendlyAdjacent(fx.state, id, c.side)];
      for (const x of ids) addSized(fx, x, "warded", dbl(30, c), 3);
    },
  },
  {
    id: "take-heart",
    name: "Take Heart",
    school: "accord",
    tier: 3,
    mana: 11,
    target: "friendly",
    fuel: null,
    text: () => "Your stack may take one extra turn in the next 3 rounds.",
    more: () => "It is Heartened, and stops being Shaken.",
    resolve(fx, _a, t) {
      const id = stackOf(t[0]);
      endKind(fx, id, "shaken");
      fx.addCondition(id, { kind: "heartened", clock: 3 });
    },
  },
  {
    id: "change-of-heart",
    name: "Change of Heart",
    school: "accord",
    tier: 4,
    mana: 14,
    target: "enemy",
    fuel: "The gate",
    scale: { base: 150, per: 50 },
    text: (p) =>
      `An enemy stack of up to ${n(150, 50, p)} HP fights for you for 2 rounds.`,
    more: (p) =>
      `It is Turned, a Hold; a bigger stack is not affected (gate ${n(150, 50, p)} HP).`,
    resolve(fx, _a, t, c) {
      fx.addCondition(stackOf(t[0]), {
        kind: "turned",
        clock: 2,
        gate: holdGate(n(150, 50, c.power), c),
      });
    },
  },
  {
    id: "the-long-table",
    name: "The Long Table",
    school: "accord",
    tier: 5,
    mana: 18,
    target: "friendly",
    fuel: null,
    text: () =>
      "Copies every boon on one of your stacks onto your stacks next to it.",
    more: () => "Holds and links are not copied.",
    touches(state, a, t) {
      const id = stackOf(t[0]);
      return [id, ...friendlyAdjacent(state, id, casterSide(state, a))];
    },
    resolve(fx, _a, t, c) {
      const id = stackOf(t[0]);
      const boons = fx
        .stack(id)
        .conditions.filter(
          (x) => x.polarity === "boon" && !x.hold && x.link === null,
        )
        .map((x) => x.uid);
      for (const to of friendlyAdjacent(fx.state, id, c.side)) {
        for (const uid of boons) {
          if (fx.isAlive(id)) fx.copyCondition(id, uid, to);
        }
      }
    },
  },
];

// ---------------------------------------------------------------------------
// Clock: turn order, extra and delayed turns, clocks, scheduled events

const CLOCK: SpellDef[] = [
  {
    id: "first-bell",
    name: "First Bell",
    school: "clock",
    tier: 1,
    mana: 4,
    target: "stack",
    fuel: null,
    text: () => "One stack acts first each round for 2 rounds.",
    more: () => "It is Hastened, and stops being Delayed.",
    resolve(fx, _a, t) {
      const id = stackOf(t[0]);
      endKind(fx, id, "delayed");
      fx.addCondition(id, { kind: "hastened", clock: 2 });
    },
  },
  {
    id: "late-bell",
    name: "Late Bell",
    school: "clock",
    tier: 1,
    mana: 4,
    target: "stack",
    fuel: null,
    text: () => "One stack acts last each round for 2 rounds and cannot wait.",
    more: () => "It is Delayed, and stops being Hastened.",
    resolve(fx, _a, t) {
      const id = stackOf(t[0]);
      endKind(fx, id, "hastened");
      fx.addCondition(id, { kind: "delayed", clock: 2 });
    },
  },
  {
    id: "appointment",
    name: "Appointment",
    school: "clock",
    tier: 1,
    mana: 5,
    target: "stack",
    fuel: "The Harm",
    scale: { base: 24, per: 12 },
    text: (p) =>
      `At the start of next round, one stack takes ${n(24, 12, p)} damage.`,
    resolve(fx, _a, t, c) {
      fx.schedule({
        round: fx.round + 1,
        phase: "start",
        side: c.side,
        effect: {
          id: "spell:appointment",
          args: {
            target: stackOf(t[0]),
            x: n(24, 12, c.power),
            fuelled: c.fuelled,
          },
        },
      });
    },
  },
  {
    id: "wind",
    name: "Wind",
    school: "clock",
    tier: 2,
    mana: 7,
    target: "wind",
    fuel: null,
    tool: true,
    text: () => "Makes a condition last 2 rounds longer or 2 rounds shorter.",
    more: () =>
      "Condition tool: at most 9 rounds; at 0 it runs out at once. Holds can only be shortened.",
    resolve(fx, _a, t) {
      const ref = conditionOf(t[0]);
      fx.windCondition(ref.stack, ref.uid, choiceOf(t[1]) === "+2" ? 2 : -2);
    },
  },
  {
    id: "treacle",
    name: "Treacle",
    school: "clock",
    tier: 2,
    mana: 7,
    target: "area1",
    fuel: "Slowed's size",
    text: () =>
      "Every stack on a hex and the 6 around it loses 1 Speed for 3 rounds, friend or foe.",
    more: () => "They are Slowed 1.",
    resolve(fx, _a, t, c) {
      for (const id of stacksOn(fx.state, discHexes(hexOf(t[0]), 1)))
        addSized(fx, id, "slowed", dbl(1, c), 3);
    },
  },
  {
    id: "quick-march",
    name: "Quick March",
    school: "clock",
    tier: 2,
    mana: 8,
    target: "allFriendly",
    fuel: "Quickened's size",
    text: () => "All your stacks get +1 Speed for 2 rounds.",
    more: () => "They are Quickened 1.",
    resolve(fx, _a, _t, c) {
      for (const id of sideStacks(fx.state, c.side))
        addSized(fx, id, "quickened", dbl(1, c), 2);
    },
  },
  {
    id: "encore",
    name: "Encore",
    school: "clock",
    tier: 3,
    mana: 9,
    target: "active",
    fuel: null,
    text: () =>
      "Your stack about to act takes an extra turn right after this one, then acts last for 2 rounds.",
    more: () => "Afterwards it is Delayed.",
    resolve(fx, a) {
      fx.extraTurn(a);
      fx.addCondition(a, { kind: "delayed", clock: 2 });
    },
  },
  {
    id: "forced-march",
    name: "Forced March",
    school: "clock",
    tier: 3,
    mana: 10,
    target: "allFriendly",
    fuel: null,
    text: () => "All your stacks act first each round for 2 rounds.",
    more: () => "They are Hastened.",
    resolve(fx, _a, _t, c) {
      for (const id of sideStacks(fx.state, c.side))
        fx.addCondition(id, { kind: "hastened", clock: 2 });
    },
  },
  {
    id: "deadline",
    name: "Deadline",
    school: "clock",
    tier: 4,
    mana: 14,
    target: "stack",
    fuel: "Reckoning's size",
    scale: { base: 75, per: 30 },
    text: (p) => `In 2 rounds, one stack takes ${n(75, 30, p)} damage.`,
    more: (p) =>
      `A Reckoning debt of ${n(75, 30, p)}: it falls due when the 2 rounds run out; ended early, it deals nothing.`,
    resolve(fx, _a, t, c) {
      addSized(fx, stackOf(t[0]), "reckoning", dbl(n(75, 30, c.power), c), 2);
    },
  },
  {
    id: "double-time",
    name: "Double Time",
    school: "clock",
    tier: 5,
    mana: 20,
    target: "allFriendly",
    fuel: null,
    text: () => "Each of your stacks may take an extra turn this round.",
    more: () => "They are Heartened for 1 round.",
    resolve(fx, _a, _t, c) {
      for (const id of sideStacks(fx.state, c.side))
        fx.addCondition(id, { kind: "heartened", clock: 1 });
    },
  },
];

// ---------------------------------------------------------------------------
// Hush: remains, drain, debts, switching off

/** Raises a summon on remains: refused (remains kept) if the hex is taken. */
function raise(
  fx: Effects,
  h: Hex,
  side: CastContext["side"],
  pick: (remains: NonNullable<ReturnType<typeof groundAt>>["remains"]) => {
    creature: Parameters<Effects["summon"]>[0];
    count: number;
  } | null,
): StackId | null {
  const g = groundAt(fx.state, h);
  if (!g || g.class !== "remains" || !g.remains) return null;
  if (!freeNow(fx, h)) return null;
  const choice = pick(g.remains);
  if (!choice) return null;
  const living = fx.state.stacks.filter(
    (s) => isAlive(s) && s.owner === side,
  ).length;
  if (living >= 10) return null;
  fx.useRemains(h);
  return fx.summon(choice.creature, choice.count, h, { side });
}

const HUSH: SpellDef[] = [
  {
    id: "hush-now",
    name: "Hush Now",
    school: "hush",
    tier: 1,
    mana: 4,
    target: "stack",
    fuel: null,
    text: () => "One stack cannot shoot for 2 rounds.",
    more: () => "It is Hushed.",
    resolve(fx, _a, t) {
      fx.addCondition(stackOf(t[0]), { kind: "hushed", clock: 2 });
    },
  },
  {
    id: "on-credit",
    name: "On Credit",
    school: "hush",
    tier: 1,
    mana: 4,
    target: "stack",
    fuel: "The heal (not the debt)",
    scale: { base: 25, per: 12 },
    text: (p) =>
      `Heals one stack for ${n(25, 12, p)} HP now, but it takes ${n(25, 12, p)} damage in 3 rounds.`,
    more: () =>
      "The heal revives. The payback is a Reckoning debt: ended early, it deals nothing.",
    resolve(fx, _a, t, c) {
      const id = stackOf(t[0]);
      const x = n(25, 12, c.power);
      fx.heal(id, dbl(x, c), { revive: true });
      addSized(fx, id, "reckoning", x, 3);
    },
  },
  {
    id: "bad-omen",
    name: "Bad Omen",
    school: "hush",
    tier: 1,
    mana: 4,
    target: "stack",
    fuel: "Jinxed's size",
    text: () =>
      "One stack takes 25% more damage from attacks and cannot strike back, for 3 rounds.",
    more: () => "It is Jinxed 25.",
    resolve(fx, _a, t, c) {
      addSized(fx, stackOf(t[0]), "jinxed", dbl(25, c), 3);
    },
  },
  {
    id: "pass-on",
    name: "Pass On",
    school: "hush",
    tier: 2,
    mana: 7,
    target: "passOn",
    fuel: null,
    tool: true,
    text: () => "Moves a bane from one stack to a stack next to it.",
    more: () =>
      "Condition tool. If the new stack refuses it, it stays where it was.",
    resolve(fx, _a, t) {
      const ref = conditionOf(t[0]);
      fx.moveCondition(ref.stack, ref.uid, stackOf(t[1]));
    },
  },
  {
    id: "lullaby",
    name: "Lullaby",
    school: "hush",
    tier: 2,
    mana: 8,
    target: "stack",
    fuel: "The gate",
    scale: { base: 75, per: 25 },
    text: (p) =>
      `Puts a stack of up to ${n(75, 25, p)} HP to sleep for 2 rounds.`,
    more: () =>
      "It is Asleep, a Hold: it cannot act or strike back, and any damage wakes it.",
    resolve(fx, _a, t, c) {
      fx.addCondition(stackOf(t[0]), {
        kind: "asleep",
        clock: 2,
        gate: holdGate(n(75, 25, c.power), c),
      });
    },
  },
  {
    id: "second-shift",
    name: "Second Shift",
    school: "hush",
    tier: 2,
    mana: 7,
    target: "remains",
    fuel: "The summon budget",
    scale: { base: 30, per: 15 },
    text: (p) =>
      `Raises ${Math.max(1, Math.floor(n(30, 15, p) / SHADE.hp))} Shades from the remains of one of your fallen stacks.`,
    more: (p) => `Shades worth ${n(30, 15, p)} HP, ${SHADE.hp} HP each.`,
    check(state, _a, t) {
      return isFreeHex(state, hexOf(t[0])) ? null : "a stack stands on it";
    },
    resolve(fx, _a, t, c) {
      const budget = dbl(n(30, 15, c.power), c);
      raise(fx, hexOf(t[0]), c.side, () => ({
        creature: SHADE,
        count: Math.max(1, Math.floor(budget / SHADE.hp)),
      }));
    },
  },
  {
    id: "leech-line",
    name: "Leech Line",
    school: "hush",
    tier: 3,
    mana: 10,
    target: "enemyFriendly",
    fuel: "Leeched's size",
    scale: { base: 15, per: 7 },
    text: (p) =>
      `For 3 rounds, an enemy stack loses ${n(15, 7, p)} HP each turn and one of your stacks heals that much.`,
    more: () =>
      "Pick the enemy first, then your stack (a Leeched link). The healing revives.",
    resolve(fx, _a, t, c) {
      fx.link(stackOf(t[0]), stackOf(t[1]), {
        kind: "leeched",
        size: dbl(n(15, 7, c.power), c),
        clock: 3,
      });
    },
  },
  {
    id: "curtain-call",
    name: "Curtain Call",
    school: "hush",
    tier: 3,
    mana: 11,
    target: "remains",
    fuel: "The summon budget",
    scale: { base: 40, per: 20 },
    text: (p) =>
      `Raises ${n(40, 20, p)} HP worth of one of your fallen creatures from its remains.`,
    more: () => "The remains must be of your side, on an empty hex.",
    check(state, _a, t) {
      return isFreeHex(state, hexOf(t[0])) ? null : "a stack stands on it";
    },
    resolve(fx, _a, t, c) {
      const budget = dbl(n(40, 20, c.power), c);
      raise(fx, hexOf(t[0]), c.side, (r) =>
        r
          ? { creature: r.creature, count: summonBudget(r.creature, budget) }
          : null,
      );
    },
  },
  {
    id: "pea-soup",
    name: "Pea Soup",
    school: "hush",
    tier: 4,
    mana: 13,
    target: "area2",
    fuel: null,
    text: () =>
      "Mist covers a hex and every hex within 2 of it for 3 rounds: no shooting from it, half damage from shots into it.",
    resolve(fx, _a, t) {
      for (const h of discHexes(hexOf(t[0]), 2)) {
        if (!isBlockingHex(fx.state, h))
          fx.addGround({ hex: h, kind: "mist", clock: 3 });
      }
    },
  },
  {
    id: "everybody-up",
    name: "Everybody Up",
    school: "hush",
    tier: 5,
    mana: 20,
    target: "allRemains",
    fuel: "The summon budget (each)",
    scale: { base: 40, per: 15 },
    text: (p) =>
      `The remains of all your fallen stacks rise as Shades, ${n(40, 15, p)} HP worth each.`,
    more: () => "Until your side has ten stacks.",
    resolve(fx, _a, _t, c) {
      const budget = dbl(n(40, 15, c.power), c);
      for (const h of ownRemains(fx.state, c.side)) {
        raise(fx, h, c.side, () => ({
          creature: SHADE,
          count: Math.max(1, Math.floor(budget / SHADE.hp)),
        }));
      }
    },
  },
];

// ---------------------------------------------------------------------------
// Storm: area Harm, fire, cold, pushing

/**
 * The hex beside `h` on `side`'s own edge of the field (west for the
 * attacker, east for the defender): Gust pushes away from it, so straight
 * toward the other side's edge.
 */
function behind(h: Hex, side: CastContext["side"]): Hex {
  return stepHex(h, side === "attacker" ? 3 : 0);
}

const STORM: SpellDef[] = [
  {
    id: "jolt",
    name: "Jolt",
    school: "storm",
    tier: 1,
    mana: 4,
    target: "stack",
    fuel: "The Harm",
    scale: { base: 20, per: 10 },
    text: (p) => `Deals ${n(20, 10, p)} damage to one stack.`,
    resolve(fx, _a, t, c) {
      fx.harm(stackOf(t[0]), n(20, 10, c.power), { fuelled: c.fuelled });
    },
  },
  {
    id: "gust",
    name: "Gust",
    school: "storm",
    tier: 1,
    mana: 4,
    target: "stack",
    fuel: "The Harm",
    scale: { base: 10, per: 5 },
    text: (p) =>
      `Deals ${n(10, 5, p)} damage to one stack and pushes it 3 hexes toward the enemy's side.`,
    more: () => "Fire and brambles it is pushed into hurt it.",
    resolve(fx, _a, t, c) {
      const id = stackOf(t[0]);
      fx.harm(id, n(10, 5, c.power), { fuelled: c.fuelled });
      if (fx.isAlive(id)) fx.push(id, behind(fx.stack(id).hex, c.side), 3);
    },
  },
  {
    id: "hothead",
    name: "Hothead",
    school: "storm",
    tier: 1,
    mana: 4,
    // Bead bzc.235: a plain +Attack page on a friendly stack (was Burning
    // 6 + 3 P and Fired Up 2 on any stack; the Burning's power went into
    // the Attack, 2 -> 3).
    target: "friendly",
    fuel: "Fired Up's size",
    text: () => "Your stack gets +3 Attack for 3 rounds.",
    more: () => "It is Fired Up 3.",
    resolve(fx, _a, t, c) {
      addSized(fx, stackOf(t[0]), "fired-up", dbl(3, c), 3);
    },
  },
  {
    id: "set-off",
    name: "Set Off",
    school: "storm",
    tier: 2,
    mana: 7,
    target: "condition",
    fuel: null,
    tool: true,
    scale: { base: 8, per: 4 },
    text: (p) =>
      `Ends a condition: its stack takes ${n(8, 4, p)} damage for each round it had left, up to 3.`,
    more: () =>
      "Condition tool. A condition that never runs out counts as 3 rounds.",
    resolve(fx, _a, t, c) {
      const ref = conditionOf(t[0]);
      fx.setOffCondition(ref.stack, ref.uid, n(8, 4, c.power));
    },
  },
  {
    id: "broadside",
    name: "Broadside",
    school: "storm",
    tier: 2,
    mana: 8,
    target: "area1",
    fuel: "The Harm",
    scale: { base: 18, per: 9 },
    text: (p) =>
      `Deals ${n(18, 9, p)} damage to every stack on a hex and the 6 around it, friend or foe.`,
    resolve(fx, _a, t, c) {
      // An area effect (FACTION_GOBLINS 3: Launched reads it).
      for (const id of stacksOn(fx.state, discHexes(hexOf(t[0]), 1)))
        fx.harm(id, n(18, 9, c.power), {
          fuelled: c.fuelled,
          area: { centre: hexOf(t[0]), side: c.side },
        });
    },
  },
  {
    id: "cold-snap",
    name: "Cold Snap",
    school: "storm",
    tier: 2,
    mana: 8,
    target: "stack",
    fuel: "The gate",
    scale: { base: 75, per: 25 },
    text: (p) => `Freezes a stack of up to ${n(75, 25, p)} HP for 2 rounds.`,
    more: () =>
      "It is Frozen, a Hold: it cannot act or strike back; the first attack on it deals double damage and thaws it.",
    resolve(fx, _a, t, c) {
      fx.addCondition(stackOf(t[0]), {
        kind: "frozen",
        clock: 2,
        gate: holdGate(n(75, 25, c.power), c),
      });
    },
  },
  {
    id: "downpour",
    name: "Downpour",
    school: "storm",
    tier: 3,
    mana: 9,
    target: "area2",
    fuel: "Drenched's size",
    text: () =>
      "Every stack within 2 hexes of a hex takes 40% more damage from spells and fire for 3 rounds.",
    more: () => "They are Drenched 40; fire there goes out.",
    resolve(fx, _a, t, c) {
      const hexes = discHexes(hexOf(t[0]), 2);
      for (const id of stacksOn(fx.state, hexes))
        addSized(fx, id, "drenched", dbl(40, c), 3);
      for (const h of hexes) {
        if (groundAt(fx.state, h)?.kind === "fire") fx.endGround(h);
      }
    },
  },
  {
    id: "wildfire",
    name: "Wildfire",
    school: "storm",
    tier: 3,
    mana: 10,
    target: "area1",
    fuel: "The fire's size",
    scale: { base: 9, per: 4 },
    text: (p) =>
      `Sets a hex and the 6 around it on fire for 3 rounds: ${n(9, 4, p)} damage to any stack that enters or starts its turn there.`,
    check(state, _a, t) {
      return isBlockingHex(state, hexOf(t[0])) ? "the hex is blocking" : null;
    },
    touches: () => [],
    resolve(fx, _a, t, c) {
      const size = dbl(n(9, 4, c.power), c);
      for (const h of discHexes(hexOf(t[0]), 1)) {
        if (!isBlockingHex(fx.state, h))
          fx.addGround({ hex: h, kind: "fire", size, clock: 3 });
      }
    },
  },
  {
    id: "whiteout",
    name: "Whiteout",
    school: "storm",
    tier: 4,
    mana: 14,
    target: "area2",
    fuel: "The Harm",
    scale: { base: 36, per: 15 },
    text: (p) =>
      `Deals ${n(36, 15, p)} damage to every stack within 2 hexes of a hex, friend or foe, and slows each by 2 Speed for 2 rounds.`,
    more: () => "They are Slowed 2.",
    resolve(fx, _a, t, c) {
      for (const id of stacksOn(fx.state, discHexes(hexOf(t[0]), 2))) {
        const h = fx.harm(id, n(36, 15, c.power), {
          fuelled: c.fuelled,
          area: { centre: hexOf(t[0]), side: c.side },
        });
        // A stack the area effect did not reach (Launched) gains nothing.
        if (h > 0 && fx.isAlive(id)) addSized(fx, id, "slowed", 2, 2);
      }
    },
  },
  {
    id: "the-sky-falls",
    name: "The Sky Falls",
    school: "storm",
    tier: 5,
    mana: 20,
    target: "area3",
    fuel: "The Harm",
    scale: { base: 54, per: 21 },
    text: (p) =>
      `Deals ${n(54, 21, p)} damage to every stack within 3 hexes of a hex, friend or foe.`,
    more: () =>
      "Warded stacks are spared. Remains there turn into fire (10 damage) for 3 rounds.",
    resolve(fx, _a, t, c) {
      const hexes = discHexes(hexOf(t[0]), 3);
      for (const id of stacksOn(fx.state, hexes)) {
        if (!bears(fx, id, "warded"))
          fx.harm(id, n(54, 21, c.power), {
            fuelled: c.fuelled,
            area: { centre: hexOf(t[0]), side: c.side },
          });
      }
      for (const h of hexes) {
        if (groundAt(fx.state, h)?.class === "remains")
          fx.addGround({ hex: h, kind: "fire", size: 10, clock: 3 });
      }
    },
  },
  // NAVAL 7.2 (bead bzc.154): drawn only on naval maps; it works on land
  // too. Stacks resolve in timeline order, so a pushed stack may stop
  // against one not yet pushed; a push stops a non-Swimmer at the rail.
  {
    id: "tidal-wave",
    name: "Tidal Wave",
    school: "storm",
    tier: 4,
    mana: 14,
    target: "row",
    fuel: "The Harm",
    naval: true,
    scale: { base: 36, per: 15 },
    text: (p) =>
      `Deals ${n(36, 15, p)} damage to every stack in one row, friend or foe, and pushes each 2 hexes away from your side.`,
    resolve(fx, _a, t, c) {
      for (const id of stacksOn(fx.state, rowHexes(hexOf(t[0]).row))) {
        fx.harm(id, n(36, 15, c.power), { fuelled: c.fuelled });
        if (fx.isAlive(id)) fx.push(id, behind(fx.stack(id).hex, c.side), 2);
      }
    },
  },
];

// ---------------------------------------------------------------------------
// Faction pages (FACTION_HUMANS, FACTION_GOBLINS, FACTION_LOST_WORLD,
// FACTION_UNDEAD): named by the faction documents and defined there by
// their 2.4 budget. Not drawn by guilds; creature casters and starting
// heroes list them.

const FACTION_PAGES: SpellDef[] = [
  {
    id: "mend",
    name: "Mend",
    school: "bloom",
    tier: 1,
    mana: 4,
    target: "stack",
    fuel: "The heal",
    pool: false,
    scale: { base: 20, per: 10 },
    text: (p) =>
      `Heals one stack for ${n(20, 10, p)} HP and brings back dead creatures.`,
    more: () => "It revives: fallen creatures of the stack come back.",
    resolve(fx, _a, t, c) {
      fx.heal(stackOf(t[0]), dbl(n(20, 10, c.power), c), { revive: true });
    },
  },
  {
    id: "thunderclap",
    name: "Thunderclap",
    school: "storm",
    tier: 1,
    mana: 4,
    target: "area1",
    fuel: "The Harm",
    pool: false,
    scale: { base: 12, per: 6 },
    text: (p) =>
      `Deals ${n(12, 6, p)} damage to every stack on a hex and the 6 around it, friend or foe.`,
    resolve(fx, _a, t, c) {
      for (const id of stacksOn(fx.state, discHexes(hexOf(t[0]), 1)))
        fx.harm(id, n(12, 6, c.power), {
          fuelled: c.fuelled,
          area: { centre: hexOf(t[0]), side: c.side },
        });
    },
  },
  // FACTION_LOST_WORLD 5: the Shamans' page (no hero starts with it).
  {
    id: "war-paint",
    name: "War Paint",
    school: "bloom",
    tier: 1,
    mana: 4,
    target: "friendly",
    fuel: "Ripening's size",
    pool: false,
    scale: { base: 10, per: 2 },
    text: (p) =>
      `Your stack deals ${n(10, 2, p)}% more damage for 3 rounds, growing by 10% each turn.`,
    more: (p) => `The stack is Ripening ${n(10, 2, p)}.`,
    resolve(fx, _a, t, c) {
      addSized(fx, stackOf(t[0]), "ripening", dbl(n(10, 2, c.power), c), 3);
    },
  },
  {
    id: "last-breath",
    name: "Last Breath",
    school: "hush",
    tier: 1,
    mana: 4,
    target: "stack",
    fuel: "The Harm",
    pool: false,
    scale: { base: 20, per: 10 },
    text: (p) => `Deals ${n(20, 10, p)} damage to one stack.`,
    resolve(fx, _a, t, c) {
      fx.harm(stackOf(t[0]), n(20, 10, c.power), { fuelled: c.fuelled });
    },
  },
];

/** Every battle spell, by school, in CONTENT_SPELLS order. */
export const BATTLE_SPELLS: readonly SpellDef[] = [
  ...BLOOM,
  ...ACCORD,
  ...CLOCK,
  ...HUSH,
  ...STORM,
  ...FACTION_PAGES,
];

const BY_ID = new Map(BATTLE_SPELLS.map((s) => [s.id, s]));

export function spellDef(id: string): SpellDef {
  const s = BY_ID.get(id);
  if (!s) throw new Error(`unknown battle spell ${id}`);
  return s;
}

export function isBattleSpell(id: string): boolean {
  return BY_ID.has(id);
}

/**
 * The battle spells guilds and shrines draw from; Tidal Wave only on a
 * naval map (`naval`, NAVAL 7.5).
 */
export function poolBattleSpells(naval = false): SpellDef[] {
  return BATTLE_SPELLS.filter(
    (s) => s.pool !== false && (naval || s.naval !== true),
  );
}

/**
 * The Conch of the Deep (NAVAL 7.4, bead bzc.154): an item act that
 * summons Hermit Crabs worth 120 HP on a free hex, and a sea hex is free to
 * them (they swim, NAVAL 3.1). Registered with the spells because the
 * Hermit Crab lives with the magic's summons; core/battle/hero-effects.ts
 * lists it in ITEM_ACT_IDS with the other item acts.
 */
export const CONCH_ACT = "conch-of-the-deep";

function registerConch(): void {
  if (hasAct(CONCH_ACT)) return;
  const crabs = Math.max(1, Math.floor(CONCH_SUMMON_HP / HERMIT_CRAB.hp));
  const hexOfTarget = (t: ActTarget | undefined): Hex | null =>
    t !== undefined && "hex" in t ? t.hex : null;
  registerAct({
    id: CONCH_ACT,
    name: "Conch of the Deep",
    text: `Summon ${crabs} Hermit Crabs (${CONCH_SUMMON_HP} HP worth) on an empty hex; a sea hex is empty ground to them.`,
    kind: "item",
    targets: 1,
    targetKinds: ["hex"],
    check(state, _actorId, targets) {
      const h = hexOfTarget(targets[0]);
      if (targets.length !== 1 || h === null) return "choose an empty hex";
      return isFreeHexFor(state, h, HERMIT_CRAB) ? null : "choose an empty hex";
    },
    // Beside the side's own stacks and the enemy's, where crabs can stand.
    aiTargets: (state) => {
      const seen = new Set<string>();
      const out: ActTarget[][] = [];
      for (const s of state.stacks) {
        if (!isAlive(s)) continue;
        for (const h of neighbors(s.hex)) {
          const key = `${h.col},${h.row}`;
          if (seen.has(key) || !isFreeHexFor(state, h, HERMIT_CRAB)) continue;
          seen.add(key);
          out.push([{ hex: h }]);
        }
      }
      return out;
    },
    resolve(fx, actorId, targets) {
      const h = hexOfTarget(targets[0]);
      if (h === null) return;
      fx.summon(HERMIT_CRAB, crabs, h, { side: fx.sideOf(actorId) });
    },
  });
}

/** Registers every battle spell as a cast act (idempotent). */
export function registerSpells(): void {
  registerMagicKinds();
  registerConch();
  if (hasAct("jolt")) return;
  registerEffect("spell:appointment", (fx, args) => {
    const a = args as { target: string; x: number; fuelled: boolean };
    if (fx.isAlive(a.target)) fx.harm(a.target, a.x, { fuelled: a.fuelled });
  });
  for (const s of BATTLE_SPELLS) {
    if (hasAct(s.id)) continue;
    registerAct({
      id: s.id,
      name: s.name,
      text: s.text(0),
      kind: "cast",
      school: s.school,
      tier: s.tier,
      mana: s.mana,
      sized: s.fuel !== null,
      targets: TARGET_COUNT[s.target],
      check: (state, actorId, targets) =>
        targetRuleError(s.target, state, actorId, targets) ??
        s.check?.(state, actorId, targets) ??
        null,
      aiTargets: (state, actorId) => ruleCandidates(s.target, state, actorId),
      touches: (state, actorId, targets) =>
        s.touches
          ? s.touches(state, actorId, targets)
          : ruleTouches(s.target, state, actorId, targets),
      resolve: (fx, actorId, targets, cast) =>
        s.resolve(
          fx,
          actorId,
          targets,
          cast ?? {
            power: 0,
            fuelled: false,
            by: "page",
            side: fx.sideOf(actorId),
          },
        ),
    });
  }
}

/** The area radius of a spell, or null (for the targeting overlay). */
export function spellRadius(s: SpellDef): number | null {
  return AREA_RADIUS[s.target] ?? null;
}

/** The kind's display name (for chain text). */
export function kindName(id: string): string {
  return conditionKind(id).name;
}

/** The next hex of a line from a through b (Bramble Row targeting). */
export function lineThrough(a: Hex, b: Hex): Hex[] {
  for (let d = 0; d < 6; d++) {
    if (stepHex(a, d).col === b.col && stepHex(a, d).row === b.row)
      return [a, b, stepHex(b, d)];
  }
  return [a];
}
