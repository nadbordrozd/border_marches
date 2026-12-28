/**
 * Artifacts on the adventure map (bead bzc.105): a loose artifact is drawn
 * as its own icon on a cloth, its card names it and shows it; a Mystery Bag
 * keeps its artifact secret until it is opened.
 */
import { PICKUP_LIFT } from "../../src/assets/object-art.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error the studio's PNG helper has no types
import { alphaBounds, decodePng } from "../../tools/art/lib/png.mjs";
import { ARTIFACT_OPAQUE_BOTTOM } from "../../src/assets/artifact-bounds.ts";
import { moveHeroAlong } from "../../src/core/game/index.ts";
import { cloneState } from "../../src/core/game/state.ts";
import { mysteryArtifactOf, mysteryItem } from "../../src/core/map/mystery.ts";
import type { MapObject } from "../../src/core/map/types.ts";
import { iconFor, iconIds } from "../../src/assets/icons.ts";
import { assetByKey, CELL_PX } from "../../src/assets/manifest.ts";
import { ARTIFACT_CLOTH } from "../../src/assets/map-objects.ts";
import { findArtifact } from "../../src/data/artifacts.ts";
import { mapAssetList } from "../../src/render/map/asset-list.ts";
import { artifactShowcase } from "../../src/render/map/artifact-showcase.ts";
import {
  ARTIFACT_SEAT_PX,
  artifactIconKey,
  artifactOpaqueBottom,
  objectEntries,
  shownArtifact,
} from "../../src/render/map/scene.ts";
import {
  iconPicture,
  mapCard,
  objectPictureKey,
} from "../../src/ui/map-card.ts";
import { siteResult } from "../../src/ui/visit-results.ts";
import { resultIcons } from "../../src/ui/dialog-kinds.ts";
import { inspectCard, inspectKey } from "../../src/ui/inspect.ts";
import { validateMap } from "../../src/core/map/types.ts";
import { field, gameOn, ok } from "../core/game/helpers.ts";
import { useFakeDocument, type FakeElement } from "../ui/fake-dom.ts";

useFakeDocument();

function loose(id: string, artifact: string, x = 1, y = 0): MapObject {
  return {
    id,
    kind: "artifact",
    x,
    y,
    footprint: { w: 1, h: 1 },
    blocked: [],
    data: { type: "loose-artifact", artifact, value: 2000 },
  };
}

const keysOf = (obj: MapObject): string[] =>
  objectEntries([obj]).flatMap((e) => e.sprites.map((s) => s.key));

