/**
 * The prices of the fights the player looks at (bead bzc.321.28): each
 * worked out once, in a worker (fight-price.worker.ts), and kept until an
 * army, the hero or the field changes. A hover only asks; the answer fills
 * the card in when it is ready, so no frame waits for a battle.
 */
import {
  battlesAhead,
  priceKey,
  type BattleSetup,
  type FightPrice,
  type GameState,
  type PendingBattle,
} from "../core/game/index.ts";
import { priceOdds, ratedByValue } from "./fight-odds.ts";
import type { FightOdds, FightReader } from "./fight-odds.ts";
import { fightShown, fillFights } from "./fight-view.ts";
import type { ArmyLike } from "./hints.ts";
import type { HeroState } from "../core/game/index.ts";

/** Works out one price at a time: `done` gets it, or null when it failed. */
export interface PriceMaker {
  ask(
    ahead: readonly BattleSetup[],
    done: (price: FightPrice | null) => void,
  ): void;
  close(): void;
}

/** The worker, started at the first question. */
export function workerMaker(): PriceMaker {
  let worker: Worker | null = null;
  let waiting: ((price: FightPrice | null) => void) | null = null;
  const answer = (price: FightPrice | null): void => {
    const done = waiting;
    waiting = null;
    done?.(price);
  };
  return {
    ask(ahead, done) {
      waiting = done;
      if (typeof Worker === "undefined") {
        answer(null);
        return;
      }
      if (worker === null) {
        worker = new Worker(
          new URL("./fight-price.worker.ts", import.meta.url),
          { type: "module" },
        );
        worker.addEventListener(
          "message",
          (e: MessageEvent<FightPrice | null>) => answer(e.data),
        );
        worker.addEventListener("error", () => answer(null));
      }
      worker.postMessage(ahead);
    },
    close() {
      waiting = null;
      worker?.terminate();
      worker = null;
    },
  };
}

interface Entry {
  readonly id: string;
  readonly ahead: readonly BattleSetup[];
  /** The rating by fight value, should the price fail. */
  readonly rated: FightOdds;
  /** Undefined until worked out; null when that failed. */
  price: FightPrice | null | undefined;
}

/** Questions that wait; older ones are dropped (and asked again if seen). */
const MOST_WAITING = 4;
/** Prices kept. */
const MOST_KEPT = 400;

export class FightPrices {
  private readonly entries = new Map<string, Entry>();
  /** The current state's fights, so a moving pointer builds no setups. */
  private seen = new Map<string, Entry | null>();
  private seenState: GameState | null = null;
  /** Newest last: what the player looks at now is worked out first. */
  private waiting: Entry[] = [];
  private busy = false;
  private closed = false;
  private count = 0;

  constructor(
    /** A price came in (its cards are filled in already). */
    private readonly ready: () => void,
    private readonly maker: PriceMaker = workerMaker(),
  ) {}

  /** The reader for the cards and lines drawn from `state`. */
  reader(state: GameState): FightReader {
    return (hero, foes, battles) =>
      battles === null
        ? ratedByValue(hero, foes, null)
        : this.read(state, hero, foes, battles);
  }

  close(): void {
    this.closed = true;
    this.waiting = [];
    this.maker.close();
  }

  private read(
    state: GameState,
    hero: HeroState,
    foes: readonly ArmyLike[],
    battles: readonly PendingBattle[],
  ): FightOdds {
    const entry = this.entryOf(state, hero, foes, battles);
    if (entry === null || entry.price === null)
      return ratedByValue(hero, foes, null);
    if (entry.price === undefined) {
      this.want(entry);
      // A maker may answer at once.
      if (entry.price === undefined)
        return { odds: null, price: null, id: entry.id };
    }
    return settled(entry);
  }

  private entryOf(
    state: GameState,
    hero: HeroState,
    foes: readonly ArmyLike[],
    battles: readonly PendingBattle[],
  ): Entry | null {
    if (state !== this.seenState) {
      this.seenState = state;
      this.seen = new Map();
    }
    const at = [hero.id, ...battles.map((b) => `${b.kind}:${b.objectId}`)].join(
      "|",
    );
    const known = this.seen.get(at);
    if (known !== undefined) return known;
    const ahead = battlesAhead(state, battles);
    let entry: Entry | null = null;
    if (ahead !== null) {
      const key = priceKey(ahead);
      entry = this.entries.get(key) ?? null;
      if (entry === null) {
        entry = {
          id: `f${++this.count}`,
          ahead,
          rated: ratedByValue(hero, foes, null),
          price: undefined,
        };
        if (this.entries.size >= MOST_KEPT) this.entries.clear();
        this.entries.set(key, entry);
      }
    }
    this.seen.set(at, entry);
    return entry;
  }

  private want(entry: Entry): void {
    if (this.closed) return;
    this.waiting = this.waiting.filter((e) => e !== entry);
    this.waiting.push(entry);
    if (this.waiting.length > MOST_WAITING) {
      // Never the one an open card (a pinned one) still waits for.
      const old = this.waiting.findIndex((e) => !fightShown(e.id));
      if (old >= 0) this.waiting.splice(old, 1);
    }
    this.next();
  }

  private next(): void {
    if (this.busy || this.closed) return;
    const entry = this.waiting.pop();
    if (entry === undefined) return;
    if (entry.price !== undefined) {
      this.next();
      return;
    }
    this.busy = true;
    this.maker.ask(entry.ahead, (price) => {
      this.busy = false;
      if (this.closed) return;
      entry.price = price;
      fillFights(entry.id, settled(entry));
      this.ready();
      this.next();
    });
  }
}

function settled(entry: Entry): FightOdds {
  return entry.price === null || entry.price === undefined
    ? entry.rated
    : { odds: priceOdds(entry.price), price: entry.price, id: entry.id };
}
