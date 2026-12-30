import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ALL_ICON_ASSETS,
  contentId,
  CREATURE_PAGE_ICONS,
  FACTION_SPELL_ICONS,
  FALLBACK_ICON_ASSETS,
  ICON_ASSETS,
  ICON_FRAMES,
  ICON_KINDS,
  ICON_MISSING,
  ICONS_64,
  iconFor,
  iconIds,
  LARGE_ICON_ASSETS,
  MARKER_ICONS,
  SMALL_ICON_ASSETS,
  SPELL_ICON_ALIASES,
} from "../../src/assets/icons";
import { ALL_ASSETS } from "../../src/assets/manifest";
import {
  NAVAL_ARTIFACTS,
  NAVAL_SPELLS,
  SEAFARING_SKILL,
} from "../../src/data/naval";

const ROOT = join(import.meta.dirname, "..", "..");

/** Every `outputs[]` path of the icon sets, relative to public/. */
function iconOutputs(): Map<string, number> {
  const out = new Map<string, number>();
  // Every icon set: the 32 px families, the 64 px redraws (icons-64*) and
  // the emblems' other sizes (symbols-16 has the resources too).
  const sets = readdirSync(join(ROOT, "art/sets")).filter(
    (set) => set.startsWith("icons-") || /^(emblems-64|symbols-16)$/.test(set),
  );
  for (const set of sets) {
    const doc = JSON.parse(
      readFileSync(join(ROOT, "art/sets", set, "recipes.json"), "utf8"),
    ) as { outputs: { path: string; width: number }[] };
    for (const output of doc.outputs)
      if (output.path.startsWith("public/assets/icons/"))
        out.set(output.path.slice("public/".length), output.width);
  }
  return out;
}

