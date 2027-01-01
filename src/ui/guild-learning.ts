/**
 * Magic learning made visible (bead bzc.81). The rule is RULES_V2 2.2 and
 * 2.9 with MAGIC_V3.md rule 5 (`learnBlock` in core/magic/hero.ts): every
 * hero has a book, and a hero in its own town learns, at once and for free,
 * every guild spell its school ranks allow (rank 1 teaches tiers 1-2, rank 2
 * tiers 1-4, rank 3 all five) and its own faction's by hero level. These plain models say,
 * per guild spell and hero, whether it is learnt and if not why, and how a
 * school rank is had; the town screen, the learn dialogs and the map card
 * draw them (unit-tested in tests/ui/guild-learning.test.ts).
 */
import type { School } from "../core/battle/index.ts";
import { SCHOOLS } from "../core/battle/index.ts";
import type { GameState, HeroState, TownState } from "../core/game/index.ts";
import { isNavalMap } from "../core/game/index.ts";
import {
  guildLevelOf,
  heroMagic,
  isSpell,
  learnBlock,
  rankForTier,
  spellInfo,
  townGuild,
} from "../core/magic/index.ts";
import type { MapObject } from "../core/map/types.ts";
import { SCHOOL_NAMES } from "../data/effects.ts";
import { buildingDef } from "../data/factions.ts";
import { getHeroClass } from "../data/hero.ts";
import { SKILLS, type SkillDef } from "../data/skills.ts";
import { spellOwner } from "./spell-owner.ts";

export { rankForTier } from "../core/magic/index.ts";

/** Where one guild spell stands for one hero (or for nobody). */
export type GuildSpellState =
  | { readonly kind: "learnt" }
  /** Learnable now but not yet in the book: the next day in town adds it. */
  | { readonly kind: "learns" }
  | {
      readonly kind: "needs-rank";
      readonly school: School;
      readonly rank: number;
    }
  /** Its own faction's spell: from this hero level (or by school rank). */
  | { readonly kind: "needs-level"; readonly level: number }
  /** A vow bars the school outright. */
  | { readonly kind: "barred"; readonly school: School }
  /** A vow caps the school's rank below what the tier needs. */
  | {
      readonly kind: "capped";
      readonly school: School;
      readonly rank: number;
      readonly cap: number;
    }
  | { readonly kind: "not-built"; readonly level: number }
  /** Built, and no hero is in the town to learn it. */
  | { readonly kind: "no-hero" };

/**
 * Where guild spell `spell` of guild level `level` stands for `hero` in a
 * town whose guild is built up to `built`. A spell already in the book is
 * learnt wherever it came from.
 */
export function guildSpellState(
  hero: HeroState | undefined,
  spell: string,
  level: number,
  built: number,
): GuildSpellState {
  if (hero?.pages.includes(spell) === true) return { kind: "learnt" };
  if (level > built) return { kind: "not-built", level };
  if (hero === undefined) return { kind: "no-hero" };
  const block = learnBlock(heroMagic(hero), spell);
  switch (block?.kind) {
    case undefined:
      return { kind: "learns" };
    case "rank":
      return { kind: "needs-rank", school: block.school, rank: block.rank };
    case "level":
      return { kind: "needs-level", level: block.level };
    case "barred":
    case "capped":
      return block;
  }
}

/** The state as the guild shows it under a spell. */
export function guildStateText(st: GuildSpellState): string {
  switch (st.kind) {
    case "learnt":
      return "Learnt";
    case "learns":
      return "Learns it here tomorrow";
    case "needs-rank":
      return `Needs ${SCHOOL_NAMES[st.school]} rank ${st.rank}`;
    case "needs-level":
      return `Needs hero level ${st.level}`;
    case "barred":
      return `Can't learn: a vow bars ${SCHOOL_NAMES[st.school]}`;
    case "capped":
      return `Can't learn: a vow caps ${SCHOOL_NAMES[st.school]} at rank ${st.cap}`;
    case "not-built":
      return "Not built";
    case "no-hero":
      return "A hero who visits learns it";
  }
}

