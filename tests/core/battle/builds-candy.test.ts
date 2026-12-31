/**
 * The mighty moments of the Candy Kingdom's builds (docs/design/BUILDS.md),
 * each on one hand-built battle, the proof that its prerequisites are
 * needed, and the way out it leaves the enemy.
 */
import { describe, expect, it } from "vitest";
import {
  applyAction,
  chooseAiAction,
  getStack,
  previewAttack,
  type ActTarget,
  type BattleAction,
  type BattleEvent,
  type BattleState,
  type Hex,
} from "../../../src/core/battle/index.ts";
import { evaluateFor } from "../../../src/core/battle/ai.ts";
import { eligibleFeats, featWeight } from "../../../src/core/game/index.ts";
import { getFeat } from "../../../src/data/feats.ts";
import {
  act,
  at,
  blows,
  defend,
  fight,
  get,
  hero,
  strike,
  type Army,
  type Skills,
} from "./builds-helpers.ts";

type HeroEdit = NonNullable<Parameters<typeof fight>[6]>;

const hpOf = (s: BattleState, id: string): number => {
  const x = get(s, id);
  return x.count === 0 ? 0 : (x.count - 1) * x.creature.hp + x.topHp;
};
const lost = (a: BattleState, b: BattleState, id: string): number =>
  hpOf(a, id) - hpOf(b, id);
const kinds = (s: BattleState, id: string): string[] =>
  get(s, id).conditions.map((c) => c.kind);
const command = (id: string, targets: readonly ActTarget[]): BattleAction => ({
  type: "heroAct",
  stackId: "a0",
  act: id,
  targets,
});
const crack = (s: BattleState, on: string) =>
  act(s, command("crack", [{ stack: on }]));
const hit = (s: BattleState, id: string, on: string, from: Hex) =>
  act(s, { type: "attack", stackId: id, targetId: on, from });
const book =
  (...pages: string[]): HeroEdit =>
  (h) => {
    h.pages = pages;
    h.power = 6;
    h.mana = 200;
  };
const melee = (events: readonly BattleEvent[]) => blows(events, "melee");
const shares = (events: readonly BattleEvent[], label: string) =>
  melee(events).map(
    (e) =>
      e.breakdown.abilityMultipliers.find((m) => m.label === label)?.percent,
  );
const FAR = { d1: at(13, 1), d2: at(13, 3), d3: at(13, 7), d4: at(13, 9) };
const IDS = ["a0", "a1", "a2", "a3", "a4"];

/** The turn goes on until `id` is asked; everyone before it defends. */
const until = (s: BattleState, id: string): BattleState => {
  let cur = s;
  for (let i = 0; i < 30 && cur.activeStackId !== id; i++)
    cur = applyAction(cur, defend(cur.activeStackId!)).state;
  return cur;
};

describe("Flypaper: everybody on the one that cannot leave", () => {
  const SKILLS: Skills = { "drill-sergeant": 3, vanguard: 1, onslaught: 1 };
  /** Four sweets round one big stack of trolls, and Archers behind. */
  const board = (feats: string[]) =>
    fight(
      "nutcracker",
      [
        ["gingerbread-man", 60],
        ["taffy-wrangler", 25],
        ["sugarplum", 14],
        ["gummy-bear", 6],
        ["peppermint-archer", 40],
      ],
      SKILLS,
      feats,
      {
        ...FAR,
        d0: at(7, 5),
        a0: at(6, 5),
        a1: at(8, 5),
        a2: at(7, 4),
        a3: at(7, 6),
        a4: at(1, 5),
      },
      { d0: 36 },
    );
  const stuck = (feats: string[]) => {
    const s = board(feats);
    return act(s, strike(s, "a1", "d0")).state;
  };

  it("Crack!, twice over: eight blows, each half as hard again", () => {
    const s = stuck(["and-again", "pile-on"]);
    const one = crack(s, "d0");
    const two = crack(one.state, "d0");
    for (const r of [one, two])
      expect(shares(r.events, "Pile On")).toEqual([150, 150, 150, 150]);
    // The trolls had 1800 health.
    expect(get(two.state, "d0").count).toBe(0);
  });

  it("needs a stuck enemy, Pile On and And Again!", () => {
    expect(() => crack(board(["and-again", "pile-on"]), "d0")).toThrow();
    const plain = crack(stuck([]), "d0").state;
    expect(get(plain, "d0").count).toBeGreaterThan(15);
    expect(() => crack(plain, "d0")).toThrow();
    const twice = crack(crack(stuck(["and-again"]), "d0").state, "d0").state;
    expect(get(twice, "d0").count).toBeGreaterThan(0);
  });

  it("the Archers take their time: with Pile On, more than double", () => {
    const shot = (s: BattleState) =>
      previewAttack(
        { ...s, activeStackId: "a4" },
        { type: "shoot", stackId: "a4", targetId: "d0" },
      ).damage;
    const free = shot(board(["pile-on"]));
    expect(shot(stuck(["pile-on"]))).toBeGreaterThan(2.2 * free);
    expect(shot(stuck([]))).toBeGreaterThan(1.45 * free);
  });
});

