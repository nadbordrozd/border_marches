/**
 * The casting input rules (bead border_marches-bzc.234): open the book,
 * pick a spell, click a target = cast. No Cast button, no "are you sure";
 * a spell with no target casts from the book; by finger the tap that would
 * cast previews first; a choice the field cannot show is a chip that
 * casts; Echo and Fuel are switches armed before the last click.
 */

import { describe, expect, it } from "vitest";
import type { ActTarget } from "../../src/core/battle/index.ts";
import {
  SWITCH_OFF,
  bookPick,
  castKey,
  castOptions,
  cycleSwitch,
  fieldInput,
  optionInput,
  switchChoice,
  toggleSwitch,
} from "../../src/ui/battle/cast-flow.ts";
import type { CastContext, CastStep } from "../../src/ui/battle/cast-flow.ts";
import type { CastChoice } from "../../src/ui/battle/spell-targets.ts";
import { shortForecast } from "../../src/ui/battle/spellbook.ts";

const ctx = (
  steps: readonly CastStep[],
  targets: readonly ActTarget[] = [],
  over: Partial<CastContext> = {},
): CastContext => ({
  spell: "jolt",
  steps,
  targets,
  follow: () => [],
  touch: false,
  armed: null,
  ...over,
});

const stack = (id: string, noEffect: string | null = null): CastChoice => ({
  target: { stack: id },
  hex: { col: 1, row: 1 },
  noEffect,
});
const cond = (id: string, uid: number, noEffect: string | null = null) => ({
  target: { stack: id, condition: uid } as ActTarget,
  hex: { col: 1, row: 1 },
  noEffect,
});

describe("picking a page", () => {
  it("casts a spell with no target at once; aims one with targets", () => {
    expect(bookPick([])).toBe("cast");
    expect(bookPick(["stack"])).toBe("aim");
    expect(bookPick(["hex", "hex", "hex"])).toBe("aim");
  });
});

describe("a click on the field (mouse)", () => {
  it("casts on the target that completes the spell: no Cast button", () => {
    expect(fieldInput(ctx(["stack"]), [stack("d0")])).toEqual({
      kind: "cast",
      targets: [{ stack: "d0" }],
    });
  });

  it("takes the first of two targets, then casts on the second", () => {
    const first = fieldInput(ctx(["stack", "stack"]), [stack("a1")]);
    expect(first).toEqual({ kind: "next", targets: [{ stack: "a1" }] });
    expect(
      fieldInput(ctx(["stack", "stack"], [{ stack: "a1" }]), [stack("a2")]),
    ).toEqual({ kind: "cast", targets: [{ stack: "a1" }, { stack: "a2" }] });
  });

  it("casts a line on its direction: the third hex follows", () => {
    const start = { hex: { col: 3, row: 3 } };
    const second = { hex: { col: 4, row: 3 } };
    const third = { hex: { col: 5, row: 3 } };
    const c = ctx(["hex", "hex", "hex"], [start], {
      follow: (t) => (t.length === 2 ? [third] : []),
    });
    expect(
      fieldInput(c, [{ target: second, hex: second.hex, noEffect: null }]),
    ).toEqual({ kind: "cast", targets: [start, second, third] });
  });

  it("refuses a target that would change nothing, with the reason", () => {
    expect(
      fieldInput(ctx(["stack"]), [stack("d0", "Goblins are immune to it")]),
    ).toEqual({ kind: "refused", reason: "Goblins are immune to it" });
  });

  it("ignores a click where nothing can be picked", () => {
    expect(fieldInput(ctx(["stack"]), [])).toEqual({ kind: "nothing" });
    // A choice step is never picked on the field.
    expect(
      fieldInput(ctx(["condition", "choice"], [cond("a1", 1).target]), []),
    ).toEqual({
      kind: "nothing",
    });
  });

  it("takes a stack's only condition at once, and offers chips for several", () => {
    expect(fieldInput(ctx(["condition"]), [cond("a1", 7)])).toEqual({
      kind: "cast",
      targets: [{ stack: "a1", condition: 7 }],
    });
    expect(
      fieldInput(ctx(["condition"]), [cond("a1", 7), cond("a1", 8)]),
    ).toEqual({ kind: "options", stack: "a1" });
    // Conditions that would change nothing do not count.
    expect(
      fieldInput(ctx(["condition"]), [cond("a1", 7), cond("a1", 8, "held")]),
    ).toEqual({ kind: "cast", targets: [{ stack: "a1", condition: 7 }] });
  });

  it("goes on to the chips when a condition is followed by +2 / -2", () => {
    expect(fieldInput(ctx(["condition", "choice"]), [cond("a1", 7)])).toEqual({
      kind: "next",
      targets: [{ stack: "a1", condition: 7 }],
    });
  });
});

describe("a tap on the field (finger, bead bzc.223's rule)", () => {
  it("previews the tap that would cast; a second tap on it casts", () => {
    const one = fieldInput(ctx(["stack"], [], { touch: true }), [stack("d0")]);
    const key = castKey("jolt", [{ stack: "d0" }]);
    expect(one).toEqual({ kind: "preview", key, targets: [{ stack: "d0" }] });
    expect(
      fieldInput(ctx(["stack"], [], { touch: true, armed: key }), [
        stack("d0"),
      ]),
    ).toEqual({ kind: "cast", targets: [{ stack: "d0" }] });
  });

  it("previews again when the second tap lands on another target", () => {
    const armed = castKey("jolt", [{ stack: "d0" }]);
    expect(
      fieldInput(ctx(["stack"], [], { touch: true, armed }), [stack("d1")]),
    ).toMatchObject({ kind: "preview", targets: [{ stack: "d1" }] });
  });

  it("acts at once on a tap that only picks an earlier target", () => {
    expect(
      fieldInput(ctx(["stack", "stack"], [], { touch: true }), [stack("a1")]),
    ).toEqual({ kind: "next", targets: [{ stack: "a1" }] });
  });
});