describe("content icons", () => {
  it("has the catalogue's counts", () => {
    const counts = Object.fromEntries(
      ICON_KINDS.map((kind) => [kind, iconIds(kind).length]),
    );
    expect(counts).toEqual({
      spell: 65,
      artifact: 107,
      // 30, the six of the factions' spellbooks (bead bzc.310), Plague, Long
      // Night and the lowered Defense of a spell's price (bead bzc.312).
      condition: 39,
      ground: 8,
      skill: 25,
      feat: 29,
      vow: 12,
      stat: 14,
      school: 5,
    });
  });

  it("is what the content documents make (bead bzc.312)", () => {
    // Throws, with the script's message, when the checked-in file is stale.
    execFileSync(
      process.execPath,
      ["art/review/icon-catalogue-build.mjs", "--check"],
      { cwd: ROOT, stdio: "pipe" },
    );
  });

  it("draws Napping as Asleep, with no entry of its own (bead bzc.319)", () => {
    expect(iconIds("condition")).not.toContain("napping");
    for (const size of [16, 32] as const) {
      const nap = iconFor("condition", "napping", size);
      expect(nap.asset).toBe(iconFor("condition", "asleep", size).asset);
      expect(nap.fallback).toBe(false);
      expect(nap.asset.path).toContain("asleep");
    }
  });

  it("derives every icon file from a studio output at its size", () => {
    const outputs = iconOutputs();
    for (const asset of ALL_ICON_ASSETS) {
      expect({ path: asset.path, size: outputs.get(asset.path) }).toEqual({
        path: asset.path,
        size: asset.w,
      });
      expect(existsSync(join(ROOT, "public", asset.path))).toBe(true);
    }
    expect(outputs.size).toBe(ALL_ICON_ASSETS.length);
  });

  it("is part of the manifest", () => {
    const keys = new Set(ALL_ASSETS.map((asset) => asset.key));
    for (const asset of ALL_ICON_ASSETS) expect(keys.has(asset.key)).toBe(true);
  });

  it("resolves every content id to its own icon", () => {
    for (const kind of ICON_KINDS)
      for (const id of iconIds(kind)) {
        const ref = iconFor(kind, id);
        expect({ kind, id, fallback: ref.fallback }).toEqual({
          kind,
          id,
          fallback: ICON_MISSING[kind].includes(id),
        });
        expect(ref.asset.w).toBe(ICONS_64[kind]?.includes(id) ? 64 : 32);
      }
  });

  it("uses the 64 px redraws only, with no 32 px symbols left (beads bzc.233, bzc.241)", () => {
    expect(LARGE_ICON_ASSETS).toHaveLength(
      Object.values(ICONS_64).flat().length,
    );
    for (const asset of LARGE_ICON_ASSETS) {
      const kind = asset.kind as keyof typeof ICONS_64;
      expect(ICONS_64[kind]).toContain(asset.id);
      expect(iconIds(kind)).toContain(asset.id);
      expect([asset.w, asset.h]).toEqual([64, 64]);
      expect(asset.path).toMatch(/^assets\/icons\/[a-z]+-64\/[a-z0-9-]+\.png$/);
      expect(iconFor(kind, asset.id).asset).toBe(asset);
      expect(iconFor(kind, asset.id, 64).asset).toBe(asset);
      // The 32 px symbol is gone (bead bzc.241): asking for 32 gets the 64.
      expect(iconFor(kind, asset.id, 32).asset).toBe(asset);
    }
    // Every content id of the redrawn kinds is redrawn, and no 32 px file
    // of those kinds is left in the manifest or on disk.
    for (const kind of Object.keys(ICONS_64) as (keyof typeof ICONS_64)[])
      expect([...(ICONS_64[kind] ?? [])].sort()).toEqual(
        [...iconIds(kind)].sort(),
      );
    expect([...new Set(ICON_ASSETS.map((asset) => asset.kind))]).toEqual([
      "condition",
      "ground",
      "stat",
      "school",
    ]);
    for (const folder of ["artifacts", "spells", "skills", "feats", "vows"])
      expect(existsSync(join(ROOT, "public/assets/icons", folder))).toBe(false);
    // An id without a redraw asked for 64 gets its 32 px symbol.
    const condition = iconIds("condition")[0]!;
    expect(iconFor("condition", condition, 64).asset.w).toBe(32);
    // A redrawn spell keeps its school frame.
    expect(iconFor("spell", "Wildfire").frame).toBe(ICON_FRAMES.storm);
  });

  it("draws every artifact at 64 px (bead bzc.236)", () => {
    expect([...(ICONS_64.artifact ?? [])].sort()).toEqual(
      [...iconIds("artifact")].sort(),
    );
    for (const id of iconIds("artifact"))
      expect(iconFor("artifact", id).asset.path).toBe(
        `assets/icons/artifacts-64/${id}.png`,
      );
  });

  it("accepts catalogue names and gives frames by school and grade", () => {
    const whip = iconFor("artifact", "Ringmaster's Whip");
    expect(whip.id).toBe("ringmasters-whip");
    expect(whip.name).toBe("Ringmaster's Whip");
    expect(whip.frame).toBe(ICON_FRAMES.trinket);
    expect(iconFor("spell", "The Sky Falls").frame).toBe(ICON_FRAMES.storm);
    expect(iconFor("artifact", "The Albatross").frame).toBe(ICON_FRAMES.cursed);
    expect(iconFor("artifact", "Treaty Ink").frame).toBe(ICON_FRAMES.marvel);
    expect(iconFor("skill", "Quietus").frame).toBe(ICON_FRAMES.hush);
    expect(iconFor("skill", "Packrat").frame).toBe(ICON_FRAMES.skill);
    expect(iconFor("ground", "rock").frame).toBeNull();
    expect(iconFor("stat", "attack").frame).toBeNull();
    expect(contentId("Fire-Eater's Draught")).toBe("fire-eaters-draught");
  });

  it("falls back for unknown ids, never throws", () => {
    const ref = iconFor("spell", "no-such-spell");
    expect(ref.fallback).toBe(true);
    expect(ref.asset).toBe(FALLBACK_ICON_ASSETS.spell);
    expect(ref.frame).toBeNull();
  });

  it("gives every creature page its own 64 px icon in its school's frame (bead bzc.238)", () => {
    expect(SPELL_ICON_ALIASES).toEqual({});
    for (const [name, id, school] of [
      ["Mend", "mend", "bloom"],
      ["Thunderclap", "thunderclap", "storm"],
      ["War Paint", "war-paint", "bloom"],
      ["Last Breath", "last-breath", "hush"],
    ] as const) {
      const ref = iconFor("spell", name);
      expect([ref.id, ref.name, ref.fallback, ref.frame]).toEqual([
        id,
        name,
        false,
        ICON_FRAMES[school],
      ]);
      expect([ref.asset.path, ref.asset.w]).toEqual([
        `assets/icons/pages-64/${id}.png`,
        64,
      ]);
      expect(ALL_ICON_ASSETS).toContain(ref.asset);
    }
    // No page borrows a catalogue page's icon any more.
    expect(iconFor("spell", "mend").asset).not.toBe(
      iconFor("spell", "regrow").asset,
    );
  });

  it("gives every faction spell its own 64 px icon in its school's frame (bead bzc.305)", () => {
    // 48 own spells, 8 a faction; Mend, Last Breath and War Paint are pages.
    const spells = Object.entries(FACTION_SPELL_ICONS);
    const count: Record<string, number> = {};
    for (const [id, spell] of spells) {
      count[spell.faction] = (count[spell.faction] ?? 0) + 1;
      const ref = iconFor("spell", spell.name);
      expect([ref.id, ref.name, ref.fallback, ref.frame]).toEqual([
        id,
        spell.name,
        false,
        ICON_FRAMES[spell.school],
      ]);
      expect([ref.asset.path, ref.asset.w]).toEqual([
        `assets/icons/spells-64/${id}.png`,
        64,
      ]);
      expect(iconFor("spell", id, 32).asset).toBe(ref.asset);
      // Never an id the catalogue or a creature page already has.
      expect(iconIds("spell")).not.toContain(id);
      expect(Object.keys(CREATURE_PAGE_ICONS)).not.toContain(id);
    }
    expect(count).toEqual({
      humans: 7,
      undead: 7,
      goblins: 7,
      candy: 8,
      dwarves: 8,
      "lost-world": 8,
    });
    // No two of them share a picture.
    const files = spells.map(([, s]) =>
      readFileSync(join(ROOT, "public", s.asset.path)).toString("base64"),
    );
    expect(new Set(files).size).toBe(45);
    expect(iconFor("spell", "Death's Door").id).toBe("deaths-door");
  });

  it("draws the Realm's conditions, Sweets and the Keystone with their own icons", () => {
    // bead border_marches-9is: these drew the fallback swirl, mound or chest.
    for (const [kind, id] of [
      ["condition", "sworn"],
      ["condition", "challenged"],
      ["condition", "demo-guard"],
      ["ground", "sweets"],
      ["artifact", "keystone"],
    ] as const)
      expect({ kind, id, fallback: iconFor(kind, id).fallback }).toEqual({
        kind,
        id,
        fallback: false,
      });
    for (const id of ["sworn", "challenged", "demo-guard"]) {
      const small = iconFor("condition", id, 16);
      expect([id, small.asset.w, small.fallback]).toEqual([id, 16, false]);
    }
    expect(iconFor("condition", "sworn").frame).toBe(ICON_FRAMES.accord);
    expect(iconFor("artifact", "keystone").frame).toBe(ICON_FRAMES.marvel);
  });

  it("draws the Candy Kingdom's Stuck and Flypaper Ribbon with their own icons", () => {
    // bead border_marches-bzc.112 (FACTION_CANDY 3)
    const stuck = iconFor("condition", "Stuck");
    expect([stuck.id, stuck.fallback, stuck.frame]).toEqual([
      "stuck",
      false,
      ICON_FRAMES.clock,
    ]);
    const badge = iconFor("condition", "stuck", 16);
    expect([badge.asset.w, badge.fallback]).toEqual([16, false]);
    const ribbon = iconFor("artifact", "Flypaper Ribbon");
    expect([ribbon.id, ribbon.fallback, ribbon.frame]).toEqual([
      "flypaper-ribbon",
      false,
      ICON_FRAMES.wonder,
    ]);
  });

  it("draws the Deepforge's Steam and the Mortars' shell marker", () => {
    // bead border_marches-bzc.131 (FACTION_DWARVES 3 and 5)
    const steam = iconFor("condition", "Steam");
    expect([steam.id, steam.fallback, steam.frame]).toEqual([
      "steam",
      false,
      ICON_FRAMES.storm,
    ]);
    const badge = iconFor("condition", "steam", 16);
    expect([badge.asset.w, badge.fallback]).toEqual([16, false]);
    const shell = MARKER_ICONS.shell;
    expect([shell[32].path, shell[32].w]).toEqual([
      "assets/icons/markers/shell.png",
      32,
    ]);
    expect([shell[16].path, shell[16].w]).toEqual([
      "assets/icons/markers-16/shell.png",
      16,
    ]);
    expect(ALL_ICON_ASSETS).toContain(shell[16]);
  });

  it("draws the Deepforge's Scalding feat at 64 px (bead bzc.239)", () => {
    // FACTION_DWARVES 5.2: it drew the feat fallback until this bead.
    for (const size of [32, 64] as const) {
      const ref = iconFor("feat", "Scalding", size);
      expect([ref.id, ref.name, ref.fallback, ref.frame]).toEqual([
        "scalding",
        "Scalding",
        false,
        ICON_FRAMES.feat,
      ]);
      expect([ref.asset.path, ref.asset.w]).toEqual([
        "assets/icons/feats-64/scalding.png",
        64,
      ]);
    }
  });

  it("draws the Lost World's War Paint page with its own icon", () => {
    // bead border_marches-bzc.213 (FACTION_LOST_WORLD 5 and 10.4)
    // Its 32 px take stays, asked for by size (bead bzc.238 added 64 px).
    const paint = iconFor("spell", "War Paint", 32);
    expect([paint.id, paint.name, paint.fallback, paint.frame]).toEqual([
      "war-paint",
      "War Paint",
      false,
      ICON_FRAMES.bloom,
    ]);
    expect([paint.asset.path, paint.asset.w]).toEqual([
      "assets/icons/pages/war-paint.png",
      32,
    ]);
    expect(paint.asset).toBe(CREATURE_PAGE_ICONS["war-paint"]!.small);
    expect(ALL_ICON_ASSETS).toContain(paint.asset);
  });

  it("draws the naval spells, Seafaring and the sea artifacts", () => {
    // bead border_marches-bzc.159 (NAVAL 7)
    for (const [kind, ids] of [
      ["spell", NAVAL_SPELLS],
      ["skill", [SEAFARING_SKILL]],
      ["artifact", NAVAL_ARTIFACTS],
    ] as const)
      for (const id of ids) {
        const ref = iconFor(kind, id);
        expect({ kind, id, fallback: ref.fallback }).toEqual({
          kind,
          id,
          fallback: false,
        });
        expect(ref.frame).not.toBeNull();
      }
    expect(iconFor("spell", "Tidal Wave").frame).toBe(ICON_FRAMES.storm);
    expect(iconFor("artifact", "Corsair's Cutlass").frame).toBe(
      ICON_FRAMES.wonder,
    );
    expect(iconFor("skill", "Seafaring").frame).toBe(ICON_FRAMES.skill);
  });

  it("has 16 px takes for conditions and schools; other kinds keep their one file", () => {
    expect(SMALL_ICON_ASSETS).toHaveLength(39 + 5);
    const small = iconFor("condition", "Burning", 16);
    expect([small.asset.w, small.fallback]).toEqual([16, false]);
    // bead bzc.322.2: a school's emblem has a take of its own per size.
    for (const size of [16, 32, 64] as const)
      expect(iconFor("school", "bloom", size).asset.w).toBe(size);
    // bead bzc.241: a skill asked for 16 gets its 64 px redraw.
    expect(iconFor("skill", "banner", 16).asset.w).toBe(64);
    expect(iconFor("ground", "rock", 16).asset.w).toBe(32);
  });
});