describe("the way out of the toffee", () => {
  /** Gingerbread Men raid the same trolls every round from out of reach. */
  const raid = (s: BattleState) =>
    hit(until(s, "a0"), "a0", "d0", at(9, 5)).state;
  const board = () =>
    fight(
      "nutcracker",
      [["gingerbread-man", 30]],
      { vanguard: 1 },
      [],
      { ...FAR, a0: at(3, 5), d0: at(10, 5) },
      { d0: 60 },
    );
  const WALK: BattleAction = {
    type: "move",
    stackId: "d0",
    to: at(8, 5),
  };

  it("a turn on Defend pulls it free, and then nothing sticks", () => {
    let s = raid(board());
    expect(kinds(s, "d0")).toEqual(["stuck"]);
    s = until(s, "d0");
    expect(() => applyAction(s, WALK)).toThrow();
    s = applyAction(s, defend("d0")).state;
    expect(kinds(s, "d0")).toEqual(["loose"]);
    // Raided again before its turn, it walks all the same.
    s = until(raid(s), "d0");
    expect(s.round).toBe(2);
    expect(kinds(s, "d0")).toEqual(["loose"]);
    expect(get(applyAction(s, WALK).state, "d0").hex).toEqual(at(8, 5));
  });

  it("the computer pulls free too", () => {
    const s = until(raid(board()), "d0");
    expect(chooseAiAction(s, { heroActs: false })).toEqual(defend("d0"));
  });
});

describe("Straight from the Oven: catch me if you can", () => {
  const SKILLS: Skills = { vanguard: 3, onslaught: 2 };
  const ARMY: Army = [
    ["gingerbread-man", 80],
    ["taffy-wrangler", 25],
    ["rock-candy-dragon", 3],
  ];
  const HOME = { a0: at(3, 5), a1: at(3, 3), a2: at(3, 7) };
  const board = (feats: string[]) =>
    fight(
      "nutcracker",
      ARMY,
      SKILLS,
      feats,
      { ...HOME, d0: at(8, 5), d1: at(8, 3), d2: at(9, 7), d3: at(13, 1) },
      { d0: 90, d1: 90, d2: 40 },
    );
  const RAID = [
    ["a0", "d0", at(7, 5)],
    ["a1", "d1", at(7, 3)],
    ["a2", "d2", at(8, 7)],
  ] as const;
  const raid = (s: BattleState): BattleState =>
    RAID.reduce((x, [id, on, from]) => hit(x, id, on, from).state, s);
  const attackOf = (s: BattleState, id: string) =>
    getStack(s, id).conditions.find((c) => c.kind === "uncaught")?.size ?? 0;

  it("You Can't Catch Me: the whole army raids and is home again", () => {
    const s = raid(board(["you-cant-catch-me"]));
    for (const [id, on] of RAID) {
      expect(get(s, id).hex, id).toEqual(HOME[id]);
      expect(kinds(s, on), on).toContain("stuck");
    }
    // The next raid is harder, for as long as nobody hurts them.
    const again = raid(s);
    expect([attackOf(again, "a0"), attackOf(again, "a1")]).toEqual([8, 8]);
    expect(lost(s, again, "d0")).toBeGreaterThan(
      1.1 * lost(board([]), s, "d0"),
    );
  });

  it("needs the feat: only the Gingerbread Men run home by themselves", () => {
    const s = raid(board([]));
    expect(get(s, "a0").hex).toEqual(HOME.a0);
    expect(get(s, "a1").hex).toEqual(at(7, 3));
    expect(get(s, "a2").hex).toEqual(at(8, 7));
    expect(attackOf(s, "a0")).toBe(0);
  });

  it("caught: one bite and what it gained is gone", () => {
    const s = raid(board(["you-cant-catch-me"]));
    const near = {
      ...s,
      stacks: s.stacks.map((x) =>
        x.id === "d3" ? { ...x, hex: at(2, 5) } : x,
      ),
    };
    const r = act(near, strike(near, "d3", "a0")).state;
    expect(attackOf(r, "a0")).toBe(0);
    expect(attackOf(r, "a1")).toBe(4);
  });

  it("the computer raids and comes home", () => {
    const s = { ...board(["you-cant-catch-me"]), activeStackId: "a1" };
    const a = chooseAiAction(s, { heroActs: false });
    expect(a.type).toBe("attack");
    const r = applyAction(s, a).state;
    expect(get(r, "a1").hex).toEqual(HOME.a1);
    expect(evaluateFor(r, "attacker")).toBeGreaterThan(
      evaluateFor(
        {
          ...r,
          stacks: r.stacks.map((x) =>
            x.id === "a1" ? { ...x, conditions: [] } : x,
          ),
        },
        "attacker",
      ),
    );
  });
});

