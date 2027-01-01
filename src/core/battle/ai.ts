/**
 * Battle AI v2 (neutrals, AI heroes, auto-combat and quick battle).
 *
 * A shallow search over the active stack's options, each scored by
 * rehearsing it on the real engine (applyAction on a copy, as
 * rehearse.ts does) and evaluating the resulting board:
 *
 * - **Options.** Moves, attacks (from every reachable hex), shots, swaps,
 *   Defend and Wait ({@link legalActions}); activated abilities with their
 *   candidate targets and walk-first hexes; creature casters' pages;
 *   area shots at hexes (Bomb); a walk after the attack (Hit and Run).
 *   Targets come from each act's `aiTargets` list (registry.ts) and must
 *   pass the act's own check.
 * - **Hero acts.** Casts (pages and scrolls, with every Echo and Fuel
 *   option), the Command and item acts are tried before the stack acts.
 *   The best few are searched one ply deeper: the hero act followed by the
 *   stack's best action, against the stack's best action alone. The act is
 *   taken when that difference, less its mana, scroll or Fuel cost, clears
 *   a threshold (lower for a cast at the side's last turn of the round).
 * - **Evaluation** ({@link evaluate}), from the deciding side: material
 *   (total HP x fight value per HP, by owner; summoned stacks count less),
 *   conditions (a per-kind estimate of what a boon or bane is worth for
 *   the rounds it has left), pending returns from remains, and positional
 *   terms: the damage each side's stacks could deal next turn (enemy
 *   threat weighs more than one's own, so the AI does not walk into reach
 *   needlessly; a shooter an enemy can reach is worth less), targets out
 *   of reach discounted per turn away (the pull forward), Defend's reduced
 *   damage taken. The side that would lose at the round limit as the
 *   board stands (1.12: less fight value left), and any neutral guard,
 *   presses: it fears the enemy's reach less, that fear fades over the
 *   first rounds, and its own threat weighs more each round. In the last
 *   three rounds a side 1.5 times ahead presses too, to finish the fight.
 *   In a standoff (no shot left on either side) both sides press from
 *   round 3, and in the last 7 rounds the side that would lose on the
 *   clock counts the enemy's material for more, so it takes bad trades
 *   rather than waiting the battle out (bead bzc.187).
 * - **Links.** A Scapegoat is worth the value per HP it moves from the
 *   bearer to the far end (negative the wrong way round); Warded and
 *   Drenched only the share of damage that comes as Harm (bead bzc.36).
 * - **Candy Kingdom** (bead bzc.116; docs/design/AI.md "Candy Kingdom"):
 *   a stack that cannot walk (Stuck) threatens only what stands next to
 *   it, and its Stuck is worth most on a shooter held beside an enemy; a
 *   shooter a Sticky stack reaches counts its exposure twice; a place on
 *   the timeline (Hastened, Delayed) is worth a round less on a stack that
 *   has acted; walks onto remains a stack feeds on (the Larder,
 *   `aiWalkOnto`) are always rehearsed.
 * - **Deepforge** (bead bzc.134; docs/design/AI.md "Deepforge"): Steam is
 *   worth the share `steam` of what it adds to its bearer's best Strike,
 *   plus, for a stack whose steamed blow pushes (Ram, `aiSteamPush`), the
 *   retaliation it spares, so natives Stoke while nothing is in reach and
 *   strike when it pays; early on a stoking stack whose side out-shoots the
 *   enemy's shooters Defends instead of walking up (`holdsForSteam`, bead
 *   bzc.195); spotters (`aiSpotPercent`) multiply their side's shots by
 *   position (the rates leave them out); a stack that shoots point-blank (Turret)
 *   shoots with an enemy next to it and is not silenced by one.
 * - **Lost World** (bead bzc.216; docs/design/AI.md "Lost World"): the
 *   threat map counts a running stack's next charge with the run it has
 *   to its target (Running Start's Attack, Pounce's second blow), so
 *   natives stand off where they can charge next turn; Strikes by stacks
 *   next to an enemy with an aura (Roar, `aiAuraPercent`) are x its
 *   percent by position; a condition that takes retaliations away
 *   (Blinding Spit's Jinxed) is worth the retaliations it denies; Ripening
 *   is worth what it adds to its bearer's best Strike (War Paint's
 *   target); Turned is worth little on a stack that has acted and more on
 *   a shooter or caster (Tame); melee stacks Wait when a friendly shot
 *   (`aiShotMakes`) or the target's turn (Fern Dash) makes their attack
 *   better (`waitsToStrike`); the fast mode ranks attack hexes by the run
 *   and by an unblocked push (Gore, `aiAttackPush`).
 * - **Under fire** (bead bzc.222; docs/design/AI.md "Guard competence"): a
 *   side the enemy out-shoots counts each enemy shooter's shot x the turns
 *   until one of its walking stacks can stand next to that shooter
 *   (`underFire`), so waiting out of reach is no longer free; a neutral
 *   guard the enemy out-shoots fears no reach (`outshotGuardsAdvance`, as
 *   sea guards). Before, guards stopped at the edge of the player's melee
 *   reach and Defended there while the player's archers shot them.
 * - **Guards strike** (bead bzc.321.4; docs/design/AI.md "Guards never
 *   stand off"): a neutral guard's stack with an enemy in reach attacks
 *   even when the one-turn search prefers to Defend, because that search
 *   counts the first stack's retaliation and not the blows its friends then
 *   land unanswered (`guardStrikes`).
 * - **Tuning.** The weights ({@link DEFAULT_AI_WEIGHTS}) were set with the
 *   batch runner, tests/sim/battles.ts (`npm run sim:battles`).
 * - **Pruning.** Moves are first scored on a board with the stack simply
 *   placed on the hex (no engine run); only the best few are rehearsed.
 * - **Determinism.** Candidates are generated in a fixed order and ties go
 *   to the earliest, so the choice is a pure function of the state (the
 *   intents of RULES_V2 1.13 rely on it). Caches only memoise pure values.
 * - **Fast mode** (`mode: "fast"`, bead bzc.37; docs/design/AI.md "Battle
 *   AI fast mode"): for battles no human watches (the adventure AI's
 *   fight simulations and AI-against-AI resolution, chosen in
 *   resolver.ts). Moves, attack hexes and area shots are ranked by an
 *   incremental estimate that reuses the decision's threat map (only the
 *   moving stack's terms are recomputed); the best few are rehearsed
 *   (one hex per attack target, two moves, three area shots). Hero acts
 *   are judged by their own gain instead of a second ply, and only the
 *   best cast gets Echo and Fuel options. Same determinism; every action
 *   still comes from the legal candidates.
 */

import { isAlive } from "./abilities.ts";
import { computeDamage, creatureFightValue, totalHp } from "./damage.ts";
import {
  actionError,
  activeStack,
  applyAction,
  canShoot,
  canWait,
  heroActError,
  isRangedCreature,
  legalActions,
  reachableHexes,
  shootsAnyHex,
} from "./engine.ts";
import {
  BATTLE_HEX_COUNT,
  directionToward,
  hexDistance,
  hexFromIndex,
  hexIndex,
  inBounds,
  isAdjacent,
  neighbors,
  stepHex,
} from "./hex.ts";
import type { Hex } from "./hex.ts";
import {
  creaturePagesLeft,
  echoError,
  fuelError,
  heroCastError,
  heroCastPower,
  manaCost,
  touchedStacks,
} from "./magic.ts";
import { appointmentOf } from "./appointment.ts";
import { DECK_GUN_EFFECT } from "./naval-field.ts";
import { crossesWalls, isMoat } from "./siege.ts";
import {
  ability,
  act as actDef,
  conditionKind,
  hasAbility,
  hasAct,
  hasConditionKind,
} from "./registry.ts";
import type { AbilityDef, ActDef } from "./registry.ts";
import {
  GET_UP_EFFECT,
  attacksTwice,
  bears,
  blockingHexesFor,
  blowUpDamage,
  blownUpBy,
  computeBreakdown,
  effectiveSpeed,
  enemySide,
  fightValueLeft,
  getUpHealth,
  readsRun,
  retaliationsMade,
  retaliationsPerRound,
  risesLeft,
  risingTargets,
  percentCapOf,
  roundLimitOf,
  roundLimitWinner,
  shootsPointBlank,
  strikesAndReturns,
  strikesTwice,
  walkAfterSteps,
} from "./resolve.ts";
import {
  hasRule,
  huddle,
  isLongShot,
  LONG_SHOT,
  LONG_SHOT_HEXES,
  LONG_SHOT_PERCENT,
  nearestStack,
  nextTo,
} from "./rules.ts";
import {
  RED_LINE,
  STEAM,
  STEAM_PERCENT_PER_SIZE,
  steamMax,
  steamOf,
} from "./steam.ts";
import type {
  GroundFeature,
  ActTarget,
  BattleAction,
  BattleCreatureStats,
  BattleSide,
  BattleStack,
  BattleState,
  Condition,
  ConditionRef,
} from "./types.ts";

// ---------------------------------------------------------------------------
// Values

/** Memoised value per HP by creature record (records are never mutated). */
const valuePerHp = new WeakMap<BattleCreatureStats, number>();

/** AI value per HP: the creature's fight value per hit point. */
export function aiValuePerHp(creature: BattleCreatureStats): number {
  if (creature.aiValuePerHp !== undefined) return creature.aiValuePerHp;
  const hit = valuePerHp.get(creature);
  if (hit !== undefined) return hit;
  const v = creatureFightValue(creature) / Math.max(1, creature.hp);
  valuePerHp.set(creature, v);
  return v;
}

/** A stack's value: total HP x value per HP (0 when dead). */
export function stackValue(stack: BattleStack): number {
  return (
    totalHp({ count: stack.count, hp: stack.creature.hp, topHp: stack.topHp }) *
    aiValuePerHp(stack.creature)
  );
}

/** The tunable weights of the evaluation and of the hero-act thresholds. */
export interface AiWeights {
  /** Weight of the damage the enemy could deal next turn. */
  readonly enemyThreat: number;
  /** Weight of the damage this side could deal next turn. */
  readonly ownThreat: number;
  /** Discount per turn for targets out of reach (the pull forward). */
  readonly far: number;
  /** Extra own-threat weight per round for a side that presses. */
  readonly urgency: number;
  /**
   * A pressing side's boldness: its enemy-threat weight is x (1 - this),
   * its own-threat weight x (1 + this).
   */
  readonly aggression: number;
  /** A pressing side's enemy-threat weight fades to 0 over these rounds. */
  readonly fearRounds: number;
  /**
   * 1: the side that would lose at the round limit as the board stands
   * presses (aggression, fading fear, urgency); 0: the attacker does (the
   * v2 rule before bead bzc.24).
   */
  readonly behindPresses: number;
  /** 1: a neutral guard (no hero, no native stack) always presses. */
  readonly guardsPress: number;
  /**
   * 1: a neutral guard with Swimmers on a field with sea fears no reach
   * (NAVAL.md 12, "sea guards advance"); 0: it fears as any guard.
   */
  readonly seaGuardsAdvance: number;
  /**
   * 1: a neutral guard the enemy out-shoots fears no reach (bead bzc.222):
   * the enemy can shoot it from afar for as long as it waits, so keeping out
   * of the enemy's melee reach only costs it shots; 0: it fears as any
   * guard.
   */
  readonly outshotGuardsAdvance: number;
  /**
   * 1: a neutral guard's stack with an enemy in reach attacks it instead of
   * Defending or stepping aside ({@link guardStrikes}, bead bzc.321.4); 0:
   * it takes the search's best action whatever it is.
   */
  readonly guardsStrike: number;
  /**
   * The side ahead on the round-limit verdict presses too in the last
   * this many rounds when its fight value left is at least `aheadLead`
   * times the other's (0: never).
   */
  readonly aheadRounds: number;
  /** The lead (fight value left, ahead / behind) for `aheadRounds`. */
  readonly aheadLead: number;
  /**
   * In a standoff (no stack on either side has a shot left) both sides
   * press from the round after this one (0: never).
   */
  readonly standoffRounds: number;
  /**
   * In the last `lastStandRounds` rounds the side that would lose at the
   * round limit counts the enemy's material x (1 + lastStand x the rounds
   * gone into that window): a bad trade beats losing on the clock.
   */
  readonly lastStand: number;
  /** The rounds at the end in which `lastStand` applies. */
  readonly lastStandRounds: number;
  /**
   * From this round a side that gains nothing by standing off closes in
   * ({@link Context.closes}, bead bzc.321.7): each stack out of reach walks a
   * turn nearer ({@link walksToFight}) and each in reach strikes
   * ({@link guardStrikes}), once its friends are near enough to join in (0:
   * never).
   */
  readonly closeRound: number;
  /**
   * A side gains by standing off when its shots and spells of a round do
   * this share of the enemy's value more than the enemy's do of its own
   * ({@link gainsByWaiting}): less than that would not win before the round
   * limit.
   */
  readonly standOff: number;
  /** The last round in which that lets a side stand off. */
  readonly standOffRounds: number;
  /** Fraction of a stack's value that a shooter in enemy reach loses. */
  readonly shooterExposure: number;
  /** Fraction of a stack's value it deals per round (condition values). */
  readonly tempo: number;
  /**
   * Share of the damage a stack takes that comes as Harm (spells, burns):
   * what Warded and Drenched act on.
   */
  readonly harmShare: number;
  /** Summoned stacks count this fraction of their value. */
  readonly summonWeight: number;
  /** Cast threshold as a fraction of this side's value. */
  readonly castFraction: number;
  /** The same at the side's last turn of the round. */
  readonly lastCastFraction: number;
  /** Command and item-act threshold as a fraction of this side's value. */
  readonly commandFraction: number;
  /**
   * A hero's heal is kept for wounds that fill it (bead bzc.317): the HP it
   * could heal but finds no wound for count this much against casting it
   * now ({@link healWaste}; 0: any wound will do).
   */
  readonly healRoom: number;
  /** Value of one mana point (it stays spent after the battle). */
  readonly manaValue: number;
  /** Value of the battle's Fuel use. */
  readonly fuelValue: number;
  /** A scroll's cost as a fraction of its gold value. */
  readonly scrollFraction: number;
  /**
   * Share of what Steam adds to its bearer's best Strike (and, with Ram,
   * of the retaliation it spares) counted as the condition's worth: below
   * 1 because a banked blow is spent later, or by a retaliation, or never.
   */
  readonly steam: number;
  /**
   * Up to this round a stack that stokes on Defend does not walk toward
   * the enemy while its side out-shoots it: it Defends (0: never).
   */
  readonly steamHoldRounds: number;
  /**
   * How much stronger the side's live shooters must be than the enemy's
   * (fight value) for `steamHoldRounds`.
   */
  readonly steamHoldLead: number;
  /**
   * Share of what Ripening adds to its bearer's best Strike over the turns
   * it has left counted as the condition's worth (War Paint's target):
   * below 1 because the bearer may not strike every turn.
   */
  readonly ripening: number;
  /**
   * A melee stack Waits when its best attack would be worth this fraction
   * of its own value more after a friendly shot takes the target's
   * retaliation away (Blinding Spit) or after the target has acted (Fern
   * Dash's return) (0: never).
   */
  readonly waitFor: number;
  /**
   * Fraction of a stack's value that a full standing Defense bonus (Shield
   * Wall at +6) counts for, wherever the enemy is: the side marches as a
   * block (the threat map counts the Defense itself). Kept small: at 0.035
   * the Realm lost clearly more of its army to guards (duel tool).
   */
  readonly wall: number;
  /**
   * Under fire (bead bzc.222): for a side the enemy out-shoots, each enemy
   * shooter's best shot x the turns until one of the side's walking stacks
   * can stand next to it (and silence it) counts against the board at this
   * weight. Waiting out of reach then costs the shots it takes, so a melee
   * stack being shot closes in instead of Defending at the edge of the
   * enemy's reach (0: never).
   */
  readonly underFire: number;
  /**
   * Sieges (docs/design/SIEGE.md 8): the share of a defending stack's
   * value that standing outside the walls costs (the defenders hold
   * inside and shoot; a sally from the gate hex is still free).
   */
  readonly siegeHold: number;
  /**
   * Sieges: the share of a stack's value that standing in the moat costs
   * (-3 Defense, and the walk it stopped), fliers excepted.
   */
  readonly siegeMoat: number;
}

export const DEFAULT_AI_WEIGHTS: AiWeights = {
  enemyThreat: 0.5,
  ownThreat: 0.3,
  far: 0.5,
  urgency: 0.03,
  aggression: 0.3,
  fearRounds: 6,
  behindPresses: 1,
  guardsPress: 1,
  seaGuardsAdvance: 1,
  outshotGuardsAdvance: 1,
  guardsStrike: 1,
  aheadRounds: 3,
  aheadLead: 1.5,
  standoffRounds: 2,
  lastStand: 0.5,
  lastStandRounds: 7,
  closeRound: 2,
  standOff: 0.05,
  standOffRounds: 6,
  shooterExposure: 0.15,
  tempo: 0.2,
  harmShare: 0.2,
  summonWeight: 0.6,
  castFraction: 0.03,
  lastCastFraction: 0.01,
  commandFraction: 0.04,
  healRoom: 1,
  manaValue: 8,
  fuelValue: 60,
  scrollFraction: 0.3,
  steam: 0.6,
  steamHoldRounds: 6,
  steamHoldLead: 1.2,
  ripening: 0.6,
  waitFor: 0.1,
  wall: 0.02,
  underFire: 0.5,
  siegeHold: 0.15,
  siegeMoat: 0.05,
};

