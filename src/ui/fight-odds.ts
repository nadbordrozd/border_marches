/**
 * How a fight looks to the player (bead bzc.321.28): the threat word and
 * what it will cost, for the map's cards, the status line, the path and the
 * window before battle. Pure; the prices come from a {@link FightReader}
 * (fight-prices.ts), the view is fight-view.ts.
 *
 * A guard's word follows from its price. A rival's hero or town keeps the
 * rating by fight value (hints.ts battleOdds): its spells, skills and town
 * are not the player's to know.
 */
import type {
  FightPrice,
  HeroState,
  PendingBattle,
} from "../core/game/index.ts";
import { ODDS_TEXT, battleOdds } from "./hints.ts";
import type { ArmyLike, Odds } from "./hints.ts";

export interface FightOdds {
  /** The threat word; null while the price is being worked out. */
  readonly odds: Odds | null;
  /** What it costs; null when not known (yet, or a rival's fight). */
  readonly price: FightPrice | null;
  /** The price's id, by which an open card is filled in later, or null. */
  readonly id: string | null;
}

/**
 * Rates the fight of `hero` against all of `foes`; `battles` are the same
 * foes as the rules fight them, in order, or null for a rival's.
 */
export type FightReader = (
  hero: HeroState,
  foes: readonly ArmyLike[],
  battles: readonly PendingBattle[] | null,
) => FightOdds;

/** The rating by fight value alone: rivals, and callers without prices. */
export const ratedByValue: FightReader = (hero, foes) => ({
  odds: battleOdds(hero, foes).odds,
  price: null,
  id: null,
});

/** The most of the army's fight value a fight of each word costs. */
export const PRICE_LIMITS = { easy: 0.03, likely: 0.15, even: 0.4 } as const;

/** The threat word of a price: a lost fight is always Deadly. */
export function priceOdds(price: FightPrice): Odds {
  if (!price.win) return "deadly";
  if (price.lossShare <= PRICE_LIMITS.easy) return "easy";
  if (price.lossShare <= PRICE_LIMITS.likely) return "likely";
  if (price.lossShare <= PRICE_LIMITS.even) return "even";
  return "risky";
}

/** "An even fight", or "" while it is not known. */
export function oddsWord(odds: Odds | null): string {
  return odds === null ? "" : ODDS_TEXT[odds];
}

/** A number said with "about": exact up to 12, then in fives, then tens. */
export function about(n: number): number {
  const step = n <= 12 ? 1 : n < 60 ? 5 : n < 200 ? 10 : 50;
  return Math.round(n / step) * step;
}

/** What a won fight costs, in round numbers, never more than there are. */
export function aboutLost(
  price: FightPrice,
  army: ReadonlyArray<ArmyLike | null>,
): ArmyLike[] {
  return price.lost.map(({ creature, count }) => {
    const have = army.reduce(
      (n, s) => n + (s?.creature === creature ? s.count : 0),
      0,
    );
    return { creature, count: Math.min(about(count), Math.max(have, count)) };
  });
}
