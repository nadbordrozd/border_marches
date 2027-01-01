// Builds src/assets/icon-catalogue.json from the content documents
// (bead border_marches-bzc.17): every content id that has, or should have,
// an icon, with its display name and its frame. Re-run when the catalogue
// documents change; tests/assets/icons.test.ts checks the result.
//
//   node art/review/icon-catalogue-build.mjs && npx prettier --write src/assets/icon-catalogue.json
//   node art/review/icon-catalogue-build.mjs --check   (says whether the file is what this makes)
import fs from "node:fs";

const read = (file) => fs.readFileSync(`docs/design/${file}`, "utf8").split("\n");

/** Kebab-case id of a catalogue name; must match contentId() in src/assets/icons.ts. */
export function contentId(name) {
  return name
    .toLowerCase()
    .replace(/\(cursed\)/g, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Bold first cells of the table rows between two line indexes. */
function rows(lines, from, to) {
  const out = [];
  for (const line of lines.slice(from, to)) {
    const match = /^\| \*\*(.+?)\*\*(.*?)\|(.*)$/.exec(line);
    if (match) out.push({ name: match[1].trim(), suffix: match[2].trim(), cells: match[3].split("|").map((c) => c.trim()) });
  }
  return out;
}
const at = (lines, heading) => {
  const i = lines.findIndex((l) => l.startsWith(heading));
  if (i < 0) throw new Error(`no heading ${heading}`);
  return i;
};
const school = (s) => s.toLowerCase();
/** Renamed since their icon and game id were made: the id stays. */
const KEPT_IDS = {
  "Up in Arms": "mob-rule",
  "Return in Kind": "shield-wall",
  "Bloom Magic": "greencraft",
  "Accord Magic": "covenant",
  "Clock Magic": "horology",
  "Hush Magic": "quietus",
  "Storm Magic": "stormcalling",
};
/**
 * Content with no icon of its own: the ground Iron Wall is drawn as the
 * Deepforge's wall, the condition Napping as Asleep (CONDITION_ICON_ALIASES).
 */
const NO_ICON = new Set(["iron-wall", "Napping"]);

const catalogue = { spell: {}, artifact: {}, condition: {}, ground: {}, skill: {}, feat: {}, vow: {}, stat: {}, school: {} };
const add = (kind, name, frame, extra = {}) => {
  const id = KEPT_IDS[name] ?? contentId(name);
  if (catalogue[kind][id]) throw new Error(`duplicate ${kind} ${id}`);
  catalogue[kind][id] = { name, frame, ...extra };
};

// Spells, conditions, ground.
const spells = read("CONTENT_SPELLS.md");
for (const s of ["Bloom", "Accord", "Clock", "Hush", "Storm"]) {
  const from = at(spells, `### 3.${["Bloom", "Accord", "Clock", "Hush", "Storm"].indexOf(s) + 1} ${s}`);
  for (const r of rows(spells, from, from + 30).slice(0, 10)) add("spell", r.name, school(s), { school: school(s), tier: Number(r.cells[0]) });
}
const adv = at(spells, "## 4. Adventure spells");
for (const r of rows(spells, adv, adv + 30)) add("spell", r.name, school(r.cells[0]), { school: school(r.cells[0]), tier: Number(r.cells[1]), adventure: true });
const cond = at(spells, "### 2.1 Conditions");
for (const r of rows(spells, cond, at(spells, "### 2.2 Ground")))
  if (!NO_ICON.has(r.name)) add("condition", r.name, school(r.cells[0]), { school: school(r.cells[0]), polarity: r.cells[1] });
const ground = at(spells, "### 2.2 Ground");
for (const r of rows(spells, ground, at(spells, "### 2.3 Makers"))) {
  if (NO_ICON.has(r.name)) continue;
  const s = r.cells[1] === "-" ? null : school(r.cells[1]);
  add("ground", r.name, s, { school: s, class: r.cells[0] });
}

// Skills, feats, vows.
const heroes = read("CONTENT_HEROES.md");
for (const r of rows(heroes, at(heroes, "### School skills"), at(heroes, "### Army skills"))) add("skill", r.name, school(r.cells[0]), { school: school(r.cells[0]), group: "school" });
for (const r of rows(heroes, at(heroes, "### Army skills"), at(heroes, "### Journey skills"))) add("skill", r.name, "skill", { group: "army" });
for (const r of rows(heroes, at(heroes, "### Journey skills"), at(heroes, "## 2. Feats"))) add("skill", r.name, "skill", { group: "journey" });
for (const r of rows(heroes, at(heroes, "## 2. Feats"), at(heroes, "## 3. Vows"))) add("feat", r.name, "feat");
for (const r of rows(heroes, at(heroes, "## 3. Vows"), at(heroes, "## 4. Specialties"))) add("vow", r.name, "vow");

// Artifacts.
const arts = read("CONTENT_ARTIFACTS.md");
const section = (a, b, grade) => {
  for (const r of rows(arts, at(arts, a), at(arts, b))) add("artifact", r.name, r.suffix.includes("cursed") ? "cursed" : grade, { grade: r.suffix.includes("cursed") ? "cursed" : grade, slot: r.cells[0] });
};
section("## 2. Trinkets", "## 3. Wonders", "trinket");
section("## 3. Wonders", "## 4. Cursed Wonders", "wonder");
section("## 4. Cursed Wonders", "## 5. Marvels", "cursed");
section("## 5. Marvels", "## 6. Consumables", "piece");
section("## 6. Consumables", "### 6.1", "consumable");
for (const line of arts.slice(at(arts, "## 5. Marvels"), at(arts, "## 6. Consumables"))) {
  const match = /^### (.+)$/.exec(line);
  if (match) add("artifact", match[1].trim(), "marvel", { grade: "marvel", slot: null });
}

// Content outside those tables (bead border_marches-9is), by its game id:
// the Realm's two conditions (FACTION_HUMANS), the demo Guarded condition
// of the battle grammar view (src/ui/battle/debug.ts) and the Keystone relic (CONTENT_MAP_OBJECTS 4), framed like
// the Marvels as the hero screen colours it.
const addId = (kind, id, name, frame, extra = {}) => {
  if (catalogue[kind][id]) throw new Error(`duplicate ${kind} ${id}`);
  catalogue[kind][id] = { name, frame, ...extra };
};
addId("condition", "sworn", "Sworn", "accord", { school: "accord", polarity: "boon" });
addId("condition", "challenged", "Challenged", "accord", { school: "accord", polarity: "bane" });
addId("condition", "demo-guard", "Guarded", "accord", { school: "accord", polarity: "boon", demo: true });
addId("artifact", "keystone", "The Keystone", "marvel", { grade: "marvel", slot: null, relic: true });

// Bead bzc.112: the Candy Kingdom's Stuck condition and the Flypaper Ribbon
// Wonder (FACTION_CANDY 3 and 5.2; data in bead bzc.111), by their game ids,
// until CONTENT_SPELLS 2.1 and CONTENT_ARTIFACTS 3 list them; once a table
// has the row, the table entry stands and these lines add nothing.
const addIdIfAbsent = (kind, id, ...rest) => {
  if (!catalogue[kind][id]) addId(kind, id, ...rest);
};
addIdIfAbsent("condition", "stuck", "Stuck", "clock", { school: "clock", polarity: "bane" });
addIdIfAbsent("artifact", "flypaper-ribbon", "Flypaper Ribbon", "wonder", { grade: "wonder", slot: "Pocket" });
// Bead bzc.131: the Deepforge's Steam condition (FACTION_DWARVES 3: Storm,
// boon), by its game id until CONTENT_SPELLS 2.1 lists it; bead bzc.135
// adds the Pocket Boiler Wonder (FACTION_DWARVES 5.2) until CONTENT_ARTIFACTS
// 3 lists it.
addIdIfAbsent("condition", "steam", "Steam", "storm", { school: "storm", polarity: "boon" });
addIdIfAbsent("artifact", "pocket-boiler", "Pocket Boiler", "wonder", { grade: "wonder", slot: "Pocket" });
// Bead bzc.310: the six conditions the factions' spellbooks share
// (MAGIC_V3 section 5), icons from the set icons-conditions-books.
for (const [id, name, s, polarity] of [
  ["double-blow", "Double Blow", "accord", "boon"],
  ["armoured", "Armoured", "accord", "boon"],
  ["enraged", "Enraged", "storm", "boon"],
  ["bloodthirsty", "Bloodthirsty", "hush", "boon"],
  ["terrified", "Terrified", "hush", "bane"],
  ["dazed", "Dazed", "clock", "bane"],
]) addIdIfAbsent("condition", id, name, s, { school: s, polarity });
// Bead bzc.312: a Defense lost as the price of one's own spell (Smash
// Everything!) has a badge of its own; it is not a condition kind.
addId("condition", "guard-down", "Lowered Defense", "bloom", { school: "bloom", polarity: "bane" });
// Bead bzc.307: the six Wonders of the map and the six tomes (CONTENT_ARTIFACTS 3).
for (const [id, name, slot] of [
  ["the-town-bell", "The Town Bell", "Pocket"],
  ["money-tree-in-a-pot", "Money Tree in a Pot", "Pocket"],
  ["quartermasters-wagon-wheel", "Quartermaster's Wagon Wheel", "Shield"],
  ["bottomless-teapot", "Bottomless Teapot", "Pocket"],
  ["recruiting-poster", "Recruiting Poster", "Cloak"],
  ["opera-glasses", "Opera Glasses", "Head"],
  ["the-royal-hymnal", "The Royal Hymnal", "Pocket"],
  ["the-book-of-the-dead-tired", "The Book of the Dead Tired", "Pocket"],
  ["loud-noises-volume-one", "Loud Noises, Volume One", "Pocket"],
  ["grandmothers-cookbook", "Grandmother's Cookbook", "Pocket"],
  ["the-owners-manual", "The Owner's Manual", "Pocket"],
  ["cave-paintings-portable-edition", "Cave Paintings, Portable Edition", "Pocket"],
]) addIdIfAbsent("artifact", id, name, "wonder", { grade: "wonder", slot });
// Bead bzc.239: the Deepforge's Scalding feat (FACTION_DWARVES 5.2; data in
// src/data/feats.ts since bead bzc.135). CONTENT_HEROES 2 lists it in the
// feat table since that bead, so this line adds nothing; it stays in case
// the row moves out of the table.
addIdIfAbsent("feat", "scalding", "Scalding", "feat");

// Bead bzc.159: the naval content (NAVAL 7) by its game ids, until the
// CONTENT_* tables list it: the five naval spells, the Seafaring skill and
// the eight sea artifacts.
for (const [id, name, s, tier, adventure] of [
  ["call-the-boat", "Call the Boat", "accord", 2, true],
  ["scuttle", "Scuttle", "hush", 2, true],
  ["lily-road", "Lily Road", "bloom", 3, true],
  ["fair-wind", "Fair Wind", "storm", 1, true],
  ["tidal-wave", "Tidal Wave", "storm", 4, false],
]) addIdIfAbsent("spell", id, name, s, { school: s, tier, ...(adventure ? { adventure: true } : {}) });
addIdIfAbsent("skill", "seafaring", "Seafaring", "skill", { group: "journey" });
for (const [id, name, grade, slot] of [
  ["captains-tricorne", "Captain's Tricorne", "trinket", "Head"],
  ["brass-sextant", "Brass Sextant", "trinket", "Pocket"],
  ["mermaids-comb", "Mermaid's Comb", "trinket", "Pocket"],
  ["ship-in-a-bottle", "Ship in a Bottle", "wonder", "Pocket"],
  ["ships-anchor", "Ship's Anchor", "wonder", "Shield"],
  ["conch-of-the-deep", "Conch of the Deep", "wonder", "Pocket"],
  ["corsairs-cutlass", "Corsair's Cutlass", "wonder", "Weapon"],
  ["the-drowned-mans-locket", "The Drowned Man's Locket", "cursed", "Neck"],
]) addIdIfAbsent("artifact", id, name, grade, { grade, slot });

// Bead bzc.82: the hero screen's other numbers, each an icon (HoMM2 style).
for (const s of ["Attack", "Defense", "Power", "Lore", "Mana", "Movement", "Experience", "Level", "Sight", "Morale", "Luck", "Command", "Spellbook", "Scroll case"]) add("stat", s, null);
for (const s of ["Bloom", "Accord", "Clock", "Hush", "Storm"]) add("school", s, school(s));

const counts = Object.fromEntries(Object.entries(catalogue).map(([k, v]) => [k, Object.keys(v).length]));
const FILE = "src/assets/icon-catalogue.json";
if (process.argv.includes("--check")) {
  const now = JSON.stringify(JSON.parse(fs.readFileSync(FILE, "utf8")));
  if (now !== JSON.stringify(catalogue)) {
    console.error(`${FILE} is not what the documents make: run this without --check`);
    process.exit(1);
  }
} else fs.writeFileSync(FILE, `${JSON.stringify(catalogue, null, 1)}\n`);
console.log(counts);
