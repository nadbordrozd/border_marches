// Where a stack's marks go in a crowd (bead border_marches-bzc.321.6).
import { describe, expect, it } from "vitest";
import type { Hex } from "../../../src/core/battle/index.ts";
import { CREATURE_ART, unitArt } from "../../../src/assets/unit-art.ts";
import { UNIT_HEADS } from "../../../src/assets/unit-heads.ts";
import {
  FEET_BELOW_CENTER,
  HEX_SIZE,
  HEX_W,
  feetPoint,
} from "../../../src/render/battle/geometry.ts";
import { homeFacing } from "../../../src/render/battle/scene.ts";
import {
  headBox,
  layoutTags,
  sharedArea,
} from "../../../src/render/battle/tags.ts";
import type { TagBox, TagUnit } from "../../../src/render/battle/tags.ts";
import type { ConditionPip } from "../../../src/render/battle/grammar-view.ts";

const pips = (n: number): ConditionPip[] =>
  Array.from({ length: n }, (_, i) => ({
    key: `p${i}`,
    kind: "burning",
    color: "#ffffff",
    bane: true,
    hold: false,
    link: null,
  })) as unknown as ConditionPip[];

/** Two ranks of three against each other, every hex touching the next. */
const HEXES: readonly (readonly [string, Hex])[] = [
  ["a0", { col: 6, row: 3 }],
  ["a1", { col: 6, row: 4 }],
  ["a2", { col: 6, row: 5 }],
  ["a3", { col: 5, row: 4 }],
  ["a4", { col: 7, row: 6 }],
  ["a5", { col: 5, row: 6 }],
  ["d0", { col: 7, row: 3 }],
  ["d1", { col: 7, row: 4 }],
  ["d2", { col: 7, row: 5 }],
  ["d3", { col: 8, row: 4 }],
  ["d4", { col: 8, row: 6 }],
  ["d5", { col: 8, row: 5 }],
];

function crowd(creatures: readonly string[], conditions: number): TagUnit[] {
  return HEXES.map(([id, home], i) => ({
    id,
    creatureId: creatures[i % creatures.length]!,
    side: id.startsWith("a") ? "attacker" : "defender",
    home,
    count: [40, 16, 8, 4, 2, 1][i % 6]!,
    defending: false,
    pips: pips(conditions),
    intent: id.startsWith("d"),
    swap: false,
  }));
}

/**
 * What a full crowd may still cost: a mark's corner this far over its hex's
 * edge, and this many square pixels on a head (a head has 500 to 900).
 */
const CORNER_OUT = 9;
const CORNER_ON = 36;

/** Each mark as a box on the stage, with the head of every stack. */
function onStage(units: readonly TagUnit[]) {
  const tags = layoutTags(units);
  return units.map((u) => {
    const f = feetPoint(u.home);
    const t = tags.get(u.id)!;
    return {
      id: u.id,
      hex: { x: f.x, y: f.y - FEET_BELOW_CENTER },
      head: headBox(u.creatureId, homeFacing(u.side), f.x, f.y),
      marks: [t.chip, t.badges, t.intent, t.swap].flatMap((b): TagBox[] =>
        b === null ? [] : [{ ...b, x: b.x + f.x, y: b.y + f.y }],
      ),
    };
  });
}

/** How far a point is out of the hex round `c`, in px (0: inside). */
function outside(c: { x: number; y: number }, x: number, y: number): number {
  const ax = Math.abs(x - c.x);
  const roof = HEX_SIZE - (ax / (HEX_W / 2)) * (HEX_SIZE / 2);
  return Math.max(0, ax - HEX_W / 2, Math.abs(y - c.y) - roof);
}

const FACTIONS = [...new Set(Object.values(CREATURE_ART))].reduce((by, key) => {
  const f = key.split("-")[0]!;
  by.set(f, [...(by.get(f) ?? []), key]);
  return by;
}, new Map<string, string[]>());
/** A creature for each picture. */
const BY_ART = new Map(
  Object.entries(CREATURE_ART).map(([id, art]) => [art, id]),
);

describe("the heads the marks keep off", () => {
  it("every creature's picture has a head box inside it", () => {
    for (const id of Object.keys(CREATURE_ART)) {
      const art = unitArt(id);
      const box = UNIT_HEADS[art.key];
      expect(box, `${art.key} in src/assets/unit-heads.ts`).toBeDefined();
      const [l, t, r, b] = box!;
      expect(r - l, art.key).toBeGreaterThan(5);
      expect(b - t, art.key).toBeGreaterThan(5);
      expect(Math.min(l, t), art.key).toBeGreaterThanOrEqual(0);
      expect(b, art.key).toBeLessThanOrEqual(art.feet.contactY);
    }
  });

  it("turns with the stack", () => {
    const [id] = Object.keys(CREATURE_ART);
    const right = headBox(id!, "right", 100, 100);
    const left = headBox(id!, "left", 100, 100);
    expect(left.x + left.w - 100).toBeCloseTo(100 - right.x);
    expect([left.y, left.w, left.h]).toEqual([right.y, right.w, right.h]);
  });
});

describe("the marks of twelve stacks that touch", () => {
  for (const [faction, art] of FACTIONS)
    it(`${faction}: in their own hex, off every other head, not on each other`, () => {
      const ids = art.map((a) => BY_ART.get(a)!);
      for (const conditions of [0, 1, 2, 4]) {
        const all = onStage(crowd(ids, conditions));
        for (const s of all) {
          for (const m of s.marks) {
            const far = [
              [m.x, m.y],
              [m.x + m.w, m.y],
              [m.x, m.y + m.h],
              [m.x + m.w, m.y + m.h],
            ].map(([x, y]) => outside(s.hex, x!, y!));
            expect(Math.max(...far), `${s.id} outside`).toBeLessThanOrEqual(
              CORNER_OUT,
            );
            for (const o of all)
              if (o !== s)
                expect(
                  sharedArea(m, o.head),
                  `${s.id} on the head of ${o.id} with ${conditions}`,
                ).toBeLessThanOrEqual(CORNER_ON);
          }
          s.marks.forEach((m, i) => {
            for (const n of s.marks.slice(i + 1))
              expect(sharedArea(m, n), `${s.id} on itself`).toBeLessThanOrEqual(
                12,
              );
          });
        }
      }
    });

  it("a stack alone has its count at the front foot, its badges at the back", () => {
    for (const [side, front] of [
      ["attacker", 1],
      ["defender", -1],
    ] as const) {
      const [u] = crowd(["squire"], 1);
      const t = layoutTags([{ ...u!, side }]).get(u!.id)!;
      const mid = (b: TagBox) => b.x + b.w / 2;
      expect(mid(t.chip!) * front).toBeGreaterThan(8);
      expect(mid(t.badges!) * front).toBeLessThan(-8);
    }
  });
});
