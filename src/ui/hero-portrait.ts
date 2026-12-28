/**
 * The painted heroes on screen (bead border_marches-bzc.297): the large
 * portrait in its carved gold frame, the face for small slots, and who the
 * hero is: the special (its own name in gold, its picture and rule) and the
 * bio. The hero sheet, the tavern, the level-up window, the meeting and the
 * end of a game share them.
 *
 * Large portraits (about 12 KB each) are no part of the first download: one
 * loads when a screen shows it, and {@link preloadHeroPortraits} fetches the
 * likely ones ahead. The frame has its size before the picture is here.
 */
import { assetByKey } from "../assets/manifest.ts";
import { heroPicture, unitPortrait } from "../assets/unit-art.ts";
import { specialtyText } from "../core/game/effects.ts";
import type { Specialty } from "../data/classes.ts";
import { findHeroDef } from "../data/players.ts";
import { el, img, imageUrl, resourceIcon } from "./dom.ts";
import { iconElement } from "./icons.ts";
import { setTip, tipCard, type TipBody } from "./tooltip.ts";
import "./hero-portrait.css";

/** Pictures fetched so far, kept so that the browser keeps them decoded. */
const fetched = new Map<string, HTMLImageElement>();
/** Keys of the pictures that are here: they show at once, with no fade. */
const here = new Set<string>();

/** Fetches heroes' large portraits before a screen shows them. */
export function preloadHeroPortraits(
  heroes: ReadonlyArray<{
    readonly defId: string;
    readonly heroClass?: string;
  }>,
): void {
  if (typeof Image === "undefined") return;
  for (const h of heroes) {
    const { key } = heroPicture(h.defId, "large", h.heroClass);
    if (fetched.has(key)) continue;
    const image = new Image();
    image.onload = () => here.add(key);
    // A failed file may be asked for again.
    image.onerror = () => fetched.delete(key);
    image.src = imageUrl(key);
    fetched.set(key, image);
  }
}

/**
 * The large portrait in its frame. The frame is always the size of the
 * painting (160x192 inside), dark until the picture is here; a hero without
 * a painting shows the class portrait at three times its size.
 */
export function heroPortraitFrame(
  heroId: string,
  heroClass?: string,
  className = "",
): HTMLElement {
  const asset = heroPicture(heroId, "large", heroClass);
  const image = img(asset.key, "hp-img", asset.w === 160 ? 1 : 3);
  image.decoding = "sync";
  const frame = el("div.hp-frame", el("div.hp-paint", image));
  if (className !== "") frame.classList.add(...className.split(" "));
  if (!here.has(asset.key)) {
    frame.classList.add("hp-loading");
    image.addEventListener("load", () => {
      here.add(asset.key);
      frame.classList.remove("hp-loading");
    });
  }
  return frame;
}

/**
 * A portrait at `px` CSS pixels a side. The 96 px face in a 48 px slot is
 * one art pixel to a device pixel on a 2x screen; a 1x screen smooths it
 * (hero-portrait.css), as it does the other half-size icons.
 */
export function portraitImg(
  key: string,
  px: 48 | 96,
  className = "",
): HTMLImageElement {
  const image = img(key, className);
  image.width = px;
  image.height = px;
  image.classList.add("hp-face");
  if (assetByKey(key).w > px) image.classList.add("hp-face-half");
  return image;
}

/** A hero's face at `px` CSS pixels a side. */
export function heroFace(
  hero: { readonly defId: string; readonly heroClass?: string },
  px: 48 | 96,
  className = "",
): HTMLImageElement {
  return portraitImg(
    heroPicture(hero.defId, "face", hero.heroClass).key,
    px,
    className,
  );
}

/** What makes a hero this hero: the special's name, rule and data, the bio. */
export interface HeroStory {
  readonly name: string;
  readonly special: string;
  readonly rule: string;
  readonly spec: Specialty;
  readonly bio: string;
}

/** A named hero's story; null for a hero of no name (scenarios, tests). */
export function heroStory(heroId: string): HeroStory | null {
  const def = findHeroDef(heroId);
  if (def?.specialty === undefined || def.special === undefined) return null;
  return {
    name: def.name,
    special: def.special,
    rule: specialtyText(def.specialty),
    spec: def.specialty,
    bio: def.bio ?? "",
  };
}

/** The special's picture: its spell, creature, resource, Command or icon. */
export function specialPicture(spec: Specialty): HTMLElement {
  switch (spec.kind) {
    case "spell":
      return iconElement("spell", spec.spell, { framed: false });
    case "creature":
      return img(unitPortrait(spec.creature).key);
    case "resource":
      return resourceIcon(
        spec.resource === "wood-ore" ? "wood" : spec.resource,
      );
    case "command":
      return iconElement("stat", "command");
    case "knack":
      return iconElement(spec.icon.kind, spec.icon.id, { framed: false });
  }
}

/** The special's hover card, with the boxes of the keywords in its rule. */
export function specialCard(story: HeroStory): TipBody {
  return tipCard(story.special, [story.rule], {
    icon: untitled(specialPicture(story.spec)),
    subtitle: `The special of ${story.name}`,
  });
}

function untitled(node: HTMLElement): HTMLElement {
  node.removeAttribute("title");
  return node;
}

/** The special on a screen: picture, name in gold, rule; its card on hover. */
export function specialBlock(story: HeroStory): HTMLElement {
  const picture = el(
    "span.hp-special-pic",
    untitled(specialPicture(story.spec)),
  );
  picture.dataset["kind"] = story.spec.kind;
  const block = el(
    "div.hp-special",
    picture,
    el("div.hp-special-name", story.special),
    el("div.hp-special-rule", story.rule),
  );
  block.tabIndex = 0;
  block.setAttribute("aria-label", `${story.special}: ${story.rule}`);
  return setTip(block, () => specialCard(story));
}

/** The special as one line of a hover card: "Long Shot: Longbowmen ...". */
export function specialLine(story: HeroStory): HTMLElement {
  return el(
    "div.gm-tip-line",
    el("b.gm-tip-ability.hp-lead", story.special),
    `: ${story.rule}`,
  );
}

/** The life story, in italics. */
export function bioText(story: HeroStory): HTMLElement {
  return el("p.hp-bio", story.bio);
}

/**
 * The whole person as a hover card: special and bio. For a portrait on a
 * screen without the room for them.
 */
export function heroStoryCard(heroId: string, subtitle: string): TipBody {
  const story = heroStory(heroId);
  if (story === null) return subtitle;
  const bio = el("div.gm-tip-line.hp-tip-bio", story.bio);
  bio.dataset["kwSkip"] = "";
  return tipCard(story.name, [specialLine(story), bio], { subtitle });
}
