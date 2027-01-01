/**
 * The battle's rail (bead border_marches-bzc.322.6, docs/art/classes/ui.md):
 * the one carved piece at the foot of the field that holds the two heroes,
 * the commands, the stack whose turn it is and the status line. Its size
 * (pure, unit tested), and the parts of it that are not buttons.
 *
 * The rail is a strip, not a stage of fixed size: its oak repeats sideways,
 * so it is as wide as a small window and 1248 px in a larger one. Everything
 * on it keeps the picture's pixel size; the whole rail is scaled as one.
 */
import { conditionIconId, conditionKind } from "../../core/battle/index.ts";
import type { BattleSide, BattleStack } from "../../core/battle/index.ts";
import { BATTLE_RAIL, paintedUrl } from "../../assets/painted-ui.ts";
import type { PaintedPicture } from "../../assets/painted-ui.ts";
import { fitZoom } from "../../render/battle/geometry.ts";
import { badgeOrder, pipOf } from "../../render/battle/grammar-view.ts";
import { creaturePortraitUrl } from "../../render/battle/assets.ts";
import { heroPicture } from "../../assets/unit-art.ts";
import { el } from "../dom.ts";
import { heroFace, heroStory, specialLine } from "../hero-portrait.ts";
import { iconElement } from "../icons.ts";
import { setTip, tipCard } from "../tooltip.ts";
import { creatureName } from "./preview.ts";
import "./rail.css";

/** What the rail covers of the window, in its own pixels. */
const RAIL_H = 110;
/** The status plaque standing on a narrow rail's edge. */
const PLAQUE_H = 32;
/** A rail this wide has the status line between its commands. */
const WIDE = 1240;
const FULL_W = 1248;
const LEAST_W = 1008;

export interface RailFit {
  /** Screen size of a picture pixel (CSS pixels). */
  readonly scale: number;
  /** The rail's width in its own pixels. */
  readonly width: number;
  /** The status line stands between the commands, not on the rail's edge. */
  readonly wide: boolean;
  /** How much of the window's foot it covers, in CSS pixels. */
  readonly height: number;
}

function railAt(w: number, scale: number): RailFit {
  const room = w / scale;
  const width = Math.round(room <= FULL_W + 52 ? room : FULL_W);
  const wide = width >= WIDE;
  const height = Math.ceil((RAIL_H + (wide ? 0 : PLAQUE_H)) * scale);
  return { scale, width, wide, height };
}

/**
 * The rail in a window of `w` x `h`: every picture pixel a whole number of
 * screen pixels, as large as leaves the field the size it has over a rail
 * at scale 1; smaller than 1 only in a window narrower than the rail.
 */
export function railFit(w: number, h: number, dpr = 1): RailFit {
  if (w < LEAST_W) return railAt(w, w / LEAST_W);
  const plain = railAt(w, 1);
  const field = fitZoom(w, h - plain.height, dpr);
  for (let n = Math.floor((w / LEAST_W) * dpr); n > dpr; n--) {
    const fit = railAt(w, n / dpr);
    if (fitZoom(w, h - fit.height, dpr) === field) return fit;
  }
  return plain;
}

/**
 * Puts a picture of the rail behind an element, or round it as its frame;
 * the size or the slices are the stylesheet's. Inline: a stylesheet's url()
 * is relative to the stylesheet (dom.ts paintBehind).
 */
export function dress<T extends HTMLElement>(
  node: T,
  picture: PaintedPicture,
  how: "behind" | "round" = "behind",
): T {
  const url = `url("${paintedUrl(picture, import.meta.env.BASE_URL)}")`;
  if (how === "behind") node.style.backgroundImage = url;
  else node.style.borderImageSource = url;
  return node;
}

/** Who leads a side, for its end of the rail. */
export interface RailHero {
  readonly name: string;
  readonly defId: string;
  readonly heroClass?: string;
  readonly attack: number;
  readonly defense: number;
}

export interface HeroEnd {
  readonly node: HTMLElement;
  /** Shows the mana left (null: no book) and whether this side acts now. */
  refresh(mana: number | null, acting: boolean): void;
}

