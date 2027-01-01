// A word is coloured as a keyword only where the text means the game's term
// (bead border_marches-bzc.321.33): Gingerbread Men that "run" have nothing to
// do with the Lost World's Running Start, a bag that "holds" an artifact is no
// Hold. Every text of the game is read; a use that nobody has looked at stops
// the test.
import { beforeAll, describe, expect, it } from "vitest";
import {
  KEYWORDS,
  findKeywords,
  isKeyword,
  keyword,
  keywordIds,
  type KeywordMatch,
} from "../../src/data/keywords.ts";
import { playerTexts, type PlayerText } from "./player-texts.ts";

/**
 * Words nobody uses but for the game's own meaning, small letter or first in
 * a sentence. Everything else needs a place in MEANT.
 */
const JARGON = new RegExp(
  `^(?:${[
    "[Bb]oons?|[Bb]anes?|[Cc]onditions?|debts?|[Hh]arm",
    "[Rr]etaliat\\w+|[Rr]eviv\\w+|[Ss]ummon\\w*|[Ss]trikes?",
    "[Ee]xtra turns?|[Aa]rea effects?|[Ff]ight value|[Zz]one of control",
    "[Bb]locking|[Bb]rambles|[Ii]ron Walls?|[Ss]crolls?",
    "gets? up|Rise Again|Not Done Yet|Running Start",
    "[Aa]llied|[Oo]pposed|Echo\\w*|Fuel\\w*|Wary|Launched|Drill|Commands?",
    "Power|Lore|Luck|Morale|Seedlings?|Shades?|Hermit Crabs?|Swimmers?",
  ].join("|")})$`,
);

