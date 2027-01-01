/**
 * What a click on a town on the adventure map does (bead border_marches-50f).
 * Pure rules, unit-tested; the adventure screen (game.ts) carries them out.
 *
 * Own towns:
 * - a double-click always opens the town screen and never moves the hero;
 * - a single click opens it when no hero is selected or the selected hero
 *   stands in it;
 * - otherwise a click plans the selected hero's path there, and a click on
 *   the planned town walks, but only once the double-click window has
 *   passed without a second click (so a double-click never walks).
 *
 * Enemy and neutral towns: a click plans a path there, a click on the
 * planned town walks (the hero attacks or captures it).
 *
 * Another own hero (bead bzc.254, ownHeroClick): with a hero selected, a
 * click meets it at once when the two stand side by side; otherwise it
 * plans the walk to the cell beside it, and a click on the planned hero
 * walks there and opens the meeting (as Heroes does). A click selects the
 * hero instead when no hero is selected, when no way leads to it, or when
 * the selected hero cannot take the first step today (no moves left).
 * The hero list, the kingdom screen and H select any hero at any time.
 *
 * mapAction (UI2-07, bead bzc.58) says what a click on any hovered cell
 * does: the cursor and the status line under the map.
 */
import { findPath, pathFight } from "../core/game/index.ts";
import { adjacent } from "../core/game/index.ts";
import type {
  GameState,
  HeroState,
  Path,
  PendingBattle,
} from "../core/game/index.ts";
import type { PathOptions } from "../core/game/pathfinding.ts";
import { pickupInfo } from "../core/game/newGame.ts";
import { objectName } from "../core/game/sites.ts";
import { isPickup, mineName } from "../core/game/site-state.ts";
import { propAt, type MapObject } from "../core/map/types.ts";
import { adventureSpell } from "../core/magic/index.ts";
import { findArtifact, withThe } from "../data/artifacts.ts";
import { decorationKind } from "../data/decorations.ts";
import { CHEST, RESOURCE_NAMES } from "../data/economy.ts";
import { aimHint } from "./adventure-targets.ts";
import type { AdventureAim } from "./adventure-targets.ts";
import type { CursorKind } from "./cursors.ts";
import { oddsWord, ratedByValue } from "./fight-odds.ts";
import type { FightReader } from "./fight-odds.ts";
import { creatureCount, listWords, objectAt } from "./format.ts";
import type { ArmyLike, Odds } from "./hints.ts";
import { displayObjects } from "./objects.ts";

/**
 * How a click plans the selected hero's walk (bead bzc.77): when every way
 * to the target crosses a zone of control, the walk to the first guard;
 * past a visit or a pickup in the way, the walk to that (bead bzc.79); to
 * another own hero, the walk to the cell beside it and the meeting (bead
 * bzc.254).
 */
export const PLAN_OPTIONS: PathOptions = { throughGuards: true, meet: true };

/** Two clicks on the same town within this many ms are a double-click. */
export const DOUBLE_CLICK_MS = 400;

export interface TownClick {
  /** The town belongs to the human player. */
  readonly own: boolean;
  /** A hero is selected (the player has one). */
  readonly heroSelected: boolean;
  /** The selected hero stands on the town's entrance. */
  readonly heroInTown: boolean;
  /** The current plan already leads to this town. */
  readonly plannedHere: boolean;
  /** This click is the second of a double-click on the town. */
  readonly double: boolean;
}

/**
 * - "open": open the town screen;
 * - "plan": plan the selected hero's path to the town;
 * - "walk": walk the planned path now;
 * - "walk-later": walk after DOUBLE_CLICK_MS unless a second click opens
 *   the town first;
 * - "none": nothing.
 */
export type TownClickAction = "open" | "plan" | "walk" | "walk-later" | "none";

export function townClickAction(click: TownClick): TownClickAction {
  if (click.own) {
    if (click.double || !click.heroSelected || click.heroInTown) return "open";
    return click.plannedHere ? "walk-later" : "plan";
  }
  if (!click.heroSelected || click.heroInTown) return "none";
  return click.plannedHere ? "walk" : "plan";
}

export interface LastClick {
  /** What was clicked, such as a town id. */
  readonly key: string;
  /** When (ms, performance.now()). */
  readonly at: number;
}

/** Whether a click on `key` at `now` completes a double-click. */
export function isDoubleClick(
  last: LastClick | null,
  key: string,
  now: number,
): boolean {
  return last !== null && last.key === key && now - last.at <= DOUBLE_CLICK_MS;
}

