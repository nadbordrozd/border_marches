// Every text a player can read, out of the source itself (bead
// border_marches-bzc.321.33): each string and template of src/ that holds
// words, with "9" where a template puts a value in. A few strings that no
// screen shows come along (reasons, labels of tools); none is left out.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const SRC = fileURLToPath(new URL("../../src", import.meta.url));

export interface PlayerText {
  readonly from: string;
  readonly text: string;
}

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return files(path);
    return e.name.endsWith(".ts") ? [path] : [];
  });
}

/** The glossary and the rewriting of texts for a finger: patterns. */
const PATTERNS = /(?:data\/keywords|ui\/touch-input|core\/map\/ascii)\.ts$/;
/** "gm-btn gx-chip": names of styles; no spaces: an id. */
const NOT_WORDS = /^\s*(?:[\w§[\]#.>~=:()*"'-]*-[\w-]*\s*|\d+\s*)+$|^\S*$/;

function textsOf(path: string): PlayerText[] {
  const from = relative(SRC, path);
  const source = ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  const out: PlayerText[] = [];
  const add = (text: string): void => {
    if (!NOT_WORDS.test(text)) out.push({ from, text });
  };
  const walk = (n: ts.Node): void => {
    if (ts.isImportDeclaration(n)) return;
    // A fault for the programmer, and a map maker's note to the next one.
    if (ts.isNewExpression(n) && n.expression.getText() === "Error") return;
    if (ts.isPropertyAssignment(n) && n.name.getText() === "note") return;
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n))
      add(n.text);
    else if (ts.isTemplateExpression(n)) {
      add(
        [n.head.text, ...n.templateSpans.map((s) => s.literal.text)].join("9"),
      );
      for (const s of n.templateSpans) walk(s.expression);
    } else ts.forEachChild(n, walk);
  };
  walk(source);
  return out;
}

export function playerTexts(): PlayerText[] {
  return files(SRC)
    .filter((f) => !PATTERNS.test(f))
    .flatMap(textsOf);
}
