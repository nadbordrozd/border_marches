/**
 * The mighty moments of the Realm's builds (docs/design/BUILDS.md), each on
 * one hand-built battle fought by a hero with real skills and feats, and the
 * proof that its prerequisites are needed. Nothing here plays a whole game.
 */
import { describe, expect, it } from "vitest";
import {
  applyAction,
  chooseAiAction,
  createBattle,
  effectiveSpeed,
  engineSetupFromGame,
  heroActError,
  previewAttack,
  type BattleAction,
  type BattleEvent,
  type BattleStack,
  type BattleState,
  type Hex,
} from "../../../src/core/battle/index.ts";
import {
  battleSetup,
  cloneState,
  eligibleFeats,
  featOffers,
  featWeight,
  findPath,
  moveHeroAlong,
  type HeroState,
} from "../../../src/core/game/index.ts";
import { registerSpells } from "../../../src/core/magic/index.ts";
import { WORN_SLOTS, wornDef } from "../../../src/data/artifacts.ts";
import { FEAT_LIST, featNeeds, getFeat } from "../../../src/data/feats.ts";
import type { SkillId } from "../../../src/data/skills.ts";
import type { CreatureId } from "../../../src/data/types.ts";
import { field, gameOn, monster, ok } from "../game/helpers.ts";

registerSpells();

type Army = readonly (readonly [CreatureId, number])[];
type Skills = Readonly<Partial<Record<SkillId, number>>>;

/** A Realm hero with these skills and feats and nothing else. */
function game(cls: string, army: Army, skills: Skills, feats: string[]) {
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
  return s;
}

const hero = (cls: string, skills: Skills, feats: string[] = []): HeroState =>
  game(cls, [["squire", 1]], skills, feats).heroes[0]!;

