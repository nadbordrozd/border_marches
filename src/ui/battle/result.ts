/**
 * What the window after a battle says (bead bzc.321.9), as a plain model:
 * who won, the losses, what the hero gained, and after a defeat or retreat
 * where the hero is now and what the player can do next. The game hands in
 * the state the battle really leaves behind (applyBattleResult), so the
 * window cannot promise anything the game does not do. The view is
 * result-window.ts.
 */
import { heroArtifacts } from "../../core/game/artifacts.ts";
import type {
  BattleResult as GameBattleResult,
  BattleSetup as GameBattleSetup,
} from "../../core/game/battle.ts";
import { townDock } from "../../core/game/naval.ts";
import { tavernOffer } from "../../core/game/players.ts";
import { xpForLevel } from "../../core/game/progression.ts";
import { heroAt, heroesOf, townsOf } from "../../core/game/state.ts";
import type { GameEvent, GameState, HeroState } from "../../core/game/types.ts";
import {
  HIRE_COST,
  MAX_HEROES,
  playerColour,
  TOWNLESS_DAYS_LIMIT,
} from "../../data/players.ts";
import { SPENT_MP } from "../hints.ts";
import type { Spent } from "../spent.ts";
import type { VisitIcon } from "../visit-results.ts";
import {
  aftermathLines,
  battleLosses,
  type GainLine,
  type LossRow,
} from "./losses.ts";

type Side = "attacker" | "defender";

/** The round limit ended the battle: the fight value left. */
export interface TimeUp {
  readonly own: number;
  readonly enemy: number;
}

export interface ResultInput {
  readonly setup: GameBattleSetup;
  readonly result: GameBattleResult;
  /** The player's side. */
  readonly side: Side;
  readonly time?: TimeUp | null;
  /** The game round the battle; absent on the debug page. */
  readonly game?: {
    readonly before: GameState;
    readonly after: GameState;
    readonly events: readonly GameEvent[];
    readonly player: number;
  } | null;
}

export interface ResultHero {
  readonly defId: string;
  readonly heroClass: string;
  readonly name: string;
  /** The level after the battle; null when the game is not known. */
  readonly level: number | null;
  /** The colour of the player it serves, "#rrggbb"; null: nobody's. */
  readonly colour: string | null;
}

/** One stretch of the experience bar, within one level, as shares 0..1. */
export interface XpStretch {
  readonly level: number;
  readonly from: number;
  readonly to: number;
}

export interface ResultXp {
  readonly gained: number;
  /** The bar's way from the old experience to the new; empty: no bar. */
  readonly bar: readonly XpStretch[];
  /** Experience still missing to the next level; null: not known. */
  readonly missing: number | null;
  /** The level reached, when the battle gave one. */
  readonly level: number | null;
  /** What the levels gave at once: "attack", "power" ... */
  readonly stats: readonly string[];
}

export interface ResultTown {
  readonly name: string;
  readonly faction: string;
  /** What stands in it, for its picture. */
  readonly built: readonly string[];
  readonly coastal: boolean;
  readonly line: string;
}

/** What the player can do after a defeat. */
export interface NextStep {
  readonly kind: "hire" | "hero" | "town";
  /** The town or the hero it is about. */
  readonly id: string;
  /** Its button. */
  readonly label: string;
}

export interface ResultModel {
  readonly outcome: "won" | "lost" | "retreated";
  readonly title: string;
  /** Why a battle ended with both sides standing. */
  readonly time: string | null;
  readonly hero: ResultHero | null;
  /** The enemy hero, beaten or victorious. */
  readonly foe: { readonly hero: ResultHero; readonly line: string } | null;
  readonly town: ResultTown | null;
  readonly xp: ResultXp | null;
  readonly losses: {
    readonly own: readonly LossRow[];
    readonly enemy: readonly LossRow[];
  };
  /** The mana and the scrolls the player's hero used up in it. */
  readonly spent: Spent;
  /** Artifacts and scrolls won, or lost with the hero. */
  readonly items: readonly VisitIcon[];
  /** Creatures back, Skeletons, gold. */
  readonly gains: readonly GainLine[];
  /** What became of the hero, and what the player should know. */
  readonly fate: readonly string[];
  readonly next: NextStep | null;
}

/** The entries of `a` that `b` lacks, each as often as it is missing. */
function missingFrom(a: readonly string[], b: readonly string[]): string[] {
  const left = [...b];
  return a.filter((id) => {
    const i = left.indexOf(id);
    if (i < 0) return true;
    left.splice(i, 1);
    return false;
  });
}

