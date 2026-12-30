// Condition badges as icons and link lines only for the active or hovered
// stack (UI_V2 UI2-04, bead border_marches-bzc.55).
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  conditionKind,
  conditionKindIds,
} from "../../../src/core/battle/index.ts";
import { registerSpells } from "../../../src/core/magic/index.ts";
import { iconFor } from "../../../src/assets/icons.ts";
import { isKeyword, keyword } from "../../../src/data/keywords.ts";
import {
  BADGE_SIZE,
  LOSS_COLOR,
  MAX_BADGES,
  badgeAt,
  badgeRects,
  badgeRow,
  badgeRowWidth,
  pipOf,
  visibleLinks,
} from "../../../src/render/battle/grammar-view.ts";
import type {
  ConditionPip,
  LinkLine,
} from "../../../src/render/battle/grammar-view.ts";

registerSpells();

function pip(
  kind: string,
  over: Partial<{ bane: boolean; hold: boolean; link: string | null }> = {},
  uid = 0,
): ConditionPip {
  return pipOf({
    uid,
    kind,
    school: "bloom",
    polarity: over.bane === true ? "bane" : "boon",
    hold: over.hold ?? false,
    link: over.link ?? null,
  });
}

describe("condition badges (UI2-04)", () => {
  it("every condition kind in the engine has its own 16 px icon", () => {
    const ids = conditionKindIds();
    // The humans' link conditions and the spells' kinds are registered.
    expect(ids).toEqual(
      expect.arrayContaining(["sworn", "challenged", "venomed", "warded"]),
    );
    for (const id of ids) {
      expect(isKeyword(id), `keyword ${id}`).toBe(true);
      expect(keyword(id).icon, `keyword icon ${id}`).toEqual({
        kind: "condition",
        id,
      });
      const ref = iconFor("condition", id, 16);
      const file = join("public", ref.asset.path);
      expect(existsSync(file), file).toBe(true);
      expect(ref.fallback, `${conditionKind(id).name} has art`).toBe(false);
      expect(ref.asset.w, `${id} 16 px`).toBe(16);
    }
    // The grammar demo's Guarded (src/ui/battle/debug.ts) has art too.
    const guard = iconFor("condition", "demo-guard", 16);
    expect([guard.fallback, guard.asset.w]).toEqual([false, 16]);
  });

  it("a Defense lost as a spell's own price shows a split shield (bzc.312)", () => {
    const price = {
      uid: 1,
      kind: "venomed",
      school: "bloom",
      polarity: "bane",
      source: "price:Smash Everything!",
    } as const;
    expect(pipOf(price)).toMatchObject({
      kind: "guard-down",
      color: LOSS_COLOR,
    });
    expect(pipOf({ ...price, source: "Venom Spit" }).kind).toBe("venomed");
    for (const size of [16, 32] as const) {
      const ref = iconFor("condition", "guard-down", size);
      expect([ref.fallback, ref.asset.w]).toEqual([false, size]);
    }
  });

  it("shows two plates at most, Holds, links, banes then boons, and +N", () => {
    const pips = [
      pip("lucky", {}, 1),
      pip("venomed", { bane: true }, 2),
      pip("heartened", {}, 3),
      pip("sworn", { link: "d0" }, 4),
      pip("frozen", { bane: true, hold: true }, 5),
    ];
    // Three until bzc.321.6: in a crowd the third lay on the next stack.
    expect(MAX_BADGES).toBe(2);
    const row = badgeRow(pips);
    expect(row.shown.map((p) => p.kind)).toEqual(["frozen"]);
    expect(row.more).toBe(4);
    expect(badgeRow(pips.slice(0, 2))).toEqual({
      shown: [pips[1], pips[0]],
      more: 0,
    });
    expect(badgeRow([])).toEqual({ shown: [], more: 0 });
  });

  it("lays the badges in one row from its corner, as wide as it says", () => {
    const corner = { x: 100, y: 200 };
    const two = [pip("venomed", { bane: true }, 1), pip("lucky", {}, 2)];
    const three = [...two, pip("shaken", { bane: true }, 3)];
    for (const pips of [two.slice(0, 1), two, three]) {
      const rects = badgeRects(corner, pips);
      expect(rects[0]).toMatchObject({ ...corner, h: BADGE_SIZE });
      const last = rects.at(-1)!;
      expect(last.x + last.w - corner.x).toBe(badgeRowWidth(pips));
      expect(new Set(rects.map((r) => r.y)).size).toBe(1);
    }
    expect(badgeRects(corner, two).map((r) => r.pip?.kind)).toEqual([
      "venomed",
      "lucky",
    ]);
    expect(badgeRects(corner, three).at(-1)).toMatchObject({
      pip: null,
      more: 2,
    });
    expect(badgeRects(corner, [])).toEqual([]);
    expect(badgeRowWidth([])).toBe(0);
  });

  it("a row with room for one plate says in its corner that there are more", () => {
    const pips = [pip("lucky", {}, 1), pip("venomed", { bane: true }, 2)];
    const rects = badgeRects({ x: 0, y: 0 }, pips, 1);
    expect(rects).toHaveLength(1);
    expect(rects[0]).toMatchObject({ w: BADGE_SIZE, more: 1 });
    expect(rects[0]!.pip?.kind).toBe("venomed");
    expect(badgeRowWidth(pips, 1)).toBe(BADGE_SIZE);
  });

  it("finds the stack whose badges are pointed at", () => {
    const base = { x: 100, y: 200, visible: true, count: 5 };
    const lucky = [pip("lucky")];
    const units = [
      { ...base, id: "a0", pips: lucky },
      { ...base, id: "a1", x: 300, visible: false, pips: lucky },
      { ...base, id: "a2", x: 500, pips: [] },
    ];
    const box = { x: 4, y: 2, w: BADGE_SIZE, h: BADGE_SIZE };
    const rows = new Map(
      units.map((u) => [
        u.id,
        {
          chip: null,
          badges: u.pips.length > 0 ? box : null,
          intent: null,
          swap: null,
        },
      ]),
    );
    expect(badgeAt(units, rows, { x: 112, y: 210 })).toBe("a0");
    expect(badgeAt(units, rows, { x: 112, y: 190 })).toBeNull();
    // Hidden stacks and stacks without conditions have no badges.
    expect(badgeAt(units, rows, { x: 312, y: 210 })).toBeNull();
    expect(badgeAt(units, rows, { x: 512, y: 210 })).toBeNull();
  });

  it("draws link lines only for the active or the hovered stack", () => {
    const links: LinkLine[] = [
      { near: "a0", far: "d0", color: "#fff", label: "Sworn" },
      { near: "a1", far: "a2", color: "#fff", label: "Scapegoat" },
    ];
    expect(visibleLinks(links, null, null)).toEqual([]);
    expect(visibleLinks(links, "a0", null)).toEqual([links[0]]);
    expect(visibleLinks(links, "d1", "d0")).toEqual([links[0]]);
    expect(visibleLinks(links, "a2", "a0")).toEqual(links);
    expect(visibleLinks(links, "d1", "a3")).toEqual([]);
  });
});
