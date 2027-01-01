/**
 * What a fight will cost, foretold (bead bzc.321.28): the quick battle
 * itself, fought on a copy. Battles have no dice, so with the battle the
 * hero would start now (its armies, hero, walls and field) the answer is
 * what Quick combat brings; a player who plays well does better.
 *
 * Pure and deterministic. The resolver is the caller's choice, and with it
 * the cost of a call (docs/design/AI.md "What a fight will cost"):
 *
 * - the interface asks with the battle AI's full mode, which Quick combat
 *   plays, off the page's thread (ui/fight-prices.ts): 0.1 to 1 s;
 * - the computer player asks with createBattleResolver()'s fast mode: about
 *   a quarter of that, and 2 to 3 points of the army away on average.
 *
 * ```ts
 * const ahead = battlesAhead(state, [{ kind: "monster", objectId, heroId }]);
 * const price = ahead === null ? null : fightPrice(ahead, resolver);
 * ```
 */
import { getCreature } from "../../data/creatures.ts";
import { battleAftermath, lastStand } from "./aftermath.ts";
import { battleSetup } from "./battle.ts";
import type { BattleResolver, BattleSetup, BattleStack } from "./battle.ts";
import type { GameState, PendingBattle } from "./types.ts";

export interface FightPrice {
  /** The attacker wins every one of the battles. */
  readonly win: boolean;
  /**
   * What is gone afterwards, by creature in the army's order, the ones a
   * surgeon or a yard brings back left out; all of it when lost.
   */
  readonly lost: readonly BattleStack[];
  /** The fight value of the lost creatures. */
  readonly lossFv: number;
  /** That as a share of the army's, 0 to 1. */
  readonly lossShare: number;
  /** The hero's mana and scrolls the battles use up, kept ones left out. */
  readonly mana: number;
  readonly scrolls: readonly string[];
  /** Rounds fought (what the answer cost to work out). */
  readonly rounds: number;
}

/**
 * The setups of these battles fought one after another from `state`, each
 * with the hero's army as it is now ({@link fightPrice} carries the losses
 * on), or null when one of them cannot start.
 */
export function battlesAhead(
  state: GameState,
  battles: readonly PendingBattle[],
): BattleSetup[] | null {
  const out: BattleSetup[] = [];
  for (const [k, pendingBattle] of battles.entries()) {
    const setup = battleSetup({
      ...state,
      pendingBattle,
      battles: state.battles + k,
    });
    if (setup === null || setup.attacker.stacks.length === 0) return null;
    out.push(setup);
  }
  return out.length === 0 ? null : out;
}

/** The same key means the same price: all that a battle's outcome reads. */
export function priceKey(ahead: readonly BattleSetup[]): string {
  return JSON.stringify(
    ahead.map((s) => [
      s.seed,
      s.layout ?? "",
      s.siege ?? null,
      s.attacker,
      s.defender,
    ]),
  );
}

/** Fights `ahead` in turn on a copy and adds up what the attacker loses. */
export function fightPrice(
  ahead: readonly BattleSetup[],
  resolver: BattleResolver,
): FightPrice {
  const army = ahead[0]?.attacker.stacks ?? [];
  const alive = army.map((s) => s.count);
  let hero = ahead[0]?.attacker.hero ?? null;
  let win = true;
  let rounds = 0;
  let mana = 0;
  const scrolls: string[] = [];
  for (const setup of ahead) {
    const slots = [...alive.keys()].filter((i) => (alive[i] ?? 0) > 0);
    const now: BattleSetup = {
      ...setup,
      attacker: {
        ...setup.attacker,
        hero,
        stacks: slots.map((i) => ({
          creature: (army[i] as BattleStack).creature,
          count: alive[i] as number,
        })),
      },
    };
    const result = resolver(now);
    rounds += result.rounds ?? 0;
    const spent = result.magic?.attacker;
    mana += spent?.manaSpent ?? 0;
    scrolls.push(...(spent?.scrollsUsed ?? []));
    win = result.winner === "attacker" && result.retreat !== "attacker";
    if (!win) {
      alive.fill(0);
      break;
    }
    // Both sides fell in the same step: the last stand keeps one.
    const left = result.attacker.some((n) => n > 0)
      ? result.attacker
      : (lastStand(now.attacker.stacks)?.survivors ?? []);
    const back = battleAftermath(now, result)?.back ?? [];
    slots.forEach((i, k) => {
      alive[i] = (left[k] ?? 0) + (back[k] ?? 0);
    });
    if (spent !== undefined && hero?.profile !== undefined)
      hero = {
        ...hero,
        profile: {
          ...hero.profile,
          mana: spent.manaLeft,
          scrolls: unused(hero.profile.scrolls, spent.scrollsUsed),
        },
      };
  }
  const lost = new Map<BattleStack["creature"], number>();
  let own = 0;
  let lossFv = 0;
  army.forEach((s, i) => {
    const fallen = s.count - (alive[i] ?? 0);
    const value = getCreature(s.creature).fightValue;
    own += s.count * value;
    lossFv += fallen * value;
    lost.set(s.creature, (lost.get(s.creature) ?? 0) + fallen);
  });
  return {
    win,
    lost: [...lost]
      .map(([creature, count]) => ({ creature, count }))
      .filter((s) => s.count > 0),
    lossFv,
    lossShare: own <= 0 ? 1 : lossFv / own,
    mana,
    scrolls,
    rounds,
  };
}

/** The scrolls left after `used` (one of each named) are gone. */
function unused(scrolls: readonly string[], used: readonly string[]): string[] {
  const left = [...scrolls];
  for (const id of used) {
    const at = left.indexOf(id);
    if (at >= 0) left.splice(at, 1);
  }
  return left;
}
