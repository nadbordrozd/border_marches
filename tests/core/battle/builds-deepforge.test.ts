/**
 * The mighty moments of the Deepforge's builds (docs/design/BUILDS.md),
 * each on one hand-built battle, the proof that its prerequisites are
 * needed, and that the computer player plays it.
 */
import { describe, expect, it } from "vitest";
import {
  applyAction,
  canShoot,
  chooseAiAction,
  previewAttack,
  type ActTarget,
  type BattleEvent,
  type BattleState,
} from "../../../src/core/battle/index.ts";
import { evaluateFor } from "../../../src/core/battle/ai.ts";
import { cond } from "./helpers.ts";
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
const sizeOf = (s: BattleState, id: string, kind: string): number =>
  get(s, id).conditions.find((c) => c.kind === kind)?.size ?? 0;
const steam = (s: BattleState, id: string): number => sizeOf(s, id, "steam");
const cast = (s: BattleState, id: string, targets: readonly ActTarget[] = []) =>
  act(s, { type: "heroAct", stackId: "a0", act: id, targets });
const shoot = (stackId: string, targetId: string) => ({
  type: "shoot" as const,
  stackId,
  targetId,
});
const book =
  (...pages: string[]): HeroEdit =>
  (h) => {
    h.pages = pages;
    h.power = 6;
    h.mana = 200;
  };
const share = (events: readonly BattleEvent[], kind: string, label: string) =>
  blows(events, kind).map(
    (e) =>
      e.breakdown.abilityMultipliers.find((m) => m.label.startsWith(label))
        ?.percent,
  );
const FAR = {
  d1: at(13, 1),
  d2: at(13, 3),
  d3: at(13, 7),
  d4: at(13, 9),
};

