/**
 * What each rewritten artifact does in battle (bead bzc.307), from the worn
 * artifact through the hero's profile to the board: the forecast, the
 * stacks and the events the log reads. Hand-built setups only.
 */
import { describe, expect, it } from "vitest";
import {
  applyAction,
  computeBreakdown,
  createBattle,
  engineSetupFromGame,
  heroStackNotes,
  leadStackId,
  type BattleEvent,
  type BattleStack,
  type BattleState,
} from "../../../src/core/battle/index.ts";
import {
  battleSetup,
  cloneState,
  findPath,
  moveHeroAlong,
  type HeroState,
} from "../../../src/core/game/index.ts";
import { registerSpells } from "../../../src/core/magic/index.ts";
import { WORN_SLOTS, wornDef } from "../../../src/data/artifacts.ts";
import { effectLogLine } from "../../../src/ui/battle/effect-log.ts";
import { field, gameOn, monster, ok } from "../game/helpers.ts";

registerSpells();

/** Puts artifacts on, each in the first free slot of its kind. */
function wear(h: HeroState, ids: readonly string[]): void {
  for (const id of ids) {
    const slot = wornDef(id)!.slot;
    const i = WORN_SLOTS.findIndex((s, k) => s === slot && h.worn[k] === null);
    h.worn[i] = id;
  }
}

/** Our 30 squires (a0) and 5 longbowmen (a1) against 12 trolls. */
function start(
  ids: readonly string[],
  edit: (h: HeroState) => void = () => {},
): { state: BattleState; events: readonly BattleEvent[] } {
  const s0 = cloneState(
    gameOn(field(8, 3), [monster("m", 4, 1, "troll", 12)], 1, 1),
  );
  const h = s0.heroes[0]!;
  h.defId = "nobody";
  h.skills = [];
  h.army = [
    { creature: "squire", count: 30 },
    { creature: "longbowman", count: 5 },
    null,
    null,
    null,
    null,
    null,
  ];
  wear(h, ids);
  edit(h);
  const path = findPath(s0, "hero-0", 4, 1, { ignoreFog: true })!;
  const s = ok(moveHeroAlong(s0, "hero-0", path.steps)).state;
  return createBattle(engineSetupFromGame(battleSetup(s)!));
}

const fight = (
  ids: readonly string[],
  edit?: (h: HeroState) => void,
): BattleState => start(ids, edit).state;

const get = (s: BattleState, id: string): BattleStack =>
  s.stacks.find((x) => x.id === id)!;

/** The percent a label gives a melee Strike of `by` on `on`, or null. */
function percent(
  s: BattleState,
  label: string,
  by: string,
  on: string,
): number | null {
  return (
    computeBreakdown({
      state: s,
      attacker: get(s, by),
      defender: get(s, on),
      kind: "melee",
      hexesMoved: 0,
    }).abilityMultipliers.find((m) => m.label === label)?.percent ?? null
  );
}

const patch = (
  s: BattleState,
  id: string,
  p: Partial<BattleStack>,
): BattleState => ({
  ...s,
  stacks: s.stacks.map((x) => (x.id === id ? { ...x, ...p } : x)),
});

/** Everyone defends until round `n`; the events on the way. */
function toRound(
  s0: BattleState,
  n: number,
): { state: BattleState; events: BattleEvent[] } {
  let state = s0;
  const events: BattleEvent[] = [];
  for (let i = 0; i < 50 && state.round < n; i++) {
    const r = applyAction(state, {
      type: "defend",
      stackId: state.activeStackId!,
    });
    state = r.state;
    events.push(...r.events);
  }
  return { state, events };
}

describe("your strongest stack", () => {
  it("is the one worth most at the start, and passes on when it dies", () => {
    const s = fight([]);
    expect(leadStackId(s.stacks, "attacker")).toBe("a0");
    // Losses do not move it; death does.
    expect(leadStackId(patch(s, "a0", { count: 1 }).stacks, "attacker")).toBe(
      "a0",
    );
    expect(leadStackId(patch(s, "a0", { count: 0 }).stacks, "attacker")).toBe(
      "a1",
    );
  });

  it("deals 25% more with the Whetstone Pendant, in the forecast", () => {
    const s = fight(["whetstone-pendant"]);
    expect(percent(s, "Whetstone Pendant", "a0", "d0")).toBe(125);
    expect(percent(s, "Whetstone Pendant", "a1", "d0")).toBeNull();
    expect(heroStackNotes(s, get(s, "a0"))).toHaveLength(1);
    expect(heroStackNotes(s, get(s, "a1"))).toHaveLength(0);
  });

  it("drinks a quarter of what it deals with the Bloodstone Ring", () => {
    const s0 = patch(fight(["bloodstone-ring"]), "a0", { count: 20 });
    const foe = get(s0, "d0");
    const mine = get(s0, "a0");
    const beside = { ...foe.hex, col: foe.hex.col - 1 };
    const s = {
      ...patch(s0, "a0", { hex: beside }),
      activeStackId: "a0",
    };
    const r = applyAction(s, {
      type: "attack",
      stackId: "a0",
      targetId: "d0",
      from: beside,
    });
    const hit = r.events.find((e) => e.type === "damage");
    const heal = r.events.find((e) => e.type === "heal");
    expect(hit?.type === "damage" && heal?.type === "heal").toBe(true);
    if (hit?.type !== "damage" || heal?.type !== "heal") return;
    expect(heal.stackId).toBe("a0");
    expect(heal.amount).toBe(Math.floor(hit.hpLost / 4));
    expect(effectLogLine(heal, s)).toMatch(/^Bloodstone Ring: Squires heal/);
    expect(mine.initialCount).toBe(30);
  });
});

