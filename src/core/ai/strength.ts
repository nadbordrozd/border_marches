/**
 * Army strength and fight estimates for the adventure AI (bead bzc.19).
 *
 * The fast estimate compares fight values (GAME_DESIGN 8.2) with a small
 * factor for hero Attack and Defense, a side's flat Defense bonus and a
 * siege's walls ({@link SIEGE_STRENGTH}, docs/design/SIEGE.md 9). Close
 * calls are fought for real on a copy: the battle the hero would start now
 * is set up exactly as the rules would (battleSetup) and auto-resolved by
 * the game's resolver, so the estimate knows the survivors. That resolver
 * plays the battle AI's fast mode (UNWATCHED_BATTLE_AI in
 * core/battle/resolver.ts, bead bzc.37); the AI's turn budget counts it
 * with {@link fastPredictedMs} (iteration 3, bead bzc.23), so a turn
 * affords about four times the simulations the full mode's
 * {@link predictedMs} allowed.
 */
import { getCreature } from "../../data/creatures.ts";
import { deriveSeed } from "../rng.ts";
import {
  battleSetup,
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
  /** Attacker strength over defender strength (fast estimate). */
  ratio: number;
  /** Experience the hero gains on a win (HP of the enemies killed). */
  xp: number;
  /** Whether a real battle was simulated. */
  simulated: boolean;
  /** Not judged yet: the turn's thinking budget ran out (then not won). */
  waiting?: boolean;
}

/** Below this strength ratio a fight is lost without simulating. */
export const HOPELESS_RATIO = 0.8;
/**
 * Above this ratio a fight is won with small losses, not simulated.
 * Fight values can be far off (before the 15-round limit was adjudicated
 * by fight value, bead bzc.24, 33 bellhops beat 72 undead troops at a
 * ratio of 6.1 in 19 seeds of 20), so fights up to this ratio are
 * simulated while the time budget lasts (iteration 1, bead bzc.21; it
 * was 3).
 */
export const EASY_RATIO = 6;
/**
 * Below this ratio an unsimulated fight waits for the budget; above it a
 * guess (losses counted double) will do unless its creatures are suspect.
 */
export const CLOSE_RATIO = 3;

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

/**
 * Predicted milliseconds of one simulated battle: the battle AI's cost
 * grows with the square of the stacks on the field (measured on M maps,
 * about 0.7-1 ms per stack squared and round, 6 rounds typical).
 */
export function predictedMs(setup: BattleSetup): number {
  const n = setup.attacker.stacks.length + setup.defender.stacks.length;
  return 5 * n * n;
}

/**
 * Predicted milliseconds of one simulated battle with the battle AI's fast
 * mode (bead bzc.37; the default of {@link createBattleResolver} and so of
 * the adventure AI's simulations): 4.2-5.2 times cheaper than the full
 * mode by the timing table in docs/design/AI.md. Measured again since
 * guards fight as five or six stacks (bead bzc.324.1): 96 battles of 9-13
 * stacks took 14-129 ms of CPU, 0.45 ms per stack squared. At the old 1.2
 * one such battle ate half of Normal's turn.
 */
export function fastPredictedMs(setup: BattleSetup): number {
  const n = setup.attacker.stacks.length + setup.defender.stacks.length;
  return 0.5 * n * n;
}

/**
 * What a simulated battle really took, in the budget's milliseconds: the
 * rounds it went on for, counted, never timed (bead bzc.324.1: 72 battles
 * of 9-13 stacks took 0.085 ms of CPU per round and stack squared; half of
 * them ended within five rounds, the longest went on for seven). Long
 * battles cost their turn more than fastPredictedMs promised.
 */
export function fastSpentMs(setup: BattleSetup, rounds: number): number {
  const n = setup.attacker.stacks.length + setup.defender.stacks.length;
  return 0.1 * rounds * n * n;
}

/**
 * The fight's family (iteration 2, bead bzc.22): what stays the same while
 * the armies grow or shrink. The defender's creature types and fort
 * bonus, and the attacker's main faction (of its lead stack) and ranged
 * share in quarters. Fights of one family differ mainly by the strength
 * ratio, so a result seen at one ratio predicts others (see
 * {@link FightOracle}). Defenders with a hero are never grouped (spells,
 * artifacts and skills differ).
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

/** One worst-of-two simulated outcome of a family, at its ratio. */
interface Observation {
  ratio: number;
  win: boolean;
  lossShare: number;
}