/**
 * Turns of shots {@link underFireCost} counts at most for one shooter: its
 * shots run out, and beyond that the board will have changed anyway.
 */
const UNDER_FIRE_TURNS = 4;

/** The standing Defense bonus that counts in full for `AiWeights.wall`. */
const FULL_WALL = 6;
/** Damage taken falls by about this share per point of Defense (1.8). */
const PER_DEFENSE = 0.05;
/**
 * Share of a get-up's health that a kill gives back, as the threat map
 * counts it (the stack has yet to stand up, and a survivor stays).
 */
const RISE_WORTH = 0.9;
/**
 * Share of a denied retaliation counted for each round after this one
 * that a condition taking retaliations away lasts (an Echoed Jinxed): the
 * friendly melee stacks may strike something else then.
 */
const DENY_LATER = 0.5;

/**
 * How hard the AI searches: "full" (default) rehearses every candidate
 * and searches hero acts one ply deeper; "fast" estimates first and
 * rehearses the best few (battles no human watches, bead bzc.37).
 */
export type AiMode = "full" | "fast";

export interface AiOptions {
  /** Consider hero acts (casts, the Command, item acts). Default true. */
  readonly heroActs?: boolean;
  /** Weight overrides (tuning and tests). */
  readonly weights?: Partial<AiWeights>;
  /** Search mode (default "full"). */
  readonly mode?: AiMode;
  /**
   * Values the AI may reuse across the decisions of one battle (fast
   * mode; {@link createAiMemo}). With it the choice depends on the
   * decisions before it in that battle, so the battle screen's intents
   * (a pure function of the state) never pass one.
   */
  readonly memo?: AiMemo;
}

/**
 * Strike rates kept across the decisions of one battle round (fast mode,
 * bead bzc.37): the threat map's damage per creature of one stack
 * striking another, by both stacks' identity, side and conditions. A new
 * round (or another battle) starts it afresh. Owned by one auto-played
 * battle (auto.ts).
 */
export interface AiMemo {
  seed: number;
  round: number;
  readonly rates: Map<string, number>;
  /**
   * The round in which each side last searched its hero acts: with a
   * memo the fast mode searches them at a side's first decision of a
   * round and at its last, not at every stack's turn between.
   */
  readonly heroRound: { [S in BattleSide]: number };
  /**
   * The round and stack (`round:stackId`) of each side's last hero act
   * chosen in the fast mode: when a second cast is legal (bead bzc.247),
   * that stack's next decision searches hero acts again.
   */
  readonly heroFollow: { [S in BattleSide]: string };
}

/** Rounds a memo's strike rates are kept before they are recomputed. */
const MEMO_ROUNDS = 3;

export function createAiMemo(): AiMemo {
  return {
    seed: NaN,
    round: 0,
    rates: new Map(),
    heroRound: { attacker: 0, defender: 0 },
    heroFollow: { attacker: "", defender: "" },
  };
}

/** Memo keys by stack record (records are never mutated). */
const memoKeys = new WeakMap<BattleStack, string>();

/** A stack's identity for the memo: id, creature, side and conditions. */
function memoKey(s: BattleStack): string {
  const hit = memoKeys.get(s);
  if (hit !== undefined) return hit;
  let k = `${s.id}:${s.creature.id}:${s.side}`;
  for (const c of s.conditions) k += `:${c.kind}${c.size}`;
  memoKeys.set(s, k);
  return k;
}

export interface ScoredAction {
  readonly action: BattleAction;
  /** Evaluation after the action minus before, from the acting side. */
  readonly score: number;
}

/** Gold value of a scroll by spell tier (catalog SCROLL_VALUE). */
const SCROLL_GOLD: readonly number[] = [0, 300, 600, 1000, 1500, 2500];

const WIN = 1e7;

/** The search limits of a mode. */
interface Limits {
  /** Moves rehearsed after the cheap estimate. */
  readonly movesRehearsed: number;
  /** Hero acts searched (the best by their own net gain). */
  readonly heroActsSearched: number;
  /**
   * Search each one ply deeper (the hero act, then the stack's best
   * action); without it a hero act counts its own gain.
   */
  readonly heroFollowUp: boolean;
  /** Casts tried with Echo and Fuel options. */
  readonly castsExtended: number;
  /** Stack targets tried per hero cast, the most valuable first. */
  readonly castTargets: number;
  /**
   * Attack hexes rehearsed per target, ranked by the incremental
   * placed-board estimate (Infinity: every hex, no estimate).
   */
  readonly attackHexes: number;
  /**
   * With ranked attack hexes: attacks and shots rehearsed in all, ranked
   * by the placed estimate plus the strike's damage value.
   */
  readonly strikeTargets: number;
  /** Area shots (any-hex) rehearsed, ranked by the stacks around them. */
  readonly areaShots: number;
  /** Hit and Run: attacks extended with a walk, and walks per attack. */
  readonly walkAttacks: number;
  readonly walksPerAttack: number;
  /** Rank moves with the incremental estimate (else full evaluations). */
  readonly incremental: boolean;
  /**
   * With a memo, search hero acts only at a side's first decision of a
   * round and at its last (else at every decision).
   */
  readonly heroActsOnce: boolean;
}

const LIMITS: { readonly [M in AiMode]: Limits } = {
  full: {
    movesRehearsed: 6,
    heroActsSearched: 3,
    heroFollowUp: true,
    castsExtended: 3,
    castTargets: Infinity,
    attackHexes: Infinity,
    strikeTargets: Infinity,
    areaShots: Infinity,
    walkAttacks: 2,
    walksPerAttack: 2,
    incremental: false,
    heroActsOnce: false,
  },
  fast: {
    movesRehearsed: 2,
    heroActsSearched: 3,
    heroFollowUp: false,
    castsExtended: 1,
    castTargets: 3,
    attackHexes: 1,
    strikeTargets: 3,
    areaShots: 3,
    walkAttacks: 1,
    walksPerAttack: 2,
    incremental: true,
    heroActsOnce: true,
  },
};

// ---------------------------------------------------------------------------
// Static distances (blocking ground only), cached per obstacle layout

const NEIGHBOURS: readonly (readonly number[])[] = Array.from(
  { length: BATTLE_HEX_COUNT },
  (_, i) => neighbors(hexFromIndex(i)).map(hexIndex),
);

const distCache = new Map<string, Uint8Array>();

function distances(state: BattleState, swimmer = false): Uint8Array {
  // A Swimmer's table leaves the sea open (NAVAL.md 3.8); on a field with
  // no sea both tables are the same one. In a siege (SIEGE.md 8) standing
  // wall sections block and the gate is open, for both sides: defenders
  // walk through it, and attackers plan through it, as the catapult
  // throws at it first.
  const blocked = blockingHexesFor(
    state,
    swimmer ? SWIMMER : null,
    "defender",
  ).map(hexIndex);
  const key = blocked.join(",");
  const hit = distCache.get(key);
  if (hit) return hit;
  const isBlocked = new Uint8Array(BATTLE_HEX_COUNT);
  for (const b of blocked) isBlocked[b] = 1;
  const n = BATTLE_HEX_COUNT;
  const table = new Uint8Array(n * n).fill(255);
  const queue = new Int16Array(n);
  for (let from = 0; from < n; from++) {
    const base = from * n;
    table[base + from] = 0;
    let head = 0;
    let tail = 0;
    queue[tail++] = from;
    while (head < tail) {
      const cur = queue[head++] as number;
      const d = table[base + cur] as number;
      for (const nb of NEIGHBOURS[cur] as readonly number[]) {
        // Blocked hexes get a distance (a stack may stand there after a
        // push) but are never walked through.
        if (table[base + nb] !== 255) continue;
        table[base + nb] = d + 1;
        if (!isBlocked[nb]) queue[tail++] = nb;
      }
    }
  }
  if (distCache.size >= 16) distCache.clear();
  distCache.set(key, table);
  return table;
}

// ---------------------------------------------------------------------------
// The decision context

/** A neutral guard: no hero and no native (faction) stack. */
function isNeutralGuard(state: BattleState, side: BattleSide): boolean {
  return (
    state.sides[side].hero === null &&
    !state.stacks.some((s) => s.owner === side && s.native)
  );
}

/**
 * The side ahead on the verdict by `aheadLead` presses in the last
 * `aheadRounds` rounds: it would win at the limit anyway, so it spends some
 * safety to finish the battle instead of waiting it out.
 */
function aheadPresses(
  state: BattleState,
  me: BattleSide,
  w: AiWeights,
): boolean {
  if (w.aheadRounds <= 0) return false;
  if (state.round <= roundLimitOf(state) - w.aheadRounds) return false;
  const mine = fightValueLeft(state, me);
  const theirs = fightValueLeft(state, enemySide(me));
  return mine >= w.aheadLead * Math.max(1, theirs);
}

/**
 * No living stack on either side has a shot left (bead bzc.187): nobody
 * gains by waiting at a distance, so after `standoffRounds` both sides
 * press. Without this the side ahead on the round-limit verdict stays out
 * of reach for the whole battle (Ghouls against Skeletons).
 */
function meleeStandoff(state: BattleState, w: AiWeights): boolean {
  return (
    w.standoffRounds > 0 &&
    state.round > w.standoffRounds &&
    !state.stacks.some((s) => isAlive(s) && liveShooter(s))
  );
}

/**
 * What `side` does to the enemy in a round with the armies apart, in value:
 * each of its shooters' best shot from where it stands, and its hero's best
 * damage spell still to cast, as long as the hero has been casting (a spell
 * kept for later wins no exchange).
 */
function rangedGain(
  ctx: Context,
  state: BattleState,
  side: BattleSide,
): number {
  const foes = state.stacks.filter((b) => isAlive(b) && b.side !== side);
  let total = 0;
  for (const a of state.stacks) {
    if (a.side !== side || !isAlive(a) || !liveShooter(a)) continue;
    if (bears(a, "cannotAct") || bears(a, "cannotShoot")) continue;
    const twice = strikesAgain(state, a, traitsOf(a.creature), true, 0);
    let best = 0;
    for (const b of foes) {
      const long = isLongShot(state, a, a.hex, b.hex);
      const dmg = ctx.rate(state, a, b, true) * a.count * (twice ? 2 : 1);
      best = Math.max(
        best,
        harmValue(b, long ? (dmg * LONG_SHOT_PERCENT) / 100 : dmg),
      );
    }
    total += best;
  }
  const { hero, magic, castRound } = state.sides[side];
  if (hero === null || !magic || castRound < state.round - 1) return total;
  let cast = 0;
  for (const scroll of [false, true])
    for (const id of scroll ? magic.scrolls : magic.pages) {
      if (!hasAct(id)) continue;
      const def = actDef(id);
      const harm = def.aiHarm?.(heroCastPower(magic, def, scroll)) ?? 0;
      if (harm <= 0 || heroCastError(state, side, id, scroll) !== null)
        continue;
      for (const b of foes) cast = Math.max(cast, harmValue(b, harm));
    }
  return total + cast;
}

/** What `damage` to stack `b` costs its side, in value. */
function harmValue(b: BattleStack, damage: number): number {
  const hp = totalHp({ count: b.count, hp: b.creature.hp, topHp: b.topHp });
  return Math.min(damage, hp) * aiValuePerHp(b.creature);
}

/**
 * Whether `side` gains by standing off (`AiWeights.standOff`): its shots and
 * spells win the exchange across the field, so the enemy must come to it.
 */
function gainsByWaiting(
  ctx: Context,
  state: BattleState,
  side: BattleSide,
): boolean {
  const foe = enemySide(side);
  const share = (by: BattleSide, of: BattleSide): number =>
    rangedGain(ctx, state, by) / Math.max(1, sideValue(state, of));
  return share(side, foe) - share(foe, side) >= ctx.w.standOff;
}

/** Fight value of a side's stacks that can still shoot. */
function shootingValue(state: BattleState, side: BattleSide): number {
  return state.stacks.reduce(
    (t, s) =>
      s.side === side && isAlive(s) && liveShooter(s)
        ? t + s.count * creatureFightValue(s.creature)
        : t,
    0,
  );
}

/**
 * Whether a stoking stack should hold instead of taking `move`
 * (docs/design/AI.md "Deepforge"): the move walks toward the enemy early
 * in the battle although the side out-shoots it, so the enemy has to come.
 * The one-turn search cannot see that waiting builds Steam for that blow.
 */
function holdsForSteam(
  state: BattleState,
  self: BattleStack,
  move: BattleAction,
  w: AiWeights,
): boolean {
  if (move.type !== "move" || move.swapWith !== undefined) return false;
  if (state.round > w.steamHoldRounds) return false;
  if (!self.creature.abilities.some((a) => ability(a).onDefend !== undefined))
    return false;
  const enemy = enemySide(self.side);
  const theirs = shootingValue(state, enemy);
  const ours = shootingValue(state, self.side);
  // Over the Red Line every round of waiting doubles the Steam, so it holds
  // unless it is out-shot, until its boiler is full.
  const doubles =
    hasRule(state, self.side, RED_LINE) &&
    steamOf(self) < steamMax(state, self) &&
    theirs <= ours;
  if (!doubles && (theirs <= 0 || ours <= w.steamHoldLead * theirs))
    return false;
  const nearest = (from: Hex): number =>
    Math.min(
      ...state.stacks
        .filter((s) => s.side === enemy && isAlive(s))
        .map((s) => hexDistance(s.hex, from)),
    );
  return nearest(move.to) < nearest(self.hex);
}

/**
 * A friendly stack still to come in this round's queue (before any
 * waiting stack) that can shoot and whose shot takes retaliations away
 * (`aiShotMakes`: Blinding Spit).
 */
function denyingShotToCome(state: BattleState, self: BattleStack): boolean {
  return state.queue.some((id) => {
    if (id === self.id) return false;
    const x = state.stacks.find((s) => s.id === id);
    if (x === undefined || !isAlive(x) || x.side !== self.side) return false;
    if (bears(x, "cannotAct") || !canShoot(state, x.id)) return false;
    return x.creature.abilities.some((a) => {
      const k = ability(a).aiShotMakes;
      return (
        k !== undefined &&
        hasConditionKind(k) &&
        conditionKind(k).cannotRetaliate === true
      );
    });
  });
}

/** Attack targets {@link waitsToStrike} tries (the best attacks first). */
const WAIT_TARGETS = 3;

/**
 * Whether the melee stack should Wait rather than take its best action
 * `best` now (FACTION_LOST_WORLD 12, 6.1): one of its best attacks, made
 * later in the round, would beat `best` by `waitFor` of the stack's value,
 * because a friendly shot still to come takes the target's retaliation
 * away (Blinding Spit), or because the target will have acted and the
 * stack then strikes and returns (Fern Dash). The one-turn search sees
 * neither: an attack into twelve Brutes' retaliation loses to Defend, the
 * same attack unanswered wins.
 */
function waitsToStrike(
  ctx: Context,
  state: BattleState,
  self: BattleStack,
  best: Scored,
  scored: readonly Scored[],
): boolean {
  if (ctx.w.waitFor <= 0 || !canWait(self)) return false;
  if (!scored.some((o) => o.action.type === "wait")) return false;
  // The best attack on each target, the best targets first.
  const byTarget = new Map<string, Scored>();
  for (const o of scored) {
    const a = o.action;
    if (a.type !== "attack" || a.swapWith !== undefined) continue;
    const kept = byTarget.get(a.targetId);
    if (kept === undefined || o.value > kept.value) byTarget.set(a.targetId, o);
  }
  const attacks = [...byTarget.values()]
    .sort((x, y) => y.value - x.value)
    .slice(0, WAIT_TARGETS);
  const bar = best.value + ctx.w.waitFor * stackValue(self);
  return attacks.some((o) => {
    const later = attackLater(ctx, state, self, o.action);
    return later !== null && rehearsed(ctx, later, o.action).value > bar;
  });
}

/** A friendly stack still to come in this round's queue that can shoot. */
function shotToCome(state: BattleState, self: BattleStack): boolean {
  return state.queue.some((id) => {
    if (id === self.id) return false;
    const x = state.stacks.find((s) => s.id === id);
    return (
      x !== undefined &&
      isAlive(x) &&
      x.side === self.side &&
      !bears(x, "cannotAct") &&
      canShoot(state, x.id)
    );
  });
}

/**
 * Whether `move` brings the stack nearer to an enemy shooter that shoots
 * now: it goes past the front line to silence it, which is no standing off.
 */
function closesOnShooter(
  ctx: Context,
  state: BattleState,
  self: BattleStack,
  move: BattleAction,
): boolean {
  if (move.type !== "move" || liveShooter(self)) return false;
  const there = { ...self, hex: move.to };
  return state.stacks.some(
    (e) =>
      isAlive(e) &&
      e.side !== self.side &&
      canShoot(state, e.id) &&
      turnsToStandBy(ctx, there, e.hex) < turnsToStandBy(ctx, self, e.hex),
  );
}

/** Up to this round a closing side's stacks wait for friends behind. */
const GATHER_ROUNDS = 3;

/** Turns `s` standing on `hex` needs before it can strike an enemy (0: now). */
function turnsToStrike(
  ctx: Context,
  state: BattleState,
  s: BattleStack,
  hex: Hex = s.hex,
): number {
  const at = sameAt(s, hex) ? s : { ...s, hex };
  // Striking range is one step more than the turns to stand by count.
  let best = Infinity;
  for (const e of state.stacks)
    if (isAlive(e) && e.side !== s.side)
      best = Math.min(best, turnsToStandBy(ctx, at, e.hex));
  return Math.max(0, best - 1);
}