describe("a loose artifact on the map (bead bzc.105)", () => {
  it("is drawn with its own icon, one per artifact id", () => {
    const ids = [
      "bloodstone-ring",
      "brass-bugle",
      "ball-and-chain",
      "blue-tonic",
    ];
    // Every artifact is a 64 px redraw (beads bzc.233, bzc.236).
    const keys = [
      "icon-artifacts-64-bloodstone-ring",
      "icon-artifacts-64-brass-bugle",
      "icon-artifacts-64-ball-and-chain",
      "icon-artifacts-64-blue-tonic",
    ];
    const icons = ids.map((a) => keysOf(loose("la", a)).at(-1));
    expect(icons).toEqual(keys);
    expect(new Set(icons).size).toBe(ids.length);
    ids.forEach((a, i) => expect(artifactIconKey(a)).toBe(keys[i]));
    // Never the generic loose-artifact sprite.
    for (const a of ids)
      expect(keysOf(loose("la", a))).not.toContain("map-object-loose-artifact");
  });

  it("rests on the cloth, inside its cell, with a ground shadow", () => {
    // A 32 px icon (the fallback, now that every artifact has a 64 px one).
    const [e] = objectEntries([loose("la", "no-such-thing", 3, 2)]);
    expect(e?.objectId).toBe("la");
    expect(e?.cells).toEqual([[3, 2]]);
    const [cloth, icon] = e!.sprites;
    expect(cloth?.key).toBe(ARTIFACT_CLOTH.key);
    expect(icon?.sw).toBe(32);
    // The icon stands on the cloth, both inside the cell.
    for (const s of [cloth!, icon!]) {
      expect(s.dx).toBeGreaterThanOrEqual(3 * CELL_PX);
      expect(s.dx + s.sw).toBeLessThanOrEqual(4 * CELL_PX);
      expect(s.dy).toBeGreaterThanOrEqual(2 * CELL_PX);
      expect(s.dy + s.sh).toBeLessThanOrEqual(3 * CELL_PX);
    }
    expect(icon!.dy + icon!.sh).toBeGreaterThan(cloth!.dy);
    expect(icon!.dy + icon!.sh).toBeLessThan(cloth!.dy + cloth!.sh);
    expect(e!.shadows.length).toBeGreaterThan(0);
  });

  it("draws a 64 px redraw at 1:1 on the cloth, inside its cell (bead bzc.233)", () => {
    const [e] = objectEntries([loose("la", "tin-sabre", 3, 2)]);
    const [cloth, icon] = e!.sprites;
    expect([icon?.key, icon?.sw, icon?.sh]).toEqual([
      "icon-artifacts-64-tin-sabre",
      64,
      64,
    ]);
    expect(icon?.dw ?? icon?.sw).toBe(64);
    // On land every pickup is raised by PICKUP_LIFT (bead bzc.291).
    // Inside its column; like a tree or a town it may rise a little into
    // the row above (its top rows are transparent margin), never below.
    for (const s of [cloth!, icon!]) {
      expect(s.dx).toBeGreaterThanOrEqual(3 * CELL_PX);
      expect(s.dx + s.sw).toBeLessThanOrEqual(4 * CELL_PX);
      expect(s.dy).toBeGreaterThanOrEqual(2 * CELL_PX - 16 - PICKUP_LIFT);
      expect(s.dy + s.sh).toBeLessThanOrEqual(3 * CELL_PX);
    }
    expect(icon!.dy + icon!.sh).toBeGreaterThan(cloth!.dy);
  });

  it("ARTIFACT_OPAQUE_BOTTOM matches every artifact icon's PNG (bead bzc.240)", () => {
    const icons = [
      ...iconIds("artifact").map((id) => iconFor("artifact", id).asset),
      iconFor("artifact", "no-such-thing").asset,
    ];
    const measured: Record<string, number> = {};
    for (const a of icons) {
      const b = alphaBounds(
        decodePng(readFileSync(join("public", a.path))),
      ) as { y: number; height: number } | null;
      measured[a.key] = (b?.y ?? 0) + (b?.height ?? 0) - 1;
    }
    expect(ARTIFACT_OPAQUE_BOTTOM).toEqual(measured);
  });

  it("seats every icon by its lowest opaque row, thin ones too (bead bzc.240)", () => {
    // Raised by PICKUP_LIFT since bead bzc.291: level with the units.
    const footY = 3 * CELL_PX - 16 - PICKUP_LIFT;
    const art = (id: string) => {
      const [e] = objectEntries([loose("la", id, 3, 2)]);
      const [cloth, icon] = e!.sprites;
      return { cloth: cloth!, icon: icon! };
    };
    // The thin icons end 11 to 13 rows above their canvas's bottom edge.
    for (const id of [
      "the-odd-cufflink",
      "reading-glasses",
      "knuckle-dusters",
      "tin-sabre",
      "bottled-cheer",
      "no-such-thing",
    ]) {
      const { cloth, icon } = art(id);
      expect(cloth.dy + cloth.sh - 1, id).toBe(footY);
      const opaqueBottom =
        icon.dy + artifactOpaqueBottom(iconFor("artifact", id).asset);
      expect(opaqueBottom, id).toBe(footY - ARTIFACT_SEAT_PX);
      // Within its column, at most 16 px and the lift into the row above.
      expect(icon.dy, id).toBeGreaterThanOrEqual(
        2 * CELL_PX - 16 - PICKUP_LIFT,
      );
      expect(icon.dy + icon.sh, id).toBeLessThanOrEqual(3 * CELL_PX);
    }
    // The Odd Cufflink (13 empty rows) sits 13 rows lower than a
    // full-height icon's canvas would.
    expect(art("the-odd-cufflink").icon.dy - art("bottled-cheer").icon.dy).toBe(
      13,
    );
  });

  it("falls back to the artifact fallback icon for an unknown id", () => {
    expect(keysOf(loose("la", "no-such-thing")).at(-1)).toBe(
      "icon-fallback-artifact",
    );
  });

  it("loads with the map's images", () => {
    const keys = new Set(mapAssetList().map((a) => a.key));
    expect(keys.has(ARTIFACT_CLOTH.key)).toBe(true);
    expect(keys.has("icon-fallback-artifact")).toBe(true);
    for (const id of iconIds("artifact"))
      expect(keys.has(iconFor("artifact", id).asset.key)).toBe(true);
    expect(assetByKey(ARTIFACT_CLOTH.key)).toBe(ARTIFACT_CLOTH);
  });

  it("names the real artifact on its card and shows its icon", () => {
    const s = cloneState(
      gameOn(field(4, 1), [loose("la", "bloodstone-ring", 2, 0)]),
    );
    for (const p of s.players) p.explored.fill(true);
    const c = mapCard(s, 0, 2, 0, "hero-0")!;
    const def = findArtifact("bloodstone-ring")!;
    expect(c.title).toBe(def.name);
    expect(c.subtitle).toMatch(/^Wonder · Ring$/);
    // A 64 px redraw fills the same 64 px box at 1:1 (bead bzc.233).
    expect(iconPicture("icon-artifacts-64-blue-tonic")).toEqual({
      key: "icon-artifacts-64-blue-tonic",
      scale: 1,
    });
    expect(c.picture).toEqual({
      key: "icon-artifacts-64-bloodstone-ring",
      scale: 1,
    });
    expect(c.lines[0]).toMatchObject({ kind: "text", text: def.text });
    expect(objectPictureKey(loose("la", "brass-bugle"))).toBe(
      "icon-artifacts-64-brass-bugle",
    );
  });

  it("warns of a curse on the card", () => {
    const s = cloneState(gameOn(field(4, 1), [loose("la", "ball-and-chain")]));
    for (const p of s.players) p.explored.fill(true);
    const c = mapCard(s, 0, 1, 0, "hero-0")!;
    expect(c.lines.some((l) => l.kind === "text" && l.tone === "bad")).toBe(
      true,
    );
  });

  it("stays hidden under fog", () => {
    const s = cloneState(gameOn(field(4, 1), [loose("la", "brass-bugle", 3)]));
    s.players[0]!.explored.fill(false);
    expect(mapCard(s, 0, 3, 0, "hero-0")?.title).toBe("Unexplored");
  });
});

