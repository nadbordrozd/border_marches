/**
 * The battle spells of CONTENT_SPELLS.md section 3 (fifty, ten per school),
 * the naval Tidal Wave (NAVAL 7.2, bead bzc.154; drawn only on naval maps)
 * plus the creature page Thunderclap (RULES_V2 2.4; not in the guild pool)
 * and the factions' own spells (factions/, MAGIC_V3.md). Each spell is data (school, tier, mana, target rule, what Fuel
 * doubles, its Power scaling) plus a resolve function written only in the
 * verbs of the grammar ({@link Effects}).
 *
 * Spells are registered as acts of kind "cast" under their own id
 * (registry.ts), so hero pages, scrolls and creature casters all cast the
 * same definition. {@link registerSpells} is idempotent.
 */

import {
  APPOINTMENT_EFFECT,
  appointmentArgs,
  conditionKind,
  getStack,
  groundAt,
  hasAct,
  hasConditionKind,
  hasGroundKind,
  isAlive,
  neighbors,
  registerAct,
  registerConditionKind,
  registerEffect,
  registerGroundKind,
  stepHex,
} from "../battle/index.ts";
import type {
  ActTarget,
  BattleState,
  CastContext,
  Effects,
  Hex,
  School,
  StackId,
} from "../battle/index.ts";
import { CONCH_SUMMON_HP } from "../../data/naval.ts";
import type { CreatureId } from "../../data/types.ts";
import {
  HERMIT_CRAB,
  SHADE,
  SEEDLING,
  fallDue,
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
import type { FuelWords } from "./helpers.ts";
import type { TargetRule } from "./targets.ts";
import { FACTION_BOOKS } from "./factions/index.ts";
import {
  addSized,
  bears,
  dbl,
  endBanes,
  endKind,
  foesOn,
  holdGate,
  raise,
  scaled,
  summonBudget,
  called,
  fuelPart,
  harmed,
  healed,
  percent,
  plus,
  upTo,
} from "./helpers.ts";

/** Who casts: a hero's page or scroll, or a creature's own page. */
export type CastBy = CastContext["by"];

/** One battle spell (RULES_V2 2.2). */
export interface SpellDef {
  readonly id: string;
  readonly name: string;
  readonly school: School;
  readonly tier: 1 | 2 | 3 | 4 | 5;
  readonly mana: number;
  readonly target: TargetRule;
  /**
   * What the spell does at `m` times its size ({@link fuelChange} says
   * "40 damage becomes 80" from it), or null: it cannot be Fuelled.
   */
  readonly fuel: FuelWords | null;
  /** One of the five condition tools (RULES_V2 2.7). */
  readonly tool?: boolean;
  /** In the guild and shrine pool (default true). */
  readonly pool?: boolean;
  /**
   * The faction whose own spell it is (MAGIC_V3.md): always in that
   * faction's guild, learnt by its heroes by level, never in the pool.
   */
  readonly faction?: string;
  /** The roster creature it calls or raises, so the battle loads its art. */
  readonly summons?: CreatureId;
  /**
   * It pushes its target (Roar): the forecast says so when the way is
   * blocked at once and the stack stays where it is.
   */
  readonly pushes?: boolean;
  /** Drawn only on naval maps (NAVAL 7.5, bead bzc.154). */
  readonly naval?: boolean;
  /** The scaling number as base + per x P, for display. */
  readonly scale?: { readonly base: number; readonly per: number };
  /**
   * The effect at Power `p` in one short plain sentence with its numbers
   * (bead bzc.235): what every card and list shows. `by` tells a creature's
   * own page from a hero's, for the two spells whose numbers differ
   * ({@link shadeHp}, {@link clapHarm}).
   */
  text(p: number, by?: CastBy): string;
  /**
   * The details behind {@link text}, for the full card: condition and
   * keyword names, riders, revives, gates. Absent when the sentence says
   * it all.
   */
  more?(p: number, by?: CastBy): string;
  /** Requirements beyond the target rule (law 3). */
  check?(
    state: BattleState,
    actorId: StackId,
    targets: readonly ActTarget[],
  ): string | null;
  /**
   * It hurts the caster's own stacks too, which its target line then says
   * (Cannon Shot, The Big Red Button, The Big One; bead bzc.309).
   */
  readonly hurtsOwn?: true;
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

/** Fuel, sizes, summons: helpers.ts. */
export { scaled } from "./helpers.ts";

const n = scaled;

/*
 * The heroes' numbers grew with bead bzc.306. The creatures that cast these
 * two (Necromancers and Sextons; Boomshamans) keep theirs: their price and
 * fight value were set with them.
 */

/** HP of the Shades of one Second Shift. */
function shadeHp(p: number, by?: CastBy): number {
  return by === "creature" ? n(30, 15, p) : n(40, 20, p);
}

/** Damage of one Thunderclap. */
function clapHarm(p: number, by?: CastBy): number {
  return by === "creature" ? n(12, 6, p) : n(15, 7, p);
}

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
    fuel: (m, p) => healed(m * n(15, 8, p)),
    scale: { base: 15, per: 8 },
    text: (p) =>
      `Heals one stack for ${n(15, 8, p)} HP, brings back its dead and ends every harmful effect on it.`,
    resolve(fx, _a, t, c) {
      const id = stackOf(t[0]);
      endBanes(fx, id);
      fx.heal(id, dbl(n(15, 8, c.power), c), { revive: true });
    },
  },
  {
    id: "thornskin",
    name: "Thornskin",
    school: "bloom",
    tier: 1,
    mana: 4,
    target: "stack",
    fuel: (m, p) => fuelPart(m * n(6, 3, p), "damage back"),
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
    fuel: (m, p) => harmed(m * n(20, 9, p)),
    scale: { base: 20, per: 9 },
    text: (p) =>
      `Deals ${n(20, 9, p)} damage to one stack and lowers its Defense by 2 for 3 rounds.`,
    more: () => "The Defense loss is Venomed 2.",
    resolve(fx, _a, t, c) {
      const id = stackOf(t[0]);
      fx.harm(id, n(20, 9, c.power), { fuelled: c.fuelled });
      if (fx.isAlive(id)) addSized(fx, id, "venomed", 2, 3);
    },
  },
  {
    id: "feed",
    name: "Feed",
    school: "bloom",
    tier: 3,
    mana: 8,
    target: "condition",
    fuel: null,
    tool: true,
    text: () => "One effect on a stack grows by half: +4 Defense becomes +6.",
    more: () => "Rounded up, up to the effect's limit. It must have a number.",
    check(state, _a, t) {
      const ref = conditionOf(t[0]);
      const c = findCondition(state, ref.stack, ref.uid);
      if (!c || c.size <= 0) return "choose an effect with a number";
      return c.hold ? "this effect cannot grow" : null;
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
    fuel: (m, p) => healed(m * n(40, 18, p)),
    scale: { base: 40, per: 18 },
    text: (p) =>
      `Heals one stack for ${n(40, 18, p)} HP and brings back dead creatures.`,
    resolve(fx, _a, t, c) {
      fx.heal(stackOf(t[0]), dbl(n(40, 18, c.power), c), { revive: true });
    },
  },
  {
    id: "sprout",
    name: "Sprout",
    school: "bloom",
    tier: 2,
    mana: 7,
    target: "freeHex",
    fuel: (m, p) => called(m * n(40, 20, p), SEEDLING.hp, "Seedlings"),
    scale: { base: 40, per: 20 },
    text: (p) =>
      `Summons ${Math.max(1, Math.floor(n(40, 20, p) / SEEDLING.hp))} Seedlings on an empty hex to fight for you.`,
    more: (p) => `Seedlings worth ${n(40, 20, p)} HP, ${SEEDLING.hp} HP each.`,
    resolve(fx, _a, t, c) {
      const budget = dbl(n(40, 20, c.power), c);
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
    fuel: (m, p) => harmed(m * n(20, 9, p)),
    scale: { base: 20, per: 9 },
    text: (p) =>
      `Grows brambles on 3 hexes in a line for 3 rounds: ${n(20, 9, p)} damage to any stack that steps in.`,
    more: () =>
      "A stack in the brambles also loses 1 Speed (Slowed 1), and is hurt again if it starts its turn there.",
    resolve(fx, _a, t, c) {
      const size = dbl(n(20, 9, c.power), c);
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
    fuel: (m) => percent(m * 40, "more damage"),
    text: () =>
      "One stack deals 40% more damage for 3 rounds, growing by 10% each turn.",
    more: () => "The stack is Ripening 40.",
    resolve(fx, _a, t, c) {
      addSized(fx, stackOf(t[0]), "ripening", dbl(40, c), 3);
    },
  },
  {
    id: "orchard-day",
    name: "Orchard Day",
    school: "bloom",
    tier: 4,
    mana: 14,
    target: "allFriendly",
    fuel: (m, p) => fuelPart(m * n(20, 9, p), "HP each turn"),
    scale: { base: 20, per: 9 },
    text: (p) =>
      `All your stacks heal ${n(20, 9, p)} HP at each of their turns for 3 rounds, bringing back their dead.`,
    more: (p) => `Each stack has Mending ${n(20, 9, p)}.`,
    resolve(fx, _a, _t, c) {
      const size = dbl(n(20, 9, c.power), c);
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
    fuel: (m, p) => healed(m * n(90, 36, p)),
    scale: { base: 90, per: 36 },
    text: (p) =>
      `All your stacks heal ${n(90, 36, p)} HP and bring back dead creatures.`,
    more: () => "A stack with Mending heals twice as much.",
    resolve(fx, _a, _t, c) {
      const x = dbl(n(90, 36, c.power), c);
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
    fuel: (m) => plus(m * 2, "Defense"),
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
    fuel: (m) => percent(m * 25, "less damage", "mollified"),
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
      "Pick the stack to protect (the Scapegoat effect), then the one that takes its blows.",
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
    tier: 3,
    mana: 8,
    target: "share",
    fuel: null,
    tool: true,
    text: () =>
      "Copies one effect from a stack to every stack linked to it: +4 Defense on one becomes +4 on all.",
    more: () =>
      "Scapegoat and Leech Line link stacks. Not for the links themselves, sleep or frost.",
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
    fuel: (m, p) => upTo(m * n(75, 25, p)),
    scale: { base: 75, per: 25 },
    text: (p) =>
      `An enemy stack of up to ${n(75, 25, p)} HP fights for you for 1 round.`,
    more: () => "It is Turned. A stack with more HP is not affected.",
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
    target: "allFriendly",
    fuel: (m) => percent(m * 40, "less damage", "warded"),
    text: () =>
      "All your stacks take 40% less damage from spells and fire for 3 rounds.",
    more: () => "Each stack is Warded 40. Attacks are not reduced.",
    resolve(fx, _a, _t, c) {
      for (const id of sideStacks(fx.state, c.side))
        addSized(fx, id, "warded", dbl(40, c), 3);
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
    fuel: (m, p) => upTo(m * n(200, 80, p)),
    scale: { base: 200, per: 80 },
    text: (p) =>
      `An enemy stack of up to ${n(200, 80, p)} HP fights for you for 2 rounds.`,
    more: () => "It is Turned. A stack with more HP is not affected.",
    resolve(fx, _a, t, c) {
      fx.addCondition(stackOf(t[0]), {
        kind: "turned",
        clock: 2,
        gate: holdGate(n(200, 80, c.power), c),
      });
    },
  },
  {
    id: "the-long-table",
    name: "The Long Table",
    school: "accord",
    tier: 5,
    mana: 18,
    target: "allFriendly",
    fuel: (m) => plus(m * 5, "Attack and Defense"),
    text: () => "All your stacks get +5 Attack and +5 Defense for 3 rounds.",
    more: () => "Each stack is Fired Up 5 and Shielded 5.",
    resolve(fx, _a, _t, c) {
      for (const id of sideStacks(fx.state, c.side)) {
        addSized(fx, id, "fired-up", dbl(5, c), 3);
        addSized(fx, id, "shielded", dbl(5, c), 3);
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
    fuel: (m, p) => harmed(m * n(30, 14, p)),
    scale: { base: 30, per: 14 },
    text: (p) =>
      `At the start of next round, one stack takes ${n(30, 14, p)} damage.`,
    resolve(fx, _a, t, c) {
      fx.schedule({
        round: fx.round + 1,
        phase: "start",
        side: c.side,
        effect: {
          id: APPOINTMENT_EFFECT,
          args: {
            target: stackOf(t[0]),
            x: n(30, 14, c.power),
            fuel: dbl(1, c),
          },
        },
      });
    },
  },
  {
    id: "wind",
    name: "Wind",
    school: "clock",
    tier: 3,
    mana: 8,
    target: "wind",
    fuel: null,
    tool: true,
    text: () =>
      "One effect on a stack lasts 2 rounds longer or 2 rounds shorter: 3 rounds become 5 or 1.",
    more: () =>
      "Up to 9 rounds; at 0 it ends at once. Sleep, frost and a stack turned to the other side can only be shortened.",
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
    fuel: (m) => fuelPart(m * 2, "hexes less"),
    text: () =>
      "Every enemy stack on a hex and the 6 around it moves 2 hexes less for 3 rounds.",
    more: () => "They are Slowed 2. Your own stacks are spared.",
    touches: (state, a, t) =>
      foesOn(state, casterSide(state, a), discHexes(hexOf(t[0]), 1)),
    resolve(fx, _a, t, c) {
      for (const id of foesOn(fx.state, c.side, discHexes(hexOf(t[0]), 1)))
        addSized(fx, id, "slowed", dbl(2, c), 3);
    },
  },
  {
    id: "quick-march",
    name: "Quick March",
    school: "clock",
    tier: 2,
    mana: 8,
    target: "allFriendly",
    fuel: (m) => plus(m * 2, "Speed"),
    text: () => "All your stacks get +2 Speed for 2 rounds.",
    more: () => "They are Quickened 2.",
    resolve(fx, _a, _t, c) {
      for (const id of sideStacks(fx.state, c.side))
        addSized(fx, id, "quickened", dbl(2, c), 2);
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
    fuel: (m, p) => harmed(m * n(150, 60, p)),
    scale: { base: 150, per: 60 },
    text: (p) => `In 2 rounds, one stack takes ${n(150, 60, p)} damage.`,
    more: (p) =>
      `Until then the stack has Reckoning ${n(150, 60, p)}. If something ends that early, it takes nothing.`,
    resolve(fx, _a, t, c) {
      addSized(fx, stackOf(t[0]), "reckoning", dbl(n(150, 60, c.power), c), 2);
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
    fuel: (m, p) => healed(m * n(30, 14, p)),
    scale: { base: 30, per: 14 },
    text: (p) =>
      `Heals one stack for ${n(30, 14, p)} HP now, bringing back its dead, but it takes ${n(30, 14, p)} damage in 3 rounds.`,
    more: (p) =>
      `Until then the stack has Reckoning ${n(30, 14, p)}. If something ends that early, it takes nothing.`,
    resolve(fx, _a, t, c) {
      const id = stackOf(t[0]);
      const x = n(30, 14, c.power);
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
    fuel: (m) => percent(m * 25, "more damage"),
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
    tier: 3,
    mana: 8,
    target: "passOn",
    fuel: null,
    tool: true,
    text: () =>
      "Moves one harmful effect from a stack to a stack next to it: its -4 Defense becomes the other's.",
    more: () => "If the other stack cannot take it, it stays where it was.",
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
    fuel: (m, p) => upTo(m * n(100, 40, p)),
    scale: { base: 100, per: 40 },
    text: (p) =>
      `Puts a stack of up to ${n(100, 40, p)} HP to sleep for 2 rounds.`,
    more: () =>
      "It is Asleep: it cannot act or strike back, and any damage wakes it.",
    resolve(fx, _a, t, c) {
      fx.addCondition(stackOf(t[0]), {
        kind: "asleep",
        clock: 2,
        gate: holdGate(n(100, 40, c.power), c),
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
    fuel: (m, p) => called(m * shadeHp(p), SHADE.hp, "Shades"),
    scale: { base: 40, per: 20 },
    text: (p, by) =>
      `Raises ${summonBudget(SHADE, shadeHp(p, by))} Shades from the remains of one of your fallen stacks.`,
    more: (p, by) => `Shades worth ${shadeHp(p, by)} HP, ${SHADE.hp} HP each.`,
    check(state, _a, t) {
      return isFreeHex(state, hexOf(t[0])) ? null : "a stack stands on it";
    },
    resolve(fx, _a, t, c) {
      const budget = dbl(shadeHp(c.power, c.by), c);
      raise(fx, hexOf(t[0]), c.side, () => ({
        creature: SHADE,
        count: summonBudget(SHADE, budget),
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
    fuel: (m, p) => fuelPart(m * n(25, 11, p), "HP each turn"),
    scale: { base: 25, per: 11 },
    text: (p) =>
      `For 3 rounds, an enemy stack loses ${n(25, 11, p)} HP each turn and one of your stacks heals that much.`,
    more: () =>
      "Pick the enemy first (it is Leeched), then your stack. The healing brings back its dead.",
    resolve(fx, _a, t, c) {
      fx.link(stackOf(t[0]), stackOf(t[1]), {
        kind: "leeched",
        size: dbl(n(25, 11, c.power), c),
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
    fuel: (m, p) => fuelPart(m * n(80, 40, p), "HP raised"),
    scale: { base: 80, per: 40 },
    text: (p) =>
      `Raises ${n(80, 40, p)} HP worth of one of your fallen creatures from its remains.`,
    more: () => "The remains must be of your side, on an empty hex.",
    check(state, _a, t) {
      return isFreeHex(state, hexOf(t[0])) ? null : "a stack stands on it";
    },
    resolve(fx, _a, t, c) {
      const budget = dbl(n(80, 40, c.power), c);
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
    fuel: (m, p) => fuelPart(m * n(60, 25, p), "HP for each stack"),
    scale: { base: 60, per: 25 },
    text: (p) =>
      `The remains of all your fallen stacks rise as Shades, ${n(60, 25, p)} HP worth each.`,
    more: () => "Until your side has ten stacks.",
    resolve(fx, _a, _t, c) {
      const budget = dbl(n(60, 25, c.power), c);
      for (const h of ownRemains(fx.state, c.side)) {
        raise(fx, h, c.side, () => ({
          creature: SHADE,
          count: summonBudget(SHADE, budget),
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
    fuel: (m, p) => harmed(m * n(20, 10, p)),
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
    pushes: true,
    fuel: (m, p) => harmed(m * n(15, 7, p)),
    scale: { base: 15, per: 7 },
    text: (p) =>
      `Deals ${n(15, 7, p)} damage to one stack and pushes it 3 hexes toward the enemy's side.`,
    more: () => "Fire and brambles it is pushed into hurt it.",
    resolve(fx, _a, t, c) {
      const id = stackOf(t[0]);
      fx.harm(id, n(15, 7, c.power), { fuelled: c.fuelled });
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
    fuel: (m) => plus(m * 3, "Attack"),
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
    tier: 3,
    mana: 8,
    target: "condition",
    fuel: null,
    tool: true,
    scale: { base: 8, per: 4 },
    text: (p) =>
      `Ends one effect on a stack: the stack takes ${n(8, 4, p)} damage for each round the effect had left, up to ${3 * n(8, 4, p)}.`,
    more: () => "An effect that lasts the whole battle counts as 3 rounds.",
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
    hurtsOwn: true,
    fuel: (m, p) => harmed(m * n(25, 11, p)),
    scale: { base: 25, per: 11 },
    text: (p) =>
      `Deals ${n(25, 11, p)} damage to every stack on a hex and the 6 around it, friend or foe.`,
    resolve(fx, _a, t, c) {
      // An area effect (FACTION_GOBLINS 3: Launched reads it).
      for (const id of stacksOn(fx.state, discHexes(hexOf(t[0]), 1)))
        fx.harm(id, n(25, 11, c.power), {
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
    fuel: (m, p) => upTo(m * n(100, 40, p)),
    scale: { base: 100, per: 40 },
    text: (p) => `Freezes a stack of up to ${n(100, 40, p)} HP for 2 rounds.`,
    more: () =>
      "It is Frozen: it cannot act or strike back; the first attack on it deals double damage and thaws it.",
    resolve(fx, _a, t, c) {
      fx.addCondition(stackOf(t[0]), {
        kind: "frozen",
        clock: 2,
        gate: holdGate(n(100, 40, c.power), c),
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
    fuel: (m) => percent(m * 40, "more damage", "drenched"),
    text: () =>
      "Every enemy stack within 2 hexes of a hex takes 40% more damage from spells and fire for 3 rounds.",
    more: () =>
      "They are Drenched 40; your own stacks are spared. Fire there goes out.",
    touches: (state, a, t) =>
      foesOn(state, casterSide(state, a), discHexes(hexOf(t[0]), 2)),
    resolve(fx, _a, t, c) {
      const hexes = discHexes(hexOf(t[0]), 2);
      for (const id of foesOn(fx.state, c.side, hexes))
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
    fuel: (m, p) => harmed(m * n(18, 8, p)),
    scale: { base: 18, per: 8 },
    text: (p) =>
      `Sets a hex and the 6 around it on fire for 3 rounds: ${n(18, 8, p)} damage to any stack that enters or starts its turn there.`,
    check(state, _a, t) {
      return isBlockingHex(state, hexOf(t[0])) ? "the hex is blocking" : null;
    },
    touches: () => [],
    resolve(fx, _a, t, c) {
      const size = dbl(n(18, 8, c.power), c);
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
    hurtsOwn: true,
    fuel: (m, p) => harmed(m * n(60, 26, p)),
    scale: { base: 60, per: 26 },
    text: (p) =>
      `Deals ${n(60, 26, p)} damage to every stack within 2 hexes of a hex, friend or foe, and slows each by 2 Speed for 2 rounds.`,
    more: () => "They are Slowed 2.",
    resolve(fx, _a, t, c) {
      for (const id of stacksOn(fx.state, discHexes(hexOf(t[0]), 2))) {
        const h = fx.harm(id, n(60, 26, c.power), {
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
    hurtsOwn: true,
    fuel: (m, p) => harmed(m * n(120, 48, p)),
    scale: { base: 120, per: 48 },
    text: (p) =>
      `Deals ${n(120, 48, p)} damage to every stack within 3 hexes of a hex, friend or foe.`,
    more: () =>
      "Remains there turn into fire for 3 rounds: 10 damage to any stack that enters it or starts its turn in it.",
    resolve(fx, _a, t, c) {
      const hexes = discHexes(hexOf(t[0]), 3);
      for (const id of stacksOn(fx.state, hexes))
        fx.harm(id, n(120, 48, c.power), {
          fuelled: c.fuelled,
          area: { centre: hexOf(t[0]), side: c.side },
        });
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
    pushes: true,
    hurtsOwn: true,
    fuel: (m, p) => harmed(m * n(60, 26, p)),
    naval: true,
    scale: { base: 60, per: 26 },
    text: (p) =>
      `Deals ${n(60, 26, p)} damage to every stack in one row, friend or foe, and pushes each 2 hexes away from your side.`,
    resolve(fx, _a, t, c) {
      for (const id of stacksOn(fx.state, rowHexes(hexOf(t[0]).row))) {
        fx.harm(id, n(60, 26, c.power), { fuelled: c.fuelled });
        if (fx.isAlive(id)) fx.push(id, behind(fx.stack(id).hex, c.side), 2);
      }
    },
  },
];

// ---------------------------------------------------------------------------
// Creature pages: named by a faction document and defined there by its 2.4
// budget. Not drawn by guilds; creature casters list them.

const CREATURE_PAGES: SpellDef[] = [
  {
    id: "thunderclap",
    name: "Thunderclap",
    school: "storm",
    tier: 1,
    mana: 4,
    target: "area1",
    hurtsOwn: true,
    fuel: (m, p) => harmed(m * clapHarm(p)),
    pool: false,
    scale: { base: 15, per: 7 },
    text: (p, by) =>
      `Deals ${clapHarm(p, by)} damage to every stack on a hex and the 6 around it, friend or foe.`,
    resolve(fx, _a, t, c) {
      for (const id of stacksOn(fx.state, discHexes(hexOf(t[0]), 1)))
        fx.harm(id, clapHarm(c.power, c.by), {
          fuelled: c.fuelled,
          area: { centre: hexOf(t[0]), side: c.side },
        });
    },
  },
];

/**
 * Every battle spell: the shared ones by school in CONTENT_SPELLS order, the
 * creature pages, then each faction's own (MAGIC_V3.md).
 */
export const BATTLE_SPELLS: readonly SpellDef[] = [
  ...BLOOM,
  ...ACCORD,
  ...CLOCK,
  ...HUSH,
  ...STORM,
  ...CREATURE_PAGES,
  ...FACTION_BOOKS.flatMap((b) => b.spells),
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
 * The roster creatures the two heroes' pages and scrolls can call into this
 * battle ({@link SpellDef.summons}), for the art it loads.
 */
export function bookSummons(state: BattleState): CreatureId[] {
  const out = new Set<CreatureId>();
  for (const side of ["attacker", "defender"] as const) {
    const magic = state.sides[side].magic;
    for (const id of [...(magic?.pages ?? []), ...(magic?.scrolls ?? [])]) {
      const summons = BY_ID.get(id)?.summons;
      if (summons !== undefined) out.add(summons);
    }
  }
  return [...out];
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
  registerEffect(APPOINTMENT_EFFECT, (fx, args) => {
    const { target, x, fuel } = appointmentArgs(args);
    fallDue(fx, target, x, { fuelled: fuel > 1, fuelFactor: fuel });
  });
  for (const book of FACTION_BOOKS) {
    for (const k of book.conditions ?? [])
      if (!hasConditionKind(k.id)) registerConditionKind(k);
    for (const g of book.grounds ?? [])
      if (!hasGroundKind(g.id)) registerGroundKind(g);
    for (const [id, run] of Object.entries(book.effects ?? {}))
      registerEffect(id, run);
  }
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
      aiHarm: (p) => {
        const part = s.fuel?.(1, p)[0];
        return part?.what === "damage" ? Number(part.value) : 0;
      },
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