// ------------------------------------------------------------ own heroes

/**
 * What a click on another own hero does (bead bzc.254), and the way there:
 * - "meet": the heroes stand side by side; the meeting opens now (it costs
 *   no moves, so even a tired hero meets);
 * - "plan": plan the walk to the cell beside it (`path`);
 * - "walk": that walk is already planned; go, and meet on arrival;
 * - "select": select the clicked hero (no hero selected, no way there, or
 *   the selected hero cannot take a step today).
 */
export interface OwnHeroClick {
  readonly action: "meet" | "plan" | "walk" | "select";
  /** The planned way (PLAN_OPTIONS), or null when there is none. */
  readonly path: Path | null;
}

export function ownHeroClick(
  state: GameState,
  hero: HeroState | undefined,
  other: HeroState,
  planned: { readonly x: number; readonly y: number } | null,
): OwnHeroClick {
  if (hero === undefined || hero.id === other.id)
    return { action: "select", path: null };
  if (adjacent(hero, other)) return { action: "meet", path: null };
  const path = findPath(state, hero.id, other.x, other.y, PLAN_OPTIONS);
  const first = path?.steps[0];
  if (path === null || first === undefined || first.day > 0)
    return { action: "select", path };
  const here =
    planned !== null && planned.x === other.x && planned.y === other.y;
  return { action: here ? "walk" : "plan", path };
}

/** "Select Ayla", with why a click does not plan the meeting. */
function selectWords(
  hero: HeroState | undefined,
  other: HeroState,
  path: Path | null,
): string {
  if (hero === undefined) return `Select ${other.name}`;
  return path === null || path.steps.length === 0
    ? `Select ${other.name}: no way to meet`
    : `Select ${other.name}: ${hero.name} has no moves left today`;
}

// ------------------------------------------------------------ map actions

/**
 * What a click on the hovered map cell does (UI2-07, bead bzc.58): the
 * cursor and the status line under the map, in the same words. It follows
 * the click handler in game.ts (onMapClick): spell aiming first, then own
 * heroes (ownHeroClick: meet, plan the walk to meet, or select), towns (townClickAction), the selected hero's own
 * cell, and a path to the cell (or to the entrance of a building).
 */
export interface MapActionInput {
  readonly state: GameState;
  readonly player: number;
  /** The selected hero, or null. */
  readonly heroId: string | null;
  readonly x: number;
  readonly y: number;
  /** The planned destination, or null. */
  readonly planned: { readonly x: number; readonly y: number } | null;
  /** An adventure spell being aimed (bead bzc.47), or null. */
  readonly aiming: {
    readonly spell: string;
    readonly aims: readonly AdventureAim[];
  } | null;
  /** Rates the fights (fight-prices.ts); by fight value when absent. */
  readonly read?: FightReader;
}

export interface MapAction {
  readonly cursor: CursorKind;
  /** The status line; "" leaves the next-action hint in place. */
  readonly text: string;
}

const NONE: MapAction = { cursor: "none", text: "" };

/** Object kinds a hero visits by stepping on the entrance. */
const VISITED: ReadonlySet<MapObject["kind"]> = new Set<MapObject["kind"]>([
  "town",
  "mine",
  "site",
  "dwelling",
  "bank",
  "gate",
  "teleport",
]);

/**
 * The cell a click on (x, y) plans to: the entrance when (x, y) is any
 * cell of a building a hero visits, else (x, y) itself.
 */
export function clickTarget(
  obj: MapObject | undefined,
  x: number,
  y: number,
): { x: number; y: number } {
  return obj !== undefined && VISITED.has(obj.kind) && !isPickup(obj)
    ? { x: obj.x, y: obj.y }
    : { x, y };
}

/** The second-click prompt: "Click again to attack." / "Click again to go." */
export function clickAgain(fight: boolean): string {
  return fight ? "Click again to attack." : "Click again to go.";
}

/** Today is left out; "tomorrow"; "in 3 days". */
export function whenWords(days: number): string {
  return days <= 0 ? "" : days === 1 ? "tomorrow" : `in ${days} days`;
}

/** "Attack 10 Bog Leeches" + ": likely victory, tomorrow". */
function sentence(action: string, ...parts: string[]): string {
  const rest = parts.filter((p) => p !== "");
  return rest.length === 0 ? action : `${action}: ${rest.join(", ")}`;
}