describe("the strip's chips", () => {
  const lucky = cond("a1", 7);
  const venom = cond("a1", 8);
  const other = cond("a2", 9);
  const choicesFor = (prefix: readonly ActTarget[]): CastChoice[] =>
    prefix.length === 0
      ? [lucky, venom, other]
      : [
          { target: { choice: "+2" }, hex: null, noEffect: null },
          { target: { choice: "-2" }, hex: null, noEffect: "a Hold" },
        ];

  it("lists the picked stack's conditions", () => {
    const list = castOptions(["condition"], [], "a1", choicesFor);
    expect(list.map((o) => o.targets)).toEqual([
      [lucky.target],
      [venom.target],
    ]);
  });

  it("joins a condition with +2 and -2, so Wind takes one chip", () => {
    const list = castOptions(["condition", "choice"], [], "a1", choicesFor);
    expect(list).toEqual([
      { targets: [lucky.target, { choice: "+2" }], noEffect: null },
      { targets: [lucky.target, { choice: "-2" }], noEffect: "a Hold" },
      { targets: [venom.target, { choice: "+2" }], noEffect: null },
      { targets: [venom.target, { choice: "-2" }], noEffect: "a Hold" },
    ]);
  });

  it("offers +2 and -2 alone once the condition is chosen", () => {
    const list = castOptions(
      ["condition", "choice"],
      [lucky.target],
      null,
      choicesFor,
    );
    expect(list.map((o) => o.targets.at(-1))).toEqual([
      { choice: "+2" },
      { choice: "-2" },
    ]);
  });

  it("has none on a field step or before a stack is picked", () => {
    expect(castOptions(["stack"], [], null, choicesFor)).toEqual([]);
    expect(castOptions(["condition"], [], null, choicesFor)).toEqual([]);
  });

  it("casts on the chip that completes the spell; by finger after a preview", () => {
    const o = { targets: [lucky.target, { choice: "+2" }], noEffect: null };
    const steps: CastStep[] = ["condition", "choice"];
    expect(optionInput(ctx(steps), o)).toEqual({
      kind: "cast",
      targets: o.targets,
    });
    const tap = optionInput(ctx(steps, [], { touch: true }), o);
    expect(tap.kind).toBe("preview");
    const key = tap.kind === "preview" ? tap.key : "";
    expect(optionInput(ctx(steps, [], { touch: true, armed: key }), o)).toEqual(
      { kind: "cast", targets: o.targets },
    );
  });

  it("goes on to the field after a chip that is not the last (Pass On)", () => {
    expect(
      optionInput(ctx(["condition", "stack"]), {
        targets: [lucky.target],
        noEffect: null,
      }),
    ).toEqual({ kind: "next", targets: [lucky.target] });
  });

  it("refuses a chip that would change nothing", () => {
    expect(
      optionInput(ctx(["choice"]), {
        targets: [{ choice: "-2" }],
        noEffect: "a Hold",
      }),
    ).toEqual({ kind: "refused", reason: "a Hold" });
  });
});

describe("Echo and Fuel switches", () => {
  it("toggle on (the first option) and off from the strip", () => {
    const on = toggleSwitch(SWITCH_OFF);
    expect(on).toEqual({ on: true, pick: 0 });
    expect(toggleSwitch(on)).toEqual(SWITCH_OFF);
  });

  it("step through a target's options with the key, then off", () => {
    let s = cycleSwitch(SWITCH_OFF, 3);
    expect(s).toEqual({ on: true, pick: 0 });
    s = cycleSwitch(s, 3);
    expect(s).toEqual({ on: true, pick: 1 });
    s = cycleSwitch(s, 3);
    expect(s).toEqual({ on: true, pick: 2 });
    expect(cycleSwitch(s, 3)).toEqual(SWITCH_OFF);
    // With one option or none known, the key toggles.
    expect(cycleSwitch({ on: true, pick: 0 }, 1)).toEqual(SWITCH_OFF);
    expect(cycleSwitch(SWITCH_OFF, 0)).toEqual({ on: true, pick: 0 });
  });

  it("use the chosen option of the target the cast lands on", () => {
    expect(switchChoice(SWITCH_OFF, ["a", "b"])).toBeNull();
    expect(switchChoice({ on: true, pick: 1 }, ["a", "b"])).toBe("b");
    // A target with fewer options uses its last; none: nothing.
    expect(switchChoice({ on: true, pick: 4 }, ["a", "b"])).toBe("b");
    expect(switchChoice({ on: true, pick: 0 }, [])).toBeNull();
  });
});

describe("the book's forecast of a spell with no target", () => {
  it("says who dies and who comes back, not what the sentence says", () => {
    expect(
      shortForecast([
        "Skeletons: −118 HP, 9 killed",
        "Ghouls: −118 HP, all 2 killed; +Burning",
        "Late King: −118 HP",
      ]),
    ).toBe("Kills: Skeletons 9, Ghouls 2");
    expect(
      shortForecast([
        "Men-at-Arms ×8 come back from the dead",
        "Squires: +40 HP, 3 back",
      ]),
    ).toBe("Back: Squires 3. Men-at-Arms ×8 come back from the dead");
    expect(shortForecast(["Ghouls: +Terrified", "Vampires: +Terrified"])).toBe(
      "",
    );
  });
});
