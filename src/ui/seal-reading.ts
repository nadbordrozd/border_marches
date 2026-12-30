/**
 * What Read the Seal shows (bead bzc.306): a window with what an enemy hero
 * carries (mana, spells, scrolls, artifacts) or what is inside a sealed box
 * or a mystery bag, by name and with the things' own cards. The core says
 * only what was read (the `seal-read` event); the plain models here are
 * unit-tested in tests/ui/seal-reading.test.ts.
 */
import { heroPicture } from "../assets/unit-art.ts";
import { findHero } from "../core/game/state.ts";
import { siteGuard, prizeText } from "../core/game/sites.ts";
import { objectName } from "../core/game/index.ts";
import type { GameEvent, GameState } from "../core/game/index.ts";
import { isMystery, mysteryArtifactOf } from "../core/map/mystery.ts";
import type { MapObject } from "../core/map/types.ts";
import { heroMagic } from "../core/magic/index.ts";
import { findArtifact } from "../data/artifacts.ts";
import { getHeroClass } from "../data/hero.ts";
import type { Prize } from "../data/objectTypes.ts";
import { dialog } from "./dialog.ts";
import { dialogPicture, pictureView } from "./dialog-kinds.ts";
import { listWords } from "./format.ts";
import { el } from "./dom.ts";
import { creatureCount } from "./format.ts";
import { portraitImg } from "./hero-portrait.ts";
import { inspectChip } from "./inspect.ts";
import { objectPictureKey } from "./map-card.ts";
import { siteIcons } from "./visit-results.ts";
import type { VisitIcon } from "./visit-results.ts";

/** One heading and what stands under it. */
export interface SealGroup {
  readonly label: string;
  readonly icons: readonly VisitIcon[];
}

export interface SealReading {
  readonly title: string;
  readonly sentence: string;
  /** Only the groups that hold something. */
  readonly groups: readonly SealGroup[];
  /** What the hero has none of, in one line; or null. */
  readonly none: string | null;
}

/** What an enemy hero carries. */
export function heroReading(
  state: GameState,
  heroId: string,
): SealReading | null {
  const foe = findHero(state, heroId);
  if (foe === undefined) return null;
  const magic = heroMagic(foe);
  const icons = (
    kind: VisitIcon["kind"],
    ids: readonly (string | null)[],
  ): VisitIcon[] =>
    ids.flatMap((id) => (id === null || id === "" ? [] : [{ kind, id }]));
  const all = [
    {
      label: "Spells",
      no: "no spells",
      icons: icons("spell", magic.knownSpells),
    },
    {
      label: "Scrolls",
      no: "no scrolls",
      icons: icons("spell", magic.scrolls),
    },
    {
      label: "Worn",
      no: "no artifact worn",
      icons: icons("artifact", foe.worn),
    },
    {
      label: "Backpack",
      no: "nothing in the backpack",
      icons: icons("artifact", foe.backpack),
    },
  ];
  const missing = all.filter((g) => g.icons.length === 0).map((g) => g.no);
  return {
    title: `What ${foe.name} carries`,
    sentence: `A level ${foe.level} ${getHeroClass(foe.heroClass).name} with ${magic.mana} of ${magic.maxMana} mana.`,
    groups: all.filter((g) => g.icons.length > 0),
    none:
      missing.length === 0
        ? null
        : `${missing.join(", ").replace(/^./, (c) => c.toUpperCase())}.`,
  };
}

/** What is inside a sealed box or a mystery bag. */
export function siteReading(state: GameState, obj: MapObject): SealReading {
  const title = `Inside the ${objectName(state, obj)}`;
  if (isMystery(obj)) {
    const id = mysteryArtifactOf(state.map, obj);
    return {
      title,
      sentence: `${findArtifact(id)?.name ?? "An artifact"}.`,
      groups: [{ label: "Holds", icons: [{ kind: "artifact", id }] }],
      none: null,
    };
  }
  const prize = (obj.data["prize"] ?? {}) as Prize;
  const guard = siteGuard(state, obj).map((s) =>
    creatureCount(s.creature, s.count),
  );
  const what = prizeText(prize);
  const icons = siteIcons(obj);
  return {
    title,
    sentence:
      guard.length > 0
        ? `A trap: ${listWords(guard)} jump out. Beat them for ${what}.`
        : `${what.replace(/^./, (c) => c.toUpperCase())}.`,
    groups: icons.length === 0 ? [] : [{ label: "Holds", icons }],
    none: null,
  };
}

/** The reading of a `seal-read` event, or null when it is gone. */
export function sealReading(
  state: GameState,
  event: Extract<GameEvent, { type: "seal-read" }>,
): SealReading | null {
  if (event.foeId !== undefined) return heroReading(state, event.foeId);
  const obj = state.map.objects.find((o) => o.id === event.objectId);
  return obj === undefined ? null : siteReading(state, obj);
}

/** The window's body: each group's heading over its named icons. */
export function sealReadingView(r: SealReading): HTMLElement {
  return el(
    "div.gm-seal",
    ...r.groups.map((g) =>
      el(
        "div.gm-seal-group",
        el("div.gm-seal-head", g.label),
        el("div.gm-seal-list", ...g.icons.map(inspectChip)),
      ),
    ),
    r.none === null ? null : el("div.gm-dim", r.none),
  );
}

/** Shows the window for each seal read; nothing for other events. */
export async function showSealReadings(
  state: GameState,
  events: readonly GameEvent[],
): Promise<void> {
  for (const e of events) {
    if (e.type !== "seal-read") continue;
    const r = sealReading(state, e);
    if (r === null) continue;
    const foe = e.foeId === undefined ? undefined : findHero(state, e.foeId);
    const obj = state.map.objects.find((o) => o.id === e.objectId);
    const key = obj === undefined ? null : objectPictureKey(obj, state.map);
    await dialog<undefined>({
      title: r.title,
      className: "gm-seal-dialog",
      picture:
        foe !== undefined
          ? portraitImg(
              heroPicture(foe.defId, "face", foe.heroClass).key,
              96,
              "gm-dialog-hero",
            )
          : key === null
            ? null
            : pictureView(dialogPicture(key)),
      sentence: r.sentence,
      body: sealReadingView(r),
      buttons: [{ label: "OK", value: undefined, primary: true }],
      cancel: undefined,
    });
  }
}