/**
 * Whether `self` would fight alone if it went in now: early in the battle,
 * with most of its side's other walking stacks (by value) unable to strike
 * even next round. A closing side goes in together.
 */
function aheadOfFriends(
  ctx: Context,
  state: BattleState,
  self: BattleStack,
): boolean {
  if (state.round > GATHER_ROUNDS) return false;
  let near = 0;
  let far = 0;
  for (const s of state.stacks) {
    if (s.id === self.id || s.side !== self.side || !isAlive(s)) continue;
    if (liveShooter(s) || bears(s, "cannotAct")) continue;
    const t = turnsToStrike(ctx, state, s) - (hasActed(state, s) ? 0 : 1);
    if (t <= 0) near += stackValue(s);
    else far += stackValue(s);
  }
  return far > near;
}

/** Walking hexes from `hex` to the nearest enemy of `s`. */
function nearestEnemy(
  ctx: Context,
  state: BattleState,
  s: BattleStack,
  hex: Hex = s.hex,
): number {
  let best = Infinity;
  for (const e of state.stacks)
    if (isAlive(e) && e.side !== s.side)
      best = Math.min(
        best,
        ctx.distance(hex, e.hex, traitsOf(s.creature).swims),
      );
  return best;
}

/**
 * The walks among `legal` that bring a closing side's stack nearer to a
 * fight, or null when it may stay: it can strike already, it shoots, it
 * cannot walk, or it is ahead of its friends. Where among them it stops it
 * chooses with its usual care for the enemy's reach. A stack whose friends
 * stand round the only enemy in reach comes up behind them.
 */
function walksToFight(
  ctx: Context,
  state: BattleState,
  self: BattleStack,
  legal: readonly BattleAction[],
): ReadonlySet<BattleAction> | null {
  if (!ctx.closes || liveShooter(self)) return null;
  if (legal.some((a) => a.type === "attack")) return null;
  const now = turnsToStrike(ctx, state, self);
  if (now === Infinity || aheadOfFriends(ctx, state, self)) return null;
  const near = nearestEnemy(ctx, state, self);
  const nearer = (hex: Hex): boolean =>
    now > 0
      ? turnsToStrike(ctx, state, self, hex) < now
      : nearestEnemy(ctx, state, self, hex) < near;
  const walks = legal.filter(
    (a) => a.type === "move" && a.swapWith === undefined && nearer(a.to),
  );
  return walks.length > 0 ? new Set(walks) : null;
}

/** Shots a shooter must have left for the turn of walking to pay. */
const STEP_UP_SHOTS = 4;

/**
 * The walk of a shooter whose every shot is a long one (half damage) to where
 * its next will not be, or null: from the round in which sides close in, with
 * no enemy shooter to answer it, never to where an enemy strikes it next
 * turn. A turn of walking costs half a shot and doubles all those left.
 */
function stepsUpToShoot(
  ctx: Context,
  state: BattleState,
  self: BattleStack,
): BattleAction | null {
  if (ctx.w.closeRound <= 0 || state.round < ctx.w.closeRound) return null;
  if (state.siege !== undefined || !liveShooter(self)) return null;
  if (self.shotsLeft < STEP_UP_SHOTS) return null;
  const foes = state.stacks.filter((e) => isAlive(e) && e.side !== self.side);
  if (
    foes.some(
      (e) => liveShooter(e) || !isLongShot(state, self, self.hex, e.hex),
    )
  )
    return null;
  // Out of every reach and near enough at once: not against fast stacks.
  if (foes.some((e) => effectiveSpeed(e) + 1 >= LONG_SHOT_HEXES)) return null;
  const off = (hex: Hex): number =>
    Math.min(...foes.map((e) => hexDistance(hex, e.hex)));
  let best: BattleAction | null = null;
  let bestOff = off(self.hex);
  for (const a of legalActions(state)) {
    if (a.type !== "move" || a.swapWith !== undefined) continue;
    const d = off(a.to);
    if (d < LONG_SHOT_HEXES || d >= bestOff) continue;
    if (foes.some((e) => turnsToStandBy(ctx, e, a.to) < 2)) continue;
    best = a;
    bestOff = d;
  }
  return best;
}

/**
 * What a neutral guard's stack does instead of `best` when `best` is no
 * attack although an enemy is in reach (bead bzc.321.4), or null to leave
 * `best`: its best attack, or a Wait while a friend's shot is still to come
 * this round (a stack waits once a round, so it attacks after the shot).
 *
 * The one-turn search counts the retaliation in full against the first
 * stack to strike and cannot see that its friends' blows then go
 * unanswered, so every stack of a guard far stronger than the player
 * Defended round after round, and the guard won on the round limit.
 *
 * Left alone: a siege's defenders (they hold their walls), an ability or a
 * spell, and a walk toward an enemy that is shooting them.
 */
function guardStrikes(
  ctx: Context,
  state: BattleState,
  self: BattleStack,
  best: Scored,
  scored: readonly Scored[],
): BattleAction | null {
  if (state.siege !== undefined) return null;
  if (
    !(ctx.w.guardsStrike > 0 && ctx.guard) &&
    !(ctx.closes && !aheadOfFriends(ctx, state, self))
  )
    return null;
  const { type } = best.action;
  if (type !== "defend" && type !== "wait" && type !== "move") return null;
  const strike = bestOf(
    scored.filter(
      ({ action: { type: t } }) =>
        t === "attack" || t === "shoot" || t === "shootHex",
    ),
  );
  if (strike === null || closesOnShooter(ctx, state, self, best.action))
    return null;
  const wait = scored.find((o) => o.action.type === "wait");
  return strike.action.type === "attack" &&
    wait !== undefined &&
    canWait(self) &&
    shotToCome(state, self)
    ? wait.action
    : strike.action;
}

/**
 * The board on which `self`'s attack `a` would be made later in the round
 * ({@link waitsToStrike}), or null when waiting changes nothing for it or
 * its target could reach `self` first (it would take the run away).
 */
function attackLater(
  ctx: Context,
  state: BattleState,
  self: BattleStack,
  a: BattleAction,
): BattleState | null {
  if (a.type !== "attack") return null;
  const t = state.stacks.find((x) => x.id === a.targetId);
  if (t === undefined || !isAlive(t)) return null;
  const tActed = hasActed(state, t);
  if (!tActed && !bears(t, "cannotAct")) {
    const near = state.stacks.some(
      (x) => isAlive(x) && x.side !== t.side && isAdjacent(x.hex, t.hex),
    );
    // A shot does not take the run away; a melee stack that reaches it does.
    const s = striker(t, t.hex, near, state.stacks);
    if (!s.shooter && strikeValue(ctx, state, s, self, self.hex, 0) > 0)
      return null;
  }
  let later = state;
  // Blinding Spit: the target's retaliations this round are taken away.
  if (
    !bears(t, "cannotRetaliate") &&
    retaliationsPerRound(state, t) - retaliationsMade(t) > 0 &&
    denyingShotToCome(state, self)
  )
    later = patchState(later, t.id, {
      retaliatedThisRound: true,
      retaliationsThisRound: retaliationsPerRound(state, t),
    });
  // Fern Dash: the target has had its turn, so the stack returns.
  const run = hexDistance(self.turnStartHex ?? self.hex, a.from);
  if (
    !tActed &&
    strikesAndReturns(self.creature, run, true) &&
    !strikesAndReturns(self.creature, run, false)
  )
    later = {
      ...later,
      queue: later.queue.filter((id) => id !== t.id),
      waiting: later.waiting.filter((id) => id !== t.id),
    };
  return later === state ? null : later;
}

/** A state with one stack's record patched (the Wait's what-if). */
function patchState(
  state: BattleState,
  id: string,
  patch: Partial<BattleStack>,
): BattleState {
  return {
    ...state,
    stacks: state.stacks.map((x) => (x.id === id ? { ...x, ...patch } : x)),
  };
}

/**
 * The weight of the enemy's material for `me`: above 1 for the side that
 * would lose on the clock in the last rounds (`lastStand`), whose
 * survivors are worth nothing unless it changes the verdict.
 */
function enemyMaterialWeight(
  state: BattleState,
  me: BattleSide,
  w: AiWeights,
): number {
  const into = state.round - (roundLimitOf(state) - w.lastStandRounds);
  if (into <= 0 || roundLimitWinner(state) === me) return 1;
  return 1 + w.lastStand * into;
}

/** A stand-in creature for the Swimmers' distance table. */
const SWIMMER: BattleCreatureStats = {
  id: "ai:swimmer",
  tier: 1,
  hp: 1,
  attack: 0,
  defense: 0,
  damage: 1,
  speed: 1,
  abilities: ["swimmer"],
};

/** Walls that go by themselves (Iron Wall, MAGIC_V3.md): not the terrain's. */
function passingWalls(state: BattleState): GroundFeature[] {
  return state.ground.filter((g) => g.class === "blocking" && g.clock !== null);
}

class Context {
  readonly w: AiWeights;
  readonly me: BattleSide;
  readonly dist: Uint8Array;
  /** Walking distances for Swimmers (the sea open); `dist` without sea. */
  readonly swimDist: Uint8Array;
  readonly limits: Limits;
  readonly mode: AiMode;
  /**
   * Walking distances as they will be once the passing walls are gone
   * (Iron Wall), and the rounds until then; null on a field without one.
   */
  private readonly later: {
    readonly walk: Uint8Array;
    readonly swim: Uint8Array;
    readonly rounds: number;
  } | null;
  /**
   * This side presses (behind at the limit, a guard, the attacker, or a
   * melee standoff).
   */
  readonly presses: boolean;
  /** The weight of the enemy's material ({@link enemyMaterialWeight}). */
  readonly enemyWeight: number;
  /** This side is a neutral guard ({@link isNeutralGuard}). */
  readonly guard: boolean;
  /**
   * A neutral guard with Swimmers on a field with sea (NAVAL.md 12): it
   * advances on the enemy's deck, fearing no reach (threatWeights).
   */
  readonly seaGuard: boolean;
  /**
   * A neutral guard the enemy out-shoots (`outshotGuardsAdvance`): it
   * advances fearing no reach, as a sea guard does.
   */
  readonly outshotGuard: boolean;
  /**
   * The stack whose decision this is (the active stack of the board the
   * context was made for): terms that count the stacks still to act this
   * round count it only while it is active ({@link stillToAct}).
   */
  readonly selfId: string | null;
  /** This decision is that stack's extra turn ({@link extraTurnWorth}). */
  readonly inExtraTurn: boolean;
  /**
   * The enemy's live shooters out-shoot this side's (fight value): waiting
   * out of reach costs it shots ({@link underFireCost}).
   */
  readonly outshot: boolean;
  /**
   * This side gains nothing by standing off and it is time to fight
   * (`AiWeights.closeRound`): it closes in and strikes. Not in a siege, whose
   * walls set the pace.
   */
  readonly closes: boolean;
  /** Attacker id -> target id + "s"/"m" -> damage per creature. */
  private readonly rates = new Map<string, Map<string, number>>();
  private readonly memo: AiMemo | null;

  constructor(
    state: BattleState,
    me: BattleSide,
    w: AiWeights,
    mode: AiMode = "full",
    memo: AiMemo | null = null,
  ) {
    this.w = w;
    this.me = me;
    this.selfId = state.activeStackId;
    this.inExtraTurn = state.stacks.some(
      (s) => s.id === state.activeStackId && s.extraTurnRound === state.round,
    );
    this.limits = LIMITS[mode];
    this.mode = mode;
    this.memo = memo;
    if (
      memo !== null &&
      (memo.seed !== state.seed ||
        state.round < memo.round ||
        state.round >= memo.round + MEMO_ROUNDS)
    ) {
      // Another battle (or a later round): start afresh.
      if (memo.seed !== state.seed || state.round < memo.round) {
        memo.heroRound.attacker = 0;
        memo.heroRound.defender = 0;
        memo.heroFollow.attacker = "";
        memo.heroFollow.defender = "";
      }
      memo.rates.clear();
      memo.round = state.round;
      memo.seed = state.seed;
    }
    this.dist = distances(state);
    this.swimDist = state.ground.some((g) => g.kind === "sea")
      ? distances(state, true)
      : this.dist;
    const walls = passingWalls(state);
    if (walls.length === 0) this.later = null;
    else {
      const open = {
        ...state,
        ground: state.ground.filter((g) => !walls.includes(g)),
      };
      this.later = {
        walk: distances(open),
        swim: distances(open, this.swimDist !== this.dist),
        rounds: Math.max(...walls.map((g) => g.clock ?? 0)),
      };
    }
    this.guard = isNeutralGuard(state, me);
    this.seaGuard =
      w.seaGuardsAdvance > 0 &&
      this.swimDist !== this.dist &&
      this.guard &&
      state.stacks.some(
        (s) => s.side === me && isAlive(s) && traitsOf(s.creature).swims,
      );
    this.closes =
      w.closeRound > 0 &&
      state.round >= w.closeRound &&
      state.siege === undefined &&
      (state.round > w.standOffRounds || !gainsByWaiting(this, state, me));
    this.presses =
      this.closes ||
      (w.guardsPress > 0 && this.guard) ||
      (w.behindPresses > 0
        ? roundLimitWinner(state) !== me
        : me === "attacker") ||
      aheadPresses(state, me, w) ||
      meleeStandoff(state, w);
    this.enemyWeight = enemyMaterialWeight(state, me, w);
    const outshot =
      shootingValue(state, enemySide(me)) > shootingValue(state, me);
    this.outshot = w.underFire > 0 && outshot;
    this.outshotGuard = w.outshotGuardsAdvance > 0 && outshot && this.guard;
  }

  /**
   * Walking distance between two hexes around blocking ground; through the
   * sea for a Swimmer.
   */
  distance(a: Hex, b: Hex, swimmer = false): number {
    const t = swimmer ? this.swimDist : this.dist;
    return t[hexIndex(a) * BATTLE_HEX_COUNT + hexIndex(b)] as number;
  }

  /**
   * The way from `a` to `b` that a passing wall shuts now: its steps once
   * the wall is gone, and the rounds until then. So a stack behind a
   * closed Iron Wall still closes in and waits by it instead of standing
   * idle. Null when no wall that will go shuts it.
   */
  shutWay(
    a: Hex,
    b: Hex,
    swimmer = false,
  ): { readonly steps: number; readonly rounds: number } | null {
    if (this.later === null) return null;
    const t = swimmer ? this.later.swim : this.later.walk;
    const steps = t[hexIndex(a) * BATTLE_HEX_COUNT + hexIndex(b)] as number;
    return steps === 255 ? null : { steps, rounds: this.later.rounds };
  }

  /**
   * Damage per creature of `a` striking `b` (melee or shot), with every
   * modifier of the board it is first asked on (memoised per decision,
   * and per round with a memo) except a spotter's (Spotter), which the
   * threat map applies by position, and an aura's (Roar) and a long
   * shot's, which it applies by position too. `bare` leaves `a`'s Steam and Ripening out too (what
   * they add is their conditions' worth). `run` is a melee attack's run
   * (Running Start; FACTION_LOST_WORLD 3), for a stack that reads it.
   */
  rate(
    state: BattleState,
    a: BattleStack,
    b: BattleStack,
    shot: boolean,
    bare = false,
    run = 0,
  ): number {
    let row = this.rates.get(a.id);
    if (row === undefined) {
      row = new Map();
      this.rates.set(a.id, row);
    }
    const r0 = shot ? 0 : run;
    const tag = `${shot ? "s" : "m"}${bare ? "0" : ""}${r0 > 0 ? `r${r0}` : ""}`;
    const key = `${b.id}${tag}`;
    const hit = row.get(key);
    if (hit !== undefined) return hit;
    const memoKeyAB =
      this.memo === null ? null : `${memoKey(a)}>${memoKey(b)}${tag}`;
    if (memoKeyAB !== null) {
      const kept = this.memo?.rates.get(memoKeyAB);
      if (kept !== undefined) {
        row.set(key, kept);
        return kept;
      }
    }
    const attacker: BattleStack = bare
      ? {
          ...a,
          defending: false,
          conditions: a.conditions.filter(
            (c) => c.kind !== STEAM && c.kind !== RIPENING,
          ),
        }
      : { ...a, defending: false };
    const bd = computeBreakdown({
      state,
      attacker,
      defender: { ...b, defending: false },
      kind: shot ? "shot" : "melee",
      hexesMoved: 0,
      ...(r0 > 0 ? { run: r0 } : {}),
    });
    let damage = bd.damage;
    if (
      bd.abilityMultipliers.some(
        (m) => auraPercentOf(m.source) > 0 || m.source === LONG_SHOT,
      )
    ) {
      // An aura (Roar) or a long shot on the board the rate is first asked
      // on: the Strike again without it (and a spotter's), so the rate is
      // the same whichever board asks first.
      damage = computeDamage({
        count: bd.count,
        damagePerCreature: bd.damagePerCreature,
        attack: bd.attack,
        defense: bd.defense,
        percents: bd.abilityMultipliers
          .filter(
            (m) =>
              auraPercentOf(m.source) <= 0 &&
              spotPercentOf(m.source) <= 0 &&
              m.source !== LONG_SHOT,
          )
          .map((m) => m.percent),
        percentCap: percentCapOf(bd.abilityMultipliers),
        halved: bd.rangedInMelee,
      }).damage;
    } else
      for (const m of bd.abilityMultipliers)
        if (spotPercentOf(m.source) > 0) damage /= m.percent / 100;
    for (const m of bd.attackModifiers)
      if (hasAbility(m.source) && ability(m.source).aiPileOn !== undefined)
        damage /= pileFactor(m.amount);
    // A standing Defense bonus (Shield Wall) is left out too: the threat
    // map applies it by where the stacks stand (strikeOnly).
    if (traitsOf(b.creature).wall)
      damage *= 1 + PER_DEFENSE * wallAt(state, b, b.hex);
    const r = damage / Math.max(1, a.count);
    row.set(key, r);
    if (memoKeyAB !== null) this.memo?.rates.set(memoKeyAB, r);
    return r;
  }
}

