// What is due at the start of a round (bead border_marches-bzc.321.32): the
// turn order, the stack's mark and its card say it in words, and no effect's
// id can reach the player, whatever is scheduled.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  APPOINTMENT_EFFECT,
  GET_UP_EFFECT,
  effectIds,
} from "../../../src/core/battle/index.ts";
import type {
  BattleState,
  ScheduledEvent,
} from "../../../src/core/battle/index.ts";
import { registerSpells } from "../../../src/core/magic/index.ts";
import { conditionPips } from "../../../src/render/battle/grammar-view.ts";
import { appointmentsOf, dueEvent } from "../../../src/ui/battle/due.ts";
import { timelineEntries } from "../../../src/ui/battle/grammar.ts";
import { stackInfo } from "../../../src/ui/battle/info.ts";
import { turnQueue } from "../../../src/ui/battle/queue.ts";
import { withFx } from "../../core/battle/helpers.ts";
import { at, battle, patch, unit } from "./helpers.ts";

registerSpells();

const board = () =>
  battle(
    [unit("raptor", 7, at(1, 1)), unit("caveman", 20, at(1, 4))],
    [unit("goblin", 30, at(13, 1)), unit("troll", 1, at(13, 7))],
  );

const event = (
  id: string,
  args: unknown,
  over: Partial<ScheduledEvent> = {},
): ScheduledEvent =>
  ({
    id: 77,
    round: 2,
    phase: "start",
    effect: { id, args },
    side: "attacker",
    source: id,
    ...over,
  }) as ScheduledEvent;
const due = (...scheduled: ScheduledEvent[]): BattleState => ({
  ...board(),
  scheduled,
});
const appointment = (target: string, x = 86) =>
  event(APPOINTMENT_EFFECT, { target, x, fuel: 1 });

describe("an Appointment", () => {
  it("names the stack and the damage in the turn order, at the round it is due", () => {
    const s = due(appointment("d0"));
    const q = turnQueue(s, 20);
    const i = q.findIndex((e) => e.kind === "event");
    const e = q[i];
    if (e?.kind !== "event") throw new Error("no tile");
    expect(e.label).toBe("Appointment");
    expect(e.due?.text).toBe("The Goblins take 86 damage when round 2 starts.");
    expect(e.due?.stackId).toBe("d0");
    // Right behind the divider: before anything acts in round 2.
    expect(q[i - 1]).toMatchObject({ kind: "divider", round: 2 });
  });

  it("marks that stack and nobody else, and its cards say it", () => {
    const s = due(appointment("d1", 58));
    const marked = s.stacks.filter((x) => conditionPips(s, x.id).length > 0);
    expect(marked.map((x) => x.id)).toEqual(["d1"]);
    expect(appointmentsOf(s, "d1")[0]?.text).toBe(
      "The Troll takes 58 damage when round 2 starts.",
    );
    expect(appointmentsOf(s, "d0")).toEqual([]);
    const card = stackInfo(
      s,
      s.stacks.find((x) => x.id === "d1")!,
    );
    expect(card.statuses).toContain(
      "Appointment: the Troll takes 58 damage when round 2 starts",
    );
  });

  it("is gone with its stack", () => {
    const s = patch(due(appointment("d0")), "d0", { count: 0 });
    expect(turnQueue(s, 20).some((e) => e.kind === "event")).toBe(false);
  });
});

describe("whatever is scheduled", () => {
  // The args a rule gives, a stack that lives, one that fell, and none.
  const shapes: readonly unknown[] = [
    null,
    { stackId: "d0", target: "d0", x: 5, harm: 5, hex: at(5, 5) },
    { stackId: "a1", target: "a1", x: 5, harm: 5, hex: at(5, 5) },
  ];

  it("is told in words: no effect's id, for every effect there is", () => {
    expect(effectIds()).toContain(APPOINTMENT_EFFECT);
    expect(effectIds()).toContain(GET_UP_EFFECT);
    for (const id of [...effectIds(), "spell:not-thought-of-yet"])
      for (const args of shapes) {
        if (args === null && id === APPOINTMENT_EFFECT) continue;
        const s = patch(due(event(id, args)), "a1", { count: 0 });
        const said = [
          ...timelineEntries(s)
            .filter((e) => e.kind === "event")
            .flatMap((e) => [e.label, e.note, e.due?.name, e.due?.text]),
          ...turnQueue(s, 20).flatMap((e) =>
            e.kind === "event" ? [e.label, e.note, e.due?.text] : [],
          ),
        ].join("\n");
        expect(said).not.toContain(id);
        expect(said, id).not.toMatch(/\w:\w|[a-z]+-[a-z]+-|undefined|null/);
      }
  });

  it("has words of its own wherever a rule schedules something", () => {
    // Every schedule({ effect: { id } }) in the rules names one of these.
    const known = new Set([
      "APPOINTMENT_EFFECT",
      "GET_UP_EFFECT",
      "SHELL_EFFECT",
      "DECK_GUN_EFFECT",
    ]);
    const files = readdirSync(join(process.cwd(), "src/core"), {
      recursive: true,
      encoding: "utf8",
    }).filter((f) => f.endsWith(".ts"));
    const used = new Set<string>();
    for (const f of files) {
      const text = readFileSync(join(process.cwd(), "src/core", f), "utf8");
      for (const m of text.matchAll(/\.schedule\(\{[^;]*?id: ([\w":-]+)/g))
        used.add(m[1]!);
    }
    expect([...used].sort()).toEqual([...known].sort());
  });

  it("a stack that gets up is called by its name", () => {
    const fell = patch(due(event(GET_UP_EFFECT, { stackId: "a1" })), "a1", {
      count: 0,
    });
    expect(dueEvent(fell, fell.scheduled[0]!)).toMatchObject({
      name: "Cavemen rise again",
      picture: { kind: "creature", id: "caveman" },
    });
  });

  it("an event made by the engine is told the same way", () => {
    const s = withFx(board(), (fx) => {
      fx.schedule({
        round: 2,
        phase: "start",
        effect: {
          id: APPOINTMENT_EFFECT,
          args: { target: "d0", x: 9, fuel: 2 },
        },
        side: "attacker",
      });
    }).state;
    expect(timelineEntries(s).at(-1)?.label).toBe("Appointment");
    expect(timelineEntries(s).at(-1)?.note).toMatch(/take 18 damage/);
  });
});
