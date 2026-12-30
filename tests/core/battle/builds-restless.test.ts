/**
 * The mighty moments of the Restless' builds (docs/design/BUILDS.md), each on
 * one hand-built battle, and the proof that its prerequisites are needed.
 */
import { describe, expect, it } from "vitest";
import {
  applyAction,
  chooseAiAction,
  isAlive,
  type BattleAction,
  type BattleEvent,
  type BattleState,
  type Hex,
} from "../../../src/core/battle/index.ts";
import { evaluateFor, placedEstimates } from "../../../src/core/battle/ai.ts";
import {
  applyBattleResult,
  battleSetup,
  eligibleFeats,
  featWeight,
  findPath,
  moveHeroAlong,
} from "../../../src/core/game/index.ts";
import { WORN_SLOTS, wornDef } from "../../../src/data/artifacts.ts";
import { getCreature } from "../../../src/data/creatures.ts";
import { getFeat } from "../../../src/data/feats.ts";
import { ok } from "../game/helpers.ts";
import {
  act,
  at,
  blows,
  defend,
  fight,
  game,
  get,
  hero,
  strike,
  toRound,
  type Skills,
} from "./builds-helpers.ts";

type HeroEdit = Parameters<typeof fight>[6];

const hpOf = (s: BattleState, id: string): number => {
  const x = get(s, id);
  return isAlive(x) ? (x.count - 1) * x.creature.hp + x.topHp : 0;
};
const by = (events: readonly BattleEvent[], rule: string) =>
  events.filter(
    (e): e is Extract<BattleEvent, { type: "damage" }> =>
      e.type === "damage" && e.rule === rule,
  );
const lost = (a: BattleState, b: BattleState, id: string): number =>
  hpOf(a, id) - hpOf(b, id);
/** Every event until round `n`, everyone defending. */
function watch(s: BattleState, n: number) {
  const events: BattleEvent[] = [];
  let state = s;
  for (let i = 0; i < 60 && state.round < n && state.winner === null; i++) {
    const r = applyAction(state, defend(state.activeStackId!));
    events.push(...r.events);
    state = r.state;
  }
  return { state, events };
}
const wear =
  (id: string): HeroEdit =>
  (h) => {
    h.worn[WORN_SLOTS.indexOf(wornDef(id)!.slot)] = id;
  };
const book =
  (...pages: string[]): HeroEdit =>
  (h) => {
    h.pages = pages;
    h.power = 6;
    h.mana = 200;
  };
const cast = (
  page: string,
  targets: Extract<BattleAction, { type: "heroAct" }>["targets"],
): BattleAction => ({ type: "heroAct", stackId: "a0", act: page, targets });