// ---------------------------------------------------------------------------
// Evaluation

/** About what `attack` more Attack does to a Strike (5% a point). */
function pileFactor(attack: number): number {
  return 1 + attack / 20;
}

/**
 * The multiplier of striker `s`'s pile-on bonus (Gang Up) against a target
 * standing on `bHex`, from the friends standing next to that hex.
 */
function pileOn(s: Striker, bHex: Hex): number {
  const pile = s.traits.pile;
  if (pile === null) return 1;
  let n = 0;
  for (const x of s.board)
    if (
      x.id !== s.a.id &&
      x.side === s.a.side &&
      isAlive(x) &&
      isAdjacent(x.hex, bHex) &&
      pile.counts(x, s.a)
    )
      n++;
  return pileFactor(Math.min(pile.max, n * pile.per));
}

/** Spotter percents by ability id (0: not a spotter, or not an ability). */
const spotPercents = new Map<string, number>();

/** The `aiSpotPercent` of the ability `id`, 0 for other sources. */
function spotPercentOf(id: string): number {
  const hit = spotPercents.get(id);
  if (hit !== undefined) return hit;
  const p = hasAbility(id) ? (ability(id).aiSpotPercent ?? 0) : 0;
  spotPercents.set(id, p);
  return p;
}

/** Aura percents by ability id (0: not an aura, or not an ability). */
const auraPercents = new Map<string, number>();

/** The `aiAuraPercent` of the ability `id` (Roar), 0 for other sources. */
function auraPercentOf(id: string): number {
  const hit = auraPercents.get(id);
  if (hit !== undefined) return hit;
  const p = hasAbility(id) ? (ability(id).aiAuraPercent ?? 0) : 0;
  auraPercents.set(id, p);
  return p;
}

/** Ripening (War Paint's condition; a magic kind). */
const RIPENING = "ripening";
/** Ripening's growth at each of its bearer's turn starts. */
const RIPENING_GROWTH = 10;

/**
 * What a condition is worth to the bearer's side (negative for its
 * enemy), in value, for the rounds it has left. `far` is the living far
 * end of a link, if any.
 */
function conditionWorth(
  c: Condition,
  bearer: BattleStack,
  value: number,
  w: AiWeights,
  far: BattleStack | undefined,
  /** The bearer has had its turn this round. */
  acted = false,
  /** An enemy of the bearer stands next to it (for "cannot walk" kinds). */
  pinned = false,
): number {
  const rounds = c.clock === null ? 3 : Math.min(3, c.clock);
  const vph = aiValuePerHp(bearer.creature);
  const t = w.tempo;
  const kind = conditionKind(c.kind);
  const s = c.size;
  let worth: number;
  if (kind.cannotWalk === true) {
    // Cannot walk (Stuck, FACTION_CANDY 12): a shooter held next to an
    // enemy can neither shoot nor walk clear; a melee stack with nothing
    // next to it can do nothing; one in contact can still hit what holds
    // it, and a shooter in the clear still shoots.
    // A shooter that shoots point-blank (Turret) is never held from it.
    const shooter = liveShooter(bearer);
    const held = pinned && silenceable(bearer);
    const f = shooter ? (held ? 0.6 : 0.05) : pinned ? 0.1 : 0.3;
    worth = f * t * rounds * value;
    return kind.polarity === "boon" ? worth : -worth;
  }
  switch (c.kind) {
    case "frozen":
    case "asleep":
      worth = 1.5 * t * Math.min(2, rounds) * value;
      break;
    case "turned": {
      // A Hold for the round is worth the turn it takes (FACTION_LOST_WORLD
      // 12, Tame): little on a stack whose turn is over, more on a shooter
      // or caster, which turns its shots or pages on its own side.
      const r = acted ? Math.max(0.1, rounds - 1) : rounds;
      const ranged =
        liveShooter(bearer) || creaturePagesLeft(bearer).length > 0 ? 2 : 1;
      worth = 3 * t * r * ranged * value;
      break;
    }
    case "delayed":
    case "shaken":
    case "hastened": {
      // A place on the timeline (Hastened, Delayed) is no use in a round
      // whose turn the bearer has had (Sugar Rush on a stack that has not
      // acted gains a round more).
      const r =
        kind.timelineClass !== undefined && acted
          ? Math.max(0, rounds - 1)
          : rounds;
      worth = 0.2 * t * r * value;
      break;
    }
    case "heartened":
      worth = 0.8 * t * value;
      break;
    case "lucky":
      worth = 0.5 * t * value;
      break;
    // The faction books' kinds (MAGIC_V3.md).
    case "double-blow":
      // Lucky's worth for twice the bonus.
      worth = t * value;
      break;
    case "armoured":
    case "enraged":
      worth = 0.01 * s * t * rounds * value;
      break;
    case "bloodthirsty":
      // Heals only what is missing, so half of what the size says.
      worth = 0.005 * s * t * rounds * value;
      break;
    case "terrified":
      // The retaliations it denies are counted besides (denialWorth).
      worth = 0.2 * t * rounds * value;
      break;
    case "dazed":
    case "napping":
      // One lost turn, whatever its clock says.
      worth = 1.5 * t * value;
      break;
    case "jinxed":
      worth = (0.01 * s + 0.2) * t * rounds * value;
      break;
    case "loose":
      // Its use is in the Stuck it has ended, counted there.
      worth = 0;
      break;
    case "venomed":
    case "shielded":
    case "fired-up":
    case "uncaught":
      worth = 0.05 * s * t * rounds * value;
      break;
    case "mollified":
    case "ripening":
      worth = 0.01 * s * t * rounds * value;
      break;
    case "warded":
    case "drenched":
      // Only Harm is scaled (links carry theirs unscaled, 1.4).
      worth = (Math.min(75, s) / 100) * w.harmShare * t * rounds * value;
      break;
    case "quickened":
    case "slowed":
      worth = 0.06 * s * t * rounds * value;
      break;
    case "hushed":
      worth =
        isRangedCreature(bearer.creature) && bearer.shotsLeft > 0
          ? t * rounds * value
          : 0;
      break;
    case "burning":
    case "leeched":
      worth = Math.min(s * rounds * vph, value);
      break;
    // The Restless' Long Night (MAGIC_V3.md): it strikes at the end of this
    // round too, so every round left is a loss. What it heals is extra.
    case "long-night":
      worth = Math.min(s * rounds * vph, value);
      break;
    case "mending":
      worth = 0.7 * s * rounds * vph;
      break;
    case "thorned":
      worth = 5 * s * rounds;
      break;
    case "scapegoat": {
      // Damage to the bearer goes to the far end as Harm, up to the far
      // end's HP: worth the difference in value per HP between the two
      // ends (negative when the far end is the dearer stack).
      if (far === undefined) {
        worth = 0;
        break;
      }
      const farHp = totalHp({
        count: far.count,
        hp: far.creature.hp,
        topHp: far.topHp,
      });
      const covered = Math.min(value, farHp * vph);
      worth =
        0.5 * t * rounds * covered * (1 - aiValuePerHp(far.creature) / vph);
      break;
    }
    case "sworn":
      worth = 0.15 * t * value;
      break;
    case "challenged":
      worth = 0.3 * t * rounds * value;
      break;
    default:
      worth = 0.15 * t * rounds * value;
  }
  return kind.polarity === "boon" ? worth : -worth;
}

/** The stack has had its turn this round (not active, queued or waiting). */
function hasActed(state: BattleState, s: BattleStack): boolean {
  return (
    s.id !== state.activeStackId &&
    !state.queue.includes(s.id) &&
    !state.waiting.includes(s.id)
  );
}

/** The value a dead stack gets up with ({@link getUpHealth}). */
function getUpValue(state: BattleState, stack: BattleStack): number {
  return getUpHealth(state, stack) * aiValuePerHp(stack.creature);
}

/**
 * The share of its value a stack's death really costs: less while its
 * birthright still gets it up (Rise Again), so the threat map lets such a
 * stack go in first and prefers targets that stay down.
 */
function lossShare(state: BattleState, b: BattleStack): number {
  if (!traitsOf(b.creature).rises || risesLeft(state, b) === 0) return 1;
  const back = getUpHealth(state, b) / (b.initialCount * b.creature.hp);
  return 1 - RISE_WORTH * back;
}

/** The standing Defense bonus (Shield Wall) `b` would have on `hex`. */
function wallAt(state: BattleState, b: BattleStack, hex: Hex): number {
  const moved = sameAt(b, hex) ? b : { ...b, hex };
  const ctx = {
    state,
    attacker: moved,
    defender: moved,
    kind: "melee" as const,
    hexesMoved: 0,
  };
  let total = 0;
  for (const id of b.creature.abilities) {
    const def = ability(id);
    if (def.standingDefense === true)
      total += def.defenseModifier?.(ctx, moved)?.amount ?? 0;
  }
  return total;
}

/**
 * What it is worth to stand as a block (`AiWeights.wall`), signed by owner:
 * a small term that holds the wall together on the way to the enemy.
 */
function wallWorth(
  ctx: Context,
  state: BattleState,
  alive: readonly BattleStack[],
): number {
  let v = 0;
  for (const s of alive) {
    if (!traitsOf(s.creature).wall) continue;
    const share = Math.min(1, wallAt(state, s, s.hex) / FULL_WALL);
    v += (s.owner === ctx.me ? 1 : -1) * ctx.w.wall * share * stackValue(s);
  }
  return v;
}

function hasRemainsOf(state: BattleState, id: string): boolean {
  return state.ground.some((g) => g.class === "remains" && g.source === id);
}

/**
 * Damage value `side` could deal: each of its stacks that can act strikes
 * the enemy stack where it does the most (shooters anywhere, melee stacks
 * within Speed + 1 hexes around blocking ground). With `far` > 0, targets
 * out of reach count too, at `far` to the power of the turns it takes to
 * reach them (the pull toward the enemy).
 */
function threat(
  ctx: Context,
  state: BattleState,
  side: BattleSide,
  alive: readonly BattleStack[],
  far: number,
): number {
  let total = 0;
  const spots = spotMap(alive, side);
  for (const a of alive) {
    if (a.side !== side) continue;
    if (bears(a, "cannotAct")) continue;
    const enemyNear = alive.some(
      (e) => e.side !== side && isAdjacent(e.hex, a.hex),
    );
    const s = striker(a, a.hex, enemyNear, alive, spots);
    let best = 0;
    for (const b of alive) {
      if (b.side === side) continue;
      const v = strikeValue(ctx, state, s, b, b.hex, far);
      if (v > best) best = v;
    }
    total += best;
  }
  return total;
}

/** A stack that could strike next turn, from `hex`. */
interface Striker {
  readonly a: BattleStack;
  readonly hex: Hex;
  readonly shooter: boolean;
  readonly speed: number;
  readonly reach: number;
  readonly teleport: boolean;
  /**
   * Rounds the stack cannot walk (a condition such as Stuck; 0: it can):
   * it reaches only what stands next to it, and farther targets wait that
   * many turns more.
   */
  readonly stuck: number;
  /** What the creature's abilities tell the threat map. */
  readonly traits: Traits;
  /**
   * Hexes its side's spotters stand next to, with their percent (its
   * shots there are multiplied; Spotter), or null.
   */
  readonly spots: SpotMap | null;
  /** The stacks as they stand, for a bonus counted by the target (Gang Up). */
  readonly board: readonly BattleStack[];
  /**
   * The run of its melee attack (Running Start, Pounce), or null: the
   * threat map's estimate from where it stands ({@link runOf}).
   */
  readonly run: number | null;
  /**
   * Its Strikes from this hex are x this percent: the strongest aura
   * (Roar) of an enemy next to it (100: none).
   */
  readonly aura: number;
}

/** Hex index -> the best spotter percent on that hex (Spotter). */
type SpotMap = ReadonlyMap<number, number>;

/** The threat map's reading of a creature's abilities (FACTION_CANDY 12). */
interface Traits {
  /** Its walk is a teleport (Mist). */
  readonly teleport: boolean;
  /** It is a Swimmer: it walks through the sea (NAVAL.md 3.1). */
  readonly swims: boolean;
  /** Its melee Strikes leave a "cannot walk" condition (Sticky). */
  readonly sticks: boolean;
  /** Friendly shots at a stack next to it are x this percent (0: none). */
  readonly spot: number;
  /** Its melee Strike that spends Steam denies the retaliation (Ram). */
  readonly steamPush: boolean;
  /**
   * The run from which its melee attacks strike twice (0: always, Pounce:
   * 3; Infinity: never); its shots strike twice.
   */
  readonly twiceRun: number;
  readonly twiceShot: boolean;
  /** Its melee attack reads its run (Running Start, Pounce). */
  readonly runs: boolean;
  /** Strikes by enemies next to it are x this percent (Roar; 0: none). */
  readonly aura: number;
  /** Its melee attack pushes the stack struck this far first (Gore; 0). */
  readonly attackPush: number;
  /** Attack per friend next to its target (Gang Up), or null. */
  readonly pile: NonNullable<AbilityDef["aiPileOn"]> | null;
  /** Its Defense depends on where its side stands (Shield Wall). */
  readonly wall: boolean;
  /** Its birthright gets it up again (Rise Again). */
  readonly rises: boolean;
}

/** Memoised traits by creature record (records are never mutated). */
const traitsCache = new WeakMap<BattleCreatureStats, Traits>();

function traitsOf(creature: BattleCreatureStats): Traits {
  const hit = traitsCache.get(creature);
  if (hit !== undefined) return hit;
  const defs = creature.abilities.map((x) => ability(x));
  const t: Traits = {
    teleport: defs.some((d) => d.teleportWalk === true),
    swims: defs.some((d) => d.swimmer === true),
    sticks: defs.some(
      (d) =>
        d.aiMeleeMakes !== undefined &&
        conditionKind(d.aiMeleeMakes).cannotWalk === true,
    ),
    spot: Math.max(0, ...defs.map((d) => d.aiSpotPercent ?? 0)),
    steamPush: defs.some((d) => d.aiSteamPush === true),
    twiceRun: twiceRunOf(creature),
    twiceShot: strikesTwice(creature, "shot"),
    runs: readsRun(creature),
    aura: Math.max(0, ...defs.map((d) => d.aiAuraPercent ?? 0)),
    attackPush: Math.max(0, ...defs.map((d) => d.aiAttackPush ?? 0)),
    pile: defs.find((d) => d.aiPileOn !== undefined)?.aiPileOn ?? null,
    wall: defs.some((d) => d.standingDefense === true),
    rises: defs.some((d) => d.getUp === "once"),
  };
  traitsCache.set(creature, t);
  return t;
}

/** The longest run any ability asks of a second blow (Pounce's is 3). */
const MAX_TWICE_RUN = 12;

/**
 * The shortest run after which the creature's melee attack strikes twice
 * (0: always; Infinity: never). Before bead bzc.216 the threat map asked
 * with no run, so Pounce's Raptors counted one blow wherever they stood.
 */
function twiceRunOf(creature: BattleCreatureStats): number {
  for (let r = 0; r <= MAX_TWICE_RUN; r++)
    if (strikesTwice(creature, "melee", r)) return r;
  return Infinity;
}

/**
 * The run of striker `s`'s melee attack on a stack standing on `bHex`: the
 * striker's own when set (an attack from a known hex), else the threat
 * map's estimate of its next charge: it walks straight at the target and
 * strikes from the hex before it, so the hex distance less one, at most
 * its Speed (a stack next to its target has nothing to run with). A stack
 * that cannot walk, a shooter and a stack that does not read its run have
 * none.
 */
function runOf(s: Striker, bHex: Hex): number {
  if (s.run !== null) return s.run;
  if (s.shooter || !s.traits.runs || s.stuck > 0) return 0;
  return Math.min(s.speed, Math.max(0, hexDistance(s.hex, bHex) - 1));
}

/**
 * The strongest aura (Roar) of a stack on `board` hostile to `a` standing
 * next to `hex`, as a percent (100: none). Several do not add up.
 */
function auraAt(
  a: BattleStack,
  hex: Hex,
  board: readonly BattleStack[],
): number {
  let p = 100;
  for (const e of board) {
    if (e.side === a.side || e.id === a.id) continue;
    const q = traitsOf(e.creature).aura;
    if (q > 0 && q < p && isAlive(e) && isAdjacent(e.hex, hex)) p = q;
  }
  return p;
}

/**
 * What the extra Strikes of `s`'s attack on `b` (splash, breath) are
 * worth: the enemies standing on the hexes they cover.
 */
