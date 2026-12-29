/**
 * Everything a battle can draw has art, and is loaded before it is drawn
 * (bead bzc.293). The user raised Shades and saw blue rectangles: the art
 * existed, but only the starting armies' sprites were loaded. This file lists
 * every id a battle can show and fails on one that would fall back to a box,
 * a letter, a blank or a placeholder.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  conditionKindIds,
  createBattle,
  groundKind,
  groundKindIds,
  act,
  ability,
  actIds,
  actionError,
  applyAction,
} from "../../../src/core/battle/index.ts";
import type { BattleState } from "../../../src/core/battle/index.ts";
import { ITEM_ACT_IDS } from "../../../src/core/battle/hero-effects.ts";
import { Draft, Resolver } from "../../../src/core/battle/resolve.ts";
import {
  BATTLE_SPELLS,
  SUMMONED_CREATURES,
  bookSummons,
  registerSpells,
} from "../../../src/core/magic/index.ts";
import { CREATURES, creatureAbilities } from "../../../src/data/creatures.ts";
import { FACTIONS } from "../../../src/data/factions.ts";
import { FALLBACK_ICON_ASSETS, iconFor } from "../../../src/assets/icons.ts";
import type { IconKind } from "../../../src/assets/icons.ts";
import {
  hasUnitArt,
  unitArt,
  unitPortrait,
} from "../../../src/assets/unit-art.ts";
import {
  GROUND_ICON_KINDS,
  standsUp,
  battleCreatureIds,
  creaturePortraitUrl,
  loadBattleArt,
  townLookArt,
  unitImage,
} from "../../../src/render/battle/assets.ts";
import { NAVAL_PIECE_ART } from "../../../src/render/battle/naval.ts";
import { MELEE_STYLES, meleeStyle } from "../../../src/render/fx/strikes.ts";
import { ABILITY_ICONS, abilityIcon } from "../../../src/ui/battle/actions.ts";
import { at, unit } from "../../ui/battle/helpers.ts";

registerSpells();

const PUBLIC = join(import.meta.dirname, "../../../public");
const inPublic = (path: string): boolean => existsSync(join(PUBLIC, path));
const FIGHTERS = [
  ...Object.keys(CREATURES),
  ...Object.keys(SUMMONED_CREATURES),
];

/** An own icon (not its kind's fallback) with a file. */
function expectIcon(kind: IconKind, id: string, size?: 16): void {
  const ref = iconFor(kind, id, size);
  expect({ kind, id, fallback: ref.fallback }).toEqual({
    kind,
    id,
    fallback: false,
  });
  expect(ref.asset).not.toBe(FALLBACK_ICON_ASSETS[kind]);
  // Plague and Long Night show their spell's painting on the badge: the
  // existing 16 px icon nearest to Long Night is too dark to see (bzc.304).
  if (size === 16)
    expect(ref.asset.w, id).toBe(
      id === "plague" || id === "long-night" ? 64 : 16,
    );
  expect(inPublic(ref.asset.path), ref.asset.path).toBe(true);
}

/** Images that load at once, except paths matching `broken`. */
function stubImages(broken?: RegExp): string[] {
  const asked: string[] = [];
  vi.stubGlobal(
    "Image",
    class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      width = 64;
      height = 64;
      naturalWidth = 64;
      naturalHeight = 64;
      set src(url: string) {
        asked.push(url);
        queueMicrotask(() =>
          broken?.test(url) ? this.onerror?.() : this.onload?.(),
        );
      }
    },
  );
  vi.stubGlobal("document", {
    createElement: () => ({ width: 0, height: 0, getContext: () => null }),
  });
  return asked;
}

afterEach(() => vi.unstubAllGlobals());

/** A hero with every page and item, a wounded army and its remains. */
function grimoire(): BattleState {
  const start = createBattle({
    seed: 1,
    obstacles: [],
    attacker: {
      hero: { attack: 2, defense: 2, itemActs: [...ITEM_ACT_IDS] },
      stacks: [unit("skeleton", 20, at(3, 3)), unit("ghoul", 5, at(3, 5))],
      magic: {
        power: 5,
        mana: 500,
        schoolRanks: { bloom: 3, accord: 3, clock: 3, hush: 3, storm: 3 },
        pages: BATTLE_SPELLS.map((s) => s.id),
      },
    },
    defender: { hero: null, stacks: [unit("goblin", 20, at(12, 5))] },
  }).state;
  const d = new Draft(start);
  const fx = new Resolver(d, () => false);
  d.beginStep();
  // A friendly stack falls and leaves its remains.
  d.within(null, "test", () => void fx.harm("a1", 100000));
  const state = d.toState();
  return { ...state, activeStackId: "a0" };
}

