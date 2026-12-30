import { describe, expect, it } from "vitest";
import {
  createBattle,
  enemyIntents,
  getStack,
  makeCondition,
  rehearse,
} from "../../../src/core/battle/index.ts";
import type {
  BattleAction,
  BattleState,
  Hex,
} from "../../../src/core/battle/index.ts";
import {
  SCHOOL_COLORS,
  chainLines,
  conditionPips,
  conditionTooltip,
  groundMarks,
  intentMarkers,
  linkLines,
  timelineEntries,
} from "../../../src/ui/battle/grammar.ts";
import "../../core/battle/content.ts";
import { registerSpells } from "../../../src/core/magic/index.ts";
import { drawnObstacles } from "../../../src/render/battle/naval.ts";
import { OGRE, TROLL, TRICERATOPS } from "../../core/battle/fixtures.ts";
import { patchStack, withFx } from "../../core/battle/helpers.ts";

const at = (col: number, row: number): Hex => ({ col, row });

function board(): BattleState {
  return createBattle({
    seed: 1,
    obstacles: [at(5, 1)],
    ground: [{ hex: at(9, 9), kind: "fire", size: 5 }],
    attacker: {
      hero: { attack: 0, defense: 0 },
      stacks: [
        { creature: TRICERATOPS, count: 3, hex: at(6, 5) },
        { creature: OGRE, count: 8, hex: at(1, 1) },
      ],
    },
    defender: {
      hero: null,
      stacks: [{ creature: TROLL, count: 30, hex: at(7, 5) }],
    },
  }).state;
}

describe("battle grammar view", () => {
  it("condition pips use the school colour; tooltips give school, clock, gate", () => {
    const s = patchStack(board(), "d0", {
      conditions: [
        makeCondition(
          { kind: "frozen", clock: 2, gate: { measure: "hp", max: 300 } },
          900,
          "x",
        ),
      ],
    });
    expect(conditionPips(s, "d0")).toEqual([
      expect.objectContaining({
        kind: "frozen",
        color: SCHOOL_COLORS.storm,
        bane: true,
        hold: true,
        linked: false,
      }),
    ]);
    expect(conditionTooltip(s, getStack(s, "d0").conditions[0]!)).toBe(
      "Frozen (Storm bane, Hold, 2 rounds left, gate 300 HP): Hold: cannot act or retaliate for 2 rounds. The first Strike against it deals double damage and ends Frozen.",
    );
  });

  it("links and non-blocking ground are listed for drawing", () => {
    const s = withFx(board(), (fx) =>
      fx.link("a0", "a1", { kind: "scapegoat" }),
    ).state;
    expect(linkLines(s)).toEqual([
      {
        near: "a0",
        far: "a1",
        color: SCHOOL_COLORS.accord,
        label: "Scapegoat",
      },
    ]);
    expect(groundMarks(s)).toEqual([
      { hex: at(9, 9), kind: "fire", color: SCHOOL_COLORS.storm, glyph: "F" },
    ]);
  });

  it("a spell's wall is a mark with its rounds, not an obstacle (bzc.309)", () => {
    registerSpells();
    const b = board();
    const s = {
      ...b,
      ground: [
        ...b.ground,
        {
          hex: at(4, 4),
          kind: "iron-wall",
          class: "blocking" as const,
          school: "hush" as const,
          size: 0,
          clock: 3,
          remains: null,
          source: "iron-wall",
        },
      ],
    };
    expect(groundMarks(s).map((g) => g.kind)).toEqual(["fire", "iron-wall"]);
    expect(drawnObstacles(s)).toEqual(drawnObstacles(b));
    expect(drawnObstacles(s)).toHaveLength(1);
  });

  it("the chain reads one line per step", () => {
    const s = withFx(board(), (fx) =>
      fx.link("a0", "a1", { kind: "scapegoat" }),
    ).state;
    const r = rehearse(s, {
      type: "attack",
      stackId: "a0",
      targetId: "d0",
      from: at(6, 5),
    });
    const lines = chainLines(s, r.steps);
    expect(lines[0]).toMatch(/^Triceratops strike Trolls \d+/);
    expect(lines[1]).toMatch(
      /^Trolls retaliate on Triceratops \d+ → link → Ogres$/,
    );
    expect(lines[2]).toMatch(/^link carries \d+ to Ogres$/);
    expect(lines[3]).toMatch(/^Ogres take \d+ Harm/);
  });

  it("the timeline lists stacks in acting order and scheduled events", () => {
    const s = withFx(board(), (fx) => {
      fx.delay("a1", 2);
      fx.schedule({
        round: 2,
        phase: "start",
        effect: { id: "harm" },
        side: "attacker",
      });
    }).state;
    const t = timelineEntries(s);
    expect(t.map((e) => e.id)).toEqual([
      "a0",
      "d0",
      "a1",
      expect.stringMatching(/^e\d+$/),
    ]);
    expect(t[2]).toMatchObject({ note: "Delayed" });
  });

  it("intent markers name the target and the rehearsed damage", () => {
    const s = board();
    const marks = intentMarkers(s, enemyIntents(s, "attacker"));
    expect(marks).toHaveLength(1);
    expect(marks[0]!.stackId).toBe("d0");
    expect(marks[0]!.text).toMatch(/^attack → (Triceratops|Ogres) \d+$/);
    expect(marks[0]!.mark).toBe("attack");
  });

  it("a mark warns of an attack, a shot or an act, not of a walk (bzc.321.6)", () => {
    const s = board();
    const [plain] = enemyIntents(s, "attacker");
    const mark = (action: BattleAction | null) =>
      intentMarkers(s, [{ ...plain!, action }])[0]!.mark;
    const stackId = "d0";
    expect(mark({ type: "shoot", stackId, targetId: "a0" })).toBe("shoot");
    expect(mark({ type: "shootHex", stackId, at: at(6, 5) })).toBe("shoot");
    expect(
      mark({ type: "ability", stackId, ability: "sting", targets: [] }),
    ).toBe("act");
    expect(mark({ type: "move", stackId, to: at(8, 5) })).toBeNull();
    expect(mark({ type: "defend", stackId })).toBeNull();
    expect(mark({ type: "wait", stackId })).toBeNull();
    expect(mark(null)).toBeNull();
  });

  it("intent markers name a spell or an ability, never a rule's word (bzc.312)", () => {
    const s = board();
    const [plain] = enemyIntents(s, "attacker");
    const says = (action: BattleAction): string =>
      intentMarkers(s, [{ ...plain!, action }])[0]!.text;
    const stackId = "d0";
    const on = (id: string) => [{ stack: id }];
    expect(
      says({
        type: "creatureCast",
        stackId,
        spell: "thunderclap",
        targets: on("a1"),
      }),
    ).toBe("Thunderclap → Ogres");
    expect(
      says({ type: "creatureCast", stackId, spell: "war-paint", targets: [] }),
    ).toBe("War Paint");
    expect(
      says({ type: "ability", stackId, ability: "hurl", targets: on("a0") }),
    ).toBe("Hurl → Triceratops");
    expect(says({ type: "shootHex", stackId, at: at(6, 5) })).toBe(
      "shoot at a hex",
    );
    expect(says({ type: "wait", stackId })).toBe("wait");
    expect(says({ type: "defend", stackId })).toBe("defend");
    expect(says({ type: "move", stackId, to: at(8, 5) })).toBe("move");
  });
});