function areaValue(
  ctx: Context,
  state: BattleState,
  s: Striker,
  b: BattleStack,
  shot: boolean,
): number {
  let v = 0;
  for (const id of s.a.creature.abilities) {
    const def = ability(id);
    if (!def.strikeArea) continue;
    const hexes = def.strikeArea(s.hex, b.hex, shot ? "shot" : "melee");
    for (const e of state.stacks) {
      if (!isAlive(e) || e.side === s.a.side || e.id === b.id) continue;
      if (!hexes.some((h) => sameAt(e, h))) continue;
      v +=
        ((def.aiAreaPercent ?? 100) / 100) *
        strikeOnly(ctx, state, s, e, e.hex);
    }
  }
  return v;
}

/** Rounds `a` cannot walk for (the longest "cannot walk" clock), or 0. */
function stuckRounds(a: BattleStack): number {
  let n = 0;
  for (const c of a.conditions) {
    if (conditionKind(c.kind).cannotWalk !== true) continue;
    n = Math.max(n, c.clock === null ? 3 : Math.max(1, c.clock));
  }
  return n;
}

/**
 * The hexes `side`'s spotters (Spotter) stand next to, with the best
 * percent on each; null when the side has none. `moved` places one stack
 * on another hex (the fast estimate).
 */
function spotMap(
  alive: readonly BattleStack[],
  side: BattleSide,
  moved: { readonly id: string; readonly hex: Hex } | null = null,
): SpotMap | null {
  let out: Map<number, number> | null = null;
  for (const s of alive) {
    if (s.side !== side) continue;
    const p = traitsOf(s.creature).spot;
    if (p <= 0) continue;
    const hex = moved !== null && moved.id === s.id ? moved.hex : s.hex;
    out ??= new Map();
    for (const n of neighbors(hex)) {
      const i = hexIndex(n);
      if ((out.get(i) ?? 0) < p) out.set(i, p);
    }
  }
  return out;
}

function striker(
  a: BattleStack,
  hex: Hex,
  enemyNear: boolean,
  board: readonly BattleStack[],
  spots: SpotMap | null = null,
  run: number | null = null,
): Striker {
  // A stack that shoots point-blank (Turret) shoots with an enemy next to
  // it too.
  const shooter =
    isRangedCreature(a.creature) &&
    a.shotsLeft > 0 &&
    (!enemyNear || shootsPointBlank(a.creature)) &&
    !bears(a, "cannotShoot");
  const speed = Math.max(1, effectiveSpeed(a));
  const traits = traitsOf(a.creature);
  return {
    a,
    hex,
    shooter,
    speed,
    reach: speed + 1,
    teleport: traits.teleport,
    stuck: stuckRounds(a),
    traits,
    spots,
    board,
    run,
    aura: auraAt(a, hex, board),
  };
}

/** A shooter that still has its shots (what reach and pulls take away). */
function liveShooter(b: BattleStack): boolean {
  return isRangedCreature(b.creature) && b.shotsLeft > 0 && !b.summoned;
}

/**
 * A live shooter that an enemy next to it stops shooting: not one that
 * shoots point-blank (Turret, FACTION_DWARVES 5).
 */
function silenceable(b: BattleStack): boolean {
  return liveShooter(b) && !shootsPointBlank(b.creature);
}

/**
 * The damage value striker `s` could deal to `b` standing on `bHex` (0
 * out of reach unless `far` > 0 pulls it forward).
 */
function strikeValue(
  ctx: Context,
  state: BattleState,
  s: Striker,
  b: BattleStack,
  bHex: Hex,
  far: number,
): number {
  if (!s.shooter) {
    const d = s.teleport
      ? hexDistance(s.hex, bHex)
      : ctx.distance(s.hex, bHex, s.traits.swims);
    // A stack that cannot walk reaches only what stands next to it; a
    // farther target waits until it can walk again.
    const reach = s.stuck > 0 ? 1 : s.reach;
    if (d > reach) {
      if (far <= 0) return 0;
      const shut =
        d === 255 ? ctx.shutWay(s.hex, bHex, s.traits.swims) : undefined;
      if (shut === null) return 0;
      const turns =
        shut === undefined
          ? s.stuck + Math.max(0, d - s.reach) / s.speed
          : Math.max(s.stuck, shut.rounds) +
            Math.max(0, shut.steps - s.reach) / s.speed;
      const factor = far ** Math.min(6, turns);
      return factor * strikeOnly(ctx, state, s, b, bHex);
    }
  }
  let v = strikeOnly(ctx, state, s, b, bHex);
  // A shooter reached in melee loses its shots too, and one that cannot
  // walk clear of its striker (Sticky) loses them twice over; not one that
  // shoots point-blank (Turret).
  if (!s.shooter && silenceable(b))
    v += (s.traits.sticks ? 2 : 1) * ctx.w.shooterExposure * stackValue(b);
  return v;
}

/** The stack's next attack strikes twice (a shooter needs a shot for each). */
function strikesAgain(
  state: BattleState,
  a: BattleStack,
  traits: Traits,
  shooter: boolean,
  run: number,
): boolean {
  if (shooter)
    return (
      a.shotsLeft > 1 && (traits.twiceShot || attacksTwice(state, a, "shot"))
    );
  return run >= traits.twiceRun || attacksTwice(state, a, "melee", run);
}

/**
 * The damage value of striker `s` striking `b` standing on `bHex` (no
 * reach or exposure terms); a shot at a stack its side's spotter stands
 * next to is multiplied (Spotter).
 */
function strikeOnly(
  ctx: Context,
  state: BattleState,
  s: Striker,
  b: BattleStack,
  bHex: Hex = b.hex,
): number {
  // The run of a melee attack (Running Start's Attack, Pounce's blow).
  const run = s.shooter ? 0 : runOf(s, bHex);
  let dmg = ctx.rate(state, s.a, b, s.shooter, false, run) * s.a.count;
  // Strikes twice (a shooter needs a shot for each).
  if (strikesAgain(state, s.a, s.traits, s.shooter, run)) dmg *= 2;
  if (s.shooter && s.spots !== null) {
    const p = s.spots.get(hexIndex(bHex));
    if (p !== undefined) dmg *= p / 100;
  }
  if (s.shooter && isLongShot(state, s.a, s.hex, bHex))
    dmg *= LONG_SHOT_PERCENT / 100;
  // An enemy aura (Roar) next to the striker, or on the stack it strikes
  // in melee (it stands next to it then).
  let aura = s.aura;
  if (!s.shooter && b.side !== s.a.side) {
    const q = traitsOf(b.creature).aura;
    if (q > 0 && q < aura) aura = q;
  }
  if (aura < 100) dmg *= aura / 100;
  dmg *= pileOn(s, bHex);
  if (b.defending) dmg *= 0.8;
  if (traitsOf(b.creature).wall)
    dmg /= 1 + PER_DEFENSE * wallAt(state, b, bHex);
  const hp = totalHp({
    count: b.count,
    hp: b.creature.hp,
    topHp: b.topHp,
  });
  return Math.min(dmg, hp) * aiValuePerHp(b.creature) * lossShare(state, b);
}

/** The threat weights of the board: enemy reach (fear) and own reach. */
function threatWeights(
  ctx: Context,
  state: BattleState,
): { fear: number; own: number } {
  // The side behind on the round-limit verdict (1.12) must break the other
  // before the limit: it fears the enemy's reach less and presses harder,
  // more each round. Neutral guards always press, and so does a side well
  // ahead in the last rounds (aheadRounds).
  const att = ctx.presses;
  // Sea guards advance (NAVAL.md 3.6 and 12, bead bzc.156): neutral
  // Swimmers on a field with sea fear no reach at all. A ship's walkers
  // cannot come out to them, so a guard that kept out of their reach
  // would wait in the water for the round limit. So does a guard the
  // enemy out-shoots (bead bzc.222): the enemy need never come to it.
  const fade =
    att && ctx.w.fearRounds > 0
      ? Math.max(0, 1 - (state.round - 1) / ctx.w.fearRounds)
      : 1;
  const fear =
    ctx.seaGuard || ctx.outshotGuard
      ? 0
      : ctx.w.enemyThreat * (att ? 1 - ctx.w.aggression : 1) * fade;
  const own =
    ctx.w.ownThreat * (att ? 1 + ctx.w.aggression : 1) +
    (att ? ctx.w.urgency * Math.max(0, state.round - 1) : 0);
  return { fear, own };
}

/** The board's value for `ctx.me` (higher is better). */
function evaluate(ctx: Context, state: BattleState): number {
  const me = ctx.me;
  if (state.winner !== null) {
    const v = materialOf(ctx, state);
    return state.winner === me ? WIN + v : -WIN + v;
  }
  const alive = state.stacks.filter(isAlive);
  let v = staticValue(ctx, state, alive);
  const them = enemySide(me);
  const { fear, own } = threatWeights(ctx, state);
  v += wallWorth(ctx, state, alive);
  if (state.siege !== undefined) v -= siegeCost(ctx, state, alive);
  v -= fear * threat(ctx, state, them, alive, 0);
  v += own * threat(ctx, state, me, alive, ctx.w.far);
  if (ctx.outshot) v -= ctx.w.underFire * underFireCost(ctx, state, alive);
  return v;
}

/**
 * Where `ctx.me`'s stacks stand in a siege (docs/design/SIEGE.md 8): a
 * defending stack not behind the wall line (outside, in the gate or on
 * rubble) costs `siegeHold` of its value (the defenders hold inside and
 * shoot, and meet walkers where they come in), a stack in the moat
 * `siegeMoat` (not a flier). The walls themselves are in the distance
 * table (the gate open for both sides: the catapult throws at it first)
 * and the halved shots in the Strike rates.
 */
function siegeCost(
  ctx: Context,
  state: BattleState,
  alive: readonly BattleStack[],
): number {
  const siege = state.siege;
  if (siege === undefined) return 0;
  let cost = 0;
  for (const s of alive) {
    if (s.side !== ctx.me) continue;
    let share = 0;
    if (ctx.me === "defender" && s.hex.col <= siege.wallCol)
      share += ctx.w.siegeHold;
    if (isMoat(siege, s.hex) && !crossesWalls(s.creature))
      share += ctx.w.siegeMoat;
    if (share > 0) cost += share * stackValue(s);
  }
  return cost;
}

/**
 * The shots `ctx.me`'s stacks take before they reach the enemy's shooters
 * (bead bzc.222): for each enemy shooter that can shoot (no stack of ours
 * next to it, or one that shoots point-blank), its best shot at our stacks
 * x the turns until our nearest walking non-shooter can stand next to it,
 * at most its shots and {@link UNDER_FIRE_TURNS}. Without it the threat map
 * counts a shot alike wherever our stacks wait, so a guard stopped at the
 * edge of the enemy's melee reach and Defended there while archers shot
 * it, turn after turn.
 */
function underFireCost(
  ctx: Context,
  state: BattleState,
  alive: readonly BattleStack[],
): number {
  const me = ctx.me;
  let cost = 0;
  let spots: SpotMap | null | undefined;
  for (const e of alive) {
    if (e.side === me || !liveShooter(e) || bears(e, "cannotAct")) continue;
    const near = alive.some((x) => x.side === me && isAdjacent(x.hex, e.hex));
    spots = spots === undefined ? spotMap(alive, e.side) : spots;
    const s = striker(e, e.hex, near, alive, spots);
    if (!s.shooter) continue;
    // The shots of the turns to come: a Defend now does not last them.
    let shot = 0;
    for (const b of alive) {
      if (b.side !== me) continue;
      const bare = b.defending ? { ...b, defending: false } : b;
      const v = strikeValue(ctx, state, s, bare, b.hex, 0);
      if (v > shot) shot = v;
    }
    if (shot <= 0) continue;
    let turns = Math.min(
      UNDER_FIRE_TURNS,
      strikesAgain(state, e, s.traits, true, 0)
        ? Math.ceil(e.shotsLeft / 2)
        : e.shotsLeft,
    );
    for (const a of alive) {
      if (a.side !== me || liveShooter(a) || bears(a, "cannotAct")) continue;
      const t = turnsToStandBy(ctx, a, e.hex);
      if (t < turns) turns = t;
    }
    cost += shot * turns;
  }
  return cost;
}

/** Turns stack `a` needs to stand next to `hex` (0: it does). */
function turnsToStandBy(ctx: Context, a: BattleStack, hex: Hex): number {
  const traits = traitsOf(a.creature);
  const d = traits.teleport
    ? hexDistance(a.hex, hex)
    : ctx.distance(a.hex, hex, traits.swims);
  if (d <= 1) return 0;
  if (d === 255) {
    const shut = ctx.shutWay(a.hex, hex, traits.swims);
    if (shut === null) return Infinity;
    return (
      Math.max(stuckRounds(a), shut.rounds) +
      Math.ceil((shut.steps - 1) / Math.max(1, effectiveSpeed(a)))
    );
  }
  return stuckRounds(a) + Math.ceil((d - 1) / Math.max(1, effectiveSpeed(a)));
}

/**
 * What Steam of `size` on `s` is worth to its side (FACTION_DWARVES 12):
 * the share `w.steam` of what it adds to the stack's best Strike on any
 * enemy (a shot for a shooter), and for a stack whose steamed melee
 * Strike pushes its target away (Ram) of the retaliation that Strike's
 * target would have made. Where the stacks stand does not matter.
 */
function steamWorth(
  ctx: Context,
  state: BattleState,
  s: BattleStack,
  alive: readonly BattleStack[],
  size: number,
): number {
  if (size <= 0 || bears(s, "cannotAct")) return 0;
  const shooter =
    isRangedCreature(s.creature) && s.shotsLeft > 0 && !bears(s, "cannotShoot");
  const pct = 1 + (STEAM_PERCENT_PER_SIZE * size) / 100;
  const push = !shooter && traitsOf(s.creature).steamPush;
  const ownHp = totalHp({ count: s.count, hp: s.creature.hp, topHp: s.topHp });
  let best = 0;
  for (const b of alive) {
    if (b.side === s.side) continue;
    const dmg = ctx.rate(state, s, b, shooter, true) * s.count;
    const hp = totalHp({ count: b.count, hp: b.creature.hp, topHp: b.topHp });
    let gain =
      (Math.min(dmg * pct, hp) - Math.min(dmg, hp)) * aiValuePerHp(b.creature);
    if (push && !bears(b, "cannotRetaliate") && !bears(b, "cannotAct")) {
      const back = ctx.rate(state, b, s, false) * b.count;
      gain += Math.min(back, ownHp) * aiValuePerHp(s.creature);
    }
    if (gain > best) best = gain;
  }
  // Over the Red Line it doubles at the next Defend and outlasts every
  // blow struck back: worth all it adds.
  return (hasRule(state, s.side, RED_LINE) ? 1 : ctx.w.steam) * best;
}

/**
 * What Ripening `c` on `s` is worth to its side (FACTION_LOST_WORLD 12,
 * War Paint): the share `w.ripening` of what it adds to the stack's best
 * Strike on any enemy (a shot for a shooter; a native's melee with a full
 * run) at each turn it has left, its size growing by 10 at each of the
 * bearer's turn starts. So War Paint goes on the stack with the most
 * expected damage (the T-Rex or the Triceratops), not the biggest one.
 * Where the stacks stand does not matter.
 */
function ripeningWorth(
  ctx: Context,
  state: BattleState,
  s: BattleStack,
  alive: readonly BattleStack[],
  c: Condition,
): number {
  if (c.size <= 0 || bears(s, "cannotAct")) return 0;
  const shooter =
    isRangedCreature(s.creature) && s.shotsLeft > 0 && !bears(s, "cannotShoot");
  const traits = traitsOf(s.creature);
  const run = shooter || !traits.runs ? 0 : effectiveSpeed(s);
  const twice = strikesAgain(state, s, traits, shooter, run);
  const turns = c.clock === null ? 3 : Math.min(3, c.clock);
  let best = 0;
  for (const b of alive) {
    if (b.side === s.side) continue;
    const dmg =
      ctx.rate(state, s, b, shooter, true, run) * s.count * (twice ? 2 : 1);
    const hp = totalHp({ count: b.count, hp: b.creature.hp, topHp: b.topHp });
    const plain = Math.min(dmg, hp);
    let gain = 0;
    for (let k = 1; k <= turns; k++) {
      const size = Math.min(c.maxSize, c.size + RIPENING_GROWTH * k);
      gain += Math.min(dmg * (1 + size / 100), hp) - plain;
    }
    gain *= aiValuePerHp(b.creature);
    if (gain > best) best = gain;
  }
  return ctx.w.ripening * best;
}

/**
 * What a condition `c` that takes retaliations away from `s` (Blinding
 * Spit's Jinxed; FACTION_LOST_WORLD 12) is worth to `s`'s enemies, besides
 * the kind's own worth: the retaliation `s` would have made on the enemy
 * melee stack it hurts most among those still to act this round (if it
 * has a retaliation left), and for each later round the condition lasts
 * (an Echo) a share `DENY_LATER` of that on any enemy melee stack
 * ({@link stillToAct}). Where the stacks stand does not matter.
 */
function denialWorth(
  ctx: Context,
  state: BattleState,
  s: BattleStack,
  alive: readonly BattleStack[],
  c: Pick<Condition, "clock">,
): number {
  const rounds = c.clock === null ? 3 : Math.min(3, c.clock);
  const left = retaliationsPerRound(state, s) - retaliationsMade(s) > 0;
  let now = 0;
  let later = 0;
  for (const x of alive) {
    if (x.side === s.side || liveShooter(x) || bears(x, "cannotAct")) continue;
    const back = ctx.rate(state, s, x, false) * s.count;
    const hp = totalHp({ count: x.count, hp: x.creature.hp, topHp: x.topHp });
    const v =
      Math.min(back, hp) * aiValuePerHp(x.creature) * lossShare(state, x);
    if (v > later) later = v;
    if (left && stillToAct(ctx, state, x) && v > now) now = v;
  }
  return now + DENY_LATER * (rounds - 1) * later;
}