/**
 * Losses of a won fight shrink with the square of the strength advantage
 * (the fast estimate's model); a result seen at `seenRatio` scales to
 * `ratio` by this factor.
 */
export function scaleLoss(
  lossShare: number,
  seenRatio: number,
  ratio: number,
): number {
  if (ratio <= 0) return 1;
  return Math.min(1, lossShare * (seenRatio / ratio) ** 2);
}

/**
 * Predicts a fight from its family's observations, or null when they do
 * not bracket `ratio`: a loss seen at this ratio or above means a loss; a
 * win seen at this ratio or below (the closest one) means a win, its
 * losses scaled by the ratio. A win seen slightly above this ratio (within
 * NEAR_MISS) also counts, its scaled losses padded by a quarter. A loss
 * between the win and this ratio (a stubborn outlier) blocks the guess.
 */
export function inferFromFamily(
  obs: readonly Observation[],
  ratio: number,
): { win: boolean; lossShare: number; seenRatio: number } | null {
  for (const o of obs) {
    if (!o.win && o.ratio >= ratio * 0.97) {
      return { win: false, lossShare: 1, seenRatio: o.ratio };
    }
  }
  let best: Observation | undefined;
  for (const o of obs) {
    if (!o.win || o.ratio > ratio) continue;
    if (best === undefined || o.ratio > best.ratio) best = o;
  }
  if (best !== undefined) {
    const b = best;
    const blocked = obs.some(
      (o) => !o.win && o.ratio >= b.ratio && o.ratio <= ratio,
    );
    if (!blocked) {
      return {
        win: true,
        lossShare: scaleLoss(b.lossShare, b.ratio, ratio),
        seenRatio: b.ratio,
      };
    }
  }
  // A win a little above this ratio: the losses grow, padded.
  let above: Observation | undefined;
  for (const o of obs) {
    if (!o.win || o.ratio <= ratio || o.ratio > ratio / NEAR_MISS) continue;
    if (above === undefined || o.ratio < above.ratio) above = o;
  }
  if (above !== undefined) {
    const share = scaleLoss(above.lossShare, above.ratio, ratio) * 1.25;
    if (share <= 0.5) {
      return { win: true, lossShare: share, seenRatio: above.ratio };
    }
  }
  return null;
}

/** A family win seen this much above a ratio still predicts it. */
export const NEAR_MISS = 0.9;

function setupKey(setup: BattleSetup): string {
  const side = (s: BattleSide): unknown[] => [
    s.stacks.map((x) => `${x.creature}:${x.count}`).join(","),
    s.hero === null ? "" : `${s.hero.id}:${s.hero.attack}:${s.hero.defense}`,
    s.defenseBonus,
  ];
  return JSON.stringify([
    setup.battle.kind,
    setup.battle.objectId,
    side(setup.attacker),
    side(setup.defender),
    setup.siege?.fortLevel ?? 0,
  ]);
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
  /** Predict fights from their family's earlier results (default true). */
  families?: boolean;
}

/**
 * Estimates fights for one AI. Results are cached by the two armies (not
 * the battle seed), so a fight is simulated at most once while neither
 * side changes; {@link FightOracle.clear} empties the cache.
 *
 * Iteration 2 (bead bzc.22): every full (worst-of-two) simulated result is
 * also kept per fight family ({@link familyKey}: the guard's creature
 * types and the attacker's lead creature, not the counts), and a later
 * fight of the same family is predicted from it, losses scaled by the
 * strength ratio ({@link inferFromFamily}), without a simulation. Army
 * changes (a recruit, a lost stack, a level) no longer reset what the AI
 * knows about a guard type.
 */
export class FightOracle {
  private readonly cache = new Map<string, FightEstimate>();
  /** Family -> its simulated outcomes (newest last). */
  private readonly families = new Map<string, Observation[]>();
  /** Estimates answered from a family instead of a simulation. */
  inferred = 0;
  /** Fights put off for want of budget (profiling). */
  deferrals = 0;
  private readonly costOf: (setup: BattleSetup) => number;
  private readonly spent: OracleOptions["spent"];
  private readonly useFamilies: boolean;
  /** Creatures that held out in a simulation against a far bigger army. */
  private readonly stubborn = new Set<string>();
  /** Won first simulations still waiting for their second. */
  private readonly half = new Map<string, FightEstimate>();
  /** Battles simulated since construction (for profiling). */
  simulations = 0;
  /**
   * Simulations still allowed (the AI sets it per decision to bound its
   * time); beyond it close calls get the fast estimate, uncached.
   */
  budget = Infinity;
  /** Milliseconds spent simulating since construction (profiling). */
  simMs = 0;
  /** Predicted milliseconds of all simulations so far (the budget's unit). */
  simCost = 0;
  /**
   * Predicted milliseconds of simulation still allowed (the AI sets it
   * per decision); a battle predicted to take longer gets the fast
   * estimate. Predictions, not the clock, keep matches deterministic.
   */
  msBudget = Infinity;
  /**
   * The longest simulation a turn can afford (the AI's turn budget): a
   * fight predicted within it is deferred, not guessed, when this turn's
   * budget is spent.
   */
  maxSimMs = 0;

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

