// What a fight will cost (bead border_marches-bzc.321.28): the price is the
// quick battle itself, losses are carried from one battle to the next, and
// the same question has the same key.
import { describe, expect, it } from "vitest";
import { createBattleResolver } from "../../../src/core/battle/index.ts";
import {
  applyBattleResult,
  battleSetup,
  battlesAhead,
  fightPrice,
  priceKey,
  voidPendingBattle,
} from "../../../src/core/game/index.ts";
import type {
  BattleResolver,
  GameState,
  PendingBattle,
} from "../../../src/core/game/index.ts";
import { registerSpells } from "../../../src/core/magic/index.ts";
import { field, gameOn, monster } from "./helpers.ts";

registerSpells();

const ME = "hero-0";
const fight = (objectId: string): PendingBattle => ({
  kind: "monster",
  objectId,
  heroId: ME,
});

function world(): GameState {
  const s = gameOn(
    field(12, 5),
    [
      monster("a", 5, 1, "raptor", 14),
      monster("b", 9, 3, "goblin", 8),
      monster("dragons", 9, 1, "tin-titan", 40),
    ],
    1,
    1,
  );
  const hero = s.heroes.find((h) => h.id === ME)!;
  hero.army = [
    { creature: "squire", count: 30 },
    { creature: "longbowman", count: 6 },
    { creature: "squire", count: 5 },
    null,
    null,
    null,
    null,
  ];
  return s;
}
const counts = (s: GameState): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const x of s.heroes.find((h) => h.id === ME)!.army)
    if (x !== null) out[x.creature] = (out[x.creature] ?? 0) + x.count;
  return out;
};

describe("the price of a fight", () => {
  it("is what the quick battle costs, by creature", () => {
    const s = world();
    const resolver = createBattleResolver({ ai: "full" });
    const price = fightPrice(battlesAhead(s, [fight("a")])!, resolver);
    const real = { ...s, pendingBattle: fight("a") };
    const after = applyBattleResult(real, resolver(battleSetup(real)!));
    expect(after.ok).toBe(true);
    if (!after.ok) return;
    expect(price.win).toBe(true);
    const had = counts(s);
    const left = counts(after.state);
    const gone = Object.entries(had)
      .map(([creature, n]) => ({ creature, count: n - (left[creature] ?? 0) }))
      .filter((x) => x.count > 0);
    expect(price.lost).toEqual(gone);
    expect(price.lossShare).toBeGreaterThan(0);
    expect(price.lossShare).toBeLessThan(1);
  });

  it("stays the same while the hero fights elsewhere", () => {
    // The field is the guard's own: it used to change with every battle, and
    // the losses foretold with it (bead bzc.321.37).
    const before = battlesAhead(world(), [fight("a")])!;
    const later: GameState = { ...world(), battles: 5 };
    expect(priceKey(battlesAhead(later, [fight("a")])!)).toBe(priceKey(before));
    // Another guard stands on another field.
    const other = battlesAhead(world(), [fight("b")])!;
    expect(other[0]?.seed).not.toBe(before[0]?.seed);
    // A battle that no result could settle is not fought the same way again.
    const stuck = voidPendingBattle(
      { ...world(), pendingBattle: fight("a") },
      "bad-result",
      "x",
    );
    expect(stuck.ok).toBe(true);
    if (!stuck.ok) return;
    expect(battlesAhead(stuck.state, [fight("a")])![0]?.seed).not.toBe(
      before[0]?.seed,
    );
  });

  it("is the whole army when the fight is lost", () => {
    const price = fightPrice(
      battlesAhead(world(), [fight("dragons")])!,
      createBattleResolver(),
    );
    expect(price).toMatchObject({ win: false, lossShare: 1 });
    expect(price.lost).toEqual([
      { creature: "squire", count: 35 },
      { creature: "longbowman", count: 6 },
    ]);
  });

  it("carries the losses, the mana and the scrolls to the next battle", () => {
    const s = world();
    const hero = s.heroes.find((h) => h.id === ME)!;
    hero.scrolls = ["regrow", "regrow"];
    const seen: Array<{ army: number[]; mana: number; scrolls: string[] }> = [];
    const resolver: BattleResolver = (setup) => {
      const p = setup.attacker.hero!.profile!;
      const army = setup.attacker.stacks.map((x) => x.count);
      seen.push({ army, mana: p.mana, scrolls: p.scrolls });
      return {
        winner: "attacker",
        // The Longbowmen fall in the first battle, two more in each.
        attacker: army.map((n, i) => (i === 1 ? 0 : n - 2)),
        defender: setup.defender.stacks.map(() => 0),
        magic: {
          attacker: { manaSpent: 1, manaLeft: 3, scrollsUsed: ["regrow"] },
        },
        rounds: 2,
      };
    };
    const ahead = battlesAhead(s, [fight("a"), fight("b")])!;
    // Each battle has its own field.
    expect(ahead[0]?.seed).not.toBe(ahead[1]?.seed);
    const price = fightPrice(ahead, resolver);
    expect(seen[0]?.army).toEqual([30, 6, 5]);
    expect(seen[1]).toEqual({ army: [28, 3], mana: 3, scrolls: ["regrow"] });
    expect(price.rounds).toBe(4);
    expect(price.lost).toEqual([
      { creature: "squire", count: 30 + 5 - 26 },
      { creature: "longbowman", count: 6 },
    ]);
  });

  it("keeps its key until something changes", () => {
    const key = (s: GameState): string =>
      priceKey(battlesAhead(s, [fight("a")])!);
    const s = world();
    expect(key(world())).toBe(key(s));
    // A walk changes nothing about the fight.
    s.heroes.find((h) => h.id === ME)!.x += 1;
    expect(key(s)).toBe(key(world()));
    s.heroes.find((h) => h.id === ME)!.army[0]!.count += 1;
    expect(key(s)).not.toBe(key(world()));
  });

  it("has no answer for a hero without an army", () => {
    const s = world();
    const hero = s.heroes.find((h) => h.id === ME)!;
    hero.army = hero.army.map(() => null);
    expect(battlesAhead(s, [fight("a")])).toBeNull();
  });
});
