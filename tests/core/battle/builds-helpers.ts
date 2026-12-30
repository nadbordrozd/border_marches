/**
 * Hand-built battles for the builds of docs/design/BUILDS.md: a hero with
 * real skills, feats, artifacts and pages against five stacks of trolls.
 */
import {
  applyAction,
  createBattle,
  engineSetupFromGame,
  type BattleAction,
  type BattleEvent,
  type BattleStack,
  type BattleState,
  type Hex,
} from "../../../src/core/battle/index.ts";
import {
  battleSetup,
  cloneState,
  findPath,
  moveHeroAlong,
  type HeroState,
} from "../../../src/core/game/index.ts";
import { registerSpells } from "../../../src/core/magic/index.ts";
import type { SkillId } from "../../../src/data/skills.ts";
import type { CreatureId } from "../../../src/data/types.ts";
import { field, gameOn, monster, ok } from "../game/helpers.ts";

registerSpells();

export type Army = readonly (readonly [CreatureId, number])[];
export type Skills = Readonly<Partial<Record<SkillId, number>>>;

/** A hero of the class with these skills and feats and nothing else. */
export function game(
  cls: string,
  army: Army,
  skills: Skills,
  feats: string[],
  edit: (h: HeroState) => void = () => {},
) {
  const s = cloneState(
    gameOn(field(8, 3), [monster("m", 4, 1, "troll", 40)], 1, 1),
  );
  const h = s.heroes[0]!;
  h.defId = "nobody";
  h.heroClass = cls;
  h.level = 10;
  h.skills = Object.entries(skills).map(([id, rank]) => ({
    id: id as SkillId,
    rank,
  }));
  h.feats = [...feats];
  h.army = Array.from({ length: 7 }, (_, i) => {
    const a = army[i];
    return a === undefined ? null : { creature: a[0], count: a[1] };
  });
  edit(h);
  return s;
}

export const hero = (
  cls: string,
  skills: Skills,
  feats: string[] = [],
): HeroState => game(cls, [["squire", 1]], skills, feats).heroes[0]!;

/** The battle against five stacks of trolls (d0 to d4), 8 in each. */
export function fight(
  cls: string,
  army: Army,
  skills: Skills,
  feats: string[],
  place: Readonly<Record<string, Hex>> = {},
  counts: Readonly<Record<string, number>> = {},
  edit?: (h: HeroState) => void,
  /** Special buildings of the hero's towns (SPECIALS). */
  specials: readonly string[] = [],
): BattleState {
  const s0 = game(cls, army, skills, feats, edit);
  const path = findPath(s0, "hero-0", 4, 1, { ignoreFog: true })!;
  const s = ok(moveHeroAlong(s0, "hero-0", path.steps)).state;
  const met = battleSetup(s)!;
  const setup = engineSetupFromGame({
    ...met,
    attacker: {
      ...met.attacker,
      specials: [...(met.attacker.specials ?? []), ...specials],
    },
  });
  const state = createBattle({ ...setup, obstacles: [] }).state;
  return {
    ...state,
    stacks: state.stacks.map((x) => ({
      ...x,
      hex: place[x.id] ?? x.hex,
      count: counts[x.id] ?? x.count,
    })),
  };
}

export const get = (s: BattleState, id: string): BattleStack =>
  s.stacks.find((x) => x.id === id)!;

export const at = (col: number, row: number): Hex => ({ col, row });

/** The stack acts now, whoever's turn it was. */
export function act(s: BattleState, a: BattleAction) {
  return applyAction({ ...s, activeStackId: a.stackId }, a);
}

export const defend = (stackId: string): BattleAction => ({
  type: "defend",
  stackId,
});
export const strike = (
  s: BattleState,
  id: string,
  on: string,
): BattleAction => ({
  type: "attack",
  stackId: id,
  targetId: on,
  from: get(s, id).hex,
});

export const blows = (events: readonly BattleEvent[], kind: string) =>
  events.filter(
    (e): e is Extract<BattleEvent, { type: "damage" }> =>
      e.type === "damage" && e.kind === kind,
  );

/** Everyone defends until round `n`. */
export function toRound(s: BattleState, n: number): BattleState {
  let state = s;
  for (let i = 0; i < 60 && state.round < n; i++)
    state = applyAction(state, defend(state.activeStackId!)).state;
  return state;
}