/**
 * The odds as words inside a sentence ("likely victory", "risky"), or ""
 * while the fight's price is being worked out.
 */
function oddsWords(
  read: FightReader,
  hero: HeroState,
  fight: Pick<WalkFight, "foes" | "battles">,
): string {
  return oddsWord(read(hero, fight.foes, fight.battles).odds).toLowerCase();
}

/** The fights with these stacks, as the rules start them. */
export function monsterBattles(
  hero: HeroState,
  ids: readonly string[],
): PendingBattle[] {
  return ids.map((objectId) => ({
    kind: "monster",
    objectId,
    heroId: hero.id,
  }));
}

/** An artifact named in the object's data, if any. */
function artifactName(obj: MapObject): string | undefined {
  // A Mystery Bag keeps its artifact secret (bead bzc.105).
  if (obj.data["type"] === "mystery-bag") return undefined;
  const art = obj.data["artifact"];
  return typeof art === "string" ? findArtifact(art)?.name : undefined;
}

/** A map object named for a sentence: "Oathmere", "the Sawmill", "800 gold". */
export function targetName(state: GameState, obj: MapObject): string {
  switch (obj.kind) {
    case "town":
      return state.towns[obj.id]?.name ?? "the town";
    case "mine": {
      const r = state.mines[obj.id]?.resource;
      return r === undefined ? "the mine" : `the ${mineName(obj, r)}`;
    }
    case "pickup": {
      const info = pickupInfo(obj);
      if (info.type === "chest")
        return withThe(artifactName(obj) ?? CHEST.name.toLowerCase());
      return `${info.amount} ${RESOURCE_NAMES[info.resource].toLowerCase()}`;
    }
    default:
      return withThe(artifactName(obj) ?? objectName(state, obj));
  }
}

/**
 * The fight with a town's garrison: null (rated by fight value) in a
 * rival's town, whose Drills and specials the player does not know.
 */
export function garrisonBattles(
  state: GameState,
  hero: HeroState,
  townId: string,
): PendingBattle[] | null {
  return state.towns[townId]?.owner === null
    ? [{ kind: "town", objectId: townId, heroId: hero.id }]
    : null;
}

/** What fights the hero on a planned walk, as the interface says it. */
export interface WalkFight {
  /** The step of the path on which it breaks out. */
  readonly step: number;
  /** The enemy hero attacked, or null. */
  readonly hero: HeroState | null;
  /** Everything to beat: that hero's army, or the stacks, first one first. */
  readonly foes: readonly ArmyLike[];
  /** The same as the rules fight them; null for a rival hero. */
  readonly battles: readonly PendingBattle[] | null;
  /** The first foe is what the walk goes to, not a guard on the way. */
  readonly target: boolean;
}

/**
 * The fight a walk runs into, by the rules' own answer (core pathFight), or
 * null when it ends in peace. The card, the path on the map, the cursor and
 * the status line all ask this.
 */
export function walkFight(
  state: GameState,
  hero: HeroState,
  path: Path,
): WalkFight | null {
  const fight = pathFight(state, hero.id, path.steps);
  if (fight === null) return null;
  const foe = state.heroes.find((h) => h.id === fight.heroId);
  if (foe !== undefined)
    return {
      step: fight.step,
      hero: foe,
      foes: foe.army.filter((s) => s !== null),
      battles: null,
      target: true,
    };
  const stacks = fight.monsters.flatMap((id) => state.monsters[id] ?? []);
  const first = stacks[0];
  const last = path.steps[path.steps.length - 1];
  if (first === undefined) return null;
  return {
    step: fight.step,
    hero: null,
    foes: stacks,
    battles: monsterBattles(
      hero,
      stacks.map((m) => m.id),
    ),
    target:
      last?.attack === true && last.x === first.x && last.y === first.y
        ? path.blockedBy === undefined
        : false,
  };
}

/** "49 Winders", "5 Goblins and 49 Winders". */
export function foesWords(foes: readonly ArmyLike[]): string {
  return listWords(foes.map((f) => creatureCount(f.creature, f.count)));
}

/**
 * The words at the fight's place on the map: "Deadly: 49 Winders"; only the
 * name while the price is being worked out.
 */
export function fightLabel(
  hero: HeroState,
  fight: WalkFight,
  read: FightReader = ratedByValue,
): { readonly text: string; readonly odds: Odds | null } {
  const { odds } = read(hero, fight.foes, fight.battles);
  const who = fight.hero?.name ?? foesWords(fight.foes);
  return { odds, text: odds === null ? who : `${oddsWord(odds)}: ${who}` };
}