const icons = (
  artifacts: readonly string[],
  scrolls: readonly string[],
): VisitIcon[] => [
  ...artifacts.map((id) => ({ kind: "artifact" as const, id })),
  ...scrolls.map((id) => ({ kind: "spell" as const, id })),
];

/** The bar's stretches from `before` to `after` experience. */
export function xpStretches(
  before: { readonly xp: number; readonly level: number },
  after: { readonly xp: number; readonly level: number },
): XpStretch[] {
  const out: XpStretch[] = [];
  const share = (xp: number, level: number): number => {
    const floor = xpForLevel(level);
    const part = (xp - floor) / (xpForLevel(level + 1) - floor);
    return Math.max(0, Math.min(1, part));
  };
  for (let l = before.level; l <= after.level; l++)
    out.push({
      level: l,
      from: l === before.level ? share(before.xp, l) : 0,
      to: l < after.level ? 1 : share(after.xp, l),
    });
  return out;
}

/** The own town with a free gate where a hero can be hired now, or null. */
function hiringTown(state: GameState, player: number): string | null {
  const gold = state.players.find((p) => p.id === player)?.resources.gold ?? 0;
  if (gold < HIRE_COST) return null;
  if (heroesOf(state, player).length >= MAX_HEROES) return null;
  if (tavernOffer(state, player).length === 0) return null;
  const free = townsOf(state, player).find((t) => {
    const o = state.map.objects.find((x) => x.id === t.id);
    return o !== undefined && heroAt(state, o.x, o.y) === undefined;
  });
  return free?.id ?? null;
}

/**
 * What the player can do now that the battle is lost, checked against the
 * state it leaves: hire a hero (the retreated one waits in the same
 * tavern), lead another one, or see to the town. Null while someone else
 * plays, while a next battle waits, and when the game is over.
 */
export function nextStep(
  state: GameState,
  player: number,
  retreated: string | null = null,
): NextStep | null {
  if (state.status !== "playing" || state.currentPlayer !== player) return null;
  if (state.pendingBattle !== null) return null;
  const town = hiringTown(state, player);
  if (town !== null)
    return {
      kind: "hire",
      id: town,
      label: retreated === null ? "Hire a hero" : "Hire back",
    };
  const own = heroesOf(state, player);
  const hero = own.find((h) => h.mp >= SPENT_MP) ?? own[0];
  if (hero !== undefined)
    return { kind: "hero", id: hero.id, label: `Lead ${hero.name}` };
  const home = townsOf(state, player)[0];
  return home === undefined
    ? null
    : { kind: "town", id: home.id, label: `Go to ${home.name}` };
}

/** Where a beaten hero of the player's is now, and what it takes to go on. */
function fateLines(
  hero: HeroState | undefined,
  state: GameState,
  player: number,
): string[] {
  if (state.status !== "playing") return [];
  const me = state.players.find((p) => p.id === player);
  const out: string[] = [];
  if (hero !== undefined) {
    if (me?.tavern.retreated.some((r) => r.heroId === hero.id) === true)
      out.push(
        `${hero.name} waits in your tavern until the end of next week.`,
        `Hiring back: ${HIRE_COST} gold, with a small new army.`,
      );
    else if (state.pool.includes(hero.defId))
      out.push(
        `${hero.name} got away${hero.level > 1 ? `, still level ${hero.level}` : ""}.`,
        "Next week any tavern may offer this hero, even a rival's.",
      );
    else out.push(`${hero.name} is gone for good.`);
  }
  if (me === undefined) return out;
  if (townsOf(state, player).length === 0)
    out.push(
      `You have no town left. Take one within ${TOWNLESS_DAYS_LIMIT - me.townlessDays} days or the game is lost.`,
    );
  else if (
    heroesOf(state, player).length === 0 &&
    me.resources.gold < HIRE_COST
  )
    out.push(
      `A new hero costs ${HIRE_COST} gold. You have ${me.resources.gold}.`,
    );
  else if (state.currentPlayer !== player && hiringTown(state, player) !== null)
    out.push(`On your turn you can hire a hero for ${HIRE_COST} gold.`);
  return out;
}

function setupHero(
  setup: GameBattleSetup,
  side: Side,
  state: GameState | undefined,
): ResultHero | null {
  const hero = setup[side].hero;
  if (hero === null) return null;
  const now = state?.heroes.find((h) => h.id === hero.id);
  const { owner } = setup[side];
  return {
    defId: hero.defId ?? "",
    heroClass: hero.heroClass ?? "",
    name: hero.name ?? "Your hero",
    level: now?.level ?? null,
    colour: owner === null ? null : playerColour(owner).hex,
  };
}