  private remember(family: string | null, est: FightEstimate): void {
    if (family === null || !est.simulated) return;
    let obs = this.families.get(family);
    if (obs === undefined) {
      if (this.families.size > 2000) this.families.clear();
      obs = [];
      this.families.set(family, obs);
    }
    obs.push({ ratio: est.ratio, win: est.win, lossShare: est.lossShare });
    if (obs.length > 12) obs.shift();
  }

  /** The battle `battle` would be now (null when it cannot start). */
  setupOf(state: GameState, battle: PendingBattle): BattleSetup | null {
    return battleSetup({ ...state, pendingBattle: battle });
  }

  estimate(state: GameState, battle: PendingBattle): FightEstimate | null {
    const setup = this.setupOf(state, battle);
    if (setup === null) return null;
    return this.estimateSetup(setup);
  }

  /**
   * The fight simulated, when its estimate was only a prediction from its
   * family and the budget still allows a battle; else null (nothing more
   * to learn now). The result replaces the prediction.
   */
  confirm(state: GameState, battle: PendingBattle): FightEstimate | null {
    const setup = this.setupOf(state, battle);
    if (setup === null || this.resolver === null) return null;
    const key = setupKey(setup);
    const hit = this.cache.get(key);
    if (hit === undefined || hit.simulated || hit.ratio >= EASY_RATIO) {
      return null;
    }
    if (this.budget <= 0 || this.costOf(setup) > this.msBudget) return null;
    this.cache.delete(key);
    const est = this.estimateSetup(setup, false);
    if (!est.waiting) return est;
    // Half judged (a rival hero or a siege): keep the prediction.
    this.cache.set(key, hit);
    return null;
  }

  estimateSetup(setup: BattleSetup, guess = true): FightEstimate {
    const key = setupKey(setup);
    const hit = this.cache.get(key);
    if (hit !== undefined) return hit;
    const own = setup.attacker.stacks.reduce(
      (n, s) => n + stackFv(s.creature, s.count),
      0,
    );
    const ours = sidePower(setup.attacker);
    const theirs = sidePower(setup.defender, siegeFactor(setup));
    const ratio = theirs <= 0 ? 99 : ours / theirs;
    let est: FightEstimate;
    const hopeless = own <= 0 || ratio < HOPELESS_RATIO;
    const family =
      hopeless || !guess ? null : this.fromFamily(setup, own, ratio);
    if (hopeless) {
      est = {
        win: false,
        lossFv: own,
        lossShare: 1,
        ratio,
        xp: 0,
        simulated: false,
      };
    } else if (family !== null) {
      est = family;
    } else if (
      ratio >= EASY_RATIO ||
      this.resolver === null ||
      this.budget <= 0 ||
      this.costOf(setup) > this.msBudget
    ) {
      // Without a resolver (or simulations left) the fast estimate
      // decides; a fast answer for want of budget is not cached. Below
      // EASY_RATIO it is a guess where fight values can be off, so its
      // losses count double.
      const unsure = ratio < EASY_RATIO && this.resolver !== null ? 2 : 1;
      const share =
        ratio >= 1.2 ? Math.min(1, (unsure * 0.45) / (ratio * ratio)) : 1;
      // A close fight (or one against creatures a simulation has seen
      // hold out against a much bigger army) small enough to simulate
      // within a turn's budget waits for a turn with budget left instead
      // of being taken on a guess: a budget-starved guess sent whole
      // armies into stacks the auto-battle cannot finish. Bigger fights,
      // and clear ones against creatures not suspected, take the guess.
      const suspect = setup.defender.stacks.some((s) =>
        this.stubborn.has(s.creature),
      );
      const deferred =
        unsure === 2 &&
        this.costOf(setup) <= this.maxSimMs &&
        (ratio < CLOSE_RATIO || suspect);
      const fast: FightEstimate = {
        win: ratio >= 1.2 && !deferred,
        lossFv: Math.round(own * share),
        lossShare: share,
        ratio,
        xp: ratio >= 1.2 ? enemyHp(setup.defender) : 0,
        simulated: false,
        ...(deferred ? { waiting: true } : {}),
      };
      if (deferred) this.deferrals++;
      if (ratio < EASY_RATIO && this.resolver !== null) return fast;
      est = fast;
    } else {
      est = this.half.get(key) ?? this.simulate(setup, own, ratio, "a");
      if (!est.win) this.remember(familyKey(setup), est);
      // Battles have no dice: the seed only lays the field's few obstacles
      // and aims a siege's catapult. In 96 battles against neutral stacks
      // four seeds never disagreed on the winner and the loss moved by 4
      // points (bead bzc.324.1), so one simulation decides those. A rival
      // hero or a siege is fought again and the worse outcome counts;
      // without the budget for the second, the first is kept and the
      // fight waits (not won yet).
      const sure = setup.defender.hero === null && setup.siege === undefined;
      if (est.win && sure) this.remember(familyKey(setup), est);
      else if (est.win) {
        if (this.budget > 0 && this.costOf(setup) <= this.msBudget) {
          this.half.delete(key);
          const again = this.simulate(setup, own, ratio, "b");
          if (!again.win || again.lossFv > est.lossFv) est = again;
          this.remember(familyKey(setup), est);
        } else {
          if (this.half.size > 500) this.half.clear();
          this.half.set(key, est);
          this.deferrals++;
          return {
            ...est,
            win: false,
            lossFv: own,
            lossShare: 1,
            waiting: true,
          };
        }
      }
    }
    if (this.cache.size > 4000) this.cache.clear();
    this.cache.set(key, est);
    return est;
  }