describe("Full Boiler: over the red line", () => {
  const SKILLS: Skills = { bulwark: 3, riposte: 2 };
  const RED = "over-the-red-line";
  const board = (feats: string[], d0 = at(13, 5), specials: string[] = []) =>
    fight(
      "thane",
      [
        ["steam-tank", 6],
        ["tinker", 30],
      ],
      SKILLS,
      feats,
      { ...FAR, a0: at(3, 5), a1: at(1, 1), d0 },
      { d0: 60 },
      undefined,
      specials,
    );
  /** The Tanks as they stand, the trolls now next to them. */
  const met = (s: BattleState): BattleState => ({
    ...s,
    stacks: s.stacks.map((x) => (x.id === "d0" ? { ...x, hex: at(4, 5) } : x)),
  });
  /** Steam at the start of each round from the second. */
  const gauge = (s: BattleState, rounds: number): number[] => {
    const out: number[] = [];
    let cur = s;
    for (let n = 2; n <= rounds; n++) {
      cur = toRound(cur, n);
      out.push(steam(cur, "a0"));
    }
    return out;
  };

  it("the Steam doubles at each Defend, up to 10", () => {
    expect(gauge(board([RED]), 6)).toEqual([1, 2, 4, 8, 10]);
    expect(gauge(board([]), 6)).toEqual([1, 2, 3, 3, 3]);
  });

  it("the Great Boiler starts it a round earlier", () => {
    expect(gauge(board([RED], undefined, ["the-great-boiler"]), 4)).toEqual([
      2, 4, 8,
    ]);
  });

  it("four rounds of steam in one ram: five times the blow", () => {
    const ram = (feats: string[]) => {
      const s = met(toRound(board(feats), 5));
      return { s, r: act(s, strike(s, "a0", "d0")) };
    };
    const red = ram([RED]);
    expect(share(red.r.events, "melee", "Steam")).toEqual([500]);
    expect(blows(red.r.events, "retaliation")).toEqual([]);
    expect(get(red.r.state, "d0").hex.col).toBe(12);
    expect(steam(red.r.state, "a0")).toBe(0);
    const plain = ram([]);
    expect(share(plain.r.events, "melee", "Steam")).toEqual([250]);
    expect(lost(red.s, red.r.state, "d0")).toBeGreaterThan(
      1.9 * lost(plain.s, plain.r.state, "d0"),
    );
  });

  it("past the red line a blow may be more than four times itself", () => {
    const s = met(toRound(board([RED]), 6));
    const hot = {
      ...s,
      stacks: s.stacks.map((x) =>
        x.id === "d0"
          ? { ...x, conditions: [cond("frozen", { clock: 2 })] }
          : x,
      ),
    };
    const hit = blows(act(hot, strike(hot, "a0", "d0")).events, "melee")[0]!;
    // Steam 10 on a Frozen stack: six times, twice over, held at ten.
    expect(hit.breakdown.percentProduct).toEqual({ num: 10, den: 1 });
  });

  it("strikes back with it and keeps it; without the feat it is gone", () => {
    const hit = (feats: string[]) => {
      const s = met(toRound(board(feats), 4));
      return act(s, strike(s, "d0", "a0"));
    };
    const red = hit([RED]);
    expect(share(red.events, "retaliation", "Steam")).toEqual([300]);
    expect(steam(red.state, "a0")).toBe(4);
    // Unspent Steam does not push: they are still there for the ram.
    expect(get(red.state, "d0").hex).toEqual(at(4, 5));
    expect(steam(hit([]).state, "a0")).toBe(0);
  });

  it("Return in Kind: it hits back at everyone, every time", () => {
    const s = met(toRound(board([RED, "shield-wall"]), 4));
    const one = act(s, strike(s, "d0", "a0"));
    const two = act(one.state, strike(one.state, "d0", "a0"));
    for (const r of [one, two])
      expect(share(r.events, "retaliation", "Steam")).toEqual([300]);
  });

  it("Scalding: a full boiler scalds badly, a small one as ever", () => {
    const burn = (round: number) => {
      const s = met(toRound(board([RED, "scalding"]), round));
      return sizeOf(act(s, strike(s, "a0", "d0")).state, "d0", "burning");
    };
    expect([burn(2), burn(3), burn(4), burn(5)]).toEqual([5, 10, 20, 120]);
  });

  it("Ramming Speed takes the full boiler to them", () => {
    const s = toRound(board([RED], at(8, 5)), 5);
    const r = cast(s, "ramming-speed", [{ stack: "a0" }, { stack: "d0" }]);
    expect(share(r.events, "special", "Steam")).toEqual([500]);
    expect(get(r.state, "a0").hex).toEqual(at(7, 5));
    // Thrown as far as the field goes.
    expect(get(r.state, "d0").hex.col).toBeGreaterThan(12);
  });

  it("an Artificer who gets there blows it all off at once", () => {
    const s = toRound(
      fight(
        "artificer",
        [
          ["tinker", 30],
          ["steam-tank", 3],
        ],
        { bulwark: 3, riposte: 2 },
        [RED],
        { ...FAR, a0: at(1, 1), a1: at(5, 5), d0: at(13, 5) },
        { d0: 60 },
      ),
      5,
    );
    const near = {
      ...s,
      stacks: s.stacks.map((x) =>
        x.id === "d0" ? { ...x, hex: at(6, 5) } : x,
      ),
    };
    const r = cast(near, "overpressure", [{ stack: "a1" }]).state;
    expect(lost(near, r, "d0")).toBeGreaterThanOrEqual(8 * 15);
  });

  it("the computer lets it build, and then rams", () => {
    // Trolls on their way: it waits for them behind its steam.
    let s = board([RED], at(10, 5));
    for (const n of [1, 2, 3]) {
      s = { ...toRound(s, n), activeStackId: "a0" };
      expect(chooseAiAction(s, { heroActs: false }), `round ${n}`).toEqual(
        defend("a0"),
      );
    }
    // Full, with them next to it: bang.
    const full = { ...met(toRound(board([RED]), 6)), activeStackId: "a0" };
    expect(chooseAiAction(full, { heroActs: false })).toMatchObject({
      type: "attack",
      targetId: "d0",
    });
  });
});

