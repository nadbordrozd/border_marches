/**
 * Army strength and fight estimates for the adventure AI (bead bzc.19;
 * rewritten in iteration 7, bead bzc.324.3).
 *
 * Two ways to judge a fight:
 *
 * - the **guess** ({@link guessLoss}) from fight values, the hero's Attack
 *   and Defense, its mana, shooters and walls. It costs nothing and only
 *   sorts what is worth a closer look; docs/design/AI.md "Iteration 7" says
 *   how far off it is.
 * - the **quick battle** itself, fought on a copy (game/fight-price.ts) with
 *   the resolver that will fight it for real, one battle after another where
 *   several stacks attack in turn. An army only marches on this one's word.
 *   The AI's turn budget counts it with {@link fastSpentMs}.
 */
import { getCreature } from "../../data/creatures.ts";
import { deriveSeed } from "../rng.ts";
import { battlesAhead, fightPrice } from "../game/fight-price.ts";
import {
  heroStats,
  type ArmySlots,
  type BattleResolver,
  type BattleSetup,
  type BattleSide,
  type GameState,
  type HeroState,
  type PendingBattle,
} from "../game/index.ts";

/** Fight value of `count` creatures. */
export function stackFv(creature: string, count: number): number {
  return count * getCreature(creature).fightValue;
}

/** Fight value of an army. */
export function armyFv(army: ArmySlots): number {
  let fv = 0;
  for (const s of army) if (s !== null) fv += stackFv(s.creature, s.count);
  return fv;
}

/** Multiplier for a hero's Attack and Defense (each point about 3%). */
export function statFactor(attack: number, defense: number): number {
  return 1 + 0.03 * (attack + defense);
}

/** A hero's army fight value scaled by its Attack and Defense. */
export function heroPower(hero: HeroState): number {
  const st = heroStats(hero);
  return armyFv(hero.army) * statFactor(st.attack, st.defense);
}

/**
 * What a siege's walls are worth to the defenders in the fast estimate, by
 * fort level (docs/design/SIEGE.md 9): a plain multiplier on their
 * strength. Walls hold melee off for the rounds the catapult needs (2-4),
 * halve the attacker's shots and, at fort 3, add two towers. Measured
 * (BALANCE.md 20.5): the attacker's army that wins as often against walls
 * as an even one does in the open is about x 1.03 at fort 1, x 1.07 at
 * fort 2 and x 1.56 at fort 3 (the towers). Close calls are simulated
 * anyway, walls included.
 */
export const SIEGE_STRENGTH: readonly number[] = [1, 1.05, 1.1, 1.55];

/** The walls' multiplier of a setup's defenders (1 on an open field). */
export function siegeFactor(setup: Pick<BattleSetup, "siege">): number {
  const level = setup.siege?.fortLevel ?? 0;
  return SIEGE_STRENGTH[Math.max(0, Math.min(3, level))] ?? 1;
}

/** Strength of one battle side (fast estimate); `walls` for a siege's defenders. */
export function sidePower(side: BattleSide, walls = 1): number {
  let fv = 0;
  for (const s of side.stacks) fv += stackFv(s.creature, s.count);
  const hero =
    side.hero === null ? 1 : statFactor(side.hero.attack, side.hero.defense);
  return fv * hero * (1 + 0.05 * side.defenseBonus) * walls;
}

export interface FightEstimate {
  /** The attacking hero is expected to win. */
  win: boolean;
  /** Fight value the attacker loses (all of it on a loss). */
  lossFv: number;
  /** lossFv as a share of the attacker's fight value, 0..1. */
  lossShare: number;
  /** Attacker strength over defender strength (the lowest of several). */
  ratio: number;
  /** Experience the hero gains on a win (HP of the enemies killed). */
  xp: number;
  /** Whether a real battle was simulated. */
  simulated: boolean;
  /**
   * Good enough to march on: fought out on a copy, or too one-sided to need
   * it. False: a guess that only sorts.
   */
  sure: boolean;
}

/** One fight: a battle, or several fought in turn with the losses carried. */
export type Fight = PendingBattle | readonly PendingBattle[];