describe("the Mystery Bag on the map (bead bzc.105)", () => {
  const bag = mysteryItem({ seed: 7 }, "mb", 1, 0);
  const secret = findArtifact(String(bag.data["artifact"]))!;

  it("is drawn with its own art, never its artifact's icon", () => {
    expect(shownArtifact(bag)).toBeNull();
    const keys = keysOf(bag);
    expect(keys).toEqual(["map-object-mystery-bag"]);
    expect(objectPictureKey(bag)).toBe("map-object-mystery-bag");
  });

  it("says on its card that it holds an unknown artifact", () => {
    const s = cloneState(gameOn(field(4, 1), [bag]));
    for (const p of s.players) p.explored.fill(true);
    const c = mapCard(s, 0, 1, 0, "hero-0")!;
    expect(c.title).toBe("Mystery Bag");
    const text = c.lines
      .flatMap((l) => (l.kind === "text" ? [l.text] : []))
      .join(" ");
    expect(text).toContain("unknown artifact");
    expect(JSON.stringify(c)).not.toContain(secret.name);
  });

  it("reveals the artifact in the pickup dialog when opened", () => {
    const s = cloneState(gameOn(field(4, 1), [bag]));
    const r = ok(moveHeroAlong(s, "hero-0", [{ x: 1, y: 0 }]));
    const e = r.events.find((x) => x.type === "site");
    if (e?.type !== "site") throw new Error("no site line");
    const shown = siteResult(r.state, bag, e.text, null, r.state.heroes[0]);
    expect(shown.show).toBe("dialog");
    expect(shown.title).toBe("Mystery Bag");
    expect(shown.sentence).toContain(secret.name);
    const icon = {
      kind: "artifact" as const,
      id: mysteryArtifactOf(s.map, bag),
    };
    expect(shown.icons).toEqual([icon]);
    // Its tile is an inspectable card (bead bzc.108), the inventory's own.
    const box = resultIcons(shown.icons) as unknown as FakeElement;
    const tiles = box.all("gm-inspect");
    expect(tiles.map((t) => t.dataset["inspect"])).toEqual([inspectKey(icon)]);
    expect(tiles[0]!.hasAttribute("data-tip")).toBe(true);
    const card = inspectCard(icon) as unknown as FakeElement;
    expect(card.textContent).toContain(secret.text);
    // Gone from the map once opened.
    expect(r.state.collected).toContain("mb");
  });
});

describe("the artifacts showcase map (bead bzc.105)", () => {
  it("is a valid map of loose artifacts and Mystery Bags", () => {
    const map = artifactShowcase();
    expect(validateMap(map)).toEqual([]);
    const entries = objectEntries(map.objects);
    const keys = new Set(entries.flatMap((e) => e.sprites.map((s) => s.key)));
    expect(keys.has("map-object-mystery-bag")).toBe(true);
    expect(
      [...keys].filter((k) => k.startsWith("icon-artifacts-")).length,
    ).toBe(11);
  });
});
