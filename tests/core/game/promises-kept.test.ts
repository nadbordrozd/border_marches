/**
 * The guard of bead bzc.298: no skill, feat, special or artifact may carry
 * a rule that nothing in the game reads. Silver Tongue's hiring discount
 * and Packrat's selling price each had a reader function with a passing
 * test, and nobody called either; so a reader counts here only when the
 * game reaches it.
 *
 * It reads the source: a kind or rule id counts as read where it is
 * compared or passed as a string outside src/data. In effects.ts, whose
 * functions only answer when asked, the function must also be used by
 * another file, or by a function that is.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import {
  act,
  hasAct,
  hasConditionKind,
} from "../../../src/core/battle/index.ts";
import { specialtyEffects } from "../../../src/core/game/effects.ts";
import { registerSpells } from "../../../src/core/magic/index.ts";
import { ARTIFACT_LIST } from "../../../src/data/artifacts.ts";
import {
  COMMANDS,
  HERO_CLASSES,
  NAMED_HEROES,
} from "../../../src/data/classes.ts";
import { RULE_SWITCH_IDS, type HeroEffect } from "../../../src/data/effects.ts";
import { FEAT_LIST } from "../../../src/data/feats.ts";
import { SKILLS } from "../../../src/data/skills.ts";

registerSpells();

const SRC = join(import.meta.dirname, "../../../src");
const EFFECTS = join(SRC, "core/game/effects.ts");

const files = readdirSync(SRC, { recursive: true, encoding: "utf8" })
  .filter((f) => f.endsWith(".ts") && !f.startsWith("data/"))
  .map((f) => join(SRC, f));

/** What one piece of source says: the strings it reads, the names it uses. */
interface Uses {
  readonly strings: Set<string>;
  readonly names: Set<string>;
}

/** Where a string is written, not read: `kind: "x"` in an object literal. */
const written = (n: ts.Node): boolean =>
  ts.isPropertyAssignment(n.parent) ||
  ts.isLiteralTypeNode(n.parent) ||
  ts.isImportDeclaration(n.parent) ||
  ts.isExportDeclaration(n.parent);

function uses(root: ts.Node): Uses {
  const out: Uses = { strings: new Set(), names: new Set() };
  const visit = (n: ts.Node): void => {
    // Naming a function in an import or export is not using it.
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) return;
    if (ts.isStringLiteral(n) && !written(n)) out.strings.add(n.text);
    // `riposte-${n}`: the head and a star.
    if (ts.isTemplateExpression(n)) out.strings.add(`${n.head.text}*`);
    if (ts.isIdentifier(n)) out.names.add(n.text);
    ts.forEachChild(n, visit);
  };
  visit(root);
  return out;
}

const parse = (file: string): ts.SourceFile =>
  ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );

/** Every string the running game reads. */
function readStrings(): Set<string> {
  const read = new Set<string>();
  const used = new Set<string>();
  for (const f of files) {
    if (f === EFFECTS) continue;
    const u = uses(parse(f));
    for (const s of u.strings) read.add(s);
    for (const n of u.names) used.add(n);
  }
  const waiting = new Map<string, Uses>();
  for (const s of parse(EFFECTS).statements)
    if (ts.isFunctionDeclaration(s) && s.name !== undefined && s.body)
      waiting.set(s.name.text, uses(s.body));
  for (let grew = true; grew;) {
    grew = false;
    for (const [name, u] of waiting) {
      if (!used.has(name)) continue;
      waiting.delete(name);
      grew = true;
      for (const s of u.strings) read.add(s);
      for (const n of u.names) used.add(n);
    }
  }
  return read;
}

const read = readStrings();
const isRead = (id: string): boolean =>
  read.has(id) || read.has(id.replace(/\d+$/, "*"));

/** Every effect in the data, with what grants it. */
function dataEffects(): Array<{ from: string; effect: HeroEffect }> {
  const out: Array<{ from: string; effect: HeroEffect }> = [];
  const add = (from: string, effects: readonly HeroEffect[]): void => {
    for (const effect of effects) out.push({ from, effect });
  };
  for (const s of Object.values(SKILLS))
    s?.ranks.forEach((r, i) => add(`${s.name} ${i + 1}`, r.effects));
  for (const f of FEAT_LIST) add(f.name, f.effects);
  for (const h of NAMED_HEROES) add(h.name, specialtyEffects(h.specialty));
  for (const a of ARTIFACT_LIST) {
    if (a.kind === "worn") add(a.name, a.effects);
    if (a.kind === "consumable" && a.use.kind === "next-battle")
      add(a.name, a.use.effects);
  }
  return out;
}

describe("every promise has a reader", () => {
  const all = dataEffects();

  it("knows a rule nobody reads when it sees one", () => {
    expect(isRead("hire-discount")).toBe(true);
    expect(isRead("riposte-2")).toBe(true);
    expect(isRead("no-such-rule")).toBe(false);
  });

  it("reads every effect kind the data uses", () => {
    const deaf = all.filter((e) => !isRead(e.effect.kind));
    expect(deaf.map((e) => `${e.from}: ${e.effect.kind}`)).toEqual([]);
  });

  it("reads every rule switch, and something grants each", () => {
    expect(RULE_SWITCH_IDS.filter((id) => !isRead(id))).toEqual([]);
    const granted = new Set(
      all.flatMap((e) => (e.effect.kind === "switch" ? [e.effect.id] : [])),
    );
    expect(RULE_SWITCH_IDS.filter((id) => !granted.has(id))).toEqual([]);
  });

  it("knows every condition a battle-start rule names", () => {
    const unknown = all.flatMap((e) =>
      e.effect.kind === "battle-start" &&
      !hasConditionKind(e.effect.rule.condition)
        ? [`${e.from}: ${e.effect.rule.condition}`]
        : [],
    );
    expect(unknown).toEqual([]);
  });

  it("has an act for every item act and every class's Command", () => {
    for (const a of ARTIFACT_LIST)
      if (a.kind === "worn")
        for (const id of a.itemActs ?? []) {
          expect(hasAct(id), `${a.name}: ${id}`).toBe(true);
          expect(act(id).kind, a.name).toBe("item");
        }
    for (const c of Object.values(HERO_CLASSES)) {
      expect(hasAct(c.command), c.name).toBe(true);
      expect(COMMANDS[c.command], c.name).toBeDefined();
    }
  });

  it("has a use for every kind of consumable", () => {
    for (const a of ARTIFACT_LIST)
      if (a.kind === "consumable")
        expect(isRead(a.use.kind), `${a.name}: ${a.use.kind}`).toBe(true);
  });
});