describe("They Keep Getting Up: killed already, and not amused", () => {
  const SKILLS: Skills = { "drill-sergeant": 2, riposte: 2 };
  const far = { d2: at(13, 1), d3: at(13, 5), d4: at(13, 9), a1: at(0, 0) };
  /** 60 Skeletons between two troll stacks, struck down by the first. */
  const fallen = (feats: string[], skills = SKILLS, place = {}) => {
    const s = fight(
      "revenant",
      [
        ["skeleton", 60],
        ["ghoul", 20],
      ],
      skills,
      feats,
      { ...far, a0: at(5, 5), d0: at(6, 5), d1: at(4, 5), ...place },
      { d0: 150, d1: 150 },
    );
    const r = act(s, strike(s, "d0", "a0"));
    expect(get(r.state, "a0").count).toBe(0);
    return r.state;
  };

  it("As I Was Saying: what gets up strikes all round it, at full strength", () => {
    const s = fallen(["as-i-was-saying"]);
    const { state, events } = watch(s, 2);
    const hits = by(events, "as-i-was-saying");
    expect(hits.map((e) => e.targetId)).toEqual(["d0", "d1"]);
    expect(get(state, "a0").count).toBe(20); // a third of them stand
    // But all sixty struck: three times what the twenty would do.
    const twenty = act(state, strike(state, "a0", "d0"));
    const plain = blows(twenty.events, "melee")[0]!.damage;
    expect(hits[0]!.damage).toBeGreaterThan(2.9 * plain);
    // Nobody strikes back.
    expect(events.filter((e) => e.type === "retaliation")).toEqual([]);
  });

  it("needs the feat, and an enemy that stayed", () => {
    expect(by(watch(fallen([]), 2).events, "as-i-was-saying")).toEqual([]);
    const s = fallen(["as-i-was-saying"]);
    const gone = {
      ...s,
      stacks: s.stacks.map((x) =>
        x.id === "d0" ? { ...x, hex: at(8, 5) } : x,
      ),
    };
    expect(
      by(watch(gone, 2).events, "as-i-was-saying").map((e) => e.targetId),
    ).toEqual(["d1"]);
  });

  it("Long Shadow: it reaches 2 hexes", () => {
    const reach = (skills: Skills) =>
      by(
        watch(fallen(["as-i-was-saying"], skills, { d1: at(3, 5) }), 2).events,
        "as-i-was-saying",
      ).length;
    expect(reach(SKILLS)).toBe(1);
    expect(reach({ ...SKILLS, "long-shadow": 3 })).toBe(2);
  });

  it("And Again! and One More Time: the same stack gets up three times", () => {
    const rises = (feats: string[]) => {
      let s = fight(
        "revenant",
        [
          ["skeleton", 60],
          ["ghoul", 20],
        ],
        { "drill-sergeant": 3, vanguard: 1 },
        feats,
        { ...far, a0: at(5, 5), d0: at(6, 5), d1: at(13, 3) },
        { d0: 150 },
      );
      let n = 0;
      for (let round = 1; round <= 4; round++) {
        if (get(s, "a0").count === 0) break;
        const again: BattleAction = {
          type: "heroAct",
          stackId: "a1",
          act: "one-more-time",
          targets: [{ stack: "a0" }],
        };
        if (!get(s, "a0").getsUp && !s.sides.attacker.commandUsed)
          s = act(s, again).state;
        s = act(s, strike(s, "d0", "a0")).state;
        const r = watch(s, round + 1);
        n += r.events.filter((e) => e.type === "getUp").length;
        s = r.state;
      }
      return n;
    };
    expect(rises(["and-again"])).toBe(3);
    expect(rises([])).toBe(2);
  });

  it("the computer stands clear of a stack about to get up", () => {
    // Trolls beside the bones, with the whole field to go to.
    const board = (feats: string[]) => ({
      ...fallen(feats),
      activeStackId: "d1",
    });
    const cost = (feats: string[], hex: Hex): number => {
      const s = board(feats);
      const there = {
        ...s,
        stacks: s.stacks.map((x) => (x.id === "d1" ? { ...x, hex } : x)),
      };
      return evaluateFor(there, "defender");
    };
    const pull = (feats: string[]) =>
      cost(feats, at(3, 5)) - cost(feats, at(4, 5));
    expect(pull(["as-i-was-saying"])).toBeGreaterThan(pull([]));
    // The fast estimate says the same as the slow one.
    const hexes = [at(4, 5), at(3, 5), at(5, 4)];
    const s = board(["as-i-was-saying"]);
    placedEstimates(s, hexes).forEach((v, i) =>
      expect(v).toBeCloseTo(cost(["as-i-was-saying"], hexes[i]!), 3),
    );
  });
});

