// What the game may not take unasked (bead border_marches-bzc.321.32): the
// way out of a battle keeps the hero, Quick combat keeps the scrolls unless
// the fight is lost without them, and a stack that waited has waited.
import { describe, expect, it } from "vitest";
import {
  activeStack,
  applyAction,
  autoPlay,
  autoPlayTurns,
  battleResult,
  createBattle,
  createBattleResolver,
  engineSetupFromGame,
  gameResultFromEngine,
  legalActions,
} from "../../../src/core/battle/index.ts";
import type {
  BattleState,
  MagicSetup,
} from "../../../src/core/battle/index.ts";
import {
  applyBattleResult,
  battleSetup,
} from "../../../src/core/game/index.ts";
import type { GameState } from "../../../src/core/game/index.ts";
import { tavernOffer } from "../../../src/core/game/players.ts";
import {
  registerSpells,
  withHeroMagic,
} from "../../../src/core/magic/index.ts";
import { turnQueue } from "../../../src/ui/battle/queue.ts";
import { field, gameOn, monster, town } from "../game/helpers.ts";
import { at, battle, unit } from "./faction-helpers.ts";
import { cond, patchStack } from "./helpers.ts";

registerSpells();

const ME = "hero-0";

/** A guard fight of player 0's, who owns a town or not. */
function fight(count: number, home = true): GameState {
  const s = gameOn(
    field(12, 5),
    [
      monster("m", 5, 1, "goblin", count),
      ...(home ? [town("t", 9, 2, 0)] : []),
    ],
    1,
    1,
  );
  const hero = s.heroes.find((h) => h.id === ME)!;
  hero.army = [
    { creature: "squire", count: 30 },
    { creature: "longbowman", count: 6 },
    null,
    null,
    null,
    null,
    null,
  ];
  hero.backpack = ["pot-lid"];
  return {
    ...s,
    pendingBattle: { kind: "monster", objectId: "m", heroId: ME },
  };
}

describe("Retreat in a battle", () => {
  it("loses the army; the hero waits in the tavern, artifacts and scrolls kept", () => {
    const s = fight(40);
    s.heroes.find((h) => h.id === ME)!.scrolls = ["nettle"];
    const setup = battleSetup(s)!;
    let b = createBattle(engineSetupFromGame(setup)).state;
    // Some of both fall first; the guard keeps what it lost.
    b = patchStack(b, "a0", { count: 11 });
    b = patchStack(b, "d0", { count: 1 });
    while (activeStack(b)?.side !== "attacker")
      b = applyAction(b, { type: "defend", stackId: b.activeStackId! }).state;
    b = applyAction(b, { type: "retreat", stackId: b.activeStackId! }).state;
    expect(b).toMatchObject({ winner: "defender", endReason: "retreat" });
    const result = gameResultFromEngine(setup, battleResult(b, "retreat"));
    expect(result).toMatchObject({ retreat: "attacker", winner: "defender" });
    const applied = applyBattleResult(s, result);
    if (!applied.ok) throw new Error(applied.message);
    const hero = applied.state.heroes.find((h) => h.id === ME)!;
    expect(hero.alive).toBe(false);
    expect(hero.backpack).toEqual(["pot-lid"]);
    expect(hero.scrolls).toEqual(["nettle"]);
    expect(tavernOffer(applied.state, 0).some((o) => o.heroId === ME)).toBe(
      true,
    );
    expect(applied.state.monsters["m"]!.count).toBeLessThan(40);
  });

  it("needs a town to go back to, as the window before battle says", () => {
    const setup = engineSetupFromGame(battleSetup(fight(40, false))!);
    const b = createBattle(setup).state;
    expect(b.sides.attacker.canRetreat).toBe(false);
    expect(legalActions(b).some((a) => a.type === "retreat")).toBe(false);
  });
});

const MAGIC: MagicSetup = {
  power: 6,
  mana: 0,
  pages: [],
  scrolls: ["nettle", "jolt"],
};