describe("all battle and the first rounds", () => {
  it("the Pocket Boiler halves attacks on a stack that Defends", () => {
    const s = fight(["pocket-boiler"]);
    expect(percent(s, "Pocket Boiler", "d0", "a0")).toBeNull();
    const d = patch(s, "a0", { defending: true });
    expect(percent(d, "Pocket Boiler", "d0", "a0")).toBe(50);
  });

  it("the Hedge-Clipper Shears slow them, the Drum Major's Baton speeds us", () => {
    const plain = fight([]);
    const shears = fight(["hedge-clipper-shears"]);
    const baton = fight(["drum-majors-baton"]);
    const speed = (s: BattleState, id: string): number =>
      get(s, id).creature.speed;
    expect(speed(shears, "d0")).toBe(speed(plain, "d0") - 1);
    expect(speed(shears, "a0")).toBe(speed(plain, "a0"));
    expect(speed(baton, "a0")).toBe(speed(plain, "a0") + 1);
    expect(speed(baton, "d0")).toBe(speed(plain, "d0"));
  });

  it("Winter's Pocket Watch: a turn missed in round 1 only", () => {
    const { state, events } = start(["winters-pocket-watch"]);
    const all = [...events, ...toRound(state, 3).events];
    const skips = all.filter((e) => e.type === "turnSkipped");
    expect(skips).toHaveLength(1);
    expect(skips[0]).toMatchObject({ stackId: "d0", condition: null });
    expect(effectLogLine(skips[0]!, state)).toBe("Trolls miss a turn");
    // It took its turn in round 2.
    expect(
      all.filter((e) => e.type === "defend" && e.stackId === "d0"),
    ).toHaveLength(1);
  });
});

describe("the start of every round", () => {
  it("the Lightning Rod strikes the strongest enemy, more with level", () => {
    const { state, events } = start(["lightning-rod"], (h) => (h.level = 4));
    const bolts = [...events, ...toRound(state, 2).events].filter(
      (e) => e.type === "harm",
    );
    expect(bolts).toHaveLength(2); // rounds 1 and 2
    expect(bolts[0]).toMatchObject({ targetId: "d0", harm: 40 });
    expect(effectLogLine(bolts[0]!, state)).toMatch(
      /^Lightning Rod: Trolls take 40 damage/,
    );
  });

  // 25 HP and 5 a hero level (bzc.323.1); the hero is level 1.
  it("the Watering Can heals the most wounded stack, reviving", () => {
    const hurt = patch(fight(["watering-can"]), "a1", {
      count: 1,
    });
    const { state, events } = toRound(hurt, 2);
    const heal = events.find((e) => e.type === "heal");
    expect(heal).toMatchObject({ stackId: "a1", amount: 30 });
    expect(get(state, "a1").count).toBeGreaterThan(1);
    expect(effectLogLine(heal!, hurt)).toMatch(
      /Watering Can: Longbowman heals 30 HP, \d+ back/,
    );
    // Nobody hurt: nothing to do.
    expect(
      toRound(fight(["watering-can"]), 2).events.some((e) => e.type === "heal"),
    ).toBe(false);
  });
});

describe("artifacts that stand on a condition", () => {
  it("each starts the battle on the right stacks", () => {
    const has = (s: BattleState, id: string, kind: string) =>
      get(s, id).conditions.find((c) => c.kind === kind);
    // 10 damage and 5 a hero level (bzc.323.1).
    const mail = fight(["thornmail-vest"]);
    for (const id of ["a0", "a1"])
      expect(has(mail, id, "thorned")).toMatchObject({ size: 15, clock: null });
    const umbrella = fight(["umbrella-of-state"]);
    expect(has(umbrella, "a1", "warded")).toMatchObject({ size: 30 });
    const olive = fight(["pressed-olive-branch"]);
    expect(has(olive, "d0", "mollified")).toMatchObject({
      size: 30,
      clock: null,
    });
  });
});