/** Beside which words an everyday word is the game's term (‹it› marked). */
const MEANT: Readonly<Record<string, RegExp>> = {
  blocking: /‹[Bb]locking›|like ‹rock›/,
  clock: /‹clock› runs out|with a ‹clock›|its ‹clock›|‹clockless›/,
  fire: /(?:spells and|in|as|catch|catches|into) ‹fire›|on ‹fire› for|The ‹fire› deals|^‹Fire›:/,
  gate: /‹[Gg]ate› (?:\d+ HP|tier \d)|(?:with a|above its) ‹gate›/,
  hold: /(?:\b[Aa]|\bno|every|refuses|Not) ‹Holds?›|^‹Hold›:/,
  link: /‹(?:far|near) end›|(?:\b[Aa]|\bno|Scapegoat|→) ‹link›|‹linked› (?:to|stack)|^ ?‹Linked› to|^‹[Ll]inks?› (?:your|carries)|Leech Line ‹link›|the ‹links› themselves|Longbowmen's ‹links›/,
  mast: /ship's ‹mast›/,
  mist: /^‹Mist›:|‹mist› covers its hex/,
  native:
    /Deepforge ‹native›|‹[Nn]ative› (?:stack|touch|\()|‹natives› (?:are Launched|hit|stoke)/,
  page: /(?:\b[Aa]|\bno|\bNo|\d|this|that|your|Your|own|one|another|Which|new|battle|casts?|Starting|Bloom|Accord|Clock|Hush|Storm) ‹pages?›(?! (?:torn|of paper))|^‹pages› up to tier|abilities, ‹pages›,/,
  raise: /‹[Rr]ais\w+› (?:\d+ [A-Z]|Shades|Skeletons)/,
  remains:
    /(?:leaves|\bon|\bof|up|from|Pick|[Cc]hoose|\b[Nn]o|other|its|[Tt]he|stack's|your) ‹remains›|(?:^|\. )‹Remains› (?:of|there)|their ‹bones› are not used up|their ‹remains› are still there|(?:\ba|such) ‹wreck›|on ‹sweets›/,
  sea: /‹sea hex/,
  size: /(?:\bof|\bat|\bno|its|'s|Quickened|bad) ‹size›|^‹size› \d/,
  touch: /spell ‹touches›|‹touched›/,
  wait: /cannot ‹Wait›|^‹Wait›:/,
};

/** An effect or a school that opens a sentence: its name, not a description. */
const NAMED =
  /›(?:$|[:,)(]| [\d+]| (?:and|on|stacks?|enemy|Winders|pages?|cannot)\b)/;

/** Why a use may be an everyday word, or null when it is the game's term. */
function doubt(text: string, m: KeywordMatch): string | null {
  const word = text.slice(m.start, m.end);
  const marked = `${text.slice(0, m.start)}‹${word}›${text.slice(m.end)}`;
  const meant = MEANT[m.id];
  if (meant !== undefined) return meant.test(marked) ? null : marked;
  const opens = /(?:^|[.!?:;]\s+|\n)$/.test(text.slice(0, m.start));
  // A capital inside a sentence: the texts write the game's terms so.
  if (/^[A-Z]/.test(word) && !opens) return null;
  if (m.id.startsWith("school-") || keyword(m.id).icon?.kind === "condition")
    return NAMED.test(marked) ? null : marked;
  return JARGON.test(word) ? null : marked;
}

const doubts = (texts: readonly PlayerText[]): string[] =>
  texts.flatMap(({ from, text }) =>
    findKeywords(text).flatMap((m) => {
      const why = doubt(text, m);
      return why === null ? [] : [`${m.id} in ${from}: ${why}`];
    }),
  );

describe("everyday words are no keywords", () => {
  let texts: PlayerText[] = [];
  beforeAll(() => {
    texts = playerTexts();
  }, 60_000);

  it("reads the texts of data, rules and screens", () => {
    const from = (path: string): number =>
      texts.filter((t) => t.from.startsWith(path)).length;
    expect(from("data/")).toBeGreaterThan(1500);
    expect(from("core/")).toBeGreaterThan(500);
    expect(from("ui/")).toBeGreaterThan(1000);
    // One of each: a town's words, a map card's, a creature's.
    const all = texts.map((t) => t.text).join("\n");
    expect(all).toContain("Build a fort to raise walls");
    expect(all).toContain("Holds an unknown artifact");
    expect(all).toContain("After a run of 2 or more hexes");
  });

  it("every keyword in them means the game's term", () => {
    // Is the word marked ‹so› the game's term there? Then name its
    // neighbours in MEANT (or the word in JARGON, if nobody says it
    // otherwise). If not, narrow the keyword's forms or add the phrase to
    // EVERYDAY, both in src/data/keywords.ts.
    expect(doubts(texts)).toEqual([]);
  });

  it("catches an everyday word", () => {
    const at = (text: string, word: string, id: string): KeywordMatch => ({
      start: text.indexOf(word),
      end: text.indexOf(word) + word.length,
      id,
    });
    const runs = "After a run of 2 or more hexes nobody can strike back.";
    expect(doubt(runs, at(runs, "run", "running-start"))).not.toBeNull();
    const holds = "Holds an unknown artifact.";
    expect(doubt(holds, at(holds, "Holds", "hold"))).not.toBeNull();
    const walls = "Build a fort to raise walls.";
    expect(doubt(walls, at(walls, "raise", "raise"))).not.toBeNull();
    const lake = "Frozen lake";
    expect(doubt(lake, at(lake, "Frozen", "frozen"))).not.toBeNull();
  });

  it.each([
    "It hits and runs home. After a run of 2 or more hexes nobody can strike back.",
    "Holds an unknown artifact. Walk up next to it.",
    "The Hold's walls",
    "The Warlord's Hold has fallen.",
    "Build a fort to raise walls the attacker must break.",
    "Raises every building this town still lacks",
    "It returns each day; more of it raises the maximum.",
    "A hero stands in the town gate.",
    "The gate falls!",
    "Come in, sit by the fire.",
    "+2 sea movement",
    "Molten rock: no way across.",
    "Invitations say four o'clock.",
    "Wait for the animation",
    "The bones of a giant beast.",
  ])("no keyword in: %s", (text) => {
    expect(keywordIds(text)).toEqual([]);
  });

  it("the same words are keywords where the game means them", () => {
    const ids = (text: string): string[] => keywordIds(text);
    expect(ids("It can bear no Hold.")).toEqual(["hold"]);
    expect(ids("Wary: refuses Holds (2)")).toEqual(["wary", "hold"]);
    expect(ids("Raises 12 Skeletons from any fallen stack")).toEqual(["raise"]);
    expect(ids("raises Shades")).toEqual(["raise", "shade"]);
    expect(ids("Gate 20 HP per Squire.")).toEqual(["gate"]);
    expect(ids("less damage from spells and fire")).toEqual(["fire"]);
    expect(ids("walk into sea hexes")).toEqual(["sea"]);
    expect(ids("with your Running Start")).toEqual(["running-start"]);
  });

  it("names only keywords that exist", () => {
    expect(Object.keys(MEANT).filter((id) => !isKeyword(id))).toEqual([]);
    expect(KEYWORDS.length).toBeGreaterThan(80);
  });
});