describe("Dinner at the Count's: the Vampires dine", () => {
  const SKILLS: Skills = { onslaught: 3, riposte: 2 };
  const ALL = ["seconds-please", "bloodletting", "thicker-than-water"];
  const place = { a0: at(5, 5), d0: at(6, 5), a1: at(0, 0) };
  /** 20 Vampires, 8 left, next to a big stack of trolls. */
  const table = (feats: string[]) => ({
    ...fight(
      "revenant",
      [
        ["vampire", 20],
        ["skeleton", 20],
      ],
      SKILLS,
      feats,
      place,
      { a0: 8, d0: 15 },
    ),
    activeStackId: "a0",
  });
  const dine = (feats: string[]) => {
    const s = table(feats);
    const r = act(s, strike(s, "a0", "d0"));
    return {
      bites: blows(r.events, "melee").length,
      left: get(r.state, "a0").count,
      attack:
        get(r.state, "a0").conditions.find((c) => c.kind === "fired-up")
          ?.size ?? 0,
      ate: lost(s, r.state, "d0"),
    };
  };

  it("two bites, the fallen back at the table, and more Attack with each", () => {
    const full = dine(ALL);
    const plain = dine([]);
    expect(plain).toMatchObject({ bites: 1, attack: 0 });
    expect(full.bites).toBe(2);
    expect(full.attack).toBe(6);
    expect(full.left).toBeGreaterThan(plain.left + 3);
    expect(full.ate).toBeGreaterThan(2 * plain.ate);
  });

  it("each feat brings its own part", () => {
    expect(dine(["bloodletting"])).toMatchObject({ bites: 1, attack: 0 });
    expect(dine(["bloodletting"]).left).toBeGreaterThan(dine([]).left);
    expect(dine(["thicker-than-water"])).toMatchObject({ bites: 1, attack: 3 });
    expect(dine(["seconds-please"])).toMatchObject({ bites: 2, attack: 0 });
  });

  it("Life Drain drinks when it strikes back too", () => {
    const s = table([]);
    const r = act(s, strike(s, "d0", "a0"));
    const back = blows(r.events, "retaliation")[0]!;
    const heal = r.events.find((e) => e.type === "heal");
    expect(back.damage).toBeGreaterThan(1);
    expect(heal).toMatchObject({ stackId: "a0" });
  });

  it("the Bloodstone Ring seats another at the table: the Late King", () => {
    const bites = (feats: string[], edit?: HeroEdit) => {
      const s = fight(
        "revenant",
        [["late-king", 6]],
        SKILLS,
        feats,
        place,
        { d0: 60 },
        edit,
      );
      return blows(act(s, strike(s, "a0", "d0")).events, "melee").length;
    };
    const ring = wear("bloodstone-ring");
    expect(bites(["seconds-please"], ring)).toBe(2);
    expect(bites(["seconds-please"])).toBe(1); // needs something to drink with
    expect(bites([], ring)).toBe(1); // and the feat
  });

  it("the computer counts the second bite, and goes to dine", () => {
    const worth = (feats: string[]) => {
      const s = table(feats);
      return evaluateFor(s, "attacker");
    };
    expect(worth(["seconds-please"])).toBeGreaterThan(worth([]));
    expect(chooseAiAction(table(ALL), { heroActs: false }).type).toBe("attack");
  });
});