/** The state in the two or three words that stand under a picture. */
export function guildStateShort(st: GuildSpellState): string {
  switch (st.kind) {
    case "learnt":
      return "learnt";
    case "learns":
      return "new tomorrow";
    case "needs-rank":
      return `needs ${SCHOOL_NAMES[st.school]} ${st.rank}`;
    case "needs-level":
      return `needs level ${st.level}`;
    case "barred":
    case "capped":
      return "a vow forbids it";
    case "not-built":
    case "no-hero":
      return "";
  }
}

/** The tone of a state: learnt (good), blocked (bad), neither (dim). */
export function guildStateTone(st: GuildSpellState): "good" | "bad" | "dim" {
  if (st.kind === "learnt" || st.kind === "learns") return "good";
  if (st.kind === "not-built" || st.kind === "no-hero") return "dim";
  return "bad";
}

/** The school skill that gives a school's rank (Bloom Magic for Bloom ...). */
export function schoolSkill(school: School): SkillDef | undefined {
  return Object.values(SKILLS).find(
    (s) => s?.family === "school" && s.school === school,
  );
}

/** "Bloom rank 1" for each blocked school, highest rank needed, wheel order. */
function neededRanks(states: readonly GuildSpellState[]): Map<School, number> {
  const out = new Map<School, number>();
  for (const st of states)
    if (st.kind === "needs-rank")
      out.set(st.school, Math.max(out.get(st.school) ?? 0, st.rank));
  const ordered = new Map<School, number>();
  for (const s of SCHOOLS) {
    const r = out.get(s);
    if (r !== undefined) ordered.set(s, r);
  }
  return ordered;
}

