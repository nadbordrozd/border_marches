/**
 * Siege battles on the battle screen (bead bzc.256, SIEGE.md 13): the
 * hover card lines of walls, gate, rubble, moat and causeway, the shot
 * over the walls, the log lines, the catapult's aim choices and bar
 * button, the timings of the round-start beats and the debug entry.
 */
import { describe, expect, it } from "vitest";
import {
  battleStatsFromCreature,
  createBattle,
  isLegalAction,
  previewAttack,
} from "../../../src/core/battle/index.ts";
import type {
  BattleEvent,
  BattleStackSetup,
  BattleState,
  SiegePieceId,
} from "../../../src/core/battle/index.ts";
import { getCreature } from "../../../src/data/creatures.ts";
import { actionBar } from "../../../src/ui/battle/actions.ts";
import type { BarContext } from "../../../src/ui/battle/actions.ts";
import {
  aimAction,
  catapultBarAction,
  catapultChoices,
  isCauseway,
  overTheWalls,
  siegeHexLines,
  siegeLogLine,
  siegePieceName,
  siegeStackLines,
} from "../../../src/ui/battle/siege-ui.ts";
import { DURATIONS, planBatch } from "../../../src/ui/battle/schedule.ts";
import { debugSiege, debugWalls } from "../../../src/ui/battle/debug.ts";
import { pinned } from "../../core/battle/pinned-stats.ts";
import { giveTurn } from "../../../src/ui/battle/scenarios.ts";
import { at } from "./helpers.ts";

function unit(id: string, count: number, col: number, row: number) {
  const { id: known } = getCreature(id);
  return {
    creature: battleStatsFromCreature(pinned(known)),
    count,
    hex: at(col, row),
  } satisfies BattleStackSetup;
}

/** A siege at `fortLevel`: longbowmen and brutes outside, goblins inside. */
function siege(fortLevel: number, seed = 1): BattleState {
  const st = createBattle({
    seed,
    obstacles: [],
    siege: { fortLevel, ...(fortLevel >= 3 ? { towerHarm: 50 } : {}) },
    attacker: {
      hero: { attack: 2, defense: 2 },
      stacks: [unit("longbowman", 10, 2, 4), unit("orc-brute", 8, 1, 6)],
    },
    defender: {
      hero: null,
      stacks: [unit("goblin", 30, 13, 5), unit("goblin", 20, 14, 2)],
    },
  }).state;
  // The longbowmen's turn (goblins are quicker).
  return giveTurn(st, "a0");
}

function withHp(s: BattleState, id: SiegePieceId, hp: number): BattleState {
  return debugWalls(s, `${id}:${hp}`);
}

const TURN: BarContext = {
  playerTurn: true,
  canUndo: false,
  noRetreat: null,
  heartenSpend: true,
};

describe("siege hover cards", () => {
  it("names a wall's HP, whom it stops, the catapult and its tower", () => {
    const s = siege(3);
    const top = siegeHexLines(s, at(11, 0));
    expect(top[0]).toMatch(/^Top wall: \d\/3 HP\.$/);
    expect(top.join(" ")).toContain("Blocks every stack");
    expect(top.join(" ")).toContain("75% to hit");
    expect(top.join(" ")).toContain("Top tower: its archer shoots 50 Harm");
    const gate = siegeHexLines(s, at(11, 5)).join(" ");
    expect(gate).toContain("Defenders walk through it");
    // The gate is the automatic first target.
    expect(gate).toContain("The next throw goes here");
  });

  it("rubble, moat, causeway; nothing on the open field or off the works", () => {
    const s = withHp(siege(3), "wall-0", 0);
    const rubble = siegeHexLines(s, at(11, 1)).join(" ");
    expect(rubble).toContain("Rubble of the top wall");
    expect(siegeHexLines(s, at(11, 0)).join(" ")).toContain(
      "top tower fell with it",
    );
    expect(siegeHexLines(s, at(10, 3)).join(" ")).toContain("Moat");
    expect(siegeHexLines(s, at(10, 3)).join(" ")).toContain("-3 Defense");
    expect(isCauseway(s, at(10, 5))).toBe(true);
    expect(siegeHexLines(s, at(10, 5))).toEqual([
      "Causeway: dry ground before the gate, no moat.",
    ]);
    expect(siegeHexLines(s, at(6, 5))).toEqual([]);
    // Fort 1: no moat, no causeway.
    expect(siegeHexLines(siege(1), at(10, 3))).toEqual([]);
    expect(isCauseway(siege(1), at(10, 5))).toBe(false);
  });

  it("tells an outside shooter, and its shot's preview, of the half damage", () => {
    const s = siege(2);
    const bow = s.stacks.find((x) => x.creature.id === "longbowman")!;
    const brute = s.stacks.find((x) => x.creature.id === "orc-brute")!;
    expect(siegeStackLines(s, bow)).toEqual([
      "Over the walls: its shots at stacks inside the walls do half damage.",
    ]);
    expect(siegeStackLines(s, brute)).toEqual([]);
    const target = s.stacks.find((x) => x.side === "defender")!;
    const p = previewAttack(s, {
      type: "shoot",
      stackId: bow.id,
      targetId: target.id,
    });
    expect(overTheWalls(p.strike?.breakdown)).toBe(true);
  });
});