/**
 * For a walk planned through guards (Path.blockedBy, bead bzc.77): "Blocked
 * by 10 Bog Leeches: defeat them first (likely victory, tomorrow)". Null
 * for any other path.
 */
export function blockedWords(
  state: GameState,
  hero: HeroState,
  path: Path,
  read: FightReader = ratedByValue,
): string | null {
  if (path.blockedBy === undefined) return null;
  const fight = walkFight(state, hero, path);
  const foes = fight?.foes ?? [];
  const first = foes[0];
  if (fight === null || first === undefined) return null;
  const when = whenWords(path.steps[path.steps.length - 1]?.day ?? 0);
  const odds = [oddsWords(read, hero, fight), when].filter((p) => p !== "");
  const them = foes.length === 1 && first.count === 1 ? "it" : "them";
  const words = `Blocked by ${foesWords(foes)}: defeat ${them} first`;
  return odds.length === 0 ? words : `${words} (${odds.join(", ")})`;
}

/**
 * For a walk planned past a visit or a pickup in the way (Path.stopsAt,
 * bead bzc.79): "On the way: visit the Water Wheel first (tomorrow)". Null
 * for any other path, and when a guard comes first (blockedWords).
 */
export function stopsWords(state: GameState, path: Path): string | null {
  if (path.stopsAt === undefined || path.blockedBy !== undefined) return null;
  const obj = state.map.objects.find((o) => o.id === path.stopsAt);
  if (obj === undefined) return null;
  const verb = isPickup(obj) ? "pick up" : "visit";
  const when = whenWords(path.steps[path.steps.length - 1]?.day ?? 0);
  const words = `On the way: ${verb} ${targetName(state, obj)} first`;
  return when === "" ? words : `${words} (${when})`;
}

function aimAction(
  state: GameState,
  aiming: NonNullable<MapActionInput["aiming"]>,
  x: number,
  y: number,
): MapAction {
  const hit = aiming.aims.find((a) => a.x === x && a.y === y);
  if (hit === undefined)
    return { cursor: "blocked", text: aimHint(aiming.spell) };
  if (hit.noEffect !== undefined)
    return { cursor: "blocked", text: `No effect: ${hit.noEffect}` };
  const t = hit.target;
  const obj =
    t.objectId === undefined
      ? undefined
      : state.map.objects.find((o) => o.id === t.objectId);
  const on =
    t.monsterId !== undefined || t.heroId !== undefined
      ? ` on ${hit.label}`
      : obj !== undefined
        ? ` on ${targetName(state, obj)}`
        : " here";
  return {
    cursor: "cast",
    text: `Cast ${adventureSpell(aiming.spell).name}${on}`,
  };
}