/**
 * `x` is still to act this round, for terms that count such stacks: the
 * deciding stack only while it is the active stack (before its action, as
 * after a hero act), so every one of its own actions, a Wait included,
 * takes it out alike.
 */
function stillToAct(ctx: Context, state: BattleState, x: BattleStack): boolean {
  if (x.id === ctx.selfId) return state.activeStackId === x.id;
  return !hasActed(state, x);
}

// ---------------------------------------------------------------------------
// The Restless' and the Horde's spells (MAGIC_V3.md, bead bzc.304)

/** Plague (the Restless' condition; core/magic/factions/undead.ts). */
const PLAGUE = "plague";
/** What a turn of Plague a neighbour has yet to catch counts for. */
const PLAGUE_CATCH = 0.7;
/** What an extra turn's strike counts for: the target may strike back. */
const EXTRA_TURN = 0.7;

/**
 * What Plague `c` costs `s`'s side: the HP `s` loses at each turn it has
 * left while it lasts, and a share of what the stacks of its side next to
 * it will lose once they catch it (so a sick stack is kept apart).
 */
function plagueWorth(
  state: BattleState,
  s: BattleStack,
  alive: readonly BattleStack[],
  c: Condition,
): number {
  const clock = c.clock ?? 3;
  // It bites as a turn starts: this round's bite may be over.
  const left = (x: BattleStack): number =>
    x.turnStartedRound === state.round ? clock - 1 : clock;
  const loss = (x: BattleStack, n: number): number =>
    Math.min(c.size * n * aiValuePerHp(x.creature), stackValue(x));
  const turns = left(s);
  if (turns <= 0) return 0;
  let v = loss(s, turns);
  for (const x of alive) {
    if (x.id === s.id || x.side !== s.side || !isAdjacent(x.hex, s.hex))
      continue;
    if (x.conditions.some((y) => y.kind === PLAGUE)) continue;
    v += PLAGUE_CATCH * loss(x, Math.min(turns, left(x)));
  }
  return v;
}

/** Reckoning, the debt (core/magic/kinds.ts). */
const DEBT = "reckoning";
/** What a neighbour's share of a debt counts for: it may walk away. */
const DEBT_SHARED = 0.7;

/**
 * What a debt of `harm` costs the side of `s` when it falls due on it: with
 * the enemy's Joint and Several, its neighbours pay too.
 */
function dueCost(
  state: BattleState,
  s: BattleStack,
  alive: readonly BattleStack[],
  harm: number,
): number {
  const cost = (x: BattleStack): number =>
    Math.min(harm * aiValuePerHp(x.creature), stackValue(x));
  let v = cost(s);
  if (hasRule(state, enemySide(s.side), "joint-and-several"))
    for (const x of alive)
      if (x.id !== s.id && x.side === s.side && isAdjacent(x.hex, s.hex))
        v += DEBT_SHARED * cost(x);
  return v;
}

/**
 * What a Reckoning on `s` costs its side: grown by the enemy's Compound
 * Interest at each turn left; less than nothing with its own Co-signer.
 */
function debtCost(
  state: BattleState,
  s: BattleStack,
  alive: readonly BattleStack[],
  c: Condition,
): number {
  let owed = c.size;
  if (hasRule(state, enemySide(s.side), "compound-interest")) {
    const turns = (c.clock ?? 3) - (s.turnStartedRound === state.round ? 1 : 0);
    for (let i = 0; i < turns; i++)
      owed = Math.min(c.maxSize, owed + Math.ceil(owed / 2));
  }
  if (hasRule(state, s.side, "co-signer")) {
    const payer = nearestStack(alive, s.hex, (x) => x.side !== s.side);
    if (payer !== null) return -dueCost(state, payer, alive, owed);
  }
  return dueCost(state, s, alive, owed);
}

/**
 * What a dead stack waiting to get up will do to the enemies next to it (As
 * I Was Saying), with one stack standing on another hex when `moved` says
 * so: the enemy walks off, and its own side holds the enemy there.
 */
function risingWorth(
  ctx: Context,
  state: BattleState,
  s: BattleStack,
  moved: { readonly id: string; readonly hex: Hex } | null = null,
): number {
  const at = state.ground.find(
    (g) => g.class === "remains" && g.source === s.id,
  );
  if (at === undefined) return 0;
  const stacks =
    moved === null
      ? state.stacks
      : state.stacks.map((x) =>
          x.id === moved.id ? { ...x, hex: moved.hex } : x,
        );
  let v = 0;
  for (const b of risingTargets({ sides: state.sides, stacks }, s, at.hex)) {
    const hp = totalHp({ count: b.count, hp: b.creature.hp, topHp: b.topHp });
    v +=
      Math.min(ctx.rate(state, s, b, false) * s.initialCount, hp) *
      aiValuePerHp(b.creature);
  }
  return ctx.w.ownThreat * v;
}

/** The dead stacks that a scheduled event will get up. */
function risingStacks(state: BattleState): BattleStack[] {
  return state.scheduled.flatMap((e) => {
    if (e.effect.id !== GET_UP_EFFECT) return [];
    const args = e.effect.args as { readonly stackId?: unknown } | undefined;
    const s = state.stacks.find((x) => x.id === args?.stackId);
    return s === undefined || isAlive(s) || !hasRemainsOf(state, s.id)
      ? []
      : [s];
  });
}

/**
 * What the extra turns granted but not yet taken are worth to `ctx.me`
 * (Hurry Up!): the best strike in reach of each such stack, from where it
 * stands. The stack whose extra turn has just begun still counts, unless
 * this decision is that turn.
 */
function extraTurnWorth(
  ctx: Context,
  state: BattleState,
  alive: readonly BattleStack[],
): number {
  let v = 0;
  for (const a of alive) {
    const due =
      state.extraTurns.includes(a.id) ||
      (state.activeStackId === a.id &&
        a.extraTurnRound === state.round &&
        !(a.id === ctx.selfId && ctx.inExtraTurn));
    if (!due || bears(a, "cannotAct")) continue;
    const near = alive.some(
      (e) => e.side !== a.side && isAdjacent(e.hex, a.hex),
    );
    const s = striker(a, a.hex, near, alive, spotMap(alive, a.side));
    let best = 0;
    for (const b of alive) {
      if (b.side === a.side) continue;
      const x = strikeValue(ctx, state, s, b, b.hex, 0);
      if (x > best) best = x;
    }
    v += (a.side === ctx.me ? 1 : -1) * EXTRA_TURN * best;
  }
  return v;
}

// ---------------------------------------------------------------------------
// Deck guns (NAVAL.md 3.3 and 12)

/** A scheduled deck gun's Harm (its event's `harm` argument), or 0. */
function deckGunHarmOf(args: unknown): number {
  if (args === null || typeof args !== "object" || Array.isArray(args))
    return 0;
  const h = (args as { readonly harm?: unknown }).harm;
  return typeof h === "number" && Number.isFinite(h) ? Math.max(0, h) : 0;
}

/**
 * What the deck guns still to fire are worth to `ctx.me` (bead bzc.156):
 * each scheduled gun's Harm on the strongest stack fighting against its
 * side (fight value, field order on a tie), as the event will pick it, in
 * value per HP; negative when that stack is ours. Like the tower's shot it
 * hits whatever stands where, so it is a term of the board: an action that
 * leaves another stack the strongest moves the shot, and every candidate
 * counts the next shot alike (a rehearsal that ends the round no longer
 * looks better or worse for the shot fired inside it).
 */
function deckGunsOn(
  ctx: Context,
  state: BattleState,
  alive: readonly BattleStack[],
): number {
  let v = 0;
  for (const e of state.scheduled) {
    if (e.effect.id !== DECK_GUN_EFFECT) continue;
    const harm = deckGunHarmOf(e.effect.args);
    // It stops when its side holds no living stack.
    if (harm <= 0 || !alive.some((s) => s.side === e.side)) continue;
    let target: BattleStack | null = null;
    let best = -1;
    for (const s of alive) {
      if (s.side === e.side) continue;
      const fv = s.count * creatureFightValue(s.creature);
      if (fv > best) {
        best = fv;
        target = s;
      }
    }
    if (target === null) continue;
    const hp = totalHp({
      count: target.count,
      hp: target.creature.hp,
      topHp: target.topHp,
    });
    const worth = Math.min(harm, hp) * aiValuePerHp(target.creature);
    v += target.owner === ctx.me ? -worth : worth;
  }
  return v;
}

/**
 * How much more than usual a Lucky is worth: twice when it doubles the
 * damage (Double or Nothing), and twice when it is never used up (Pass It
 * On). 1 for every other condition.
 */
function luckFactor(state: BattleState, s: BattleStack, c: Condition): number {
  if (c.kind !== "lucky") return 1;
  return (
    (hasRule(state, s.side, "double-or-nothing") ? 2 : 1) *
    (hasRule(state, s.side, "pass-it-on") ? 2 : 1)
  );
}

/**
 * What Drenched costs its bearer besides the Harm it scales, when the enemy
 * hero's spells leap on from it (Chain Lightning, Everybody Hold Hands) or
 * its powder is wet (Soaked Powder). 0 for every other condition.
 */
function soakedWorth(
  ctx: Context,
  state: BattleState,
  s: BattleStack,
  value: number,
  c: Condition,
): number {
  if (c.kind !== "drenched") return 0;
  const foe = enemySide(s.side);
  const rounds = c.clock === null ? 3 : Math.min(3, c.clock);
  let v = 0;
  if (hasRule(state, foe, "soaked-powder") && liveShooter(s))
    v += ctx.w.tempo * rounds * value;
  const near = hasRule(state, foe, "everybody-hold-hands")
    ? huddle(state.stacks, s)
    : hasRule(state, foe, "chain-lightning")
      ? nextTo(state.stacks, s)
      : [];
  // The next spell on it hurts them too: as Drenched is worth on them.
  for (const x of near)
    v += 0.5 * ctx.w.harmShare * ctx.w.tempo * stackValue(x);
  return v;
}

/**
 * One Thing Led to Another: what `b` blowing up costs its neighbours, if a
 * strike worth `dmg` destroys it (the fast mode's ranking of targets).
 */
function blowUpWorth(
  state: BattleState,
  self: BattleStack,
  b: BattleStack,
  dmg: number,
): number {
  if (!hasRule(state, self.side, "one-thing-led-to-another")) return 0;
  const hpOf = (s: BattleStack): number =>
    totalHp({ count: s.count, hp: s.creature.hp, topHp: s.topHp });
  if (dmg < hpOf(b)) return 0;
  return blownUpBy(state.stacks, b, self.side).reduce(
    (v, s) => v + Math.min(blowUpDamage(b), hpOf(s)) * aiValuePerHp(s.creature),
    0,
  );
}

/**
 * The board's value without the threat terms: material, conditions,
 * pending get-ups and the deck guns still to fire (nothing here depends on
 * where a stack stands).
 */
function staticValue(
  ctx: Context,
  state: BattleState,
  alive: readonly BattleStack[],
): number {
  const me = ctx.me;
  let v = materialOf(ctx, state);
  for (const s of alive) {
    const sign = s.owner === me ? 1 : -1;
    const value = stackValue(s);
    let denied = false;
    for (const c of s.conditions) {
      const far =
        c.link === null ? undefined : alive.find((x) => x.id === c.link);
      if (c.kind === STEAM) {
        v += sign * steamWorth(ctx, state, s, alive, c.size);
        continue;
      }
      if (c.kind === RIPENING) {
        v += sign * ripeningWorth(ctx, state, s, alive, c);
        continue;
      }
      if (c.kind === PLAGUE) {
        v -= sign * plagueWorth(state, s, alive, c);
        continue;
      }
      if (c.kind === DEBT) {
        v -= sign * debtCost(state, s, alive, c);
        continue;
      }
      // Firewalkers: fire does nothing to it.
      if (c.kind === "burning" && hasRule(state, s.side, "firewalkers"))
        continue;
      const kind = conditionKind(c.kind);
      // A condition that takes retaliations away (Blinding Spit's Jinxed)
      // is worth those it denies, besides its own worth below.
      if (!denied && kind.cannotRetaliate === true && kind.cannotAct !== true) {
        denied = true;
        v -= sign * denialWorth(ctx, state, s, alive, c);
      }
      const acted =
        (kind.timelineClass !== undefined || kind.turnsSide === true) &&
        hasActed(state, s);
      const pinned =
        kind.cannotWalk === true &&
        alive.some((e) => e.side !== s.side && isAdjacent(e.hex, s.hex));
      v +=
        sign *
        (luckFactor(state, s, c) *
          conditionWorth(c, s, value, ctx.w, far, acted, pinned) -
          soakedWorth(ctx, state, s, value, c));
    }
    if (s.getsUp === true)
      v +=
        sign *
        (hasRule(state, s.side, "as-i-was-saying") ? 0.6 : 0.3) *
        getUpValue(state, s);
  }
  v += extraTurnWorth(ctx, state, alive);
  if (state.scheduled.length > 0) v += deckGunsOn(ctx, state, alive);
  for (const e of state.scheduled) {
    // An Appointment still to come: worth what a Reckoning of its Harm is.
    const due = appointmentOf(e);
    if (due !== null) {
      const s = alive.find((x) => x.id === due.stackId);
      if (s)
        v += (s.owner === me ? -1 : 1) * dueCost(state, s, alive, due.harm);
    }
  }
  for (const s of risingStacks(state))
    v +=
      (s.owner === me ? 1 : -1) *
      (0.9 * getUpValue(state, s) + risingWorth(ctx, state, s));
  return v;
}

/**
 * The worth of `s`'s "cannot walk" conditions for `ctx.me` (signed by
 * owner), with or without an enemy next to it.
 */
function pinWorth(ctx: Context, s: BattleStack, held: boolean): number {
  const sign = s.owner === ctx.me ? 1 : -1;
  const value = stackValue(s);
  let v = 0;
  for (const c of s.conditions) {
    if (conditionKind(c.kind).cannotWalk !== true) continue;
    v += sign * conditionWorth(c, s, value, ctx.w, undefined, false, held);
  }
  return v;
}

/**
 * The incremental move estimate (fast mode): the value of the board with
 * stack `moverId` placed on another hex, as {@link evaluate} would give it
 * for `placed(state, moverId, hex)`, without re-evaluating the board.
 * The threat map is computed once: every stack's best strike that does
 * not involve the mover; per hex only the mover's own strike and the
 * strikes against it are recomputed (and an enemy shooter it would stand
 * next to loses its shot).
 */