describe("siege log lines", () => {
  const meta = { index: 0, cause: null, rule: "siege:catapult" };
  const s = siege(3);
  it("says the throw, the breach, the tower's shot and the aim", () => {
    const line = (e: BattleEvent): string | null => siegeLogLine(e, s);
    expect(
      line({
        ...meta,
        type: "catapult",
        target: "gate",
        aimed: false,
        hit: true,
        hpAfter: 2,
      }),
    ).toBe("The catapult hits the gate: 2 HP left");
    expect(
      line({
        ...meta,
        type: "catapult",
        target: "wall-1",
        aimed: true,
        hit: false,
        hpAfter: 3,
      }),
    ).toBe("The catapult misses the upper wall (aimed)");
    expect(
      line({
        ...meta,
        type: "wallDown",
        piece: "wall-3",
        hexes: [],
        towers: ["tower-bottom"],
      }),
    ).toBe("Bottom wall falls: a breach in the walls, and its tower with it");
    expect(
      line({ ...meta, type: "wallDown", piece: "gate", hexes: [], towers: [] }),
    ).toBe("The gate falls: the way in is open");
    const bow = s.stacks.find((x) => x.creature.id === "longbowman")!;
    expect(
      line({
        ...meta,
        type: "towerShot",
        tower: "tower-top",
        hex: at(11, 0),
        targetId: bow.id,
        harm: 50,
      }),
    ).toMatch(/^The top tower shoots .+: 50 Harm$/);
    expect(line({ ...meta, type: "catapultAim", target: null })).toBe(
      "The catapult is left to its own choice",
    );
    expect(line({ ...meta, type: "wait", stackId: bow.id })).toBeNull();
  });
});