/** The window's model. */
export function resultModel(input: ResultInput): ResultModel {
  const { setup, result, side } = input;
  const game = input.game ?? null;
  const other: Side = side === "attacker" ? "defender" : "attacker";
  const won = result.winner === side;
  const retreated = result.retreat === side;
  const outcome = won ? "won" : retreated ? "retreated" : "lost";
  // A retreat's result counts the army as it stood; the game loses it all.
  const counted: GameBattleResult = retreated
    ? { ...result, [side]: setup[side].stacks.map(() => 0) }
    : result;
  const losses = battleLosses(setup, counted);
  const heroId = setup[side].hero?.id;
  const before = game?.before.heroes.find((h) => h.id === heroId);
  const after = game?.after.heroes.find((h) => h.id === heroId);
  const events = game?.events ?? [];
  const magic = result.magic?.[side];
  const spent: Spent = {
    mana: magic?.manaSpent ?? 0,
    scrolls: magic?.scrollsUsed ?? [],
  };
  const hero = setupHero(setup, side, game?.after);

  let xp: ResultXp | null = null;
  const gain = events.find((e) => e.type === "xp" && e.heroId === heroId);
  if (won && gain?.type === "xp" && before && after) {
    xp = {
      gained: gain.amount,
      bar: xpStretches(before, after),
      missing: Math.max(0, xpForLevel(after.level + 1) - after.xp),
      level: after.level > before.level ? after.level : null,
      stats: events.flatMap((e) =>
        e.type === "stat-gained" && e.heroId === heroId ? [e.stat] : [],
      ),
    };
  }

  const foeHero = setupHero(setup, other, game?.after);
  let items: VisitIcon[] = [];
  if (before && after) {
    if (won) {
      const spoils = events.find(
        (e) => e.type === "artifacts-won" && e.heroId === heroId,
      );
      if (spoils?.type === "artifacts-won")
        items = icons(
          spoils.artifacts,
          missingFrom(after.scrolls, before.scrolls),
        );
    } else
      items = icons(
        missingFrom(heroArtifacts(before), heroArtifacts(after)),
        // The ones cast in the battle are not lost with the hero.
        missingFrom(missingFrom(before.scrolls, spent.scrolls), after.scrolls),
      );
  }
  const foe =
    foeHero === null
      ? null
      : {
          hero: foeHero,
          line: won
            ? `${foeHero.name} is beaten${items.length > 0 ? ". You take:" : "."}`
            : retreated
              ? `${foeHero.name} holds the field.`
              : `${foeHero.name} wins${items.length > 0 ? ". You lose:" : "."}`,
        };

  const gains = [...aftermathLines(setup, result, side)];
  for (const e of events)
    if (e.type === "loot" && e.player === game?.player)
      gains.push({ creature: null, text: `Loot Pile: +${e.gold} gold.` });

  const time = input.time ?? null;
  return {
    outcome,
    title: won ? "Victory!" : retreated ? "Retreat" : "Defeat",
    time:
      time === null
        ? null
        : `Time ran out. Fight value left: you ${time.own}, the enemy ${time.enemy}.`,
    hero,
    foe,
    town: game === null ? null : resultTown(input, won),
    xp,
    losses: { own: losses[side], enemy: losses[other] },
    spent,
    items,
    gains,
    fate: won || game === null ? [] : fateLines(after, game.after, game.player),
    next:
      won || game === null
        ? null
        : nextStep(
            game.after,
            game.player,
            retreated ? (heroId ?? null) : null,
          ),
  };
}

/** The town that changed hands, or that the player's garrison held. */
function resultTown(input: ResultInput, won: boolean): ResultTown | null {
  const game = input.game ?? null;
  if (game === null) return null;
  const of = (
    id: string,
    line: (name: string) => string,
  ): ResultTown | null => {
    const t = game.after.towns[id];
    return t === undefined
      ? null
      : {
          name: t.name,
          faction: t.faction,
          built: t.buildings,
          coastal: townDock(game.after.map, t.id) !== null,
          line: line(t.name),
        };
  };
  for (const e of game.events) {
    if (e.type !== "town-captured") continue;
    if (e.owner === game.player) return of(e.townId, (n) => `${n} is yours!`);
    if (e.from === game.player)
      return of(
        e.townId,
        (n) => `${n} has fallen to ${playerColour(e.owner).name}.`,
      );
  }
  const { battle } = input.setup;
  const at = battle.kind === "town" ? battle.objectId : battle.townId;
  return won && input.side === "defender" && at !== undefined
    ? of(at, (n) => `${n} holds.`)
    : null;
}