/** "a, b and c". */
function listWords(parts: readonly string[]): string {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** The school ranks' rule in one sentence. */
export const RANK_RULE =
  "School rank 1 teaches levels 1 and 2, rank 2 levels 1 to 4, rank 3 all five.";

/** Which spells need no school, in one short sentence (rule 5). */
export const LEVEL_RULE =
  "A hero learns its own faction's spells by hero level.";

/** The lowest hero level that opens one more own spell, or null. */
function nextLevel(states: readonly GuildSpellState[]): number | null {
  const levels = states.flatMap((s) =>
    s.kind === "needs-level" ? [s.level] : [],
  );
  return levels.length === 0 ? null : Math.min(...levels);
}

/**
 * Whether a hero with no school rank finds nothing here to learn, now or by
 * growing: every spell waits for a school.
 */
function needsASchool(
  hero: HeroState,
  states: readonly GuildSpellState[],
): boolean {
  const ranks = heroMagic(hero).schoolRanks;
  return (
    SCHOOLS.every((s) => ranks[s] <= 0) &&
    states.length > 0 &&
    states.every((s) => s.kind === "needs-rank" || s.kind === "barred")
  );
}

/** "a, b or c". */
function orWords(parts: readonly string[]): string {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} or ${parts[parts.length - 1]}`;
}

/**
 * How a hero gets the school ranks it lacks, in one sentence that starts
 * with `who` ("Other spells"): the school skills by name, whether level-ups
 * offer them to the hero's class, and a Tutor's Hut the player has seen that
 * teaches one. `schools` empty: every school (a hero with none).
 */
export function rankHowTo(
  state: GameState,
  hero: HeroState | undefined,
  schools: readonly School[],
  who = "Spells",
): string {
  const wanted = schools.length === 0 ? SCHOOLS : schools;
  const skills = wanted
    .map((s) => ({ school: s, skill: schoolSkill(s) }))
    .filter((x): x is { school: School; skill: SkillDef } => !!x.skill);
  const names = orWords(
    skills.map((x) => `${x.skill.name} (${SCHOOL_NAMES[x.school]})`),
  );
  let where = "offered at level-ups and Tutor's Huts";
  let seen: string[] = [];
  if (hero !== undefined) {
    const weights = getHeroClass(hero.heroClass).weights;
    if (skills.every((x) => (weights[x.skill.id] ?? 0) <= 0))
      where = "taught only at Tutor's Huts";
    seen = seenTutors(
      state,
      hero.owner,
      skills.map((x) => x.skill.id),
    );
  }
  const hut =
    seen.length === 0
      ? ""
      : ` (you have seen one for ${orWords(seen.map((id) => SKILLS[id as keyof typeof SKILLS]?.name ?? id))})`;
  return `${who} need the school skill: ${names}, ${where}${hut}.`;
}

/** Skills of `skills` that a Tutor's Hut the player has explored teaches. */
function seenTutors(
  state: GameState,
  player: number,
  skills: readonly string[],
): string[] {
  const explored = state.players.find((p) => p.id === player)?.explored;
  const out: string[] = [];
  for (const o of state.map.objects) {
    if (o.data["type"] !== "tutors-hut") continue;
    const skill = String(o.data["skill"] ?? "");
    if (!skills.includes(skill) || out.includes(skill)) continue;
    if (explored?.[o.y * state.map.width + o.x] !== true) continue;
    out.push(skill);
  }
  return out;
}

// ------------------------------------------------------------ the guild

export interface GuildSpellView {
  readonly id: string;
  readonly name: string;
  readonly school: School;
  readonly tier: number;
  readonly level: number;
  /** "Realm" for that faction's own spell, null for a guest (MAGIC_V3.md). */
  readonly owner: string | null;
  readonly state: GuildSpellState;
  readonly text: string;
  readonly tone: "good" | "bad" | "dim";
}

export interface GuildLevelView {
  readonly level: number;
  readonly built: boolean;
  readonly spells: readonly GuildSpellView[];
}

export interface GuildView {
  /** The hero the states are for, or null with nobody in the town. */
  readonly hero: { readonly id: string; readonly name: string } | null;
  /** That hero, whose numbers the spells' cards show (null: nobody's). */
  readonly reader: HeroState | null;
  /** The highest guild level built (0: none). */
  readonly built: number;
  readonly levels: readonly GuildLevelView[];
  /** One sentence: what the guild does for this hero now. */
  readonly summary: string;
  /** How to get the ranks the hero lacks, or the rule with nobody here. */
  readonly howTo: string | null;
}

/** The guild levels the faction can build (its magic-guild-<n> buildings). */
export function guildLevels(town: TownState): number {
  let n = 0;
  while (buildingDef(town.faction, `magic-guild-${n + 1}`) !== undefined) n++;
  return n;
}

/**
 * The town's guild for `hero` (the hero in the town, or undefined): every
 * level the faction can build with its seeded spells and their states.
 * Null when the faction has no guild.
 */
export function guildView(
  state: GameState,
  town: TownState,
  hero: HeroState | undefined,
): GuildView | null {
  const max = guildLevels(town);
  if (max === 0) return null;
  const built = guildLevelOf(town);
  const offer = townGuild(state.seed, town, isNavalMap(state.map)).slice(
    0,
    max,
  );
  const levels = offer.map((ids, i): GuildLevelView => {
    const level = i + 1;
    return {
      level,
      built: level <= built,
      spells: ids.map((id): GuildSpellView => {
        const info = spellInfo(id);
        const st = guildSpellState(hero, id, level, built);
        return {
          id,
          name: info.name,
          school: info.school,
          tier: info.tier,
          level,
          owner: spellOwner(id),
          state: st,
          text: guildStateText(st),
          tone: guildStateTone(st),
        };
      }),
    };
  });
  const builtSpells = levels.filter((l) => l.built).flatMap((l) => l.spells);
  const states = builtSpells.map((s) => s.state);
  const need = neededRanks(states);
  // The schools of the guests, for a guild shown with nobody to learn there.
  const guests = levels.flatMap((l) => l.spells).filter((s) => !s.owner);
  const rules = `${LEVEL_RULE} ${rankHowTo(
    state,
    undefined,
    SCHOOLS.filter((x) => guests.some((g) => g.school === x)),
    "Other spells",
  )}`;
  let summary: string;
  let howTo: string | null = null;
  if (built === 0) {
    summary =
      "No guild is built yet. Build Magic Guild 1, and a hero who visits learns its spells at once, free.";
    howTo = rules;
  } else if (hero === undefined) {
    summary =
      "A hero who visits learns these spells at once and for free, as far as its level and schools allow.";
    howTo = rules;
  } else {
    const learnt = states.filter((s) => s.kind === "learnt").length;
    const noSchool = needsASchool(hero, states);
    summary = noSchool
      ? `${hero.name} has no school of magic, so the guild cannot teach them anything yet.`
      : `${hero.name} has learnt ${learnt} of the ${builtSpells.length} spells built here.`;
    // At most two short sentences; each spell says the level or rank it needs.
    const own = heroMagic(hero).faction === town.faction;
    const lines: string[] = [];
    if (nextLevel(states) !== null || (own && need.size > 0))
      lines.push(LEVEL_RULE);
    if (need.size > 0 || noSchool)
      lines.push(
        rankHowTo(
          state,
          hero,
          [...need.keys()],
          own ? "Other spells" : "Spells of this guild",
        ),
      );
    if (lines.length > 0) howTo = lines.join(" ");
  }
  return {
    hero: hero === undefined ? null : { id: hero.id, name: hero.name },
    reader: hero ?? null,
    built,
    levels,
    summary,
    howTo,
  };
}

// ------------------------------------------------------------ learning

export interface LearntSpell {
  readonly id: string;
  readonly name: string;
  readonly school: School;
  readonly tier: number;
}

export interface LearntModel {
  readonly title: string;
  readonly heroId: string;
  readonly heroName: string;
  readonly townName: string;
  readonly sentence: string;
  readonly spells: readonly LearntSpell[];
  /** The built spells the hero still cannot learn, and why; or null. */
  readonly consequence: string | null;
}

/** What the built guild still withholds from the hero (or null). */
function withheld(state: GameState, town: TownState, hero: HeroState) {
  const view = guildView(state, town, hero);
  if (view === null) return null;
  const blocked = view.levels
    .filter((l) => l.built)
    .flatMap((l) => l.spells)
    .filter((s) => s.tone === "bad");
  if (blocked.length === 0) return null;
  const need = neededRanks(blocked.map((s) => s.state));
  const level = nextLevel(blocked.map((s) => s.state));
  const ranks = [
    ...(level === null ? [] : [`hero level ${level}`]),
    ...[...need].map(([s, r]) => `${SCHOOL_NAMES[s]} rank ${r}`),
  ];
  const n = blocked.length;
  return ranks.length > 0
    ? `${n} more ${n === 1 ? "spell" : "spells"} here ${n === 1 ? "needs" : "need"} ${listWords(ranks)}.`
    : `${n} more ${n === 1 ? "spell" : "spells"} here ${n === 1 ? "is" : "are"} barred by a vow.`;
}

/** The learn dialog's model: the hero's new pages from a town's guild. */
export function learntModel(
  state: GameState,
  heroId: string,
  townId: string,
  spells: readonly string[],
): LearntModel | null {
  const hero = state.heroes.find((h) => h.id === heroId);
  const town = state.towns[townId];
  if (hero === undefined || town === undefined || spells.length === 0)
    return null;
  const list = spells.map((id): LearntSpell => {
    const s = spellInfo(id);
    return { id, name: s.name, school: s.school, tier: s.tier };
  });
  const n = list.length;
  return {
    title: `${hero.name} learns ${n === 1 ? "a spell" : `${n} spells`}`,
    heroId,
    heroName: hero.name,
    townName: town.name,
    sentence: `The Magic Guild of ${town.name} teaches ${hero.name} ${n === 1 ? "a new page" : `${n} new pages`} for the spellbook, free.`,
    spells: list,
    consequence: withheld(state, town, hero),
  };
}

/**
 * Whether entering the town should explain why the hero learnt nothing: its
 * own town with a guild built, no school rank at all, and no spell of the
 * hero's own faction there.
 */
export function learnsNothingForNoSchool(
  state: GameState,
  heroId: string,
  townId: string,
): boolean {
  const hero = state.heroes.find((h) => h.id === heroId);
  const town = state.towns[townId];
  if (hero === undefined || town === undefined) return false;
  if (town.owner !== hero.owner || guildLevelOf(town) === 0) return false;
  const view = guildView(state, town, hero);
  if (view === null) return false;
  return needsASchool(
    hero,
    view.levels
      .filter((l) => l.built)
      .flatMap((l) => l.spells.map((s) => s.state)),
  );
}

export interface NoSchoolModel {
  readonly title: string;
  readonly heroId: string;
  readonly sentence: string;
  readonly howTo: string;
  readonly scrolls: string;
}

/** The one-time explanation for a hero with no school in a guild town. */
export function noSchoolModel(
  state: GameState,
  heroId: string,
  townId: string,
): NoSchoolModel | null {
  const hero = state.heroes.find((h) => h.id === heroId);
  const town = state.towns[townId];
  if (hero === undefined || town === undefined) return null;
  return {
    title: `${hero.name} learns no spells`,
    heroId,
    sentence: `Every hero has a spellbook, and a guild teaches its spells free, but only its own faction's, or those of a school it has a rank in. ${hero.name} has no school of magic, so the Magic Guild of ${town.name} teaches nothing.`,
    howTo: `${rankHowTo(state, hero, [])} ${RANK_RULE}`,
    scrolls:
      "Without a school, scrolls still work: any hero can cast one once, at no mana.",
  };
}