  /** A prediction from the fight's family, or null (see inferFromFamily). */
  private fromFamily(
    setup: BattleSetup,
    own: number,
    ratio: number,
  ): FightEstimate | null {
    if (!this.useFamilies || this.resolver === null) return null;
    if (ratio >= EASY_RATIO) return null;
    const family = familyKey(setup);
    if (family === null) return null;
    const obs = this.families.get(family);
    if (obs === undefined || obs.length === 0) return null;
    const guess = inferFromFamily(obs, ratio);
    if (guess === null) return null;
    this.inferred++;
    return {
      win: guess.win,
      lossFv: guess.win ? Math.round(own * guess.lossShare) : own,
      lossShare: guess.lossShare,
      ratio,
      xp: guess.win ? enemyHp(setup.defender) : 0,
      simulated: false,
    };
  }

  /**
   * One simulated battle on a copy. The seed is not the one the real
   * battle will use (the AI must not foresee the dice), so the estimate
   * is one plausible outcome.
   */
  private simulate(
    setup: BattleSetup,
    own: number,
    ratio: number,
    salt: string,
  ): FightEstimate {
    const resolver = this.resolver;
    if (resolver === null) throw new Error("no resolver");
    this.simulations++;
    this.budget--;
    const t0 = nowMs();
    const r = resolver({ ...setup, seed: deriveSeed(setup.seed, "ai", salt) });
    this.simMs += nowMs() - t0;
    const cost =
      this.spent === undefined || r.rounds === undefined
        ? this.costOf(setup)
        : this.spent(setup, r.rounds);
    this.simCost += cost;
    this.msBudget -= cost;
    const win = r.winner === "attacker" && r.retreat !== "attacker";
    // Lost (or undecided) at twice the defender's fight value: its
    // creatures are suspected of holding out (always simulated from now).
    if (!win && ratio >= 2) {
      for (const s of setup.defender.stacks) this.stubborn.add(s.creature);
    }
    let lossFv = 0;
    setup.attacker.stacks.forEach((s, i) => {
      const left = win ? (r.attacker[i] ?? 0) : 0;
      lossFv += stackFv(s.creature, s.count - left);
    });
    let xp = 0;
    if (win) {
      setup.defender.stacks.forEach((s, i) => {
        xp += (s.count - (r.defender[i] ?? 0)) * getCreature(s.creature).hp;
      });
    }
    return {
      win,
      lossFv,
      lossShare: own <= 0 ? 1 : lossFv / own,
      ratio,
      xp,
      simulated: true,
    };
  }
}
