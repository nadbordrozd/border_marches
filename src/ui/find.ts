/**
 * An artifact a hero of the player's just got (bead bzc.321.24), as the
 * find window (find-window.ts) tells it: what it is, what it does, and what
 * to do with it. A free place and no curse: the hero puts it on at once.
 * What may be worn, and where, is the rules' answer (core equip). Computer
 * players never come here.
 */
import { equip, heroArtifacts, wearError } from "../core/game/index.ts";
import type { GameEvent, GameState, HeroState } from "../core/game/index.ts";
import {
  SLOT_NAMES,
  WORN_SLOTS,
  artifactPower,
  findArtifact,
  gradeLabel,
  isCursed,
  wornDef,
} from "../data/artifacts.ts";
import type { VisitIcon, VisitResult } from "./visit-results.ts";

export interface Find {
  readonly heroId: string;
  readonly artifact: string;
}

/** An artifact as the window shows it. */
export interface FoundThing {
  readonly id: string;
  readonly name: string;
  /** "Wonder · Cloak". */
  readonly kind: string;
  readonly effect: string;
}

export interface FindModel {
  readonly thing: FoundThing;
  /** What else the place says of it ("The curse costs 2 Morale."), or null. */
  readonly story: string | null;
  readonly curse: string | null;
  /** What became of it, or why it cannot be worn; null when that is asked. */
  readonly fate: { readonly text: string; readonly good: boolean } | null;
  /** To wear it: the slot, the words, what comes off; null: nothing to ask. */
  readonly wear: {
    readonly slot: number;
    readonly label: "Wear it" | "Swap";
    readonly off: FoundThing | null;
    /** Enter wears it, rather than keeping it in the backpack. */
    readonly first: boolean;
  } | null;
}

function counted(ids: readonly string[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const id of ids) out.set(id, (out.get(id) ?? 0) + 1);
  return out;
}

/**
 * The artifacts `player`'s heroes hold after a command and did not before,
 * so a refused one ("no room in the backpack") is no find. What a beaten
 * hero lost was shown by the window after the battle.
 */
export function findsOf(
  before: GameState,
  after: GameState,
  events: readonly GameEvent[],
  player: number,
): Find[] {
  const out: Find[] = [];
  for (const hero of after.heroes) {
    if (hero.owner !== player || !hero.alive) continue;
    const old = before.heroes.find((h) => h.id === hero.id);
    if (old === undefined) continue;
    const had = counted([
      ...heroArtifacts(old),
      ...events.flatMap((e) =>
        e.type === "artifacts-won" && e.heroId === hero.id ? e.artifacts : [],
      ),
    ]);
    for (const [artifact, n] of counted(heroArtifacts(hero)))
      for (let i = had.get(artifact) ?? 0; i < n; i++)
        out.push({ heroId: hero.id, artifact });
  }
  return out;
}

const indexOf = (hero: HeroState, id: string): number =>
  hero.backpack.lastIndexOf(id);

/** The slot a found artifact goes on at once, or null. */
export function freeSlot(
  state: GameState,
  heroId: string,
  id: string,
): number | null {
  const hero = state.heroes.find((h) => h.id === heroId);
  const kind = wornDef(id)?.slot;
  if (hero === undefined || kind === undefined || isCursed(id)) return null;
  const slot = WORN_SLOTS.findIndex(
    (k, i) =>
      k === kind &&
      (hero.worn[i] ?? null) === null &&
      equip(state, heroId, indexOf(hero, id), i).ok,
  );
  return slot < 0 ? null : slot;
}

function thingOf(id: string): FoundThing {
  const def = findArtifact(id);
  if (def === undefined) return { id, name: id, kind: "", effect: "" };
  return {
    id,
    name: def.name,
    kind:
      def.kind === "worn"
        ? `${gradeLabel(def)} · ${SLOT_NAMES[def.slot]}`
        : gradeLabel(def),
    effect: def.text,
  };
}

const powerOf = (id: string): number => {
  const def = findArtifact(id);
  return def === undefined ? 0 : artifactPower(def);
};

/** Why nothing of its kind can go on, as a sentence. */
function barred(hero: HeroState, id: string): string {
  const slots = WORN_SLOTS.flatMap((k, i) =>
    k === wornDef(id)?.slot ? i : [],
  );
  for (const i of slots) {
    const there = hero.worn[i] ?? null;
    if (there !== null && isCursed(there))
      return `The cursed ${findArtifact(there)?.name ?? there} cannot come off for it.`;
  }
  const why = slots.map((i) => wearError(hero, id, i)).find((w) => w !== null);
  if (why?.error === "vow") return `${hero.name}'s vow forbids it.`;
  if (why?.error === "one-marvel")
    return `${hero.name} already wears a Marvel; one is the limit.`;
  return "";
}

/**
 * The window for a find. `worn`: the hero has just put it on (freeSlot).
 * `story`: what the place said beyond the thing's name.
 */
export function findModel(
  state: GameState,
  find: Find,
  worn: boolean,
  story: string | null = null,
): FindModel | null {
  const { artifact: id } = find;
  const hero = state.heroes.find((h) => h.id === find.heroId);
  if (hero === undefined) return null;
  const base = {
    thing: thingOf(id),
    story,
    curse: isCursed(id)
      ? "Cursed: once worn, it stays on until the curse is lifted."
      : null,
  };
  if (worn)
    return {
      ...base,
      fate: { text: `${hero.name} wears it now.`, good: true },
      wear: null,
    };
  const kind = wornDef(id)?.slot;
  // A place that may be used: an empty one first (a cursed find is asked
  // about), else the one whose thing is worth least.
  const at = WORN_SLOTS.flatMap((k, slot) => {
    if (k !== kind) return [];
    if (!equip(state, hero.id, indexOf(hero, id), slot).ok) return [];
    const off = hero.worn[slot] ?? null;
    return [{ slot, off, power: off === null ? -1 : powerOf(off) }];
  }).sort((a, b) => a.power - b.power)[0];
  if (at === undefined) {
    const why = kind === undefined ? "" : barred(hero, id);
    return {
      ...base,
      fate: {
        text: `${why} It waits in the backpack.`.trim(),
        good: false,
      },
      wear: null,
    };
  }
  return {
    ...base,
    fate: null,
    wear: {
      slot: at.slot,
      label: at.off === null ? "Wear it" : "Swap",
      off: at.off === null ? null : thingOf(at.off),
      first: base.curse === null && powerOf(id) >= at.power,
    },
  };
}

/**
 * A visit's result without the finds that get a window of their own: null
 * when nothing else is left to say, and what the place said of the thing
 * beyond "Found X." as the find's story.
 */
export function withoutFinds(
  result: VisitResult,
  finds: readonly string[],
): { readonly rest: VisitResult | null; readonly story: string | null } {
  const mine = (i: VisitIcon): boolean =>
    i.kind === "artifact" && finds.includes(i.id);
  if (!result.icons.some(mine)) return { rest: result, story: null };
  const icons = result.icons.filter((i) => !mine(i));
  if (icons.length > 0 || result.area !== null)
    return { rest: { ...result, icons }, story: null };
  // "Found X." and "You dig, and find X.": the window says that itself.
  let left = result.sentence;
  for (const id of finds) left = left.replace(findArtifact(id)?.name ?? id, "");
  const plain =
    /^(Found|Bought|Opened|You dig, and find|Dug up)?[\s:]*[.!]?$/i.test(
      left.trim(),
    );
  return { rest: null, story: plain ? null : result.sentence };
}