// ------------------------------------------------------------ map card

/**
 * What a learning site means for the selected hero (null: nothing to
 * add): a School Shrine's spell as a page or only a scroll, a Tutor's Hut
 * that teaches a school skill.
 */
export function siteLearningLine(
  obj: MapObject,
  hero: HeroState | undefined,
): { readonly text: string; readonly tone: "good" | "dim" | "bad" } | null {
  if (hero === undefined) return null;
  const type = obj.data["type"];
  if (type === "school-shrine") {
    const spell = String(obj.data["spell"] ?? "");
    if (!isSpell(spell)) return null;
    if (hero.pages.includes(spell))
      return { text: `${hero.name} already knows it.`, tone: "dim" };
    const info = spellInfo(spell);
    const need = rankForTier(info.tier);
    return learnBlock(heroMagic(hero), spell) === null
      ? { text: `${hero.name} learns it as a page.`, tone: "good" }
      : {
          text: `${hero.name} has no ${SCHOOL_NAMES[info.school]} rank ${need}: only a scroll (one cast).`,
          tone: "bad",
        };
  }
  if (type === "tutors-hut") {
    const skill =
      SKILLS[String(obj.data["skill"] ?? "") as keyof typeof SKILLS];
    if (skill?.family !== "school" || skill.school === undefined) return null;
    if (hero.skills.some((s) => s.id === skill.id)) return null;
    return {
      text: `${skill.name} gives ${SCHOOL_NAMES[skill.school]} rank 1: your Magic Guilds then teach ${hero.name} its level 1 and 2 spells.`,
      tone: "good",
    };
  }
  return null;
}