function placedEstimator(
  ctx: Context,
  state: BattleState,
  moverId: string,
): (hex: Hex) => number {
  const me = ctx.me;
  const them = enemySide(me);
  const alive = state.stacks.filter(isAlive);
  const m = alive.find((x) => x.id === moverId);
  const base = staticValue(ctx, state, alive);
  const { fear, own } = threatWeights(ctx, state);
  if (m === undefined || m.side !== me) {
    const fixed = evaluate(ctx, state);
    return () => fixed;
  }
  const moverActs = !bears(m, "cannotAct");
  // A walled stack on the field: the block's worth is recomputed per hex.
  const walled = alive.some((s) => traitsOf(s.creature).wall);
  // "Cannot walk" conditions are worth more on a stack held in contact:
  // the stacks whose contact the mover makes or breaks, and the mover.
  const pins: {
    readonly s: BattleStack;
    /** Held by a stack other than the mover. */
    readonly others: boolean;
    readonly now: number;
  }[] = [];
  for (const s of alive) {
    if (s.id !== m.id && s.side === m.side) continue;
    if (!s.conditions.some((c) => conditionKind(c.kind).cannotWalk === true))
      continue;
    const others = alive.some(
      (e) => e.id !== m.id && e.side !== s.side && isAdjacent(e.hex, s.hex),
    );
    const held = s.id === m.id ? others : others || isAdjacent(m.hex, s.hex);
    pins.push({ s, others, now: pinWorth(ctx, s, held) });
  }
  const pinDelta = (hex: Hex): number => {
    let d = 0;
    for (const p of pins) {
      const held =
        p.s.id === m.id
          ? alive.some(
              (e) =>
                e.side !== m.side && e.id !== m.id && isAdjacent(e.hex, hex),
            )
          : p.others || isAdjacent(hex, p.s.hex);
      d += pinWorth(ctx, p.s, held) - p.now;
    }
    return d;
  };
  // Where the mover stands when a dead stack gets up (As I Was Saying).
  const rising = risingStacks(state).filter((s) =>
    hasRule(state, s.side, "as-i-was-saying"),
  );
  const risingNow = rising.map((s) => risingWorth(ctx, state, s));
  const risingDelta = (hex: Hex): number =>
    rising.reduce(
      (d, s, i) =>
        d +
        (s.owner === me ? 1 : -1) *
          (risingWorth(ctx, state, s, { id: m.id, hex }) -
            (risingNow[i] as number)),
      0,
    );
  // A spotter's hex changes what its side's shots are worth (Spotter):
  // with a spotting mover, the own shooters' strikes are recomputed per
  // hex. So are the strikes of friends whose bonus counts
  // the stacks next to their target (Gang Up), when the mover is one.
  const moverSpots = traitsOf(m.creature).spot > 0;
  const moverPiles = traitsOf(m.creature).pile !== null;
  // A mover with an aura (Roar) changes the Strikes of every enemy it
  // stands next to: the enemy side's threat is recomputed per hex.
  const moverAura = traitsOf(m.creature).aura > 0;
  const boardAt = (hex: Hex): readonly BattleStack[] =>
    moverPiles || moverAura
      ? alive.map((x) => (x.id === m.id ? { ...x, hex } : x))
      : alive;
  const mySpots = spotMap(alive, me);
  const theirSpots = spotMap(alive, them);
  const spotsAt = (hex: Hex): SpotMap | null =>
    moverSpots ? spotMap(alive, me, { id: m.id, hex }) : mySpots;
  // Own stacks whose best strike depends on where the mover stands.
  const ownMoving: BattleStack[] = [];
  const bestStrike = (s: Striker): number => {
    let best = 0;
    for (const b of alive) {
      if (b.side === me) continue;
      const v = strikeValue(ctx, state, s, b, b.hex, ctx.w.far);
      if (v > best) best = v;
    }
    return best;
  };
  // Own side: every other stack's best strike (the enemies do not move).
  let ownFixed = 0;
  for (const a of alive) {
    if (a.side !== me || a.id === m.id || bears(a, "cannotAct")) continue;
    const near = alive.some((e) => e.side !== me && isAdjacent(e.hex, a.hex));
    const s = striker(a, a.hex, near, alive, mySpots);
    const moves =
      (moverSpots && s.shooter) || (moverPiles && s.traits.pile !== null);
    if (moves) ownMoving.push(a);
    else ownFixed += bestStrike(s);
  }
  const targets = alive.filter((b) => b.side !== me);
  // Enemy side: each stack's best strike at stacks other than the mover,
  // as a shooter and in melee (the mover may stand next to it).
  const enemies: {
    readonly hex: Hex;
    readonly nearExcl: boolean;
    readonly shoot: Striker;
    readonly melee: Striker;
    readonly bestShoot: number;
    readonly bestMelee: number;
  }[] = [];
  for (const e of alive) {
    if (e.side !== them || bears(e, "cannotAct")) continue;
    const nearExcl = alive.some(
      (x) => x.side !== them && x.id !== m.id && isAdjacent(x.hex, e.hex),
    );
    const shoot = striker(e, e.hex, nearExcl, alive, theirSpots);
    const melee = striker(e, e.hex, true, alive, theirSpots);
    let bestShoot = 0;
    let bestMelee = 0;
    for (const b of alive) {
      if (b.side === them || b.id === m.id) continue;
      const vs = strikeValue(ctx, state, shoot, b, b.hex, 0);
      if (vs > bestShoot) bestShoot = vs;
      const vm =
        shoot.shooter === melee.shooter
          ? vs
          : strikeValue(ctx, state, melee, b, b.hex, 0);
      if (vm > bestMelee) bestMelee = vm;
    }
    enemies.push({
      hex: e.hex,
      nearExcl,
      shoot,
      melee,
      bestShoot,
      bestMelee,
    });
  }
  /** The enemy side's threat with the mover (an aura) on `hex`, in full. */
  const auraThreat = (board: readonly BattleStack[]): number => {
    let total = 0;
    for (const e of board) {
      if (e.side !== them || bears(e, "cannotAct")) continue;
      const near = board.some(
        (x) => x.side !== them && isAdjacent(x.hex, e.hex),
      );
      const s = striker(e, e.hex, near, board, theirSpots);
      let best = 0;
      for (const b of board) {
        if (b.side === them) continue;
        const v = strikeValue(ctx, state, s, b, b.hex, 0);
        if (v > best) best = v;
      }
      total += best;
    }
    return total;
  };
  return (hex) => {
    const board = boardAt(hex);
    let enemyThreat = 0;
    if (moverAura) enemyThreat = auraThreat(board);
    else
      for (const e of enemies) {
        const adjacent = isAdjacent(hex, e.hex);
        const near = e.nearExcl || adjacent;
        const best = near ? e.bestMelee : e.bestShoot;
        const v = strikeValue(ctx, state, near ? e.melee : e.shoot, m, hex, 0);
        enemyThreat += v > best ? v : best;
      }
    let mine = ownFixed;
    const spots = spotsAt(hex);
    for (const a of ownMoving) {
      const near = alive.some((e) => e.side !== me && isAdjacent(e.hex, a.hex));
      mine += bestStrike(striker(a, a.hex, near, board, spots));
    }
    if (moverActs) {
      const near = targets.some((e) => isAdjacent(e.hex, hex));
      const s = striker(m, hex, near, board, spots);
      let best = 0;
      for (const b of targets) {
        const v = strikeValue(ctx, state, s, b, b.hex, ctx.w.far);
        if (v > best) best = v;
      }
      mine += best;
    }
    const pinned =
      (pins.length === 0 ? 0 : pinDelta(hex)) +
      (rising.length === 0 ? 0 : risingDelta(hex));
    let wall = 0;
    let fire = 0;
    if (walled || ctx.outshot) {
      const moved = placed(state, m.id, hex);
      const movedAlive = moved.stacks.filter(isAlive);
      if (walled) wall = wallWorth(ctx, moved, movedAlive);
      if (ctx.outshot)
        fire = ctx.w.underFire * underFireCost(ctx, moved, movedAlive);
    }
    return base + pinned + wall - fire - fear * enemyThreat + own * mine;
  };
}

function materialOf(ctx: Context, state: BattleState): number {
  let v = 0;
  for (const s of state.stacks) {
    if (!isAlive(s)) continue;
    const value = stackValue(s) * (s.summoned ? ctx.w.summonWeight : 1);
    v += s.owner === ctx.me ? value : -value * ctx.enemyWeight;
  }
  return v;
}

/** This side's material (the scale of the thresholds). */
function sideValue(state: BattleState, side: BattleSide): number {
  let v = 0;
  for (const s of state.stacks)
    if (isAlive(s) && s.owner === side && !s.summoned) v += stackValue(s);
  return v;
}

// ---------------------------------------------------------------------------
// Candidates

/**
 * A hero act that ends the battle at the price of more of its own army than
 * the enemy has left (The Big One, MAGIC_V3.md, on the last few of them in
 * the middle of one's own): a won battle counts above everything, so the
 * price is weighed here. The stacks finish such an enemy for less.
 */
function wastefulWin(
  before: BattleState,
  after: BattleState,
  me: BattleSide,
): boolean {
  if (after.winner !== me) return false;
  const paid = sideValue(before, me) - sideValue(after, me);
  return paid > 0 && paid > sideValue(before, enemySide(me));
}

/** A state with one stack placed on another hex (cheap move estimate). */
function placed(state: BattleState, id: string, hex: Hex): BattleState {
  return {
    ...state,
    stacks: state.stacks.map((x) => (x.id === id ? { ...x, hex } : x)),
  };
}

/** Default targets of an act without an `aiTargets` list. */
function defaultTargets(state: BattleState, def: ActDef): ActTarget[][] {
  if (def.targets === 0) return [[]];
  if (def.targets !== 1) return [];
  const out: ActTarget[][] = state.stacks
    .filter(isAlive)
    .map((s) => [{ stack: s.id }]);
  for (const g of state.ground)
    if (g.class === "remains") out.push([{ hex: g.hex }]);
  return out;
}

function targetsOf(
  state: BattleState,
  def: ActDef,
  actorId: string,
): readonly (readonly ActTarget[])[] {
  return def.aiTargets?.(state, actorId) ?? defaultTargets(state, def);
}

/**
 * A hero cast's target choices: all of them in full mode; in fast mode
 * the choices without a stack, and of those with stacks the
 * `castTargets` whose stacks are worth the most (the biggest enemy to
 * strike, the biggest own stack to bless).
 */
function castTargets(
  ctx: Context,
  state: BattleState,
  def: ActDef,
  actorId: string,
): readonly (readonly ActTarget[])[] {
  const all = targetsOf(state, def, actorId);
  const n = ctx.limits.castTargets;
  if (all.length <= n) return all;
  const worth = (targets: readonly ActTarget[]): number => {
    let v = -1;
    for (const t of targets) {
      if (!("stack" in t)) continue;
      const s = state.stacks.find((x) => x.id === t.stack);
      if (s !== undefined && isAlive(s)) v = Math.max(v, stackValue(s));
    }
    return v;
  };
  const ranked = all
    .map((targets, i) => ({ targets, i, v: worth(targets) }))
    .filter((x) => x.v >= 0);
  ranked.sort((a, b) => b.v - a.v || a.i - b.i);
  const keep = new Set(ranked.slice(0, n).map((x) => x.i));
  return all.filter((targets, i) => keep.has(i) || worth(targets) < 0);
}

/** Activated abilities, creature casts and area shots of the active stack. */
function extraActions(state: BattleState, self: BattleStack): BattleAction[] {
  const out: BattleAction[] = [];
  let reach: Map<number, number> | null = null;
  for (const abilityId of self.creature.abilities) {
    const ab = ability(abilityId);
    if (!ab.act) continue;
    if (ab.everyTurn !== true && self.abilitiesUsed.includes(abilityId))
      continue;
    const def = actDef(ab.act);
    for (const targets of targetsOf(state, def, self.id)) {
      const base: BattleAction = {
        type: "ability",
        stackId: self.id,
        ability: abilityId,
        targets,
      };
      if (actionError(state, base) === null) out.push(base);
      if (ab.moveFirst !== true) continue;
      const t = targets[0];
      if (t === undefined || !("stack" in t) || "condition" in t) continue;
      const target = state.stacks.find((x) => x.id === t.stack);
      if (!target) continue;
      reach ??= reachableHexes(state, self.id);
      for (const n of neighbors(target.hex)) {
        const d = reach.get(hexIndex(n));
        if (d === undefined || d === 0) continue;
        const a: BattleAction = { ...base, from: n };
        if (actionError(state, a) === null) out.push(a);
      }
    }
  }
  for (const spell of creaturePagesLeft(self)) {
    if (!hasAct(spell)) continue;
    const def = actDef(spell);
    for (const targets of targetsOf(state, def, self.id)) {
      const a: BattleAction = {
        type: "creatureCast",
        stackId: self.id,
        spell,
        targets,
      };
      if (actionError(state, a) === null) out.push(a);
    }
  }
  if (shootsAnyHex(self) && canShoot(state, self.id)) {
    const seen = new Set<number>();
    for (const e of state.stacks) {
      if (!isAlive(e) || e.side === self.side) continue;
      for (const h of neighbors(e.hex)) {
        const i = hexIndex(h);
        if (seen.has(i)) continue;
        seen.add(i);
        if (state.stacks.some((s) => isAlive(s) && hexIndex(s.hex) === i))
          continue;
        out.push({ type: "shootHex", stackId: self.id, at: h });
      }
    }
  }
  return out;
}

interface Scored {
  readonly action: BattleAction;
  readonly value: number;
  readonly after: BattleState;
}

/**
 * Candidates rehearsed on the engine since the module loaded (the
 * search's main cost; tests compare the modes by it, not by the clock).
 */
let rehearsals = 0;

/** Rehearsals run so far (tests and tools). */
export function aiRehearsals(): number {
  return rehearsals;
}

function rehearsed(
  ctx: Context,
  state: BattleState,
  action: BattleAction,
): Scored {
  rehearsals++;
  const after = applyAction(state, action).state;
  return { action, value: evaluate(ctx, after), after };
}

function better(a: Scored | null, b: Scored): Scored {
  return a === null || b.value > a.value ? b : a;
}

/**
 * The context to judge the board after a hero act with: `ctx`, or one of
 * its own when the act put up a wall (Iron Wall), whose walking distances
 * the decision's board does not have yet.
 */
function contextAfter(
  ctx: Context,
  before: BattleState,
  after: BattleState,
): Context {
  if (after.ground === before.ground || after.winner !== null) return ctx;
  const added = passingWalls(after).some(
    (g) =>
      !before.ground.some((x) => x.class === "blocking" && sameAt(x, g.hex)),
  );
  return added ? new Context(after, ctx.me, ctx.w, ctx.mode) : ctx;
}

/** Hexes within `n` walking steps of `from` (Hit and Run candidates). */
function hexesNear(ctx: Context, from: Hex, n: number): Hex[] {
  const out: Hex[] = [];
  for (let i = 0; i < BATTLE_HEX_COUNT; i++) {
    const h = hexFromIndex(i);
    const d = ctx.distance(from, h);
    if (d > 0 && d <= n) out.push(h);
  }
  return out;
}

/** Every creature option of the active stack, scored by one rehearsal. */
function scoreStackOptions(ctx: Context, state: BattleState): Scored[] {
  const self = activeStack(state);
  if (!self) return [];
  const lim = ctx.limits;
  // The cheap estimate of the active stack standing on another hex.
  const placedValue = (board: BattleState): ((h: Hex) => number) =>
    lim.incremental
      ? placedEstimator(ctx, board, self.id)
      : (h) => evaluate(ctx, placed(board, self.id, h));
  let estimate: ((h: Hex) => number) | null = null;
  const out: Scored[] = [];
  const moves: BattleAction[] = [];
  /** Walk-and-strike attacks by target (fast mode ranks their hexes). */
  const strikes = new Map<
    string,
    Extract<BattleAction, { type: "attack" }>[]
  >();
  const shots: Extract<BattleAction, { type: "shoot" }>[] = [];
  const ranking = lim.attackHexes !== Infinity;
  const legal = legalActions(state);
  // A closing side's stack that is out of reach comes nearer.
  const come = walksToFight(ctx, state, self, legal);
  for (const action of legal) {
    if (action.type === "move" && action.swapWith === undefined) {
      if (come === null || come.has(action)) moves.push(action);
      continue;
    }
    if (ranking && action.type === "attack" && action.swapWith === undefined) {
      const list = strikes.get(action.targetId);
      if (list) list.push(action);
      else strikes.set(action.targetId, [action]);
      continue;
    }
    if (ranking && action.type === "shoot" && action.swapWith === undefined) {
      shots.push(action);
      continue;
    }
    if (action.type === "defend" && come !== null) continue;
    out.push(rehearsed(ctx, state, action));
  }
  if (ranking) {
    // Fast mode: each target's attack hexes ranked by the placed
    // estimate; the targets (and shots) by that plus the strike's own
    // damage value; the best few rehearsed.
    const est = (estimate ??= placedValue(state));
    // The attack's run counts from where the stack began its turn.
    const start = self.turnStartHex ?? self.hex;
    const gain = (target: string, from: Hex, shot: boolean): number => {
      const b = state.stacks.find((x) => x.id === target);
      if (b === undefined) return 0;
      const s = striker(
        self,
        from,
        !shot,
        state.stacks,
        null,
        !shot && traitsOf(self.creature).runs ? hexDistance(start, from) : null,
      );
      return (
        strikeValue(ctx, state, s, b, b.hex, 0) +
        areaValue(ctx, state, s, b, shot) +
        blowUpWorth(
          state,
          self,
          b,
          ctx.rate(state, self, b, shot) * self.count,
        ) +
        (shot
          ? shotMakesWorth(ctx, state, self, b)
          : pushSpares(ctx, state, self, b, from))
      );
    };
    const picks: { a: BattleAction; i: number; v: number }[] = [];
    // A stack that strikes and returns ends where it started.
    const returns = strikesAndReturns(self.creature);
    // A stack whose attack reads its run (Running Start, Pounce) or
    // pushes (Gore) ranks its hexes by that attack's worth from each too.
    const byHex =
      traitsOf(self.creature).runs || traitsOf(self.creature).attackPush > 0;
    for (const list of strikes.values()) {
      const hexes = list
        .map((a, i) => {
          const v = est(returns ? self.hex : a.from);
          return {
            a,
            i,
            v,
            rank: byHex ? v + gain(a.targetId, a.from, false) : v,
          };
        })
        .sort((x, y) => y.rank - x.rank || x.i - y.i)
        .slice(0, lim.attackHexes);
      for (const h of hexes)
        picks.push({
          a: h.a,
          i: picks.length,
          v: h.v + gain(h.a.targetId, h.a.from, false),
        });
    }
    const here = shots.length > 0 ? est(self.hex) : 0;
    for (const a of shots)
      picks.push({
        a,
        i: picks.length,
        v: here + gain(a.targetId, self.hex, true),
      });
    picks.sort((x, y) => y.v - x.v || x.i - y.i);
    for (const p of picks.slice(0, lim.strikeTargets))
      out.push(rehearsed(ctx, state, p.a));
  }
  // Moves: a cheap estimate on the placed board, then the best rehearsed.
  if (moves.length > 0) estimate ??= placedValue(state);
  const est = estimate;
  const estimates = moves.map((m, i) => ({
    i,
    v: m.type === "move" && est !== null ? est(m.to) : 0,
  }));
  estimates.sort((a, b) => b.v - a.v || a.i - b.i);
  const tried = new Set<number>();
  for (const e of estimates.slice(0, lim.movesRehearsed)) {
    tried.add(e.i);
    out.push(rehearsed(ctx, state, moves[e.i] as BattleAction));
  }
  // Walks onto remains the stack feeds on (the Larder's sweets): the
  // placed estimate cannot see the meal, so they are always rehearsed.
  const feeds = self.creature.abilities.flatMap(
    (x) => ability(x).aiWalkOnto ?? [],
  );
  if (feeds.length > 0) {
    moves.forEach((m, i) => {
      if (tried.has(i) || m.type !== "move") return;
      const meal = state.ground.some(
        (g) =>
          g.class === "remains" && feeds.includes(g.kind) && sameAt(g, m.to),
      );
      if (meal) out.push(rehearsed(ctx, state, m));
    });
  }
  const areaShots: { a: BattleAction; i: number; v: number }[] = [];
  for (const action of extraActions(state, self)) {
    if (lim.areaShots !== Infinity && action.type === "shootHex") {
      areaShots.push({
        a: action,
        i: areaShots.length,
        v: around(state, self.side, action.at),
      });
      continue;
    }
    out.push(rehearsed(ctx, state, action));
  }
  // Area shots (fast mode): ranked by the value standing around the hex.
  areaShots.sort((x, y) => y.v - x.v || x.i - y.i);
  for (const s of areaShots.slice(0, lim.areaShots))
    out.push(rehearsed(ctx, state, s.a));
  // Hit and Run: the best attacks, each with its best walk afterwards.
  const walk = walkAfterSteps(self.creature);
  if (walk > 0) {
    const attacks = out
      .filter((s) => s.action.type === "attack")
      .sort((a, b) => b.value - a.value)
      .slice(0, lim.walkAttacks);
    for (const atk of attacks) {
      if (atk.action.type !== "attack") continue;
      const after = atk.after;
      const me = after.stacks.find((x) => x.id === self.id);
      if (!me || !isAlive(me)) continue;
      const walkValue = placedValue(after);
      const options = hexesNear(ctx, me.hex, walk)
        .filter((h) => !after.stacks.some((s) => isAlive(s) && sameAt(s, h)))
        .map((h, i) => ({ h, i, v: walkValue(h) }))
        .sort((a, b) => b.v - a.v || a.i - b.i)
        .slice(0, lim.walksPerAttack);
      for (const o of options) {
        const a: BattleAction = { ...atk.action, after: o.h };
        if (actionError(state, a) === null) out.push(rehearsed(ctx, state, a));
      }
    }
  }
  return out;
}