describe("One Big Bite: one enormous sweet", () => {
  const SKILLS: Skills = { onslaught: 3, "drill-sergeant": 2 };
  /** One Dragon and a handful of others round a horde of trolls. */
  const board = (feats: string[]) =>
    fight(
      "nutcracker",
      [
        ["gingerbread-man", 10],
        ["rock-candy-dragon", 3],
        ["peppermint-archer", 10],
      ],
      SKILLS,
      feats,
      {
        ...FAR,
        d0: at(7, 5),
        a0: at(4, 5),
        a1: at(8, 5),
        a2: at(1, 1),
      },
      { d0: 34 },
    );
  const stuck = (feats: string[]) =>
    hit(board(feats), "a0", "d0", at(6, 5)).state;

  it("the Dragon bites five times, and a horde of trolls is crumbs", () => {
    const s = stuck(["one-big-bite"]);
    const r = crack(s, "d0");
    expect(melee(r.events).map((e) => e.sourceId)).toEqual(
      Array(melee(r.events).length).fill("a1"),
    );
    expect(melee(r.events)).toHaveLength(5);
    expect(get(r.state, "d0").count).toBe(0);
  });

  it("needs the feat, and the toffee first", () => {
    expect(melee(crack(stuck([]), "d0").events)).toHaveLength(1);
    expect(() => crack(board(["one-big-bite"]), "d0")).toThrow();
  });

  it("needs the skill: Drill Sergeant counts for one of the bites", () => {
    const s = fight(
      "nutcracker",
      [["rock-candy-dragon", 4]],
      { onslaught: 3 },
      ["one-big-bite"],
      { ...FAR, a0: at(6, 5), d0: at(7, 5) },
      { d0: 90 },
    );
    const held = act(s, strike(s, "a0", "d0")).state;
    expect(melee(crack(held, "d0").events)).toHaveLength(4);
  });

  it("the computer lets the Dragon bite", () => {
    const s = { ...stuck(["one-big-bite"]), activeStackId: "a1" };
    const a = chooseAiAction(s);
    expect(a).toMatchObject({ type: "heroAct", act: "crack" });
  });
});

