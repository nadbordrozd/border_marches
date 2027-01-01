// The window after a battle (bead border_marches-bzc.321.9): its model is
// built from the state the battle really leaves (applyBattleResult), so what
// it says about the hero, the spoils and the next step is what the game did
// (RULES_V2 1.12, 5.4). Hand-built last blows, nothing is fought.
import { describe, expect, it } from "vitest";
import {
  applyBattleResult,
  battleSetup,
  newGame,
} from "../../../src/core/game/index.ts";
import type { BattleResult } from "../../../src/core/game/battle.ts";
import type { GameState } from "../../../src/core/game/index.ts";
import { xpForLevel } from "../../../src/core/game/progression.ts";
import { cloneState } from "../../../src/core/game/state.ts";
import { HIRE_COST, playerColour } from "../../../src/data/players.ts";
import {
  nextStep,
  resultModel,
  xpStretches,
  type NextStep,
  type ResultModel,
} from "../../../src/ui/battle/result.ts";
import { resultBox } from "../../../src/ui/battle/result-window.ts";
import {
  buildMap,
  field,
  heroStart,
  monster,
  town,
} from "../../core/game/helpers.ts";
import { useFakeDocument, type FakeElement } from "../fake-dom.ts";

useFakeDocument();
const fake = (n: unknown): FakeElement => n as FakeElement;

type Kind = "monster" | "hero" | "town";

/** Two players with a town and a hero each, and a guard: one fight pending. */
function pending(
  kind: Kind,
  edit: (s: GameState) => void = () => {},
  attacker = 0,
): GameState {
  const s = cloneState(
    newGame(
      buildMap(field(12, 5), [
        heroStart(1, 1),
        heroStart(9, 3, 1),
        monster("m", 3, 1, "goblin", 10),
        town("t0", 6, 1, 0),
        town("t1", 6, 3, 1),
      ]),
    ),
  );
  for (const h of s.heroes)
    h.army = [
      { creature: "squire", count: 10 },
      { creature: "longbowman", count: 4 },
      { creature: "squire", count: 5 },
      null,
      null,
      null,
      null,
    ];
  for (const t of Object.values(s.towns))
    t.garrison = [
      { creature: "goblin", count: 8 },
      null,
      null,
      null,
      null,
      null,
      null,
    ];
  s.players[0]!.resources.gold = HIRE_COST + 100;
  edit(s);
  const id = (p: number): string =>
    s.heroes.find((h) => h.owner === p && h.alive)!.id;
  const other = 1 - attacker;
  s.currentPlayer = attacker;
  s.pendingBattle = {
    kind,
    objectId:
      kind === "monster" ? "m" : kind === "hero" ? id(other) : `t${other}`,
    heroId: id(attacker),
  };
  return s;
}

/** The window for player 0 after the last blow. */
function after(
  before: GameState,
  winner: "attacker" | "defender",
  extra: Partial<BattleResult> = {},
  survivors: (count: number) => number = (n) => n,
): { model: ResultModel; state: GameState; before: GameState } {
  const setup = battleSetup(before)!;
  const left = (side: "attacker" | "defender"): number[] =>
    setup[side].stacks.map((x) => (side === winner ? survivors(x.count) : 0));
  const result: BattleResult = {
    winner,
    attacker: left("attacker"),
    defender: left("defender"),
    ...extra,
  };
  const applied = applyBattleResult(before, result);
  if (!applied.ok) throw new Error(applied.message);
  return {
    before,
    state: applied.state,
    model: resultModel({
      setup,
      result,
      side: setup.attacker.owner === 0 ? "attacker" : "defender",
      game: {
        before,
        after: applied.state,
        events: applied.events,
        player: 0,
      },
    }),
  };
}

const mine = (s: GameState) => s.heroes.find((h) => h.owner === 0)!;

describe("what the battle used up (bead bzc.321.32)", () => {
  const magic = {
    attacker: {
      manaLeft: 3,
      manaSpent: 12,
      spent: [],
      scrolls: ["jolt"],
      scrollsUsed: ["nettle"],
    },
    defender: null,
  } as unknown as NonNullable<BattleResult["magic"]>;
  const book = (s: GameState): void => {
    mine(s).scrolls = ["nettle", "jolt"];
  };

  it("stands beside the losses, in a battle won and in one fled", () => {
    const won = after(pending("monster", book), "attacker", { magic });
    expect(won.model.spent).toEqual({ mana: 12, scrolls: ["nettle"] });
    const box = fake(resultBox(won.model).box);
    expect(box.all("gm-spent").map((n) => n.textContent)).toEqual([
      "−12",
      "scroll",
    ]);
    expect(box.textContent).toContain("No creatures, only");
    const fled = after(pending("monster", book), "defender", {
      magic,
      retreat: "attacker",
      attacker: [3, 0, 1],
    });
    expect(fled.model.spent.mana).toBe(12);
    // The scroll that was read is used up, not taken by anybody.
    expect(fled.model.items).toEqual([]);
  });
});

