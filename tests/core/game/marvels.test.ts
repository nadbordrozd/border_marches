/**
 * The four Marvels (bead bzc.245, CONTENT_ARTIFACTS 5, BALANCE 13). The
 * user: "guardians guarding great artifacts (the game should have great
 * super powerful artifacts) should be tier 6 creatures". Each Marvel keeps
 * its rule switch and adds a large bonus on top, so it is worth three
 * fights at the strongest guards; each is checked here on a hand-built
 * hero and battle. Hand-built states only.
 */
import { describe, expect, it } from "vitest";
import {
  actionError,
  applyAction,
  createBattle,
  engineSetupFromGame,
  type BattleStack,
  type BattleState,
} from "../../../src/core/battle/index.ts";
import { creatureFightValue } from "../../../src/core/battle/damage.ts";
import {
  battleSetup,
  cloneState,
  findPath,
  heroBattleProfile,
  heroStats,
  moveHeroAlong,
  type GameState,
  type HeroState,
} from "../../../src/core/game/index.ts";
import { registerSpells } from "../../../src/core/magic/index.ts";
import {
  ARTIFACT_LIST,
  WORN_SLOTS,
  artifactTier,
  wornDef,
  type WornArtifactDef,
} from "../../../src/data/artifacts.ts";
import {
  PRIZE_GUARD_CLASSES,
  tierGuardClass,
} from "../../../src/data/guardClasses.ts";
import { castAction, S, hpLost } from "../magic/helpers.ts";
import { field, gameOn, monster, ok } from "./helpers.ts";

registerSpells();

const MARVELS = ARTIFACT_LIST.filter(
  (a): a is WornArtifactDef => a.kind === "worn" && a.grade === "marvel",
);

/** A fresh game: the hero (wearing `marvel`) next to neutral Longbowmen. */
function game(marvel?: string, edit: (h: HeroState) => void = () => {}) {
  const s0: GameState = cloneState(
    gameOn(field(8, 3), [monster("m", 4, 1, "longbowman", 12)], 1, 1),
  );
  const h = s0.heroes[0]!;
  h.defId = "nobody";
  h.skills = [];
  h.feats = [];
  h.pages = ["nettle", "jolt", "deadline"];
  if (marvel !== undefined) {
    h.worn[WORN_SLOTS.indexOf(wornDef(marvel)!.slot)] = marvel;
  }
  edit(h);
  return s0;
}

/** The battle the hero's walk into the Longbowmen starts. */
function battleOf(s0: GameState): BattleState {
  const path = findPath(s0, "hero-0", 4, 1, { ignoreFog: true })!;
  const s = ok(moveHeroAlong(s0, "hero-0", path.steps)).state;
  return createBattle(engineSetupFromGame(battleSetup(s)!)).state;
}

const ours = (b: BattleState): BattleStack[] =>
  b.stacks.filter((x) => x.owner === "attacker" && x.count > 0);

/** Every stack defends until it is the attacker's turn in round `n`. */
function toOurTurn(state: BattleState, n = 1): BattleState {
  let s = state;
  for (let i = 0; i < 200 && s.winner === null; i++) {
    const active = s.stacks.find((x) => x.id === s.activeStackId);
    if (s.round >= n && active?.owner === "attacker") return s;
    s = applyAction(s, {
      type: "defend",
      stackId: s.activeStackId as string,
    }).state;
  }
  return s;
}

const fv = (x: BattleStack): number => x.count * creatureFightValue(x.creature);