describe("The Second Shift: a second army stands where the first fell", () => {
  const SKILLS: Skills = { quietus: 3, "deep-wells": 2 };
  /** Three stacks have fallen on both sides of a lone stack of Banshees. */
  const wake = (feats: string[], pages: string[]) => {
    const s = fight(
      "mortician",
      [
        ["banshee", 30],
        ["skeleton", 40],
        ["ghoul", 20],
        ["gravecaller", 6],
      ],
      SKILLS,
      feats,
      {
        a0: at(1, 5),
        a1: at(5, 3),
        a2: at(5, 5),
        a3: at(5, 7),
        d0: at(6, 3),
        d1: at(6, 5),
        d2: at(6, 7),
        d3: at(13, 1),
        d4: at(13, 9),
      },
      { d0: 200, d1: 200, d2: 200 },
      book(...pages),
    );
    let state = s;
    for (const i of [1, 2, 3])
      state = {
        ...act(state, strike(state, `d${i - 1}`, `a${i}`)).state,
        round: s.round,
      };
    expect([1, 2, 3].map((i) => get(state, `a${i}`).count)).toEqual([0, 0, 0]);
    return { ...state, activeStackId: "a0" };
  };
  const raised = (s: BattleState) =>
    s.stacks.filter((x) => x.summoned && x.owner === "attacker" && isAlive(x));

  it("Everybody Up: every stack that fell stands again as Shades", () => {
    const s = wake([], ["everybody-up"]);
    const up = act(s, cast("everybody-up", [])).state;
    expect(raised(up).map((x) => x.creature.id)).toEqual([
      "shade",
      "shade",
      "shade",
    ]);
    // They fight this very round.
    expect(raised(up).every((x) => up.queue.includes(x.id))).toBe(true);
  });

  it("Vow of the Grave: Up Again is never used up, and Gleaner pays for it", () => {
    const shift = (feats: string[]) => {
      let s: BattleState = wake(feats, ["up-again"]);
      const mana = s.sides.attacker.magic!.mana;
      let n = 0;
      for (const i of [1, 2, 3]) {
        const page = cast("up-again", [{ hex: get(s, `a${i}`).hex }]);
        try {
          s = {
            ...act(s, page).state,
            round: s.round,
            activeStackId: "a0",
          };
        } catch {
          break;
        }
        // The next round's cast.
        s = {
          ...s,
          sides: {
            ...s.sides,
            attacker: { ...s.sides.attacker, castRound: 0 },
          },
        };
        n++;
      }
      return { n, paid: mana - s.sides.attacker.magic!.mana };
    };
    expect(shift([]).n).toBe(1);
    const vow = shift(["vow-of-the-grave"]);
    expect(vow.n).toBe(3);
    const both = shift(["vow-of-the-grave", "gleaner"]);
    expect(both.n).toBe(3);
    expect(both.paid).toBe(vow.paid - 6);
  });

  it("Room for One More: the dead of both sides join after the battle", () => {
    const after = (feats: string[]) => {
      const s0 = game("mortician", [["banshee", 30]], SKILLS, feats);
      const path = findPath(s0, "hero-0", 4, 1, { ignoreFog: true })!;
      const s = ok(moveHeroAlong(s0, "hero-0", path.steps)).state;
      const setup = battleSetup(s)!;
      const r = ok(
        applyBattleResult(s, {
          winner: "attacker",
          attacker: [30],
          defender: setup.defender.stacks.map(() => 0),
        }),
      );
      const n = r.state.heroes[0]!.army.find((a) => a?.creature === "skeleton");
      return n?.count ?? 0;
    };
    const dead = 40 * getCreature("troll").hp;
    expect(after(["room-for-one-more"])).toBe(
      Math.floor((dead * 0.15) / getCreature("skeleton").hp),
    );
    expect(after([])).toBe(0);
  });
});

