/**
 * Command texts (bead bzc.302): a player never reads the letter C. Every
 * Command says its numbers, and each Command special says what that hero's
 * own Command does better, with numbers that match the rule.
 */
import { describe, expect, it } from "vitest";
import {
  commandBonus,
  commandStrength,
  specialtyText,
} from "../../../src/core/game/effects.ts";
import { newHeroState } from "../../../src/core/game/players.ts";
import {
  COMMANDS,
  NAMED_HEROES,
  getHeroClass,
} from "../../../src/data/classes.ts";
import { SKILLS } from "../../../src/data/skills.ts";

const LONE_C = /\bC\b/;
const numbers = (text: string): number[] =>
  [...text.matchAll(/\d+/g)].map((m) => Number(m[0]));

describe("Command texts", () => {
  it("have numbers in place of C, on every class", () => {
    for (const c of Object.values(COMMANDS)) {
      for (const text of [c.text, c.grows, c.rule(4, 1), c.special ?? ""])
        expect(text, c.id).not.toMatch(LONE_C);
      expect(c.text.startsWith(c.rule(1)), c.id).toBe(true);
      expect(c.rule(2), c.id).not.toBe(c.rule(1));
      expect(c.tile(2), c.id).not.toBe(c.tile(1));
      expect(c.tile(1).length, c.id).toBeLessThanOrEqual(9);
    }
    for (const s of Object.values(SKILLS))
      for (const r of s?.ranks ?? []) expect(r.text).not.toMatch(LONE_C);
  });

  it("each Command special names its hero's own Command and its real numbers", () => {
    const heroes = NAMED_HEROES.filter((h) => h.specialty.kind === "command");
    expect(heroes).toHaveLength(6);
    for (const def of heroes) {
      if (def.specialty.kind !== "command") continue;
      const command = COMMANDS[def.specialty.command]!;
      expect(command.id).toBe(getHeroClass(def.heroClass).command);
      const text = specialtyText(def.specialty);
      expect(text).toBe(command.special);
      expect(text.startsWith(command.name), text).toBe(true);
      // "3 at level 1 instead of 2": this hero's number and anyone else's.
      const h = newHeroState("h", def, 0, 0, 0);
      const mine = command.tile(commandStrength(h), commandBonus(h));
      const theirs = command.tile(commandStrength(h) - 1);
      expect(mine).not.toBe(theirs);
      expect(numbers(text)).toEqual(
        expect.arrayContaining([...numbers(mine), ...numbers(theirs)]),
      );
      // Still better at every level, Single Combat's limit included.
      for (const level of [1, 5, 10, 20, 30]) {
        const at = { ...h, level };
        const c = commandStrength(at);
        expect(command.tile(c, 1), `${def.id} ${level}`).not.toBe(
          command.tile(c - 1),
        );
      }
    }
  });
});
