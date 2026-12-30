/**
 * The mighty moments of the Goblin Horde's builds (docs/design/BUILDS.md),
 * each on one hand-built battle, and the proof that its prerequisites are
 * needed.
 */
import { describe, expect, it } from "vitest";
import {
  applyAction,
  chooseAiAction,
  hexDistance,
  type ActTarget,
  type AiMode,
  type BattleAction,
  type BattleEvent,
  type BattleState,
  type Hex,
} from "../../../src/core/battle/index.ts";
import { evaluateFor } from "../../../src/core/battle/ai.ts";
import { SPECIALS } from "../../../src/data/factionTowns.ts";
import { getFeat } from "../../../src/data/feats.ts";
import { eligibleFeats, featWeight } from "../../../src/core/game/index.ts";
import {
  act,
  at,
  blows,
  defend,
  fight,
  get,
  hero,
  strike,
  toRound,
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
const by = (events: readonly BattleEvent[], rule: string) =>
  events.filter((e) => e.rule === rule);
const command = (id: string, targets: readonly ActTarget[]): BattleAction => ({
  type: "heroAct",
  stackId: "a0",
  act: id,
  targets,
});
const book =
  (...pages: string[]): HeroEdit =>
  (h) => {
    h.pages = pages;
    h.power = 6;
    h.mana = 200;
  };
/** The board with a stack changed. */
const alter = (
  s: BattleState,
  id: string,
  x: Partial<ReturnType<typeof get>>,
): BattleState => ({
  ...s,
  stacks: s.stacks.map((y) => (y.id === id ? { ...y, ...x } : y)),
});
const FAR = { d1: at(13, 1), d2: at(13, 3), d3: at(13, 7), d4: at(13, 9) };

describe("All Pile On: everybody on the big one", () => {
  const SKILLS: Skills = { onslaught: 3, vanguard: 1 };
  const board = (feats: string[]) =>
    fight(
      "warlord",
      [
        ["goblin", 60],
        ["wolf-rider", 25],
        ["ogre", 9],
      ],
      SKILLS,
      feats,
      { ...FAR, a0: at(1, 5), a1: at(2, 4), a2: at(2, 6), d0: at(10, 5) },
      { d0: 18, d3: 3 },
    );
  /** Heave-Ho throws all three 4 hexes on. */
  const heave = (s: BattleState) =>
    act(
      s,
      command("heave-ho", [
        { stack: "a0" },
        { hex: at(5, 5) },
        { stack: "a1" },
        { hex: at(6, 4) },
        { stack: "a2" },
        { hex: at(6, 6) },
      ]),
    ).state;
  const hit = (s: BattleState, id: string, on: string, from: Hex) =>
    act(s, { type: "attack", stackId: id, targetId: on, from });

  it("the mob downs the big one, and the Ogres jump on the next", () => {
    let s = heave(board(["whos-next"]));
    s = hit(s, "a1", "d0", at(10, 4)).state;
    const mob = hit(s, "a0", "d0", at(9, 5));
    // Dirty Fighting: a friend is there already.
    expect(blows(mob.events, "retaliation")).toEqual([]);
    const last = hit(mob.state, "a2", "d0", at(10, 6));
    expect(get(last.state, "d0").count).toBe(0);
    expect(last.state.activeStackId).toBe("a2");
    const next = hit(last.state, "a2", "d3", at(12, 7));
    expect(get(next.state, "d3").count).toBe(0);
  });

  it("needs Heave-Ho to get there, the mob to win, and the feat to go on", () => {
    const s = board(["whos-next"]);
    expect(() => hit(s, "a2", "d0", at(10, 6))).toThrow();
    // The Ogres alone, with nobody ganging up.
    const alone = hit(heave(s), "a2", "d0", at(10, 6)).state;
    expect(get(alone, "d0").count).toBeGreaterThan(8);
    let plain = heave(board([]));
    plain = hit(plain, "a1", "d0", at(10, 4)).state;
    plain = hit(plain, "a0", "d0", at(9, 5)).state;
    plain = hit(plain, "a2", "d0", at(10, 6)).state;
    expect(get(plain, "d0").count).toBe(0);
    expect(plain.activeStackId).not.toBe("a2");
  });
});

describe("Big Luck: one lucky blow after another", () => {
  const SKILLS: Skills = { "lucky-streak": 3, onslaught: 1 };
  const IDS = ["a0", "a1", "a2", "a3", "a4"];
  const ARMY: Army = [
    ["goblin", 300],
    ["wolf-rider", 150],
    ["ogre", 40],
    ["goblin", 250],
    ["wolf-rider", 120],
  ];
  const board = (feats: string[], skills = SKILLS) =>
    fight(
      "warlord",
      ARMY,
      skills,
      feats,
      {
        a0: at(5, 1),
        a1: at(5, 3),
        a2: at(5, 5),
        a3: at(5, 7),
        a4: at(5, 9),
        d0: at(6, 1),
        d1: at(6, 3),
        d2: at(6, 5),
        d3: at(6, 7),
        d4: at(6, 9),
      },
      { d0: 90, d1: 90, d2: 90, d3: 90, d4: 90 },
    );
  /** What Lucky does to each of our blows in two rounds of attacks. */
  const streak = (s: BattleState): number[] => {
    const out: number[] = [];
    while (s.round < 3) {
      const id = s.activeStackId!;
      const i = IDS.indexOf(id);
      const r = applyAction(s, i < 0 ? defend(id) : strike(s, id, `d${i}`));
      for (const e of blows(r.events, "melee"))
        out.push(
          e.breakdown.abilityMultipliers.find((m) => m.source === "lucky")
            ?.percent ?? 100,
        );
      s = r.state;
    }
    return out;
  };

  it("Pass It On: every blow of the battle is a lucky one", () => {
    expect(streak(board(["pass-it-on"]))).toEqual(Array(10).fill(150));
    // Double or Nothing doubles every one of them.
    expect(streak(board(["pass-it-on", "double-or-nothing"]))).toEqual(
      Array(10).fill(200),
    );
  });

  it("needs the feat: three lucky blows, and no more", () => {
    expect(streak(board([])).filter((p) => p > 100)).toHaveLength(3);
  });

  it("goes to the next to act without luck, never back to the same stack", () => {
    const s = board(["pass-it-on"]);
    const lucky = (x: BattleState) =>
      IDS.filter((id) => kinds(x, id).includes("lucky"));
    const waiting = IDS.filter((id) => !lucky(s).includes(id));
    // The fastest first: that is who is next.
    const next = [...waiting].sort(
      (a, b) => get(s, b).creature.speed - get(s, a).creature.speed,
    )[0]!;
    const r = act(s, strike(s, "a2", "d2")).state;
    expect(kinds(r, "a2")).not.toContain("lucky");
    expect(lucky(r)).toContain(next);
    expect(lucky(r)).toHaveLength(3);
  });

  it("Double or Nothing: the luck is gone, the jinx stays", () => {
    const s = board(["pass-it-on", "double-or-nothing"]);
    const r = act(s, strike(s, "a2", "d2")).state;
    expect(kinds(r, "a2")).toContain("jinxed");
  });

  it("Lucky Streak: the strongest are Lucky again in round 3", () => {
    const used = (skills: Skills) => {
      const s = board([], skills);
      const none = {
        ...s,
        stacks: s.stacks.map((x) => ({ ...x, conditions: [] })),
      };
      const count = (x: BattleState) =>
        IDS.filter((id) => kinds(x, id).includes("lucky")).length;
      return [2, 3].map((n) => count(toRound(none, n)));
    };
    expect(used({ "lucky-streak": 1 })).toEqual([0, 1]);
    expect(used({ "lucky-streak": 3 })).toEqual([0, 3]);
    expect(used({ onslaught: 1 })).toEqual([0, 0]);
  });

  it("the Launch Ramp: blown up, lucky, and it goes round", () => {
    const s = fight(
      "warlord",
      ARMY,
      { onslaught: 1, stormcalling: 1 },
      ["pass-it-on"],
      { a0: at(5, 5), d0: at(9, 5) },
      { d0: 200 },
      book("boom-barrel"),
      [SPECIALS.launchRamp],
    );
    const up = act(s, command("boom-barrel", [{ hex: at(5, 5) }])).state;
    expect(get(up, "a0").hex).toEqual(at(8, 5));
    expect(kinds(up, "a0")).toContain("lucky");
    const r = act(up, strike(up, "a0", "d0")).state;
    expect(kinds(r, "a0")).not.toContain("lucky");
    expect(IDS.filter((id) => kinds(r, id).includes("lucky"))).toHaveLength(1);
  });
});

describe("the computer and its luck", () => {
  /** What a Lucky stack is worth more to the computer than a plain one. */
  const worth = (feats: string[]) => {
    const s = fight(
      "warlord",
      [["ogre", 20]],
      { "lucky-streak": 3, onslaught: 1 },
      feats,
      { a0: at(1, 5) },
    );
    const none = alter(s, "a0", { conditions: [] });
    return evaluateFor(s, "attacker") - evaluateFor(none, "attacker");
  };
  it("counts for more when it is passed on, or doubled", () => {
    const plain = worth([]);
    expect(plain).toBeGreaterThan(0);
    expect(worth(["pass-it-on"])).toBeGreaterThan(1.5 * plain);
    expect(worth(["double-or-nothing"])).toBeGreaterThan(1.5 * plain);
  });

  it("the Lucky small ones strike first and hand it to the big ones", () => {
    const s0 = fight(
      "warlord",
      [
        ["goblin", 20],
        ["ogre", 20],
      ],
      { "lucky-streak": 3, onslaught: 1 },
      ["pass-it-on"],
      { a0: at(5, 5), a1: at(5, 3), d0: at(6, 5), d1: at(6, 3) },
      { d0: 60, d1: 60 },
    );
    const s = { ...alter(s0, "a1", { conditions: [] }), activeStackId: "a0" };
    const a = chooseAiAction(s, { heroActs: false });
    expect(a.type).toBe("attack");
    const r = applyAction(s, a).state;
    expect(kinds(r, "a1")).toContain("lucky");
  });
});

describe("Goblin Artillery: we are the ammunition", () => {
  const SKILLS: Skills = { "drill-sergeant": 2, vanguard: 1 };
  const board = (feats: string[], specials: string[] = [], edit?: HeroEdit) =>
    fight(
      "warlord",
      [
        ["goblin", 60],
        ["wolf-rider", 25],
        ["ogre", 5],
      ],
      SKILLS,
      feats,
      { ...FAR, a0: at(5, 5), a1: at(6, 4), a2: at(6, 6), d0: at(10, 5) },
      { d0: 60 },
      edit,
      specials,
    );
  const volley = (s: BattleState) =>
    act(
      s,
      command("heave-ho", [
        { stack: "a0" },
        { hex: at(9, 5) },
        { stack: "a1" },
        { hex: at(10, 4) },
        { stack: "a2" },
        { hex: at(10, 6) },
      ]),
    );

  it("Incoming!: three stacks land on one enemy, each at double strength", () => {
    const s = board(["incoming"]);
    const r = volley(s);
    const hits = blows(r.events, "special");
    expect(hits.map((e) => [e.sourceId, e.targetId])).toEqual([
      ["a0", "d0"],
      ["a1", "d0"],
      ["a2", "d0"],
    ]);
    for (const h of hits)
      expect(h.breakdown.abilityMultipliers).toContainEqual(
        expect.objectContaining({ label: "Incoming!", percent: 200 }),
      );
    expect(blows(r.events, "retaliation")).toEqual([]);
    // Their turns are still to come.
    expect(r.state.activeStackId).toBe("a0");
    expect(lost(s, r.state, "d0")).toBeGreaterThan(1000);
  });

  it("needs the feat; the Great Flinger strikes as well", () => {
    expect(blows(volley(board([])).events, "special")).toEqual([]);
    const both = volley(board(["incoming"], [SPECIALS.greatFlinger]));
    expect(blows(both.events, "special")).toHaveLength(6);
  });

  it("And Again!: a second volley", () => {
    const s = volley(board(["incoming", "and-again"])).state;
    const back = alter(s, "a0", { hex: at(5, 5) });
    const r = act(
      back,
      command("heave-ho", [{ stack: "a0" }, { hex: at(9, 5) }]),
    );
    expect(blows(r.events, "special")).toHaveLength(1);
  });

  it("the Launch Ramp: their own barrel throws them at the enemy", () => {
    const shot = (feats: string[]) => {
      const s = board(feats, [SPECIALS.launchRamp], book("boom-barrel"));
      const near = alter(s, "d0", { hex: at(9, 5) });
      return blows(
        act(near, command("boom-barrel", [{ hex: at(5, 5) }])).events,
        "special",
      ).map((e) => `${e.sourceId}>${e.targetId}`);
    };
    expect(shot(["incoming"])).toContain("a0>d0");
    expect(shot([])).toEqual([]);
  });

  it("the computer throws them too, and only with a reason", () => {
    const first = (feats: string[]) => {
      const s = { ...board(feats), activeStackId: "a0" };
      const a = chooseAiAction(s);
      return a.type === "heroAct" && a.act === "heave-ho"
        ? blows(applyAction(s, a).events, "special").length
        : 0;
    };
    expect(first(["incoming"])).toBeGreaterThanOrEqual(3);
    expect(first([])).toBe(0);
  });
});

describe("Fireworks: we set ourselves on fire too", () => {
  /** A goblin mob in among three stacks of trolls. */
  const board = (feats: string[], counts = {}, skills: Skills = {}) =>
    fight(
      "weatherwitch",
      [
        ["goblin", 60],
        ["goblin", 60],
        ["boomshaman", 10],
      ],
      { stormcalling: 3, marksmanship: 1, ...skills },
      feats,
      {
        a0: at(6, 5),
        a1: at(6, 4),
        a2: at(1, 1),
        d0: at(7, 5),
        d1: at(7, 6),
        d2: at(7, 4),
        d3: at(13, 1),
        d4: at(13, 9),
      },
      counts,
      book("boom-barrel", "wildfire", "stink-bomb"),
    );
  const barrel = (s: BattleState, page = "boom-barrel") =>
    act(s, command(page, [{ hex: at(6, 5) }]));

  it("Firewalkers: the middle goes up and the goblins stay", () => {
    for (const page of ["boom-barrel", "stink-bomb"]) {
      const s = board(["firewalkers"]);
      const r = barrel(s, page).state;
      expect(lost(s, r, "d0"), page).toBeGreaterThan(0);
      expect(lost(s, r, "a0") + lost(s, r, "a1"), page).toBe(0);
      const plain = board([]);
      expect(lost(plain, barrel(plain, page).state, "a0")).toBeGreaterThan(0);
    }
  });

  it("Firewalkers: they stand in their own fire", () => {
    const burnt = (feats: string[]) => {
      const s = board(feats);
      return lost(s, toRound(barrel(s, "wildfire").state, 2), "a0");
    };
    expect(burnt([])).toBeGreaterThan(0);
    expect(burnt(["firewalkers"])).toBe(0);
  });

  it("Vow of the Pyre and Blaze of Glory: blown up, angry, then ablaze", () => {
    const s = board(["vow-of-the-pyre", "blaze-of-glory"]);
    const r = barrel(s).state;
    expect(lost(s, r, "a0")).toBe(0);
    const heart = get(r, "a0").conditions.find((c) => c.kind === "fired-up");
    expect(heart).toMatchObject({ size: 5, clock: 2 });
    const later = toRound(r, 3);
    expect(
      get(later, "d0").conditions.find((c) => c.kind === "burning")?.size,
    ).toBe(50);
    // Firewalkers alone gives no Attack.
    expect(kinds(barrel(board(["firewalkers"])).state, "a0")).toEqual([]);
  });

  it("One Thing Led to Another: one stack dies and takes the line with it", () => {
    const line = (feats: string[]) => {
      // 8 trolls began in each stack: 400 health, so 100 for each neighbour.
      let s = board(feats, { d0: 1, d1: 2, d2: 2, d3: 2 });
      for (const id of ["d0", "d1"]) s = alter(s, id, { initialCount: 8 });
      s = alter(s, "d3", { hex: at(7, 7) });
      return act(s, strike(s, "a0", "d0"));
    };
    const r = line(["one-thing-led-to-another"]);
    for (const id of ["d0", "d1", "d2", "d3"])
      expect(get(r.state, id).count, id).toBe(0);
    expect(get(r.state, "a0").count).toBe(60); // it spares its own
    const plain = line([]).state;
    expect(get(plain, "d0").count).toBe(0);
    expect(get(plain, "d1").count).toBe(2);
  });

  it("One Thing Led to Another: a goblin's last word is a bang", () => {
    const s = board(["one-thing-led-to-another"], { d0: 200 });
    const r = act(s, strike(s, "d0", "a0"));
    expect(get(r.state, "a0").count).toBe(0);
    const hits = by(r.events, "one-thing-led-to-another").flatMap((e) =>
      e.type === "harm" ? [[e.targetId, e.harm]] : [],
    );
    // 60 Goblins of 8 health; the goblins next to them take nothing.
    expect(hits).toContainEqual(["d0", 120]);
    expect(hits.map(([id]) => id)).not.toContain("a1");
  });

  it("Boom Stick: what the Boomshamans hit is out of reach at once", () => {
    const poke = (d1: Hex) => {
      const s = alter(board([]), "a2", { hex: at(6, 8) });
      const t = alter(alter(s, "d0", { hex: at(7, 8) }), "d1", { hex: d1 });
      return act(t, strike(t, "a2", "d0"));
    };
    const free = poke(at(13, 5));
    expect(get(free.state, "d0").hex).toEqual(at(9, 8));
    expect(blows(free.events, "retaliation")).toEqual([]);
    // With a wall of trolls behind, it stays and strikes back.
    expect(blows(poke(at(8, 8)).events, "retaliation")).toHaveLength(1);
  });

  const MODES: AiMode[] = ["full", "fast"];
  it.each(MODES)("the computer (%s) blows up its own mob", (mode) => {
    /** Its barrel hits all three, with its own a0 in the blast. */
    const daring = (feats: string[]) => {
      // The mob is all round them: every hex that hits all three hits it too.
      const mob = alter(board(feats), "a1", { hex: at(8, 5) });
      const s = {
        ...alter(mob, "a2", { hex: at(8, 4) }),
        activeStackId: "a0",
      };
      const a = chooseAiAction(s, { mode });
      const t = a.type === "heroAct" ? a.targets[0] : undefined;
      if (a.type !== "heroAct" || t === undefined || !("hex" in t))
        return false;
      const r = applyAction(s, a).state;
      return (
        a.act === "boom-barrel" &&
        hexDistance(get(s, "a0").hex, t.hex) <= 1 &&
        ["d0", "d1", "d2"].every((id) => lost(s, r, id) > 0)
      );
    };
    expect(daring(["firewalkers"])).toBe(true);
    // The fast mode reckons three trolls are worth one goblin stack anyway.
    if (mode === "full") expect(daring([])).toBe(false);
  });

  it.each(MODES)("the computer (%s) lights the fuse", (mode) => {
    const picks = (feats: string[]) => {
      // d0 stands by two others; d3 is a little more, but alone.
      let s = board(feats, { d0: 1, d3: 2 });
      s = alter(s, "d3", { hex: at(5, 5) });
      s = alter(s, "a1", { hex: at(1, 9) });
      const a = chooseAiAction(
        { ...s, activeStackId: "a0" },
        { mode, heroActs: false },
      );
      return a.type === "attack" ? a.targetId : a.type;
    };
    expect(picks(["one-thing-led-to-another"])).toBe("d0");
    expect(picks([])).toBe("d3");
  });
});

describe("who can learn it", () => {
  it("throwing goblins is for the Horde; luck and bangs are for anyone", () => {
    const all: Skills = {
      "lucky-streak": 3,
      onslaught: 1,
      "drill-sergeant": 2,
      vanguard: 1,
      stormcalling: 3,
      marksmanship: 1,
    };
    const ids = (c: string) =>
      eligibleFeats(hero(c, all)).flatMap((f) =>
        f.needs === undefined ? [] : [f.id],
      );
    const ANY = ["pass-it-on", "one-thing-led-to-another"];
    expect(ids("artificer")).toEqual(ANY);
    for (const c of ["warlord", "weatherwitch"])
      expect(ids(c)).toEqual(["pass-it-on", "incoming", ANY[1]]);
    // The computer player takes the heaviest offer: an earned one.
    for (const id of ids("warlord")) {
      const h = hero("warlord", getFeat(id).needs!);
      const best = Math.max(...eligibleFeats(h).map((f) => featWeight(h, f)));
      expect(featWeight(h, getFeat(id)), id).toBe(best);
    }
  });
});