describe("Unpaid Bills: it falls due on Thursday", () => {
  const SKILLS: Skills = { quietus: 2, horology: 2 };
  // Three stacks of trolls shoulder to shoulder, one apart.
  const place = {
    a0: at(1, 5),
    a1: at(1, 8),
    d0: at(9, 5),
    d1: at(9, 4),
    d2: at(9, 6),
    d3: at(13, 1),
    d4: at(13, 9),
  };
  const street = (feats: string[], ...pages: string[]) =>
    fight(
      "mortician",
      [
        ["skeleton", 200],
        ["gravecaller", 20],
      ],
      SKILLS,
      feats,
      place,
      { d0: 60, d1: 60, d2: 60 },
      book(...pages),
    );
  // Trolls heal their top creature each turn: count the debt itself.
  const paid = (events: readonly BattleEvent[]): Record<string, number> =>
    Object.fromEntries(
      events.flatMap((e) =>
        e.type === "harm" && e.harm > 0 ? [[e.targetId, e.harm]] : [],
      ),
    );
  const thursday = (feats: string[]) => {
    const s = act(
      street(feats, "deadline"),
      cast("deadline", [{ stack: "d0" }]),
    ).state;
    return paid(watch(s, 3).events);
  };

  it("Joint and Several: one bill, and the whole street pays it", () => {
    const x = thursday([])["d0"]!;
    expect(thursday([])).toEqual({ d0: x });
    expect(thursday(["joint-and-several"])).toEqual({ d0: x, d1: x, d2: x });
    // Compound Interest: half as much again at each of its two turns.
    const y = thursday(["joint-and-several", "compound-interest"]);
    expect(y["d1"]).toBeGreaterThanOrEqual(2.25 * x);
    expect(y).toEqual({ d0: y["d0"], d1: y["d0"], d2: y["d0"] });
  });

  it("an Appointment is a bill too", () => {
    const due = (feats: string[]) =>
      paid(
        watch(
          act(
            street(feats, "appointment"),
            cast("appointment", [{ stack: "d0" }]),
          ).state,
          2,
        ).events,
      );
    expect(Object.keys(due([]))).toEqual(["d0"]);
    expect(Object.keys(due(["joint-and-several"]))).toHaveLength(3);
  });

  it("Co-signer: On Credit heals you, and the enemy pays", () => {
    const credit = (feats: string[]) => {
      const s = act(
        street(feats, "on-credit"),
        cast("on-credit", [{ stack: "a0" }]),
      ).state;
      return Object.keys(paid(watch(s, 4).events));
    };
    expect(credit([])).toEqual(["a0"]);
    expect(credit(["co-signer"])).toHaveLength(1);
    expect(credit(["co-signer"])[0]).toMatch(/^d/);
    expect(credit(["co-signer", "joint-and-several"]).length).toBeGreaterThan(
      1,
    );
  });

  it("Final Demand: the Gravecallers write bills with every blow", () => {
    const s = fight(
      "mortician",
      [["gravecaller", 90]],
      SKILLS,
      [],
      { ...place, a0: at(8, 5) },
      { d0: 60, d1: 60, d2: 60 },
    );
    const hit = act(s, strike(s, "a0", "d0"));
    const dealt = blows(hit.events, "melee")[0]!.damage;
    const debt = (x: BattleState) =>
      get(x, "d0").conditions.find((c) => c.kind === "reckoning");
    expect(debt(hit.state)).toMatchObject({
      size: Math.floor(dealt / 2),
      clock: 2,
    });
    // Another blow adds to the bill and does not put off the day.
    const next = { ...toRound(hit.state, 2), activeStackId: "a0" };
    const more = act(next, strike(next, "a0", "d0")).state;
    expect(debt(more)!.size).toBeGreaterThan(debt(next)!.size);
    expect(debt(more)!.clock).toBe(debt(next)!.clock);
    expect(debt(toRound(more, 3))).toBeUndefined();
  });

  it("the computer sends the bill where the whole street pays", () => {
    const s = { ...street(["joint-and-several"], "deadline") };
    // The biggest stack stands alone; the middle of the row pays most.
    const board: BattleState = {
      ...s,
      activeStackId: "a0",
      stacks: s.stacks.map((x) => (x.id === "d3" ? { ...x, count: 62 } : x)),
    };
    const a = chooseAiAction(board);
    expect(a).toMatchObject({
      type: "heroAct",
      act: "deadline",
      targets: [{ stack: "d0" }],
    });
  });
});

describe("The Choir: every note is heard twice", () => {
  it("Two at a Time: two shots, and each one wails", () => {
    const sing = (feats: string[]) => {
      const s = fight(
        "revenant",
        [["banshee", 40]],
        { marksmanship: 3, lookout: 1 },
        feats,
        { a0: at(1, 5), d0: at(9, 5), d1: at(9, 4), d2: at(9, 6) },
        { d0: 60, d1: 60, d2: 60 },
      );
      return blows(
        act(s, { type: "shoot", stackId: "a0", targetId: "d0" }).events,
        "shot",
      ).length;
    };
    expect(sing([])).toBe(3);
    expect(sing(["two-at-a-time"])).toBe(6);
  });
});

describe("who can learn it", () => {
  it("only the Restless see the feats that only they can use", () => {
    const all: Skills = {
      "drill-sergeant": 2,
      riposte: 2,
      onslaught: 3,
      quietus: 3,
      "deep-wells": 2,
      horology: 2,
    };
    const ids = (c: string) =>
      eligibleFeats(hero(c, all)).flatMap((f) =>
        f.needs === undefined ? [] : [f.id],
      );
    expect(ids("revenant")).toEqual([
      "as-i-was-saying",
      "seconds-please",
      "joint-and-several",
      "room-for-one-more",
    ]);
    // The computer player takes the heaviest offer: an earned one.
    const h = hero("revenant", { "drill-sergeant": 2, riposte: 2 });
    const best = Math.max(...eligibleFeats(h).map((f) => featWeight(h, f)));
    expect(featWeight(h, getFeat("as-i-was-saying"))).toBe(best);
    // Debts are for anyone; a Confectioner starts with an Appointment.
    expect(ids("confectioner")).toEqual(["joint-and-several"]);
  });
});