/** Below this strength ratio a fight is lost without simulating. */
export const HOPELESS_RATIO = 0.7;
/**
 * From this ratio on a fight is won with small losses, not simulated: against
 * a guard (31 fights at 3 or more cost 10% at most), and against a rival hero
 * or walls, whose spells and towers the ratio does not see.
 */
export const EASY_RATIO = 3;
export const EASY_RIVAL_RATIO = 6;
/** A guess of this loss or more is a fight lost. */
const GUESS_LOST = 0.6;

/** Whether the side's hero has something to cast and the mana for it. */
function casts(side: BattleSide): boolean {
  const p = side.hero?.profile;
  return (
    p !== undefined && p.mana >= 8 && p.pages.length + p.scrolls.length > 0
  );
}

const sigmoid = (x: number): number => 1 / (1 + Math.exp(-x));
/** The inverse of {@link sigmoid}, for shares of 1% to 98%. */
const logit = (p: number): number => {
  const q = Math.min(0.98, Math.max(0.01, p));
  return Math.log(q / (1 - q));
};

/**
 * The guess as a point on the scale {@link sigmoid} turns into a loss share.
 * Fitted to 600 quick battles of every hero class's armies from day 1 to week
 * 6, worn down or out of mana every third time, against map guards of 0.35 to
 * 1.5 times their fight value (bead bzc.324.3).
 */
function guessPoint(setup: BattleSetup, ratio: number): number {
  let theirs = 0;
  let shots = 0;
  for (const s of setup.defender.stacks) {
    const fv = stackFv(s.creature, s.count);
    theirs += fv;
    if (getCreature(s.creature).shots > 0) shots += fv;
  }
  return (
    -0.5 -
    3.8 * Math.log(ratio) -
    (casts(setup.attacker) ? 0.85 : 0) +
    (casts(setup.defender) ? 0.85 : 0) +
    (theirs <= 0 ? 0 : (0.8 * shots) / theirs)
  );
}

/**
 * The share of its army the attacker is guessed to lose at this strength
 * ratio, 0..1; from {@link GUESS_LOST} on it is guessed to lose the battle.
 */
export function guessLoss(setup: BattleSetup, ratio: number): number {
  return ratio <= 0 ? 1 : sigmoid(guessPoint(setup, ratio));
}

/** Reads a monotonic clock where one exists (Node, browsers), else 0. */
export function nowMs(): number {
  const g = globalThis as { performance?: { now(): number } };
  return g.performance?.now() ?? 0;
}

function enemyHp(side: BattleSide): number {
  return side.stacks.reduce(
    (n, s) => n + s.count * getCreature(s.creature).hp,
    0,
  );
}

function sideFv(side: BattleSide): number {
  return side.stacks.reduce((n, s) => n + stackFv(s.creature, s.count), 0);
}

/**
 * Milliseconds of CPU a round of a simulated battle takes in the battle AI's
 * fast mode: it grows with the square of the stacks on the field and with the
 * spells a hero has mana for. Counted, never timed. Measured again in bead
 * bzc.324.3 (600 battles: median 90 ms, one in twenty above 295, the longest
 * 844); the battle AI had grown to four times what bead bzc.324.1 charged.
 */
function roundMs(setup: BattleSetup): number {
  const n = setup.attacker.stacks.length + setup.defender.stacks.length;
  const spells = [setup.attacker, setup.defender].reduce(
    (m, s) => m + (casts(s) ? (s.hero?.profile?.pages.length ?? 0) : 0),
    0,
  );
  return (0.15 + 0.03 * Math.min(8, spells)) * n * n;
}

/** Rounds of a usual battle. */
const USUAL_ROUNDS = 5;

/** Predicted milliseconds of one simulated battle in the fast mode. */
export function fastPredictedMs(setup: BattleSetup): number {
  return USUAL_ROUNDS * roundMs(setup);
}

/** What a simulated battle of so many rounds really took. */
export function fastSpentMs(setup: BattleSetup, rounds: number): number {
  return rounds * roundMs(setup);
}