describe("the experience bar", () => {
  it("runs within a level, and level by level when one is gained", () => {
    const at = (xp: number, level: number) => ({ xp, level });
    const half = (xpForLevel(1) + xpForLevel(2)) / 2;
    expect(xpStretches(at(xpForLevel(1), 1), at(half, 1))).toEqual([
      { level: 1, from: 0, to: 0.5 },
    ]);
    const up = xpStretches(at(half, 1), at(xpForLevel(3), 3));
    expect(up.map((s) => [s.level, s.from, s.to])).toEqual([
      [1, 0.5, 1],
      [2, 0, 1],
      [3, 0, 0],
    ]);
  });
});

describe("a victory", () => {
  it("over a guard: the experience the hero got, losses per creature type", () => {
    const { model, state, before } = after(
      pending("monster"),
      "attacker",
      {},
      (n) => n - 1,
    );
    expect(model.outcome).toBe("won");
    expect(model.xp?.gained).toBe(mine(state).xp - mine(before).xp);
    expect(model.xp?.gained).toBeGreaterThan(0);
    // Two stacks of Squires, one row.
    expect(model.losses.own.map((r) => [r.creature, r.lost])).toEqual([
      ["squire", 2],
      ["longbowman", 1],
    ]);
    expect(model.losses.enemy.map((r) => [r.creature, r.lost])).toEqual([
      ["goblin", 10],
    ]);
    expect([model.foe, model.town, model.next, model.fate]).toEqual([
      null,
      null,
      null,
      [],
    ]);
    expect(model.hero?.colour).toBe(playerColour(0).hex);
  });

  it("announces a level gained with what it gave", () => {
    const { model, state } = after(
      pending("monster", (s) => {
        mine(s).xp = xpForLevel(2) - 1;
      }),
      "attacker",
    );
    expect(model.xp?.level).toBe(mine(state).level);
    expect(model.xp?.level).toBe(2);
    expect(model.xp?.stats.length).toBeGreaterThan(0);
  });

  it("over a hero: the artifacts taken are the ones the winner has now", () => {
    const { model, state } = after(
      pending("hero", (s) => {
        s.heroes.find((h) => h.owner === 1)!.backpack = ["galoshes"];
      }),
      "attacker",
    );
    expect(model.items).toEqual([{ kind: "artifact", id: "galoshes" }]);
    expect(mine(state).backpack).toContain("galoshes");
    expect(model.foe?.line).toMatch(/is beaten\. You take:$/);
    expect(model.foe?.hero.colour).toBe(playerColour(1).hex);
  });

  it("in a siege: names the town and shows what stands in it", () => {
    const { model, state } = after(pending("town"), "attacker");
    const t = state.towns["t1"]!;
    expect(t.owner).toBe(0);
    expect(model.town?.line).toBe(`${t.name} is yours!`);
    expect(model.town?.built).toEqual(t.buildings);
  });

  it("behind the own walls: the town holds", () => {
    const { model } = after(pending("town", undefined, 1), "defender");
    expect(model.town?.line).toMatch(/ holds\.$/);
    expect(model.next).toBeNull();
  });
});

describe("a defeat", () => {
  it("by a guard: the hero is in the common pool, with level and artifacts", () => {
    const { model, state } = after(
      pending("monster", (s) => {
        mine(s).level = 4;
        mine(s).backpack = ["galoshes"];
      }),
      "defender",
    );
    const h = mine(state);
    expect([h.alive, h.level, h.backpack]).toEqual([false, 4, ["galoshes"]]);
    expect(state.pool).toContain(h.defId);
    expect(model.fate[0]).toBe(`${h.name} got away, still level 4.`);
    expect(model.fate[1]).toMatch(/^Next week any tavern may offer/);
    expect(model.items).toEqual([]);
    expect(model.xp).toBeNull();
  });

  it("by a hero: shows the artifacts that are gone", () => {
    const { model, state } = after(
      pending("hero", (s) => {
        mine(s).backpack = ["galoshes"];
      }),
      "defender",
    );
    expect(mine(state).backpack).toEqual([]);
    expect(model.items).toEqual([{ kind: "artifact", id: "galoshes" }]);
    expect(model.foe?.line).toMatch(/wins\. You lose:$/);
  });

  it("that takes the last town says how long is left", () => {
    const { model } = after(pending("town", undefined, 1), "attacker");
    expect(model.town?.line).toBe(
      `${model.town?.name} has fallen to ${playerColour(1).name}.`,
    );
    expect(model.fate.join(" ")).toMatch(/Take one within \d+ days/);
    // It is the other player's turn: nothing to press but OK.
    expect(model.next).toBeNull();
  });

  it("without the gold for a hero says so", () => {
    const { model } = after(
      pending("monster", (s) => {
        s.players[0]!.resources.gold = 40;
      }),
      "defender",
    );
    expect(model.fate.at(-1)).toBe(
      `A new hero costs ${HIRE_COST} gold. You have 40.`,
    );
    expect(model.next).toMatchObject({ kind: "town", id: "t0" });
  });
});

