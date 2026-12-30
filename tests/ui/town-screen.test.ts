// The town screen's words and data (bead border_marches-bzc.275): one card
// per building family in fixed groups, a plain line on each, the summaries
// under Build and Recruit, the panorama's building sites and badges, the
// big button of the Build dialog and its arrow keys.
import { describe, expect, it } from "vitest";
import { build } from "../../src/core/game/index.ts";
import type { GameState, TownState } from "../../src/core/game/index.ts";
import { newGame } from "../../src/core/game/newGame.ts";
import { FACTIONS, buildingDef, townTree } from "../../src/data/factions.ts";
import type { BuildingId, CreatureId } from "../../src/data/types.ts";
import { arrowTarget, buildAction } from "../../src/ui/town-build.ts";
import {
  dwellingBadge,
  dwellingStrip,
  recruitSummary,
} from "../../src/ui/town-dwellings.ts";
import {
  buildGroups,
  buildLine,
  buildPlots,
  buildSummary,
  cardEffect,
  cardOf,
  cardStage,
  firstChoice,
  townBuildGroups,
} from "../../src/ui/town-hall.ts";
import { noRoom } from "../../src/ui/town-recruit.ts";
import { buildMap, field, heroStart, ok, town } from "../core/game/helpers.ts";

const WITH_TOWNS = FACTIONS.filter((f) => f.town !== null);
const RICH = { gold: 90000, wood: 90, ore: 90, essence: 90 };

/** A fresh Realm town, with patches. */
function game(patch: {
  town?: Partial<TownState>;
  resources?: GameState["players"][0]["resources"];
}): { state: GameState; town: TownState } {
  const map = buildMap(field(8, 8), [
    town("t0", 2, 3, 0),
    heroStart(2, 5, 0),
    town("t1", 6, 3, 1),
    heroStart(6, 5, 1),
  ]);
  const s = newGame(map, {
    players: [
      { kind: "human", faction: "humans" },
      { kind: "ai", faction: "goblins" },
    ],
  });
  const t = { ...s.towns["t0"]!, ...patch.town };
  return {
    state: {
      ...s,
      towns: { ...s.towns, t0: t },
      players: s.players.map((p) =>
        p.id === 0 ? { ...p, resources: patch.resources ?? RICH } : p,
      ),
    },
    town: t,
  };
}
const ALL = townTree("humans")!.order.filter(
  (id) => buildingDef("humans", id)?.harbour === undefined,
);

describe("buildGroups", () => {
  it.each(WITH_TOWNS.map((f) => [f.id]))(
    "puts every %s building on exactly one card, one card a family",
    (faction) => {
      const tree = townTree(faction)!;
      const groups = buildGroups(tree);
      const cards = groups.flatMap((g) => g.cards);
      const ids = cards.flatMap((c) => [
        ...c.stages,
        ...(c.drill === null ? [] : [c.drill]),
      ]);
      expect([...ids].sort()).toEqual([...tree.order].sort());
      expect(groups.map((g) => g.id)).toEqual([
        "town",
        "economy",
        "dwellings",
        "specials",
        "harbour",
      ]);
      // Three rows of six: what the dialog is laid out for.
      expect(groups.map((g) => g.cards.length)).toEqual([3, 3, 6, 3, 3]);
    },
  );

  it("leaves the harbour out of a dry map", () => {
    const { state, town: t } = game({});
    expect(townBuildGroups(state, t).map((g) => g.id)).not.toContain("harbour");
  });

  it("shows a family's next level, and its highest once all stand", () => {
    const { state, town: t } = game({});
    const card = cardOf(townBuildGroups(state, t), "town-hall")!;
    expect(cardStage(card, ["village-hall"])).toBe("town-hall");
    expect(cardStage(card, ["village-hall", "town-hall"])).toBe("city-hall");
    expect(cardStage(card, [...card.stages])).toBe("city-hall");
  });
});