/**
 * Predicted milliseconds of one simulated battle with the battle AI's full
 * mode: three to four times the fast mode's (docs/design/AI.md "What a fight
 * will cost").
 */
export function predictedMs(setup: BattleSetup): number {
  return 3.5 * fastPredictedMs(setup);
}

/**
 * The fight's family (iteration 2, bead bzc.22): what stays the same while
 * the armies grow or shrink. The defender's creature types and fort
 * bonus, and the attacker's main faction (of its lead stack) and ranged
 * share in quarters. How far the guess was off in one such fight corrects
 * the next (see {@link FightOracle}). Defenders with a hero are never
 * grouped (spells, artifacts and skills differ).
 */
export function familyKey(setup: BattleSetup): string | null {
  if (setup.defender.hero !== null) return null;
  const att = setup.attacker.stacks;
  if (att.length === 0) return null;
  let lead = "";
  let leadFv = -1;
  let own = 0;
  let ranged = 0;
  for (const s of att) {
    const def = getCreature(s.creature);
    const fv = s.count * def.fightValue;
    own += fv;
    if (def.shots > 0) ranged += fv;
    if (fv > leadFv) {
      leadFv = fv;
      lead = def.faction;
    }
  }
  const types = [...new Set(setup.defender.stacks.map((s) => s.creature))]
    .sort()
    .join(",");
  const rangedQ = own <= 0 ? 0 : Math.round((ranged / own) * 4);
  return [
    setup.battle.kind,
    types,
    setup.defender.defenseBonus,
    setup.siege?.fortLevel ?? 0,
    lead,
    rangedQ,
  ].join("|");
}

/**
 * What an earlier fight of a family says about the next: how far its cost lay
 * from the guess, on the guess's own scale, and at which ratio.
 */
interface Lesson {
  ratio: number;
  off: number;
}

/**
 * How much of an earlier fight's miss the next guess corrects: half of it was
 * best over 400 pairs of the same army against the same guard, the second a
 * quarter smaller or a third bigger (10.1 points off became 7.8).
 */
const LESSON_WEIGHT = 0.5;

/**
 * Which fight it is: all that decides it but the field it is fought on. The
 * hero's mana and spells count (bead bzc.324.3: a fight judged with a full
 * book was still thought won once the mana was gone).
 */
function fightKey(ahead: readonly BattleSetup[]): string {
  return JSON.stringify(
    ahead.map((s) => [
      s.battle.kind,
      s.battle.objectId,
      s.attacker,
      s.defender,
      s.siege?.fortLevel ?? 0,
    ]),
  );
}

/** Options of a {@link FightOracle}. */
export interface OracleOptions {
  /**
   * Predicted milliseconds of simulating `setup` with the oracle's
   * resolver (the budget's unit; default {@link predictedMs}). A faster
   * resolver (bead bzc.37's battle-AI mode) passes its own model and the
   * same turn budget then buys more simulations, with no other change.
   */
  costOf?: (setup: BattleSetup) => number;
  /**
   * What a battle of that many rounds cost, charged to the budget once it
   * is fought (default: what costOf predicted).
   */
  spent?: (setup: BattleSetup, rounds: number) => number;
  /** Correct guesses by their family's earlier fights (default true). */
  families?: boolean;
}

/**
 * Judges fights for one AI. {@link FightOracle.guess} is free and only sorts;
 * {@link FightOracle.estimate} fights the battle on a copy while the turn's
 * budget lasts; {@link FightOracle.confirm} does so for an army about to
 * march, budget or not. What was fought is kept by the two sides
 * ({@link fightKey}), so nothing is fought twice while neither changes, and
 * each result corrects the guesses about its family ({@link familyKey}).
 */