describe("the catapult's aim", () => {
  it("offers every standing piece then automatic, and sends a legal free action", () => {
    let s = withHp(siege(2), "wall-1", 0);
    const list = catapultChoices(s);
    expect(list.map((c) => c.target)).toEqual([
      "wall-0",
      "gate",
      "wall-2",
      "wall-3",
      null,
    ]);
    expect(list.at(-1)!.current).toBe(true);
    expect(list.at(-1)!.label).toBe("Automatic (gate)");
    expect(list.find((c) => c.target === "gate")!.next).toBe(true);
    expect(siegePieceName("wall-2")).toBe("Lower wall");
    // The active stack is an attacker's in round 1.
    const actor = s.stacks.find((x) => x.id === s.activeStackId)!;
    expect(actor.side).toBe("attacker");
    const a = aimAction(s, "wall-3")!;
    expect(a).toEqual({
      type: "aimCatapult",
      stackId: actor.id,
      target: "wall-3",
    });
    expect(isLegalAction(s, a)).toBe(true);
    expect(aimAction(s, "wall-1")).toBeNull();
    s = { ...s, siege: { ...s.siege!, aim: "wall-3" } };
    expect(catapultChoices(s).find((c) => c.target === "wall-3")!.current).toBe(
      true,
    );
  });

  it("is a bar button with T on an attacker's turn only", () => {
    const s = siege(1);
    const bar = actionBar(s, TURN);
    const cat = bar.find((b) => b.key === "catapult")!;
    expect(cat.hotkey).toBe("T");
    expect(cat.group).toBe("siege");
    expect(cat.state).toBe("ready");
    expect(cat.badge).toBe("auto");
    expect(bar.filter((b) => b.hotkey === "T")).toHaveLength(1);
    expect(catapultBarAction(s, { ...TURN, playerTurn: false })?.state).toBe(
      "blocked",
    );
    // A defender's turn: no catapult.
    const d = s.stacks.find((x) => x.side === "defender")!;
    expect(catapultBarAction({ ...s, activeStackId: d.id }, TURN)).toBeNull();
    // An open field: none either.
    const open: BattleState = { ...s };
    delete (open as { siege?: unknown }).siege;
    expect(catapultBarAction(open, TURN)).toBeNull();
    // Everything down: shown, but blocked.
    let down = s;
    for (const id of ["wall-0", "wall-1", "gate", "wall-2", "wall-3"] as const)
      down = withHp(down, id, 0);
    expect(catapultBarAction(down, TURN)?.reason).toBe(
      "Every wall piece is down",
    );
    expect(catapultChoices(down)).toEqual([]);
  });
});

describe("siege beats", () => {
  it("time the throw, the fall and the tower's arrow, with their sounds", () => {
    const s = siege(3);
    const meta = { index: 0, cause: null, rule: "x" };
    const events: BattleEvent[] = [
      {
        ...meta,
        type: "catapult",
        target: "gate",
        aimed: false,
        hit: true,
        hpAfter: 0,
      },
      {
        ...meta,
        index: 1,
        type: "wallDown",
        piece: "gate",
        hexes: [at(11, 5)],
        towers: [],
      },
      {
        ...meta,
        index: 2,
        type: "towerShot",
        tower: "tower-top",
        hex: at(11, 0),
        targetId: s.stacks[0]!.id,
        harm: 50,
      },
    ];
    const beats = planBatch(events, s, { speed: 1, reduced: false });
    expect(beats.map((b) => b.base)).toEqual([
      DURATIONS.catapult,
      DURATIONS.breach,
      expect.any(Number),
    ]);
    expect(beats[0]!.cues).toEqual(["battle.shot.rock", "battle.impact.heavy"]);
    expect(beats[2]!.cues).toEqual(["battle.shot.arrow"]);
    for (const b of beats) expect(b.base).toBeLessThan(400);
    const instant = planBatch(events, s, { speed: Infinity, reduced: false });
    expect(instant.every((b) => b.ms === 0 && b.cues.length === 0)).toBe(true);
  });
});

describe("the debug view's siege", () => {
  it("fights a fort 1+ town as a siege, towers at fort 3", () => {
    const town = { faction: "humans" as const, fortLevel: 3, isHold: false };
    expect(debugSiege(town, null)).toEqual({
      siege: { fortLevel: 3, towerHarm: 50 },
    });
    expect(debugSiege(town, "5").siege?.towerHarm).toBe(70);
    expect(debugSiege({ ...town, fortLevel: 1 }, null)).toEqual({
      siege: { fortLevel: 1, towerHarm: null },
    });
    expect(debugSiege({ ...town, fortLevel: 0 }, null)).toEqual({});
  });

  it("sets pieces' HP by hand", () => {
    let s = siege(3);
    s = { ...s, siege: { ...s.siege!, aim: "gate" } };
    const after = debugWalls(s, "gate:0,wall-1:1,wall-9:0,wall-2:x");
    const hp = Object.fromEntries(after.siege!.pieces.map((p) => [p.id, p.hp]));
    expect(hp["gate"]).toBe(0);
    expect(hp["wall-1"]).toBe(1);
    expect(hp["wall-2"]).toBe(3);
    // An aim at a fallen piece goes back to automatic.
    expect(after.siege!.aim).toBeNull();
  });
});