describe("Bedtime: hush, now", () => {
  const SKILLS: Skills = { horology: 3, ambush: 1 };
  const board = (feats: string[], counts: Record<string, number> = {}) =>
    fight(
      "confectioner",
      [
        ["gingerbread-man", 60],
        ["taffy-wrangler", 25],
        ["sugarplum", 14],
        ["gummy-bear", 6],
        ["rock-candy-dragon", 2],
      ],
      SKILLS,
      feats,
      {
        a0: at(6, 1),
        a1: at(6, 3),
        a2: at(6, 5),
        a3: at(6, 7),
        a4: at(6, 9),
        d0: at(7, 1),
        d1: at(7, 3),
        d2: at(7, 5),
        d3: at(7, 7),
        d4: at(7, 9),
      },
      { d0: 30, d1: 30, d2: 30, d3: 30, d4: 30, ...counts },
      book("nap-time", "brain-freeze"),
    );
  const nap = (s: BattleState) => act(s, command("nap-time", [])).state;
  /** Every one of ours strikes what it stands next to. */
  const carve = (s: BattleState) => {
    const events: BattleEvent[] = [];
    let cur = s;
    IDS.forEach((id, i) => {
      const r = act(cur, strike(cur, id, `d${i}`));
      events.push(...r.events);
      cur = r.state;
    });
    return { state: cur, events };
  };

  it("While You Were Sleeping: all asleep, and every blow is double", () => {
    const s = nap(board(["while-you-were-sleeping"]));
    const r = carve(s);
    expect(shares(r.events, "While You Were Sleeping")).toEqual(
      Array(5).fill(200),
    );
    expect(blows(r.events, "retaliation")).toEqual([]);
    // Nothing wakes them: a second blow is as hard.
    const one = act(s, strike(s, "a3", "d3")).state;
    const two = hit(one, "a2", "d3", at(7, 6));
    expect(shares(two.events, "While You Were Sleeping")).toEqual([200]);
  });

  it("needs the feat, and the sleep", () => {
    expect(
      shares(carve(nap(board([]))).events, "While You Were Sleeping"),
    ).toEqual(Array(5).fill(undefined));
    expect(
      shares(
        carve(board(["while-you-were-sleeping"])).events,
        "While You Were Sleeping",
      )[0],
    ).toBeUndefined();
  });

  it("nobody sleeps through a battle: awake, they are not put down again", () => {
    let s = nap(board([]));
    for (let i = 0; i < 40 && s.round < 2; i++)
      s = applyAction(s, defend(s.activeStackId!)).state;
    expect(kinds(s, "d2")).not.toContain("napping");
    const r = act(s, strike(s, "a2", "d2"));
    expect(kinds(r.state, "d2")).not.toContain("asleep");
    expect(blows(r.events, "retaliation")).toHaveLength(1);
  });

  it("Nighty-Night: what a Sugarplum hits nods off, till it is hurt", () => {
    const s = board(["while-you-were-sleeping"], { d2: 60 });
    const r = act(s, strike(s, "a2", "d2"));
    expect(blows(r.events, "retaliation")).toEqual([]);
    expect(kinds(r.state, "d2")).toContain("asleep");
    // The next blow lands on a sleeper, and wakes it.
    const next = hit(r.state, "a1", "d2", at(7, 4));
    expect(shares(next.events, "While You Were Sleeping")).toEqual([200]);
    expect(kinds(next.state, "d2")).not.toContain("asleep");
  });

  it("Nighty-Night: one lullaby a battle, and only a sleeper uses it up", () => {
    const s = board([], { d2: 60, d3: 60 });
    const one = act(s, strike(s, "a2", "d2")).state;
    const again = hit(one, "a2", "d3", at(7, 6));
    expect(kinds(again.state, "d3")).not.toContain("asleep");
    expect(blows(again.events, "retaliation")).toHaveLength(1);
    // Wary after a nap: d2 will not sleep, so d3 still can.
    let w = nap(s);
    for (let i = 0; i < 40 && w.round < 2; i++)
      w = applyAction(w, defend(w.activeStackId!)).state;
    w = act(w, strike(w, "a2", "d2")).state;
    expect(kinds(w, "d2")).not.toContain("asleep");
    expect(w.sides.attacker.rulesUsed ?? []).not.toContain("nighty-night:a2");
  });

  it("the computer values sleep more with the feat, and casts it", () => {
    const worth = (feats: string[]) => {
      const s = board(feats);
      return evaluateFor(nap(s), "attacker") - evaluateFor(s, "attacker");
    };
    expect(worth(["while-you-were-sleeping"])).toBeGreaterThan(worth([]));
    const s = { ...board(["while-you-were-sleeping"]), activeStackId: "a0" };
    expect(chooseAiAction(s)).toMatchObject({
      type: "heroAct",
      act: "nap-time",
    });
  });
});

describe("who can learn it", () => {
  it("the Kingdom's own, One Big Bite only with Crack!", () => {
    const all: Skills = {
      vanguard: 3,
      onslaught: 3,
      "drill-sergeant": 2,
      horology: 3,
      ambush: 1,
    };
    const OWN = [
      "you-cant-catch-me",
      "one-big-bite",
      "while-you-were-sleeping",
    ];
    const ids = (c: string) =>
      eligibleFeats(hero(c, all)).flatMap((f) =>
        OWN.includes(f.id) ? [f.id] : [],
      );
    expect(ids("nutcracker")).toEqual(OWN);
    expect(ids("confectioner")).toEqual([OWN[0], OWN[2]]);
    expect(ids("chieftain")).toEqual([]);
    for (const id of OWN) {
      const h = hero("nutcracker", getFeat(id).needs!);
      const best = Math.max(...eligibleFeats(h).map((f) => featWeight(h, f)));
      expect(featWeight(h, getFeat(id)), id).toBe(best);
    }
  });
});