/** Ogres with two scrolls against so many Squires. */
const ogres = (foes: number): BattleState =>
  battle(
    {
      hero: { attack: 2, defense: 2 },
      magic: MAGIC,
      stacks: [unit("ogre", 8, at(2, 4)), unit("goblin", 20, at(2, 7))],
    },
    { stacks: [unit("squire", foes, at(12, 5))] },
  );
const used = (s: BattleState): readonly string[] =>
  s.sides.attacker.magic?.scrollsUsed ?? [];

describe("Quick combat and the hero's scrolls", () => {
  it("leaves them in the case in a fight won without them", () => {
    const s = ogres(20);
    // The computer left to itself reads one.
    expect(used(autoPlay(s).state).length).toBeGreaterThan(0);
    const kept = autoPlay(s, { thrifty: "attacker" });
    expect(kept.result.winner).toBe("attacker");
    expect(used(kept.state)).toEqual([]);
    expect(kept.state.sides.attacker.magic?.scrolls).toEqual(MAGIC.scrolls);
  });

  it("reads them when the fight is lost without", () => {
    // The first army that only the scrolls beat.
    for (let foes = 20; foes < 140; foes++) {
      const s = ogres(foes);
      const plain = autoPlay(s);
      const kept = autoPlay(s, { thrifty: "attacker" });
      if (kept.result.winner !== "attacker") {
        // Lost with them as well: then they stay in the case.
        expect(plain.result.winner).toBe("defender");
        expect(used(kept.state)).toEqual([]);
        continue;
      }
      if (used(kept.state).length === 0) continue;
      expect(kept.result).toEqual(plain.result);
      return;
    }
    throw new Error("no army that only the scrolls beat");
  });

  it("its actions, played one by one, give the same end", () => {
    const s = ogres(30);
    const { actions, state } = autoPlay(s, { thrifty: "attacker" });
    let cur = s;
    for (const a of actions) cur = applyAction(cur, a).state;
    expect(cur).toEqual(state);
  });

  it("an action at a time it is the same battle", () => {
    const s = ogres(30);
    const turns = autoPlayTurns(s, { thrifty: "attacker" });
    let turn = turns.next();
    while (turn.done !== true) turn = turns.next();
    expect(turn.value).toEqual(autoPlay(s, { thrifty: "attacker" }));
  });

  it("is what the forecast counts", () => {
    const s = fight(30);
    const hero = s.heroes.find((h) => h.id === ME)!;
    hero.scrolls = ["nettle", "jolt"];
    withHeroMagic(hero, { knownSpells: [], mana: 0 });
    const setup = battleSetup(s)!;
    const scrolls = (thrifty?: "attacker") =>
      createBattleResolver({
        ai: "full",
        ...(thrifty === undefined ? {} : { thrifty }),
      })(setup).magic?.attacker?.scrollsUsed ?? [];
    expect(scrolls().length).toBeGreaterThan(0);
    expect(scrolls("attacker")).toEqual([]);
  });
});

describe("a stack that waited and is Hastened", () => {
  it("keeps its later place, and the turn order says so", () => {
    let s = battle(
      { stacks: [unit("raptor", 7, at(1, 1))] },
      {
        stacks: [unit("goblin", 30, at(13, 1)), unit("troll", 2, at(13, 7))],
      },
    );
    expect(s.activeStackId).toBe("a0");
    s = applyAction(s, { type: "wait", stackId: "a0" }).state;
    s = patchStack(s, "a0", { conditions: [cond("hastened", { clock: 2 })] });
    const ids = (): string[] =>
      turnQueue(s, 20).flatMap((e) =>
        e.kind === "stack" && e.round === s.round ? [e.id] : [],
      );
    const shown = ids();
    expect(shown.at(-1)).toBe("a0");
    const acted: string[] = [];
    while (s.round === 1 && s.activeStackId !== null) {
      acted.push(s.activeStackId);
      s = applyAction(s, { type: "defend", stackId: s.activeStackId }).state;
    }
    expect(acted).toEqual(shown);
    // The next round it is first again.
    expect(s.activeStackId).toBe("a0");
  });
});