/**
 * Value standing on and around hex `h` (an area shot's rough worth to
 * `side`): enemy stacks count for, own stacks against.
 */
function around(state: BattleState, side: BattleSide, h: Hex): number {
  let v = 0;
  for (const s of state.stacks) {
    if (!isAlive(s)) continue;
    if (!sameAt(s, h) && !isAdjacent(s.hex, h)) continue;
    v += s.side === side ? -stackValue(s) : stackValue(s);
  }
  return v;
}

/**
 * What `self`'s shot at `b` is worth through the condition it leaves
 * (`aiShotMakes`; Blinding Spit's Jinxed): the retaliations it denies, if
 * `b` has none taken away yet (fast mode's ranking of shots).
 */
function shotMakesWorth(
  ctx: Context,
  state: BattleState,
  self: BattleStack,
  b: BattleStack,
): number {
  if (bears(b, "cannotRetaliate")) return 0;
  for (const id of self.creature.abilities) {
    const k = ability(id).aiShotMakes;
    if (k === undefined || !hasConditionKind(k)) continue;
    const kind = conditionKind(k);
    if (kind.cannotRetaliate === true && kind.cannotAct !== true)
      return denialWorth(ctx, state, b, state.stacks.filter(isAlive), {
        clock: 1,
      });
  }
  return 0;
}

/**
 * What `self`'s melee attack from `from` on `b` spares through its push
 * (`aiAttackPush`; Gore): `b`'s retaliation when the hex behind it is
 * free (pushed out of reach, it does not retaliate), else nothing (fast
 * mode's ranking of attack hexes; the rehearsal plays the push itself).
 */
function pushSpares(
  ctx: Context,
  state: BattleState,
  self: BattleStack,
  b: BattleStack,
  from: Hex,
): number {
  if (traitsOf(self.creature).attackPush <= 0) return 0;
  if (bears(b, "cannotAct") || bears(b, "cannotRetaliate")) return 0;
  if (retaliationsPerRound(state, b) - retaliationsMade(b) <= 0) return 0;
  const behind = stepHex(b.hex, directionToward(from, b.hex));
  if (!inBounds(behind)) return 0;
  if (state.stacks.some((x) => isAlive(x) && sameAt(x, behind))) return 0;
  if (
    blockingHexesFor(state, b.creature).some((h) => sameAt({ hex: h }, behind))
  )
    return 0;
  const back = ctx.rate(state, b, self, false) * b.count;
  const hp = totalHp({
    count: self.count,
    hp: self.creature.hp,
    topHp: self.topHp,
  });
  return Math.min(back, hp) * aiValuePerHp(self.creature);
}

function sameAt(s: { readonly hex: Hex }, h: Hex): boolean {
  return s.hex.col === h.col && s.hex.row === h.row;
}

function bestOf(options: readonly Scored[]): Scored | null {
  let best: Scored | null = null;
  for (const o of options) best = better(best, o);
  return best;
}

// ---------------------------------------------------------------------------
// Hero acts

interface HeroOption extends Scored {
  /** Mana, scroll, Fuel or once-per-battle cost, and what it wastes now. */
  readonly cost: number;
  /** The cost without that waste, which Echo and Fuel change. */
  readonly price: number;
  readonly kind: "cast" | "command" | "item";
  /** What the board after it is judged with ({@link contextAfter}). */
  readonly ctx: Context;
}

function conditionRefs(
  state: BattleState,
  ids: readonly string[],
): ConditionRef[] {
  const out: ConditionRef[] = [];
  for (const id of ids) {
    const s = state.stacks.find((x) => x.id === id);
    if (!s) continue;
    for (const c of s.conditions) out.push({ stack: s.id, condition: c.uid });
  }
  return out;
}

function heroOptions(ctx: Context, state: BattleState): HeroOption[] {
  const self = activeStack(state);
  if (!self) return [];
  const side = state.sides[self.side];
  const hero = side.hero;
  if (!hero) return [];
  const out: HeroOption[] = [];
  const magic = side.magic;
  const tryAct = (
    action: Extract<BattleAction, { type: "heroAct" }>,
    cost: number,
    kind: HeroOption["kind"],
  ): HeroOption | null => {
    if (actionError(state, action) !== null) return null;
    const s = rehearsed(ctx, state, action);
    const own = contextAfter(ctx, state, s.after);
    const waste =
      ctx.w.healRoom > 0 && s.after.winner === null
        ? ctx.w.healRoom * healWaste(ctx, state, action, s.after)
        : 0;
    const o: HeroOption = {
      ...s,
      ...(own === ctx ? {} : { value: evaluate(own, s.after) }),
      cost: cost + waste,
      price: cost,
      kind,
      ctx: own,
    };
    out.push(o);
    return o;
  };

  // Casts: pages, then scrolls (a side without book data casts nothing).
  // Having cast this round, only a legal second cast (bead bzc.247: the
  // Second Left Glove's other school, its Thumb's opposed school in round
  // 1, Vow of the Opening's any school in round 1, Packrat 3's free first
  // scroll; heroActError asks secondCastError) is offered, scored as the
  // first and taken only when its gain clears its mana and threshold.
  if (magic) {
    const castable: { act: string; scroll: boolean }[] = [];
    for (const scroll of [false, true]) {
      const seen = new Set<string>();
      for (const p of scroll ? magic.scrolls : magic.pages) {
        if (seen.has(p) || !hasAct(p)) continue;
        seen.add(p);
        if (
          heroActError(state, self.side, p, scroll) === null &&
          heroCastError(state, self.side, p, scroll) === null
        )
          castable.push({ act: p, scroll });
      }
    }
    {
      const casts: HeroOption[] = [];
      for (const { act, scroll } of castable) {
        const def = actDef(act);
        if (def.kind !== "cast") continue;
        const cost = scroll
          ? ctx.w.scrollFraction * (SCROLL_GOLD[def.tier ?? 1] ?? 300)
          : magic
            ? manaCost(def, magic) * ctx.w.manaValue
            : 0;
        for (const targets of castTargets(ctx, state, def, self.id)) {
          const o = tryAct(
            {
              type: "heroAct",
              stackId: self.id,
              act,
              targets,
              ...(scroll ? { scroll: true } : {}),
            },
            cost,
            "cast",
          );
          if (o) casts.push(o);
        }
      }
      // Echo and Fuel options on the best casts.
      const top = [...casts]
        .sort((a, b) => b.value - b.cost - (a.value - a.cost))
        .slice(0, ctx.limits.castsExtended);
      const fuelLeft = magic ? magic.fuelUsed < magic.fuelMax : false;
      for (const o of top) {
        if (o.action.type !== "heroAct") continue;
        const base = o.action;
        const def = actDef(base.act);
        const touched = touchedStacks(state, def, self.id, base.targets);
        const refs = conditionRefs(state, touched);
        for (const ref of refs) {
          if (echoError(state, def, self.id, base.targets, ref) === null)
            tryAct({ ...base, echo: ref }, o.price, "cast");
          if (
            fuelLeft &&
            fuelError(state, self.side, def, self.id, base.targets, ref) ===
              null
          )
            tryAct({ ...base, fuel: ref }, o.price + ctx.w.fuelValue, "cast");
        }
      }
    }
  }

  // The Command and item acts: once per battle each.
  const once: { act: string; kind: "command" | "item" }[] = [];
  if (hero.command !== undefined && !side.commandUsed)
    once.push({ act: hero.command, kind: "command" });
  for (const it of hero.itemActs ?? [])
    if (!side.itemActsUsed.includes(it)) once.push({ act: it, kind: "item" });
  for (const { act, kind } of once) {
    if (!hasAct(act) || heroActError(state, self.side, act) !== null) continue;
    const def = actDef(act);
    const singles: HeroOption[] = [];
    for (const targets of targetsOf(state, def, self.id)) {
      const o = tryAct(
        { type: "heroAct", stackId: self.id, act, targets },
        0,
        kind,
      );
      if (o) singles.push(o);
    }
    // "Up to n times": grow the best choice greedily.
    const step = def.targetStep ?? 1;
    const max = def.maxTargets?.(state, self.id) ?? def.targets;
    let best = bestOf(singles) as HeroOption | null;
    while (best !== null && best.action.type === "heroAct") {
      const cur = best.action;
      if (cur.targets.length + step > max) break;
      let next: HeroOption | null = null;
      for (const extra of targetsOf(state, def, self.id)) {
        if (extra.length !== step) continue;
        const action = {
          ...cur,
          targets: [...cur.targets, ...extra],
        };
        if (actionError(state, action) !== null) continue;
        const s = rehearsed(ctx, state, action);
        if (next === null || s.value > next.value)
          next = { ...s, cost: 0, price: 0, kind, ctx };
      }
      if (next === null || next.value <= best.value) break;
      out.push(next);
      best = next;
    }
  }
  return out;
}

/** What each stack of `me` is worth, the dead 0; summoned ones left out. */
function hpValues(state: BattleState, me: BattleSide): Map<string, number> {
  const out = new Map<string, number>();
  for (const s of state.stacks)
    if (s.owner === me && !s.summoned)
      out.set(s.id, isAlive(s) ? stackValue(s) : 0);
  return out;
}

/**
 * The value of the HP a hero act that heals could have healed besides what
 * it did: the same act on a board where every own stack is down to its last
 * creature shows its full size. 0 for an act that heals nothing.
 */
function healWaste(
  ctx: Context,
  state: BattleState,
  action: BattleAction,
  after: BattleState,
): number {
  const { me } = ctx;
  const healed = (from: BattleState, to: BattleState): number => {
    const old = hpValues(from, me);
    let v = 0;
    for (const [id, x] of hpValues(to, me))
      v += Math.max(0, x - (old.get(id) ?? 0));
    return v;
  };
  const did = healed(state, after);
  if (did <= 0) return 0;
  const worn: BattleState = {
    ...state,
    stacks: state.stacks.map((s) =>
      s.owner === me && isAlive(s) ? { ...s, count: 1, topHp: 1 } : s,
    ),
  };
  rehearsals++;
  return Math.max(0, healed(worn, applyAction(worn, action).state) - did);
}

/**
 * Whether the hero of `side`, having cast this round, may legally cast a
 * page or scroll again now (secondCastError via heroActError).
 */
function mayCastAgain(state: BattleState, side: BattleSide): boolean {
  const magic = state.sides[side].magic;
  if (!magic || state.sides[side].castRound !== state.round) return false;
  for (const scroll of [false, true])
    for (const p of scroll ? magic.scrolls : magic.pages)
      if (
        hasAct(p) &&
        actDef(p).kind === "cast" &&
        heroActError(state, side, p, scroll) === null &&
        heroCastError(state, side, p, scroll) === null
      )
        return true;
  return false;
}

/** True when no other stack of the side is still to act this round. */
function lastTurnOfRound(state: BattleState, self: BattleStack): boolean {
  const rest = [...state.queue, ...state.waiting].filter(
    (id) => id !== self.id,
  );
  return !rest.some((id) => {
    const s = state.stacks.find((x) => x.id === id);
    return s !== undefined && isAlive(s) && s.side === self.side;
  });
}

// ---------------------------------------------------------------------------
// The decision

function weightsOf(options: AiOptions): AiWeights {
  return { ...DEFAULT_AI_WEIGHTS, ...(options.weights ?? {}) };
}

/** Every creature option of the active stack with its score. */
export function scoreActions(
  state: BattleState,
  options: AiOptions = {},
): ScoredAction[] {
  const self = activeStack(state);
  if (!self || state.winner !== null) return [];
  const ctx = new Context(state, self.side, weightsOf(options), options.mode);
  const before = evaluate(ctx, state);
  return scoreStackOptions(ctx, state).map((s) => ({
    action: s.action,
    score: s.value - before,
  }));
}

/** The AI's action for the active stack. Throws when the battle is over. */
export function chooseAiAction(
  state: BattleState,
  options: AiOptions = {},
): BattleAction {
  const self = activeStack(state);
  if (!self || state.winner !== null)
    throw new Error("no action: the battle is over");
  const ctx = new Context(
    state,
    self.side,
    weightsOf(options),
    options.mode,
    options.memo ?? null,
  );
  const lim = ctx.limits;
  const scored = scoreStackOptions(ctx, state);
  const stackBest = bestOf(scored);
  if (!stackBest) throw new Error("no action: the battle is over");
  // What the stack does when no hero act is chosen.
  const stackAction =
    stepsUpToShoot(ctx, state, self) ??
    guardStrikes(ctx, state, self, stackBest, scored) ??
    (!ctx.closes && holdsForSteam(state, self, stackBest.action, ctx.w)
      ? scored.find((o) => o.action.type === "defend")?.action
      : waitsToStrike(ctx, state, self, stackBest, scored)
        ? scored.find((o) => o.action.type === "wait")?.action
        : undefined) ??
    stackBest.action;
  if (options.heroActs === false || !state.sides[self.side].hero)
    return stackAction;
  const last = lastTurnOfRound(state, self);
  const memo = options.memo;
  if (lim.heroActsOnce && memo !== undefined) {
    // Fast mode: a side's first decision of the round, its last, and the
    // decision right after a hero act of the same stack's turn when a
    // second cast is legal.
    const follow =
      memo.heroFollow[self.side] === `${state.round}:${self.id}` &&
      mayCastAgain(state, self.side);
    memo.heroFollow[self.side] = "";
    if (memo.heroRound[self.side] === state.round && !last && !follow)
      return stackAction;
    memo.heroRound[self.side] = state.round;
  }

  const heroes = heroOptions(ctx, state)
    .map((o, i) => ({ o, i, net: o.value - o.cost }))
    .sort((a, b) => b.net - a.net || a.i - b.i)
    .slice(0, lim.heroActsSearched);
  const scale = Math.max(1, sideValue(state, self.side));
  /** The stack's best gain on the board as it stands (fast mode). */
  let stackGain: number | null = null;
  let pick: { action: BattleAction; margin: number } | null = null;
  for (const { o } of heroes) {
    if (wastefulWin(state, o.after, self.side)) continue;
    let value = o.value;
    if (o.after.winner === null && o.after.activeStackId === self.id) {
      if (lim.heroFollowUp) {
        // One ply deeper: the hero act, then the stack's best action.
        const follow = bestOf(scoreStackOptions(o.ctx, o.after));
        if (follow) value = follow.value;
      } else {
        // The stack's best action is assumed to gain as much after the
        // hero act as it would now.
        stackGain ??= stackBest.value - evaluate(ctx, state);
        value = o.value + stackGain;
      }
    }
    const gain = value - stackBest.value - o.cost;
    const fraction =
      o.kind === "cast"
        ? last
          ? ctx.w.lastCastFraction
          : ctx.w.castFraction
        : ctx.w.commandFraction;
    const margin = gain - fraction * scale;
    if (margin > 0 && (pick === null || margin > pick.margin))
      pick = { action: o.action, margin };
  }
  if (pick && memo !== undefined)
    memo.heroFollow[self.side] = `${state.round}:${self.id}`;
  return pick ? pick.action : stackAction;
}

/**
 * The board's value for `side` under the AI's evaluation (tools and
 * tests; higher is better).
 */
export function evaluateFor(
  state: BattleState,
  side: BattleSide,
  options: AiOptions = {},
): number {
  return evaluate(new Context(state, side, weightsOf(options)), state);
}

/**
 * The fast mode's incremental estimates of the active stack standing on
 * each of `hexes` (tests: they match {@link evaluateFor} on the placed
 * board).
 */
export function placedEstimates(
  state: BattleState,
  hexes: readonly Hex[],
  options: AiOptions = {},
): number[] {
  const self = activeStack(state);
  if (!self) return [];
  const ctx = new Context(state, self.side, weightsOf(options), "fast");
  const est = placedEstimator(ctx, state, self.id);
  return hexes.map(est);
}