/** One end of the rail: the side's hero in a gilded frame, with the mana. */
export function heroEnd(
  side: BattleSide,
  hero: RailHero | null,
  /** The creature that leads an army without a hero. */
  creature: string | null,
  yours: boolean,
): HeroEnd {
  const node = dress(el(`div.bm-hero.bm-${side}`), BATTLE_RAIL.frame);
  let mana: number | null = null;
  if (hero === null) {
    // An army without a hero: its banner hangs in the frame.
    const cloth = el(
      "span.bm-hero-banner",
      dress(el("span.bm-hero-cloth"), BATTLE_RAIL[side]),
    );
    if (creature !== null) {
      const face = el("img.bm-hero-creature");
      face.src = creaturePortraitUrl(creature);
      face.alt = "";
      face.draggable = false;
      cloth.append(face);
    }
    node.append(cloth);
    node.setAttribute("aria-label", yours ? "Your army" : "The enemy's army");
    setTip(node, () =>
      tipCard(yours ? "Your army" : "The enemy", ["No hero leads it."]),
    );
    return {
      node,
      refresh: (_, acting) => node.classList.toggle("bm-acting", acting),
    };
  }
  const who = {
    defId: hero.defId,
    ...(hero.heroClass === undefined ? {} : { heroClass: hero.heroClass }),
  };
  // A hero of no name (scenarios) has only the 48 px class portrait.
  const painted = heroPicture(hero.defId, "face", hero.heroClass).w === 96;
  const face = heroFace(who, painted ? 96 : 48, "bm-hero-face");
  face.alt = hero.name;
  const number = el("b");
  const plate = el(
    "span.bm-hero-mana",
    iconElement("stat", "mana", { framed: false }),
    number,
  );
  plate.hidden = true;
  node.append(face, plate);
  const story = heroStory(hero.defId);
  setTip(node, () =>
    tipCard(
      hero.name,
      [
        `Attack ${hero.attack}, Defense ${hero.defense}`,
        mana === null ? null : `${mana} mana left`,
        story === null ? null : specialLine(story),
      ],
      {
        icon: heroFace(who, 96),
        subtitle: yours ? "Your hero" : "Enemy hero",
      },
    ),
  );
  return {
    node,
    refresh(now, acting) {
      node.classList.toggle("bm-acting", acting);
      if (now === mana && plate.hidden === (now === null)) return;
      const spent = mana !== null && now !== null && now < mana;
      mana = now;
      plate.hidden = now === null;
      number.textContent = String(now ?? "");
      node.setAttribute(
        "aria-label",
        now === null ? hero.name : `${hero.name}, ${now} mana`,
      );
      if (!spent) return;
      // The number blinks once when a spell is paid for.
      plate.classList.remove("bm-spent-now");
      void plate.offsetWidth;
      plate.classList.add("bm-spent-now");
    },
  };
}

/** The stack whose turn it is: its face, how many, its health and effects. */
export function renderActive(
  box: HTMLElement,
  stack: BattleStack | null,
  yours: boolean,
): void {
  box.replaceChildren();
  box.hidden = stack === null;
  if (stack === null) return;
  box.className = `bm-active bm-${stack.side}`;
  const face = el("img.bm-active-face");
  face.src = creaturePortraitUrl(stack.creature.id);
  face.alt = "";
  face.draggable = false;
  const name = creatureName(stack.creature, stack.count);
  const most = Math.max(stack.creature.hp, stack.topHp);
  const health = el("span.bm-active-health");
  health.style.setProperty(
    "--left",
    `${Math.round((100 * stack.topHp) / Math.max(1, most))}%`,
  );
  const niche = dress(
    el(
      "span.bm-active-niche",
      face,
      health,
      el("b.bm-active-count", String(stack.count)),
    ),
    BATTLE_RAIL.cell,
    "round",
  );
  const facts = el("span.bm-active-facts", el("span.bm-active-name", name));
  const signs = el("span.bm-active-signs");
  if ((stack.creature.shots ?? 0) > 0)
    signs.append(
      el("span.bm-active-shots", "➶ ", el("b", String(stack.shotsLeft))),
    );
  const order = badgeOrder(stack.conditions.map((c) => ({ ...pipOf(c), c })));
  for (const { c } of order) {
    const icon = iconElement("condition", conditionIconId(c), {
      framed: false,
    });
    icon.removeAttribute("title");
    const sign = el("span.bm-active-sign", icon);
    sign.classList.add(`bm-sign-${conditionKind(c.kind).polarity}`);
    if (c.clock !== null) sign.append(el("b", String(c.clock)));
    signs.append(sign);
  }
  facts.append(signs);
  box.append(niche, facts);
  box.setAttribute(
    "aria-label",
    `${yours ? "Your" : "Enemy"} ${name} ${stack.count}: top creature ${stack.topHp} of ${most} health. Press for its details.`,
  );
}