/**
 * The guild line of an own town's map card for the selected hero: what
 * entering would teach it (null: no guild built, or no hero).
 */
export function guildCardLine(
  state: GameState,
  town: TownState,
  hero: HeroState | undefined,
): { readonly text: string; readonly tone: "good" | "dim" | "bad" } | null {
  if (hero === undefined || town.owner !== hero.owner) return null;
  const view = guildView(state, town, hero);
  if (view === null || view.built === 0) return null;
  const spells = view.levels.filter((l) => l.built).flatMap((l) => l.spells);
  const fresh = spells.filter((s) => s.state.kind === "learns").length;
  const blocked = spells.filter((s) => s.tone === "bad").length;
  if (
    needsASchool(
      hero,
      spells.map((s) => s.state),
    )
  )
    return {
      text: `Magic Guild ${view.built}: ${hero.name} has no school of magic and learns nothing here.`,
      tone: "bad",
    };
  if (fresh > 0)
    return {
      text: `Magic Guild ${view.built}: ${hero.name} learns ${fresh} new ${fresh === 1 ? "spell" : "spells"} here.`,
      tone: "good",
    };
  if (blocked > 0)
    return {
      text: `Magic Guild ${view.built}: ${hero.name} knows all it can learn here; ${blocked} more need a higher level or school rank.`,
      tone: "dim",
    };
  return {
    text: `Magic Guild ${view.built}: ${hero.name} knows every spell here.`,
    tone: "dim",
  };
}