describe("Marvels are the great artifacts (bead bzc.245)", () => {
  it("are four, Legendary, each a rule switch plus a large bonus", () => {
    expect(MARVELS.map((m) => m.id)).toEqual([
      "the-second-left-glove",
      "the-hourglass-with-no-bottom",
      "treaty-ink",
      "the-unspent-page",
    ]);
    for (const m of MARVELS) {
      expect(
        m.effects.filter((e) => e.kind === "switch"),
        m.id,
      ).toHaveLength(1);
      // The switch alone was a Wonder's worth: every Marvel adds more.
      expect(m.effects.length, m.id).toBeGreaterThan(1);
      expect(artifactTier(m.id), m.id).toBe(4);
      // One plain sentence with its numbers.
      expect(m.text.split(". ").length, m.id).toBe(1);
      expect(m.text.endsWith("."), m.id).toBe(true);
    }
  });

  it("their pieces lie only behind the strongest prize guard class", () => {
    const top = PRIZE_GUARD_CLASSES.reduce((a, b) =>
      b.weeks > a.weeks ? b : a,
    );
    for (const m of MARVELS) {
      for (const id of [m.id, ...(m.pieces ?? [])]) {
        expect(artifactTier(id), id).toBe(4);
        expect(tierGuardClass(artifactTier(id))?.id, id).toBe(top.id);
      }
    }
  });

  it("The Second Left Glove: +4 Power, +4 Lore, a second page of any other school", () => {
    const bare = game().heroes[0]!;
    const s = game("the-second-left-glove");
    const h = s.heroes[0]!;
    expect(heroStats(h).power - heroStats(bare).power).toBe(4);
    expect(heroStats(h).lore - heroStats(bare).lore).toBe(4);
    const b0 = toOurTurn(battleOf(s));
    const b1 = applyAction(b0, castAction(b0, "nettle", [S("d0")])).state;
    // Jolt is Storm, allied to Bloom: the Glove still lets it in. (At
    // another stack: the Longbowmen fight as five small stacks, bead bzc.252,
    // and Nettle may have killed the first.)
    expect(actionError(b1, castAction(b1, "jolt", [S("d1")]))).toBeNull();
    // Without the Glove the round's one cast is used.
    const p0 = toOurTurn(battleOf(game()));
    const p1 = applyAction(p0, castAction(p0, "nettle", [S("d0")])).state;
    expect(actionError(p1, castAction(p1, "jolt", [S("d1")]))).toMatch(
      /already cast/,
    );
  });

  it("The Hourglass with No Bottom: +2 Speed and Hastened all battle", () => {
    const bare = battleOf(game());
    const b = battleOf(game("the-hourglass-with-no-bottom"));
    for (const x of ours(b)) {
      const was = ours(bare).find((y) => y.id === x.id)!;
      expect(x.creature.speed - was.creature.speed, x.id).toBe(2);
      const c = x.conditions.find((k) => k.kind === "hastened");
      expect(c?.clock, x.id).toBeNull();
    }
    // Still Hastened rounds later.
    const later = toOurTurn(b, 4);
    expect(later.round).toBeGreaterThanOrEqual(4);
    for (const x of ours(later))
      expect(x.conditions.map((k) => k.kind)).toContain("hastened");
    expect(
      heroBattleProfile(game("the-hourglass-with-no-bottom").heroes[0]!)
        .switches,
    ).toContain("own-clocks-frozen");
  });

  it("Treaty Ink: an all-battle Scapegoat from our strongest to theirs", () => {
    const b = battleOf(game("treaty-ink"));
    const strongest = [...ours(b)].sort((x, y) => fv(y) - fv(x))[0]!;
    const link = strongest.conditions.find((c) => c.kind === "scapegoat");
    expect(link?.clock).toBeNull();
    expect(link?.link).toBe("d0");
    const later = toOurTurn(b, 4);
    expect(later.round).toBeGreaterThanOrEqual(4);
    const still = later.stacks.find((x) => x.id === strongest.id)!;
    expect(still.conditions.map((c) => c.kind)).toContain("scapegoat");
    // Damage to our strongest goes to their strongest instead.
    // (Theirs is made big enough to take the whole Jolt: what a dying end
    // cannot take comes back.)
    const big = {
      ...later,
      stacks: later.stacks.map((x) =>
        x.id === "d0" ? { ...x, count: 40, initialCount: 40 } : x,
      ),
    };
    const hit = applyAction(
      big,
      castAction(big, "jolt", [S(strongest.id)]),
    ).state;
    expect(hpLost(big, hit, strongest.id)).toBe(0);
    expect(hpLost(big, hit, "d0")).toBeGreaterThan(0);
  });

  it("The Unspent Page: +5 Power and +5 Lore", () => {
    const bare = game().heroes[0]!;
    const h = game("the-unspent-page").heroes[0]!;
    expect(heroStats(h).power - heroStats(bare).power).toBe(5);
    expect(heroStats(h).lore - heroStats(bare).lore).toBe(5);
    expect(heroBattleProfile(h).switches).toContain("unspent-page");
  });
});