describe("creatures that join during a battle", () => {
  it("are all among the creatures the battle loads", () => {
    const before = grimoire();
    const loaded = battleCreatureIds([
      ...before.stacks.map((s) => s.creature.id),
      ...bookSummons(before),
    ]);
    const joined = new Set<string>();
    const tried = new Set<string>();
    // One cast of every page and one use of every item, each on its own.
    for (const id of [...BATTLE_SPELLS.map((x) => x.id), ...ITEM_ACT_IDS]) {
      const uses = act(id).aiTargets?.(before, "a0") ?? [[]];
      const action = uses
        .map((targets) => ({
          type: "heroAct" as const,
          stackId: "a0",
          act: id,
          targets,
        }))
        .find((x) => actionError(before, x) === null);
      if (action === undefined) continue;
      tried.add(id);
      for (const s of applyAction(before, action).state.stacks)
        if (!before.stacks.some((x) => x.id === s.id)) {
          joined.add(s.creature.id);
          expect(loaded, `${id} brings ${s.creature.id}`).toContain(
            s.creature.id,
          );
        }
    }
    for (const id of [
      "sprout",
      "second-shift",
      "everybody-up",
      "curtain-call",
      "conch-of-the-deep",
    ])
      expect(tried, id).toContain(id);
    // Every summon there is was brought in by one of them (and Curtain Call
    // raises one of the armies' own), or by a faction's own spell (bzc.303).
    expect(bookSummons(before)).toContain("squire");
    expect([...joined].sort()).toEqual(
      [
        ...new Set([
          "ghoul",
          ...Object.keys(SUMMONED_CREATURES),
          ...bookSummons(before),
        ]),
      ].sort(),
    );
  });

  it("have their sprites loaded when the field opens", async () => {
    stubImages();
    const art = await loadBattleArt("grass", 1, ["skeleton", "goblin"], []);
    for (const id of ["skeleton", "goblin", ...Object.keys(SUMMONED_CREATURES)])
      expect(art.units.get(id)?.asset, id).toBe(unitArt(id));
  });

  it("never stop the battle when a sprite fails, and it is asked for again", async () => {
    const asked = stubImages(/undead-vampire/);
    const art = await loadBattleArt("grass", 1, ["vampire"], []);
    expect(art.units.has("vampire")).toBe(false);
    const files = (): number =>
      asked.filter((url) => url.includes("units/undead-vampire")).length;
    expect(files()).toBe(1);
    stubImages();
    expect(unitImage(art.units, "vampire")).toBeNull();
    await vi.waitFor(() =>
      expect(unitImage(art.units, "vampire")?.asset).toBe(unitArt("vampire")),
    );
  });
});

describe("everything a battle draws has art of its own", () => {
  it("creatures: a sprite, a portrait and a blow", () => {
    for (const id of FIGHTERS) {
      expect({ id, own: hasUnitArt(id) }).toEqual({ id, own: true });
      expect(inPublic(unitArt(id).path), id).toBe(true);
      expect(inPublic(unitPortrait(id).path), id).toBe(true);
      expect(creaturePortraitUrl(id)).toContain(unitPortrait(id).path);
      expect(MELEE_STYLES, id).toContain(meleeStyle(id));
    }
  });

  it("conditions: a badge and a card icon", () => {
    for (const id of conditionKindIds()) {
      expectIcon("condition", id, 16);
      expectIcon("condition", id);
    }
  });

  it("ground: an icon for what stacks walk on, a piece for what blocks", () => {
    const walked = groundKindIds().filter(
      (id) => groundKind(id).class !== "blocking",
    );
    for (const id of walked) {
      expectIcon("ground", id);
      expect(GROUND_ICON_KINDS, id).toContain(id);
    }
    // Rocks draw their terrain's obstacle; the sea is painted, and its mast,
    // crates and reefs are pieces. Iron Wall (bzc.309) draws wall plates.
    expect(
      groundKindIds().filter((id) => groundKind(id).class === "blocking"),
    ).toEqual(["rock", "sea", "mast", "iron-wall"]);
    expect(standsUp("iron-wall")).toBe(true);
    const pieces = Object.values(NAVAL_PIECE_ART).flat();
    expect(pieces.length).toBeGreaterThan(0);
    for (const asset of pieces)
      expect(inPublic(asset.path), asset.path).toBe(true);
  });

  it("the action bar: an icon for every page, item and ability", () => {
    for (const s of BATTLE_SPELLS) expectIcon("spell", s.id);
    for (const id of ITEM_ACT_IDS) expectIcon("artifact", id);
    for (const c of Object.values(CREATURES))
      for (const a of creatureAbilities(c)) {
        const def = ability(a);
        if (def.act !== undefined || def.shootAnyHex === true)
          expect(ABILITY_ICONS[a], `${c.id}: ${a}`).toBeDefined();
      }
    // Old saves' abilities too: every ability act there is.
    const acts = actIds().filter((id) => act(id).kind === "ability");
    for (const id of acts)
      expect(
        ABILITY_ICONS[id.replace(/^(stray|sea|candy):/, "")],
        id,
      ).toBeDefined();
    for (const id of [...Object.keys(ABILITY_ICONS), "not-an-ability"]) {
      const icon = abilityIcon(id);
      if ("icon" in icon) expectIcon(icon.icon, icon.id);
      expect("icon" in icon, id).toBe(true);
    }
  });

  it("a siege: every faction's walls at every fort level", () => {
    for (const faction of ["neutral", ...FACTIONS.map((f) => f.id)])
      for (const fortLevel of [1, 2, 3])
        expect(
          townLookArt({ faction, fortLevel }),
          `${faction} ${fortLevel}`,
        ).toBeDefined();
  });
});