export class FightOracle {
  /** Fights fought out on a copy. */
  private readonly cache = new Map<string, FightEstimate>();
  /** Family -> what its simulated fights taught (newest last). */
  private readonly families = new Map<string, Lesson[]>();
  /** Guesses corrected by an earlier fight of the family (profiling). */
  inferred = 0;
  /** Fights left at a guess for want of budget (profiling). */
  deferrals = 0;
  private readonly costOf: (setup: BattleSetup) => number;
  private readonly spent: OracleOptions["spent"];
  private readonly useFamilies: boolean;
  /** Battles simulated since construction (for profiling). */
  simulations = 0;
  /** Simulations still allowed (the AI sets it per decision). */
  budget = Infinity;
  /** Milliseconds spent simulating since construction (profiling). */
  simMs = 0;
  /** Counted milliseconds of all simulations so far (the budget's unit). */
  simCost = 0;
  /**
   * Counted milliseconds of simulation still allowed (the AI sets it per
   * decision); a fight predicted to take longer stays a guess. Counted, not
   * timed: that keeps matches deterministic.
   */
  msBudget = Infinity;

  constructor(
    private readonly resolver: BattleResolver | null,
    options: OracleOptions = {},
  ) {
    this.costOf = options.costOf ?? predictedMs;
    this.spent = options.spent;
    this.useFamilies = options.families ?? true;
  }

  clear(): void {
    this.cache.clear();
    this.families.clear();
  }

  /** Predicted milliseconds of simulating `setup` (the budget's unit). */
  cost(setup: BattleSetup): number {
    return this.costOf(setup);
  }

  private ahead(state: GameState, fight: Fight): BattleSetup[] | null {
    return battlesAhead(state, "kind" in fight ? [fight] : fight);
  }

  /**
   * What is known without fighting: the result of this very fight if it was
   * fought before, else the guess. Null when the fight cannot start.
   */
  guess(state: GameState, fight: Fight): FightEstimate | null {
    const ahead = this.ahead(state, fight);
    if (ahead === null) return null;
    const guess = this.guessOf(ahead);
    return guess.sure ? guess : (this.cache.get(fightKey(ahead)) ?? guess);
  }

  /** The fight fought out on a copy if the budget allows, else the guess. */
  estimate(state: GameState, fight: Fight): FightEstimate | null {
    const ahead = this.ahead(state, fight);
    return ahead === null ? null : this.judge(ahead);
  }

  /**
   * As {@link estimate}, but for an army about to march: the turn's budget
   * for simulating does not count, only that the battles are predicted to
   * take less than `withinMs`. Not `sure` when they would take longer.
   */
  confirm(
    state: GameState,
    fight: Fight,
    withinMs = Infinity,
  ): FightEstimate | null {
    const ahead = this.ahead(state, fight);
    return ahead === null ? null : this.judge(ahead, withinMs);
  }

  estimateSetup(setup: BattleSetup): FightEstimate {
    return this.judge([setup]);
  }

  private judge(
    ahead: readonly BattleSetup[],
    withinMs?: number,
  ): FightEstimate {
    const guess = this.guessOf(ahead);
    if (guess.sure) return guess;
    const key = fightKey(ahead);
    const hit = this.cache.get(key);
    if (hit !== undefined) return hit;
    const cost = ahead.reduce((n, s) => n + this.costOf(s), 0);
    if (
      withinMs === undefined
        ? this.budget <= 0 || cost > this.msBudget
        : cost > withinMs
    ) {
      this.deferrals++;
      return guess;
    }
    let est = this.simulate(ahead, guess.ratio, "a");
    // Battles have no dice: the seed only lays the field's few obstacles and
    // aims a siege's catapult (other fields moved the loss by 3 points and
    // changed 6 winners in 600). A rival hero or a siege, where more is at
    // stake, is fought again and the worse outcome counts.
    const plain = ahead.every((s) => !guarded(s));
    if (est.win && !plain) {
      const again = this.simulate(ahead, guess.ratio, "b");
      if (!again.win || again.lossFv > est.lossFv) est = again;
    }
    if (ahead.length === 1) this.learn(ahead[0] as BattleSetup, est);
    if (this.cache.size > 4000) this.cache.clear();
    this.cache.set(key, est);
    return est;
  }

