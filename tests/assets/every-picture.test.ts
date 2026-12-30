/**
 * Everything the rules can put on the map, in a town, in a hero's hands or in
 * a menu has a picture of its own, and the file is there (bead
 * border_marches-bzc.321.2). The lists come from the rules, not from the art
 * tables: something new without art fails here by name. What a battle draws
 * is in tests/render/battle/battle-art.test.ts, a spell's effect in
 * tests/render/fx/registry.test.ts.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { iconFor, type IconKind } from "../../src/assets/icons.ts";
import { ALL_ASSETS, type ImageAsset } from "../../src/assets/manifest.ts";
import { MINE_BIOMES } from "../../src/assets/map-objects.ts";
import { artFor, artVariants } from "../../src/assets/object-art.ts";
import { buildingArt, townArt } from "../../src/assets/town-art.ts";
import { panoramaLayout } from "../../src/assets/town-panorama.ts";
import {
  hasHeroArt,
  hasNamedHeroPortrait,
  hasUnitArt,
  heroArt,
  heroPicture,
  heroPortrait,
  unitArt,
  unitPortrait,
} from "../../src/assets/unit-art.ts";
import { SUMMONED_CREATURES, allSpells } from "../../src/core/magic/index.ts";
import { ARTIFACTS } from "../../src/data/artifacts.ts";
import { HERO_CLASSES, NAMED_HEROES } from "../../src/data/classes.ts";
import { CREATURES } from "../../src/data/creatures.ts";
import { FACTIONS } from "../../src/data/factions.ts";
import { FEAT_LIST } from "../../src/data/feats.ts";
import { OBJECT_TYPE_IDS } from "../../src/data/objectTypes.ts";
import { SKILLS } from "../../src/data/skills.ts";
import { creatureAsset } from "../../src/render/map/scene.ts";

const PUBLIC = join(import.meta.dirname, "../../public");
/** `what` when the picture's file is missing, for a list of all that are. */
const lost = (asset: ImageAsset, what: string): string[] =>
  existsSync(join(PUBLIC, asset.path)) ? [] : [`${what}: ${asset.path}`];
const iconLost = (kind: IconKind, id: string): string[] => {
  const ref = iconFor(kind, id);
  return ref.fallback
    ? [`${kind} ${id}: no icon`]
    : lost(ref.asset, `${kind} ${id}`);
};

describe("everything in the rules has a picture of its own", () => {
  it("creatures and summons: a sprite, the same on the map, and a portrait", () => {
    const ids = [...Object.keys(CREATURES), ...Object.keys(SUMMONED_CREATURES)];
    expect(ids.length).toBeGreaterThan(50);
    expect(ids.filter((id) => !hasUnitArt(id))).toEqual([]);
    expect(
      ids.flatMap((id) => [
        ...lost(unitArt(id), id),
        ...lost(unitPortrait(id), id),
      ]),
    ).toEqual([]);
    for (const id of Object.keys(CREATURES))
      expect(creatureAsset(id), id).toBe(unitArt(id));
  });

  it("heroes: a rider and a portrait a class, paintings a named hero", () => {
    const classes = Object.keys(HERO_CLASSES);
    expect(classes.filter((id) => !hasHeroArt(id))).toEqual([]);
    expect(
      NAMED_HEROES.filter((h) => !hasNamedHeroPortrait(h.id)).map((h) => h.id),
    ).toEqual([]);
    expect([
      ...classes.flatMap((id) => [
        ...lost(heroArt(id), id),
        ...lost(heroPortrait(id), id),
      ]),
      ...NAMED_HEROES.flatMap((h) =>
        (["large", "face"] as const).flatMap((size) =>
          lost(heroPicture(h.id, size, h.heroClass), h.id),
        ),
      ),
    ]).toEqual([]);
  });

  it("map objects: every type in every look; only buried ones have none", () => {
    const looks = OBJECT_TYPE_IDS.flatMap((id) => {
      const names = [...artVariants(id), ...MINE_BIOMES];
      return [undefined, ...names].map((v) => ({ id, v, art: artFor(id, v) }));
    });
    expect([
      ...new Set(looks.filter((x) => x.art === null).map((x) => x.id)),
    ]).toEqual(["buried-keystone", "buried-cache"]);
    expect(
      looks.flatMap(({ id, v, art }) =>
        art === null
          ? []
          : art.placeholder
            ? [`${id} (${v ?? "plain"}): a placeholder`]
            : lost(art.asset, `${id} (${v ?? "plain"})`),
      ),
    ).toEqual([]);
  });

  it("towns: the map's town at every fort, every building, the painting", () => {
    const bad: string[] = [];
    for (const f of FACTIONS) {
      for (const fort of [0, 1, 2, 3])
        bad.push(...lost(townArt(f.id, fort), `${f.id} fort ${fort}`));
      if (f.town === null) continue;
      if (panoramaLayout(f.id) === undefined)
        bad.push(`${f.id}: no painted town`);
      for (const id of f.town.order) {
        const art = buildingArt(f.id, id);
        if (art === null) bad.push(`${f.id} ${id}: no picture`);
        else bad.push(...lost(art, `${f.id} ${id}`));
      }
    }
    expect(bad).toEqual([]);
  });

  it("spells, artifacts, skills and feats: an icon", () => {
    const bad = [
      ...allSpells().flatMap((s) => iconLost("spell", s.id)),
      ...Object.keys(ARTIFACTS).flatMap((id) => iconLost("artifact", id)),
      ...Object.keys(SKILLS).flatMap((id) => iconLost("skill", id)),
      ...FEAT_LIST.flatMap((f) =>
        iconLost(f.restriction ? "vow" : "feat", f.id),
      ),
    ];
    expect(bad).toEqual([]);
  });

  it("the manifest: every picture the game may ask for is a file", () => {
    expect(ALL_ASSETS.flatMap((a) => lost(a, a.key))).toEqual([]);
  });
});