describe("Bombardment: why walk?", () => {
  const SKILLS: Skills = { marksmanship: 3, lookout: 1 };
  const ARMY: Army = [
    ["ironclad", 4],
    ["mortar", 2],
    ["gyrocopter", 10],
  ];
  /** Trolls right against the Ironclads. */
  const board = (feats: string[], skills: Skills = SKILLS) =>
    fight(
      "thane",
      ARMY,
      skills,
      feats,
      {
        ...FAR,
        a0: at(3, 5),
        a1: at(1, 1),
        a2: at(1, 9),
        d0: at(4, 5),
      },
      { d0: 60 },
    );

  it("the Ironclads fire twice with the enemy at the gun ports", () => {
    const s = board(["two-at-a-time"]);
    const r = act(s, shoot("a0", "d0"));
    expect(blows(r.events, "shot")).toHaveLength(2);
    // Shots are not struck back at, and each is spent.
    expect(blows(r.events, "retaliation")).toEqual([]);
    expect(get(s, "a0").shotsLeft - get(r.state, "a0").shotsLeft).toBe(2);
  });

  it("needs the feat, and only the strongest shooter does it", () => {
    const plain = board([]);
    expect(blows(act(plain, shoot("a0", "d0")).events, "shot")).toHaveLength(1);
    const s = board(["two-at-a-time"]);
    const mortar = act(s, shoot("a1", "d1")).events;
    expect(blows(mortar, "shot")).toHaveLength(1);
  });

  it("a Gyrocopter beside them spots for both, across the whole field", () => {
    const s = board(["two-at-a-time"]);
    const spotted = {
      ...s,
      stacks: s.stacks.map((x) =>
        x.id === "a2" ? { ...x, hex: at(12, 3) } : x,
      ),
    };
    const shares = share(
      act(spotted, shoot("a0", "d2")).events,
      "shot",
      "Spotter",
    );
    expect(shares).toEqual([125, 125]);
    const far = (skills: Skills) =>
      previewAttack(
        { ...board([], skills), activeStackId: "a0" },
        shoot("a0", "d2"),
      ).damage;
    expect(far(SKILLS)).toBeGreaterThan(1.9 * far({ marksmanship: 2 }));
  });

  it("the first rivets light them, the second are red-hot", () => {
    const s = fight(
      "thane",
      [["rivet-gunner", 60]],
      SKILLS,
      ["two-at-a-time"],
      { ...FAR, a0: at(5, 5), d0: at(10, 5) },
      { d0: 60 },
    );
    const forged = {
      ...s,
      stacks: s.stacks.map((x) =>
        x.id === "a0"
          ? {
              ...x,
              creature: {
                ...x.creature,
                abilities: [...x.creature.abilities, "red-hot-rivets"],
              },
            }
          : x,
      ),
    };
    expect(
      share(act(forged, shoot("a0", "d0")).events, "shot", "Red-Hot"),
    ).toEqual([undefined, 125]);
  });

  it("the computer fires both, point-blank", () => {
    const s = { ...board(["two-at-a-time"]), activeStackId: "a0" };
    const a = chooseAiAction(s, { heroActs: false });
    expect(a.type).toBe("shoot");
    expect(blows(applyAction(s, a).events, "shot")).toHaveLength(2);
  });
});