  private learn(setup: BattleSetup, est: FightEstimate): void {
    const family = this.useFamilies ? familyKey(setup) : null;
    if (family === null) return;
    let lessons = this.families.get(family);
    if (lessons === undefined) {
      if (this.families.size > 2000) this.families.clear();
      lessons = [];
      this.families.set(family, lessons);
    }
    lessons.push({
      ratio: est.ratio,
      off: logit(est.lossShare) - guessPoint(setup, est.ratio),
    });
    if (lessons.length > 12) lessons.shift();
  }

  /** What the family's fight nearest to this ratio adds to the guess. */
  private lesson(setup: BattleSetup, ratio: number): number {
    if (!this.useFamilies || this.families.size === 0) return 0;
    const family = familyKey(setup);
    const lessons = family === null ? undefined : this.families.get(family);
    if (lessons === undefined) return 0;
    let best: Lesson | undefined;
    for (const l of lessons) {
      if (
        best === undefined ||
        Math.abs(Math.log(l.ratio / ratio)) <=
          Math.abs(Math.log(best.ratio / ratio))
      ) {
        best = l;
      }
    }
    this.inferred++;
    return (best?.off ?? 0) * LESSON_WEIGHT;
  }

  /** The guess, battle after battle with what is left of the army. */
  private guessOf(ahead: readonly BattleSetup[]): FightEstimate {
    const first = ahead[0] as BattleSetup;
    const own = sideFv(first.attacker);
    const ours = sidePower(first.attacker);
    let left = own <= 0 ? 0 : 1;
    let lowest = Infinity;
    let xp = 0;
    let easy = true;
    for (const setup of ahead) {
      const theirs = sidePower(setup.defender, siegeFactor(setup));
      const ratio = theirs <= 0 ? 99 : (ours * left) / theirs;
      lowest = Math.min(lowest, ratio);
      const loss =
        ratio < HOPELESS_RATIO
          ? 1
          : sigmoid(guessPoint(setup, ratio) + this.lesson(setup, ratio));
      if (ratio < (guarded(setup) ? EASY_RIVAL_RATIO : EASY_RATIO))
        easy = false;
      left = loss >= GUESS_LOST ? 0 : left * (1 - loss);
      xp += enemyHp(setup.defender);
      if (left <= 0) break;
    }
    const win = left > 0;
    return {
      win,
      lossFv: Math.round(own * (1 - left)),
      lossShare: 1 - left,
      ratio: lowest,
      xp: win ? xp : 0,
      simulated: false,
      // The first battle hopeless, all of them easy, or nothing to fight
      // them out with.
      sure:
        this.resolver === null ||
        easy ||
        own <= 0 ||
        ours < HOPELESS_RATIO * sidePower(first.defender, siegeFactor(first)),
    };
  }

  /**
   * The battles fought in turn on a copy. The seed is not the one the real
   * battle will use (the AI must not foresee the field), so the estimate is
   * one plausible outcome.
   */
  private simulate(
    ahead: readonly BattleSetup[],
    ratio: number,
    salt: string,
  ): FightEstimate {
    const resolver = this.resolver;
    if (resolver === null) throw new Error("no resolver");
    const t0 = nowMs();
    const price = fightPrice(
      ahead.map((s) => ({ ...s, seed: deriveSeed(s.seed, "ai", salt) })),
      (setup) => {
        this.simulations++;
        this.budget--;
        const r = resolver(setup);
        const cost =
          this.spent === undefined || r.rounds === undefined
            ? this.costOf(setup)
            : this.spent(setup, r.rounds);
        this.simCost += cost;
        this.msBudget -= cost;
        return r;
      },
    );
    this.simMs += nowMs() - t0;
    return {
      win: price.win,
      lossFv: price.lossFv,
      lossShare: price.lossShare,
      ratio,
      xp: price.win ? ahead.reduce((n, s) => n + enemyHp(s.defender), 0) : 0,
      simulated: true,
      sure: true,
    };
  }
}

/** A fight against a rival hero or walls. */
function guarded(setup: BattleSetup): boolean {
  return setup.defender.hero !== null || setup.siege !== undefined;
}