/** The cursor and status line for a click on (x, y). Pure. */
export function mapAction(input: MapActionInput): MapAction {
  const { state, player, x, y } = input;
  const read = input.read ?? ratedByValue;
  const { map } = state;
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return NONE;
  if (input.aiming !== null) return aimAction(state, input.aiming, x, y);
  const explored =
    state.players.find((p) => p.id === player)?.explored[y * map.width + x] ===
    true;
  if (!explored) return { cursor: "blocked", text: "Can't reach: unexplored" };
  const hero = state.heroes.find(
    (h) => h.alive && h.owner === player && h.id === input.heroId,
  );
  // Another own hero (bead bzc.254): meet it side by side, plan the walk
  // to meet it, or select it.
  const own = state.heroes.find(
    (h) => h.alive && h.owner === player && h.x === x && h.y === y,
  );
  let meeting: HeroState | undefined;
  if (own !== undefined && own.id !== hero?.id) {
    const click = ownHeroClick(state, hero, own, input.planned);
    if (click.action === "meet")
      return { cursor: "meet", text: `Meet ${own.name}` };
    if (click.action === "select")
      return { cursor: "none", text: selectWords(hero, own, click.path) };
    meeting = own;
  }
  const obj = objectAt(displayObjects(state), x, y);
  const mine = obj?.kind === "town" && state.towns[obj.id]?.owner === player;
  if (obj?.kind === "town") {
    const inTown = hero !== undefined && hero.x === obj.x && hero.y === obj.y;
    if (mine && (hero === undefined || inTown))
      return { cursor: "town", text: `Open ${targetName(state, obj)}` };
    if (hero === undefined || inTown) return NONE;
  }
  if (hero === undefined || (hero.x === x && hero.y === y)) return NONE;
  const target = meeting === undefined ? clickTarget(obj, x, y) : { x, y };
  const name = obj === undefined ? null : targetName(state, obj);
  // Behind a guard, the click plans the walk to the fight (bead bzc.77).
  const path = findPath(state, hero.id, target.x, target.y, PLAN_OPTIONS);
  if (path === null || path.steps.length === 0) {
    // An impassable prop (bead bzc.72) is named: "Can't walk there: Fallen Log".
    const prop = propAt(map, x, y);
    const kind = prop === undefined ? undefined : decorationKind(prop.id);
    if (kind !== undefined)
      return { cursor: "blocked", text: `Can't walk there: ${kind.name}` };
    const monster = Object.values(state.monsters).find(
      (m) => m.x === target.x && m.y === target.y,
    );
    const what =
      monster !== undefined
        ? creatureCount(monster.creature, monster.count)
        : name;
    return {
      cursor: "blocked",
      text: what === null ? "Can't reach" : `Can't reach ${what}`,
    };
  }
  const last = path.steps[path.steps.length - 1];
  const when = whenWords(last?.day ?? 0);
  const guard = walkFight(state, hero, path);
  const planned =
    input.planned !== null &&
    input.planned.x === target.x &&
    input.planned.y === target.y;
  // The planned target asks for the second click in the same words
  // everywhere: a plan that ends in a fight attacks, any other goes.
  const done = (cursor: CursorKind, text: string): MapAction => ({
    cursor,
    text: planned ? `${text}. ${clickAgain(cursor === "attack")}` : text,
  });
  const blocked = blockedWords(state, hero, path, read);
  if (blocked !== null) return done("attack", blocked);
  // Past a visit or a pickup in the way, the walk ends there (bzc.79).
  const stops = stopsWords(state, path);
  if (stops !== null)
    return done(last?.pickup === true ? "pickup" : "visit", stops);
  // The click attacks an enemy hero (in a town: the town) or a stack.
  if (guard !== null && guard.hero !== null) {
    const foe = obj?.kind === "town" && name !== null ? name : guard.hero.name;
    return done(
      "attack",
      sentence(`Attack ${foe}`, oddsWords(read, hero, guard), when),
    );
  }
  if (guard?.target === true)
    return done(
      "attack",
      sentence(
        `Attack ${foesWords(guard.foes)}`,
        oddsWords(read, hero, guard),
        when,
      ),
    );
  // A stack whose zone the hero stops in fights first.
  const word = guard === null ? "" : oddsWords(read, hero, guard);
  const fight =
    guard === null
      ? ""
      : `fight ${foesWords(guard.foes)} first${word === "" ? "" : ` (${word})`}`;
  // Once planned, the path shows where to: only the fight and the click.
  if (planned && fight !== "")
    return done("attack", sentence(`F${fight.slice(1)}`, when));
  const or = (kind: CursorKind): CursorKind => (fight === "" ? kind : "attack");
  if (last?.meet === true && meeting !== undefined)
    return done(or("meet"), sentence(`Meet ${meeting.name}`, fight, when));
  if (last?.pickup === true && obj !== undefined)
    return done(
      or("pickup"),
      sentence(`Pick up ${targetName(state, obj)}`, fight, when),
    );
  if (obj?.kind === "town" && name !== null) {
    if (mine) return done(or("town"), sentence(`Enter ${name}`, fight, when));
    const garrison = (state.towns[obj.id]?.garrison ?? []).filter(
      (s) => s !== null,
    );
    return garrison.length > 0
      ? done(
          "attack",
          sentence(
            `Attack ${name}`,
            oddsWords(read, hero, {
              foes: garrison,
              battles: garrisonBattles(state, hero, obj.id),
            }),
            fight,
            when,
          ),
        )
      : done(or("town"), sentence(`Capture ${name}`, fight, when));
  }
  // An enemy hero past a stack that attacks first.
  const foe = state.heroes.find(
    (h) => h.alive && h.owner !== player && h.x === x && h.y === y,
  );
  if (foe !== undefined)
    return done("attack", sentence(`Attack ${foe.name}`, fight, when));
  if (obj !== undefined && name !== null && VISITED.has(obj.kind))
    return done(or("visit"), sentence(`Visit ${name}`, fight, when));
  return done(
    fight !== "" ? "attack" : when === "" ? "walk" : "walk-later",
    sentence("Walk here", fight, when),
  );
}