/** The battle against five stacks of trolls (d0 to d4), 8 in each. */
function fight(
  cls: string,
  army: Army,
  skills: Skills,
  feats: string[],
  place: Readonly<Record<string, Hex>> = {},
  counts: Readonly<Record<string, number>> = {},
): BattleState {
  const s0 = game(cls, army, skills, feats);
  const path = findPath(s0, "hero-0", 4, 1, { ignoreFog: true })!;
  const s = ok(moveHeroAlong(s0, "hero-0", path.steps)).state;
  const setup = engineSetupFromGame(battleSetup(s)!);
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

const get = (s: BattleState, id: string): BattleStack =>
  s.stacks.find((x) => x.id === id)!;

const at = (col: number, row: number): Hex => ({ col, row });

/** The stack acts now, whoever's turn it was. */
function act(s: BattleState, a: BattleAction) {
  return applyAction({ ...s, activeStackId: a.stackId }, a);
}

const defend = (stackId: string): BattleAction => ({ type: "defend", stackId });
const strike = (s: BattleState, id: string, on: string): BattleAction => ({
  type: "attack",
  stackId: id,
  targetId: on,
  from: get(s, id).hex,
});

const blows = (events: readonly BattleEvent[], kind: string) =>
  events.filter(
    (e): e is Extract<BattleEvent, { type: "damage" }> =>
      e.type === "damage" && e.kind === kind,
  );

/** Everyone defends until round `n`. */
function toRound(s: BattleState, n: number): BattleState {
  let state = s;
  for (let i = 0; i < 60 && state.round < n; i++)
    state = applyAction(state, defend(state.activeStackId!)).state;
  return state;
}

describe("Hedgehog: the wall that hits back", () => {
  // Three stacks of trolls round one stack of Squires.
  const place = {
    a0: at(5, 5),
    d0: at(6, 5),
    d1: at(4, 5),
    d2: at(5, 4),
    d3: at(12, 1),
    d4: at(12, 9),
  };
  const three = (feats: string[], stand: boolean) => {
    let s = fight(
      "knight-errant",
      [["squire", 200]],
      { bulwark: 1 },
      feats,
      place,
    );
    if (stand) s = act(s, defend("a0")).state;
    let n = 0;
    for (const id of ["d0", "d1", "d2"]) {
      const r = act(s, strike(s, id, "a0"));
      n += blows(r.events, "retaliation").length;
      // The round must not end between the blows.
      s = { ...r.state, round: s.round };
    }
    return n;
  };

  it("Return in Kind: a stack that Defends answers every attacker", () => {
    expect(three(["shield-wall"], true)).toBe(3);
    expect(three([], true)).toBe(1); // needs the feat
    expect(three(["shield-wall"], false)).toBe(1); // and the Defend
  });

  it("Ask Questions Later: attackers fall before their blow lands", () => {
    const board = (feats: string[]) =>
      fight(
        "knight-errant",
        [["dragonslayer", 6]],
        { riposte: 3, bulwark: 2 },
        feats,
        place,
        { d0: 2 },
      );
    const first = board(["ask-questions-later"]);
    const r = act(first, strike(first, "d0", "a0"));
    expect(get(r.state, "d0").count).toBe(0);
    expect(blows(r.events, "melee")).toEqual([]);
    expect(get(r.state, "a0")).toMatchObject({ count: 6, topHp: 210 });
    // Without it the same trolls land their blow first.
    const plain = board([]);
    expect(
      blows(act(plain, strike(plain, "d0", "a0")).events, "melee")[0]!.damage,
    ).toBeGreaterThan(0);
  });

  it("the forecast shows the first blow, for the player and the computer", () => {
    const s = {
      ...fight(
        "knight-errant",
        [["dragonslayer", 6]],
        { riposte: 3, bulwark: 2 },
        ["ask-questions-later"],
        place,
      ),
      activeStackId: "d0",
    };
    const a = strike(s, "d0", "a0");
    if (a.type !== "attack") throw new Error("an attack");
    expect(previewAttack(s, a).firstStrike).toBe(true);
  });
});

describe("Grand Tourney: knights ride down one stack after another", () => {
  const place = {
    a0: at(2, 5),
    a1: at(0, 0),
    d0: at(5, 5),
    d1: at(8, 5),
    d2: at(13, 1),
    d3: at(13, 5),
    d4: at(13, 9),
  };
  const board = (feats: string[]) => ({
    ...fight(
      "knight-errant",
      [
        ["knight", 12],
        ["squire", 20],
      ],
      { onslaught: 3, vanguard: 1 },
      feats,
      place,
      { d0: 3, d1: 3 },
    ),
    activeStackId: "a0",
  });
  const ride = (s: BattleState, on: string, from: Hex): BattleState =>
    applyAction(s, { type: "attack", stackId: "a0", targetId: on, from }).state;

  it("Who's Next?: a stack destroyed gives the Knights another turn", () => {
    const one = ride(board(["whos-next"]), "d0", at(4, 5));
    expect(get(one, "d0").count).toBe(0);
    expect(one).toMatchObject({ round: 1, activeStackId: "a0" });
    const two = ride(one, "d1", at(7, 5));
    expect(get(two, "d1").count).toBe(0);
    // One extra turn a round.
    expect(two.activeStackId).not.toBe("a0");
  });

  it("needs the feat, and a stack destroyed", () => {
    expect(ride(board([]), "d0", at(4, 5)).activeStackId).not.toBe("a0");
    const s = board(["whos-next"]);
    const many = {
      ...s,
      stacks: s.stacks.map((x) => (x.id === "d0" ? { ...x, count: 40 } : x)),
    };
    expect(ride(many, "d0", at(4, 5)).activeStackId).not.toBe("a0");
  });

  it("the computer rides on too", () => {
    let s: BattleState = board(["whos-next"]);
    for (let i = 0; i < 2 && s.activeStackId === "a0"; i++)
      s = applyAction(s, chooseAiAction(s)).state;
    expect(get(s, "d0").count + get(s, "d1").count).toBeLessThanOrEqual(3);
    expect(get(s, "a0").extraTurnRound).toBe(1);
  });
});

describe("Three Cheers: the whole army acts twice in round 3", () => {
  const army: Army = [
    ["squire", 200],
    ["longbowman", 60],
    ["man-at-arms", 60],
  ];
  /** Turns our side takes in round 3 when everyone defends. */
  const turns = (feats: string[]): number => {
    let s = toRound(
      fight("knight-errant", army, { banner: 3, "drill-sergeant": 1 }, feats),
      3,
    );
    let n = 0;
    while (s.round === 3 && s.winner === null) {
      if (get(s, s.activeStackId!).side === "attacker") n++;
      s = applyAction(s, defend(s.activeStackId!)).state;
    }
    return n;
  };
  it("every stack takes its extra turn, and only with the feat", () => {
    expect(turns([])).toBe(3);
    expect(turns(["three-cheers"])).toBe(6);
  });
});

describe("Greenwood: the longbows shoot twice", () => {
  const shots = (feats: string[]) => {
    const s = fight(
      "knight-errant",
      [
        ["longbowman", 40],
        ["squire", 20],
      ],
      { marksmanship: 3, lookout: 1 },
      feats,
      { a0: at(1, 5), a1: at(1, 2) },
    );
    return act(s, { type: "shoot", stackId: "a0", targetId: "d0" });
  };
  it("Two at a Time: two arrows a turn, two shots spent", () => {
    const one = shots([]);
    const two = shots(["two-at-a-time"]);
    expect(blows(one.events, "shot")).toHaveLength(1);
    expect(blows(two.events, "shot")).toHaveLength(2);
    expect(get(two.state, "a0").shotsLeft).toBe(10);
  });
});

describe("Sworn Brothers: two stacks fight as one", () => {
  const board = (feats: string[]) =>
    fight(
      "enchanter",
      [
        ["squire", 60],
        ["dragonslayer", 4],
      ],
      { covenant: 2, greencraft: 2 },
      feats,
      { a0: at(5, 5), a1: at(1, 1), d0: at(6, 5) },
    );
  const swear = (s: BattleState) =>
    act(s, {
      type: "heroAct",
      stackId: "a0",
      act: "swear-in",
      targets: [{ stack: "a0" }, { stack: "a1" }],
    }).state;
  const partner = (s: BattleState) =>
    act(s, strike(s, "a0", "d0")).events.filter(
      (e) => e.type === "damage" && e.sourceId === "a1",
    );

  it("One for All: the Dragonslayers strike what the Squires attack", () => {
    expect(partner(swear(board(["one-for-all"])))).toHaveLength(1);
    expect(partner(swear(board([])))).toHaveLength(0); // needs the feat
    expect(partner(board(["one-for-all"]))).toHaveLength(0); // and the oath
  });
});

describe("And Again!: the Command twice", () => {
  const after = (feats: string[], times: number) => {
    let s = fight(
      "knight-errant",
      [["man-at-arms", 60]],
      { "drill-sergeant": 3, vanguard: 1 },
      feats,
    );
    for (let i = 0; i < times; i++)
      s = act(s, {
        type: "heroAct",
        stackId: "a0",
        act: "single-combat",
        targets: [{ stack: "a0" }, { stack: `d${i}` }],
      }).state;
    return heroActError(s, "attacker", "single-combat");
  };
  it("a second use with the feat, never a third", () => {
    expect(after([], 1)).toBe("the Command is used");
    expect(after(["and-again"], 1)).toBeNull();
    expect(after(["and-again"], 2)).toBe("the Command is used");
  });
});

describe("the plain pieces", () => {
  const army: Army = [
    ["squire", 60],
    ["longbowman", 20],
  ];
  const worn = (id: string, level: number): BattleState => {
    const s0 = game("knight-errant", army, {}, []);
    const h = s0.heroes[0]!;
    h.level = level;
    h.worn[WORN_SLOTS.indexOf(wornDef(id)!.slot)] = id;
    const path = findPath(s0, "hero-0", 4, 1, { ignoreFog: true })!;
    const s = ok(moveHeroAlong(s0, "hero-0", path.steps)).state;
    return createBattle(engineSetupFromGame(battleSetup(s)!)).state;
  };
  it("the Thornmail Vest grows with the hero", () => {
    for (const [level, size] of [
      [1, 15],
      [10, 60],
    ] as const)
      expect(
        get(worn("thornmail-vest", level), "a1").conditions.find(
          (c) => c.kind === "thorned",
        )?.size,
      ).toBe(size);
  });

  it("Lookout strengthens shots for two rounds", () => {
    const s = fight("knight-errant", army, { lookout: 3 }, []);
    const shot = (x: BattleState) =>
      blows(
        act(x, { type: "shoot", stackId: "a1", targetId: "d0" }).events,
        "shot",
      )[0]!.damage;
    expect(shot(s)).toBeGreaterThan(shot({ ...s, round: 3 }));
  });

  it("the Unlettered are faster, and spells hurt them half", () => {
    const s = fight("knight-errant", army, {}, ["vow-of-the-unlettered"]);
    const base = fight("knight-errant", army, {}, []);
    expect(effectiveSpeed(get(s, "a0"))).toBe(
      effectiveSpeed(get(base, "a0")) + 1,
    );
    expect(
      get(s, "a0").conditions.find((c) => c.kind === "warded"),
    ).toMatchObject({ size: 50, clock: null });
  });
});

describe("the computer player", () => {
  const board = (cls: string, army: Army, skills: Skills, feats: string[]) => ({
    ...fight(cls, army, skills, feats, {
      a0: at(1, 5),
      a1: at(1, 2),
      d0: at(12, 5),
    }),
    activeStackId: "a0",
  });
  it("shoots with the stack that shoots twice", () => {
    const s = board(
      "knight-errant",
      [
        ["longbowman", 40],
        ["squire", 20],
      ],
      { marksmanship: 3, lookout: 1 },
      ["two-at-a-time"],
    );
    expect(chooseAiAction(s, { heroActs: false }).type).toBe("shoot");
  });

  it("uses the Command a second time with And Again!, and not a third", () => {
    let s: BattleState = {
      ...fight(
        "knight-errant",
        [["man-at-arms", 120]],
        { "drill-sergeant": 3, vanguard: 1 },
        ["and-again"],
        { a0: at(5, 5), d0: at(6, 5), d1: at(4, 5) },
      ),
      activeStackId: "a0",
    };
    let used = 0;
    for (let i = 0; i < 40 && s.winner === null; i++) {
      const a = chooseAiAction(s);
      if (a.type === "heroAct" && a.act === "single-combat") used++;
      s = applyAction(s, a).state;
    }
    expect(used).toBe(2);
  });
});

describe("mighty feats are earned", () => {
  const mighty = FEAT_LIST.filter((f) => f.needs !== undefined);
  const cls = (id: string) => getFeat(id).classes?.[0] ?? "knight-errant";

  it("each is out of reach one rank short of what it needs", () => {
    expect(mighty).toHaveLength(6);
    for (const f of mighty) {
      const open = (skills: Skills) =>
        eligibleFeats(hero(cls(f.id), skills)).some((x) => x.id === f.id);
      expect(open(f.needs!), f.id).toBe(true);
      for (const [id, rank] of Object.entries(f.needs!))
        expect(open({ ...f.needs, [id]: rank - 1 }), `${f.id} ${id}`).toBe(
          false,
        );
    }
    expect(featNeeds(getFeat("whos-next"))).toBe("Onslaught 3 and Vanguard 1");
  });

  it("an earned one is in every draft, first, and the heaviest", () => {
    const s = game("knight-errant", [["squire", 1]], {}, []);
    const h = s.heroes[0]!;
    h.skills = [
      { id: "onslaught", rank: 3 },
      { id: "vanguard", rank: 1 },
    ];
    for (let seed = 1; seed <= 20; seed++) {
      s.seed = seed;
      const offers = featOffers(s, h);
      expect(offers[0]).toBe("whos-next");
      expect(new Set(offers).size).toBe(3);
      // What the computer player goes by.
      for (const id of offers.slice(1))
        expect(featWeight(h, getFeat(id))).toBeLessThan(
          featWeight(h, getFeat("whos-next")),
        );
    }
  });

  it("only its class sees a feat no other could use", () => {
    const all = { covenant: 2, greencraft: 2, bulwark: 3 };
    const ids = (c: string) => eligibleFeats(hero(c, all)).map((f) => f.id);
    expect(ids("enchanter")).toContain("one-for-all");
    expect(ids("beastcaller")).not.toContain("one-for-all");
    expect(ids("enchanter")).not.toContain("scalding");
    expect(ids("thane")).toContain("scalding");
  });
});