describe("a retreat", () => {
  it("costs the whole army and leaves the hero in the own tavern", () => {
    const { model, state } = after(pending("monster"), "defender", {
      retreat: "attacker",
      attacker: [10, 4, 5],
    });
    const h = mine(state);
    expect(model.outcome).toBe("retreated");
    expect(state.players[0]!.tavern.retreated.map((r) => r.heroId)).toEqual([
      h.id,
    ]);
    expect(model.losses.own.map((r) => [r.creature, r.lost])).toEqual([
      ["squire", 15],
      ["longbowman", 4],
    ]);
    expect(model.fate[0]).toMatch(/waits in your tavern/);
    expect(model.next).toMatchObject({ kind: "hire", label: "Hire back" });
  });
});

describe("the next step", () => {
  const lost = (edit?: (s: GameState) => void): GameState =>
    after(pending("monster", edit), "defender").state;

  it("is one the player can take now", () => {
    expect(nextStep(lost(), 0)).toMatchObject({ kind: "hire", id: "t0" });
    // No gold, but a second hero.
    const poor = lost((s) => {
      s.players[0]!.resources.gold = 0;
      s.heroes.push({ ...cloneState(s).heroes[0]!, id: "second", x: 2, y: 3 });
    });
    expect(nextStep(poor, 0)).toMatchObject({ kind: "hero", id: "second" });
  });

  it("does not offer to hire while a hero blocks the only gate", () => {
    const s = lost();
    const foe = s.heroes.find((h) => h.owner === 1)!;
    foe.x = 6;
    foe.y = 1;
    expect(nextStep(s, 0)?.kind).toBe("town");
  });

  it("is none on another's turn, before another battle, after the game", () => {
    const s = lost();
    expect(nextStep({ ...s, currentPlayer: 1 }, 0)).toBeNull();
    expect(
      nextStep(
        {
          ...s,
          pendingBattle: { kind: "monster", objectId: "m", heroId: "hero-0" },
        },
        0,
      ),
    ).toBeNull();
    expect(nextStep({ ...s, status: "lost" } as GameState, 0)).toBeNull();
  });
});

describe("the window", () => {
  const texts = (box: FakeElement, cls: string): string[] =>
    box.all(cls).map((n) => n.textContent);
  const click = (n: unknown): void =>
    fake(n)
      .listeners.get("click")
      ?.forEach((fn) => fn({}));

  it("after a defeat offers the step on Enter and closes on Escape", () => {
    const { model } = after(pending("monster"), "defender");
    const got: Array<NextStep | null> = [];
    const built = resultBox(model, (v) => got.push(v));
    const box = fake(built.box);
    expect(box.classList.contains("br-lost")).toBe(true);
    expect(built.buttons.map((b) => fake(b).textContent)).toEqual([
      "Hire a heroEnter",
      "Not nowEsc",
    ]);
    click(built.buttons[0]);
    click(built.buttons[1]);
    expect(got).toEqual([model.next, null]);
    expect(texts(box.one("br-side-own")!, "br-loss")).toEqual(["−15", "−4"]);
  });

  it("after a victory has one button, for the skill when a level came", () => {
    const labels = (m: ResultModel): string[] =>
      resultBox(m).buttons.map((b) => fake(b).textContent);
    expect(labels(after(pending("monster"), "attacker").model)).toEqual([
      "OKEnter",
    ]);
    const up = after(
      pending("monster", (s) => {
        mine(s).xp = xpForLevel(2) - 1;
      }),
      "attacker",
    ).model;
    expect(labels(up)).toEqual(["Choose a skillEnter"]);
    expect(texts(fake(resultBox(up).box), "br-level-word")).toEqual([
      "Level 2!",
    ]);
  });

  it("says why when time ran out", () => {
    const before = pending("monster");
    const setup = battleSetup(before)!;
    const model = resultModel({
      setup,
      result: { winner: "defender", attacker: [0, 0, 0], defender: [2] },
      side: "attacker",
      time: { own: 300, enemy: 900 },
    });
    expect(texts(fake(resultBox(model).box), "br-note")).toEqual([
      "Time ran out. Fight value left: you 300, the enemy 900.",
    ]);
    // No game around it (the debug page): no promises about the hero.
    expect([model.fate, model.next]).toEqual([[], null]);
  });
});