describe("buildLine", () => {
  const line = (
    patch: Parameters<typeof game>[0],
    id: BuildingId,
  ): [string, string] => {
    const { state } = game(patch);
    const l = buildLine(state, "t0", id);
    return [l.text, l.tone];
  };

  it("says what can be done, in plain words", () => {
    expect(line({}, "town-hall")).toEqual(["Build", "can"]);
    expect(line({}, "village-hall")).toEqual(["Built", "built"]);
    expect(line({}, "barracks")).toEqual(["Needs Palisade", "locked"]);
    expect(line({ town: { builtToday: true } }, "town-hall")).toEqual([
      "Tomorrow",
      "wait",
    ]);
  });

  it("names the one resource and how much, or the several", () => {
    const poor = { gold: 90000, wood: 3, ore: 0, essence: 0 };
    expect(line({ resources: poor }, "marketplace")).toEqual([
      "Needs 2 more wood",
      "short",
    ]);
    expect(line({ resources: { ...poor, gold: 0 } }, "marketplace")).toEqual([
      "Needs more gold and wood",
      "short",
    ]);
  });

  it("asks for the Keystone when only that is missing", () => {
    expect(
      line(
        { town: { buildings: ALL.filter((b) => b !== "round-table") } },
        "round-table",
      ),
    ).toEqual(["Needs the Keystone", "locked"]);
  });
});

describe("cardEffect", () => {
  it.each(WITH_TOWNS.map((f) => [f.id]))(
    "fits every %s special on its card, whole",
    (faction) => {
      const tree = townTree(faction)!;
      const specials = buildGroups(tree).find((g) => g.id === "specials")!;
      for (const id of specials.cards.flatMap((c) => c.stages)) {
        const def = tree.buildings[id]!;
        const text = cardEffect(def);
        expect(text.length, `${id}: ${text}`).toBeLessThanOrEqual(58);
        expect(text).not.toBe("");
        if (def.needsKeystone === true) {
          expect(text).toContain(String(def.income?.gold));
          expect(def.effect).toContain("+50% creature growth");
        }
      }
    },
  );
});

describe("buildSummary", () => {
  const text = (patch: Parameters<typeof game>[0]): string => {
    const g = game(patch);
    return buildSummary(g.state, g.town).text;
  };

  it("answers whether there is something to build today", () => {
    expect(text({})).toBe("Pick a building");
    expect(text({ town: { builtToday: true } })).toBe("Built today");
    expect(text({ resources: { gold: 0, wood: 0, ore: 0, essence: 0 } })).toBe(
      "Nothing affordable",
    );
    expect(text({ town: { buildings: ALL } })).toBe("All built");
  });

  it("lists what is ready, and the dialog opens on the first", () => {
    const { state, town: t } = game({});
    const { ready } = buildSummary(state, t);
    expect(ready).toContain("town-hall");
    expect(ready).not.toContain("city-hall");
    expect(firstChoice(state, t)).toBe(ready[0]);
  });
});

describe("the panorama's sites and badges", () => {
  it("offers every building not built, today's as can", () => {
    const { state, town: t } = game({});
    const plots = buildPlots(state, t);
    const at = (id: string) => plots.find((p) => p.building === id);
    expect(at("town-hall")?.state).toBe("can");
    expect(at("city-hall")?.state).toBe("locked");
    expect(at("village-hall")).toBeUndefined();
    expect(at("barracks")?.state).toBe("locked");
    expect(at("barracks")?.tip).toContain("Palisade");
  });

  it("has nothing left to do today once the town has built", () => {
    const { state } = game({});
    const next = ok(build(state, "t0", "town-hall")).state;
    const plots = buildPlots(next, next.towns["t0"]!);
    expect(plots.some((p) => p.state === "can")).toBe(false);
    expect(plots.find((p) => p.building === "fort-1")?.state).toBe("short");
  });

  it("has none in a town that is nobody's", () => {
    const { state, town: t } = game({ town: { owner: null } });
    expect(buildPlots(state, t)).toEqual([]);
  });

  it("counts who waits at a dwelling, and only there", () => {
    const { town: t } = game({});
    const n = t.dwellings["squire"]!.available;
    expect(n).toBeGreaterThan(0);
    expect(dwellingBadge(t, "squires-hall")).toBe(String(n));
    expect(dwellingBadge(t, "village-hall")).toBeNull();
    expect(dwellingBadge(t, "barracks")).toBeNull();
    const empty = {
      ...t,
      dwellings: { squire: { available: 0, remainder: 0 } },
    };
    expect(dwellingBadge(empty, "squires-hall")).toBeNull();
  });
});