describe("Weather Works: a storm with a crank", () => {
  const SKILLS: Skills = { stormcalling: 3, "deep-wells": 1 };
  const HANDS = "everybody-hold-hands";
  /** Four stacks hand in hand, and one that stands alone. */
  const LINE = {
    d0: at(9, 3),
    d1: at(9, 4),
    d2: at(9, 5),
    d3: at(9, 6),
    d4: at(13, 9),
  };
  const HAND_IN_HAND = ["d0", "d1", "d2", "d3"];
  const board = (
    feats: string[],
    place: Record<string, ReturnType<typeof at>> = LINE,
    edit: HeroEdit = book("thunderhead", "jolt", "the-big-red-button"),
  ) =>
    fight(
      "artificer",
      [
        ["tinker", 40],
        ["rivet-gunner", 30],
      ],
      SKILLS,
      feats,
      { a0: at(1, 3), a1: at(1, 7), ...place },
      { d0: 40, d1: 40, d2: 40, d3: 40, d4: 10 },
      edit,
    );
  /** Thunderhead now, and the next round's first turn. */
  const soaked = (...a: Parameters<typeof board>): BattleState =>
    toRound(cast(board(...a), "thunderhead").state, 2);
  const harms = (a: BattleState, b: BattleState) =>
    ["d0", "d1", "d2", "d3", "d4"].map((id) => lost(a, b, id));

  it("one small bolt runs through the whole line", () => {
    const s = soaked([HANDS]);
    expect(HAND_IN_HAND.map((id) => sizeOf(s, id, "drenched"))).toEqual([
      40, 40, 40, 40,
    ]);
    const bolt = harms(s, cast(s, "jolt", [{ stack: "d3" }]).state);
    // Jolt at Power 6 is 80, and 40% more on wet stacks.
    expect(bolt.slice(0, 4).every((x) => x >= 112 && x === bolt[3])).toBe(true);
    expect(bolt[4]).toBe(0);
  });

  it("needs the feat, the rain and the huddle", () => {
    const jolt = (s: BattleState) =>
      harms(s, cast(s, "jolt", [{ stack: "d3" }]).state).slice(0, 3);
    expect(jolt(soaked([]))).toEqual([0, 0, 0]);
    expect(jolt(board([HANDS]))).toEqual([0, 0, 0]);
    // The way out: stand apart, and it stops at the gap.
    const apart = jolt(soaked([HANDS], { ...LINE, d1: at(13, 1) }));
    expect(apart[2]).toBeGreaterThan(0);
    expect(apart.slice(0, 2)).toEqual([0, 0]);
  });

  it("a storm on all of them leaps to each once", () => {
    const big = (feats: string[]) => {
      const s = soaked(feats);
      return harms(s, cast(s, "the-big-red-button").state)[0]!;
    };
    expect(big([HANDS])).toBe(2 * big([]));
  });

  it("the Lightning Rod turns the crank every round", () => {
    const rod: HeroEdit = (h) => {
      book("thunderhead")(h);
      h.worn = ["lightning-rod", ...h.worn.slice(1)];
    };
    const s = cast(board([HANDS], LINE, rod), "thunderhead").state;
    const plain = cast(board([], LINE, rod), "thunderhead").state;
    const wet = harms(s, toRound(s, 2)).slice(0, 4);
    const dry = harms(plain, toRound(plain, 2)).slice(0, 4);
    expect(wet.filter((x) => x > 0)).toHaveLength(4);
    expect(dry.filter((x) => x > 0)).toHaveLength(1);
  });

  it("Chain Lightning, on the way there: half, to those next to it", () => {
    const s = soaked(["chain-lightning"]);
    const [a, b, c, d] = harms(s, cast(s, "jolt", [{ stack: "d3" }]).state);
    expect([a, b]).toEqual([0, 0]);
    expect(c).toBe(d! / 2);
  });

  it("Soaked Powder: what the storm wets cannot shoot", () => {
    const line = (feats: string[]) => {
      const s = board(feats);
      // The biggest stack is a gun line.
      const guns = {
        ...s,
        stacks: s.stacks.map((x) =>
          x.id === "d0"
            ? { ...x, creature: get(s, "a1").creature, shotsLeft: 8 }
            : x,
        ),
      };
      return cast(guns, "thunderhead").state;
    };
    expect(canShoot(line([]), "d0")).toBe(true);
    expect(canShoot(line(["soaked-powder"]), "d0")).toBe(false);
  });

  it("the computer brings the rain, and then the bolt", () => {
    const s = { ...board([HANDS]), activeStackId: "a0" };
    const worth = (feats: string[]) => {
      const b = board(feats);
      return (
        evaluateFor(cast(b, "thunderhead").state, "attacker") -
        evaluateFor(b, "attacker")
      );
    };
    expect(worth([HANDS])).toBeGreaterThan(worth(["chain-lightning"]));
    expect(worth(["chain-lightning"])).toBeGreaterThan(worth([]));
    // Without the Button it is the rain first.
    const rain = {
      ...board([HANDS], LINE, book("thunderhead", "jolt")),
      activeStackId: "a0",
    };
    expect(chooseAiAction(rain)).toMatchObject({ act: "thunderhead" });
    expect(chooseAiAction(s)).toMatchObject({ type: "heroAct" });
    const wet = soaked([HANDS], LINE, book("thunderhead", "jolt"));
    const bolt = chooseAiAction({ ...wet, activeStackId: "a0" });
    expect(bolt).toMatchObject({ type: "heroAct", act: "jolt" });
    const hit = harms(wet, act(wet, bolt).state).slice(0, 4);
    expect(hit.every((x) => x > 0)).toBe(true);
  });
});

describe("who can learn it", () => {
  it("the Deepforge's own, and first in the draft once earned", () => {
    const all: Skills = {
      bulwark: 3,
      riposte: 2,
      stormcalling: 3,
      "deep-wells": 1,
    };
    const OWN = ["over-the-red-line", "everybody-hold-hands"];
    const ids = (c: string, skills = all) =>
      eligibleFeats(hero(c, skills)).flatMap((f) =>
        OWN.includes(f.id) ? [f.id] : [],
      );
    expect(ids("thane")).toEqual(OWN);
    expect(ids("artificer")).toEqual(OWN);
    expect(ids("chieftain")).toEqual([]);
    expect(ids("thane", { ...all, riposte: 1, "deep-wells": 0 })).toEqual([]);
    for (const id of OWN) {
      const h = hero("thane", getFeat(id).needs!);
      const best = Math.max(...eligibleFeats(h).map((f) => featWeight(h, f)));
      expect(featWeight(h, getFeat(id)), id).toBe(best);
    }
  });
});