describe("recruitSummary", () => {
  it("says how many wait, or why none do", () => {
    const { town: t } = game({});
    const n = t.dwellings["squire"]!.available;
    expect(recruitSummary(dwellingStrip(t)).text).toBe(`${n} waiting`);
    expect(
      recruitSummary(
        dwellingStrip({
          ...t,
          dwellings: { squire: { available: 0, remainder: 0 } },
        }),
      ).text,
    ).toBe("None left");
    expect(recruitSummary([]).text).toBe("No dwellings");
  });

  it("tells a full garrison from a purse too small", () => {
    const { state } = game({});
    expect(noRoom(state, "t0", "squire")).toBeNull();
    const full = game({
      town: {
        garrison: [
          "longbowman",
          "man-at-arms",
          "friar",
          "knight",
          "dragonslayer",
          "goblin",
          "imp",
        ].map((creature) => ({ creature: creature as CreatureId, count: 1 })),
      },
    });
    // The first hero stands in the gate and has room of its own.
    expect(noRoom(full.state, "t0", "squire")).toBeNull();
    full.state.heroes[0]!.y += 1;
    expect(noRoom(full.state, "t0", "squire")).toMatch(/No free slot/);
  });
});

describe("the Build dialog", () => {
  const act = (
    patch: Parameters<typeof game>[0],
    id: BuildingId,
  ): ReturnType<typeof buildAction> => {
    const g = game(patch);
    return buildAction(g.state, g.town, id);
  };

  it("builds, or says why it cannot", () => {
    expect(act({}, "town-hall")).toEqual({
      label: "Build",
      choice: { kind: "build", id: "town-hall" },
    });
    expect(act({}, "barracks")).toEqual({
      label: "Needs Palisade",
      choice: null,
    });
    expect(act({ town: { builtToday: true } }, "town-hall").choice).toBeNull();
  });

  it("leads from a finished building to what it is for", () => {
    expect(act({}, "squires-hall").choice).toEqual({
      kind: "recruit",
      creature: "squire",
    });
    expect(act({ town: { buildings: ALL } }, "marketplace").choice).toEqual({
      kind: "market",
    });
    expect(act({ town: { buildings: ALL } }, "magic-guild-4").choice).toEqual({
      kind: "guild",
    });
    expect(act({}, "village-hall").choice).toBeNull();
  });

  it("moves by the arrow keys to the nearest card that way", () => {
    // 0 1 2
    // 3   4   (4 wide, under 1 and 2)
    const box = (left: number, top: number, width = 10) => ({
      left,
      top,
      width,
      height: 10,
    });
    const boxes = [
      box(0, 0),
      box(12, 0),
      box(24, 0),
      box(0, 12),
      box(12, 12, 22),
    ];
    expect(arrowTarget(boxes, 0, "ArrowRight")).toBe(1);
    expect(arrowTarget(boxes, 1, "ArrowLeft")).toBe(0);
    expect(arrowTarget(boxes, 0, "ArrowDown")).toBe(3);
    expect(arrowTarget(boxes, 2, "ArrowDown")).toBe(4);
    expect(arrowTarget(boxes, 3, "ArrowUp")).toBe(0);
    expect(arrowTarget(boxes, 0, "ArrowUp")).toBeNull();
    expect(arrowTarget(boxes, 0, "Enter")).toBeNull();
  });
});
