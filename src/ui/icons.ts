/**
 * Content icons in the interface (bead border_marches-bzc.17): an <img> of
 * {@link iconFor}'s asset inside a span that draws the frame in CSS
 * (`.gm-icon` in game.css; docs/art/classes/icons.md "Frames"). The frame
 * is code, never part of the art.
 *
 * The layout box does not depend on the file (bead bzc.233): scale 1 is a
 * 32 px box (16 px for a 16 px overlay), scale 2 a 64 px box, whether the
 * file is a 32 px symbol or a 64 px redraw. A 64 px file in a 32 px box is
 * drawn at exactly half (`.gm-icon-fine`): one device pixel per art pixel
 * on a 2x screen, smoothed on a 1x one (game.css); everything else is an
 * integer enlargement, nearest-neighbour.
 */
import { assetUrl } from "../assets/manifest.ts";
import { iconFor, type IconKind } from "../assets/icons.ts";
import { el } from "./dom.ts";

export interface IconOptions {
  /** Integer display scale of the 32 px box (default 1): 2 is a 64 px box. */
  readonly scale?: number;
  /** Draw the content's frame (default true; unframed kinds have none). */
  readonly framed?: boolean;
  /** 16 for a 16 px box, with the kind's own 16 px take where it has one. */
  readonly size?: 16;
  readonly className?: string;
}

/**
 * A framed icon element for a content id or catalogue name; unknown ids
 * show their kind's fallback. The name is the element's title and alt.
 */
export function iconElement(
  kind: IconKind,
  idOrName: string,
  options: IconOptions = {},
): HTMLElement {
  const scale = Math.max(1, Math.round(options.scale ?? 1));
  const box32 = options.size !== 16;
  const ref = iconFor(
    kind,
    idOrName,
    options.size ?? (scale > 1 ? 64 : undefined),
  );
  const px = (box32 ? 32 : 16) * scale;
  const image = el("img");
  image.src = assetUrl(ref.asset, import.meta.env.BASE_URL);
  image.width = px;
  image.height = px;
  if (px < ref.asset.w) image.classList.add("gm-icon-fine");
  image.alt = ref.name;
  image.draggable = false;
  const box = el(
    `span.gm-icon${options.className ? `.${options.className}` : ""}`,
    image,
  );
  box.title = ref.name;
  box.dataset["kind"] = kind;
  box.dataset["id"] = ref.id;
  if (ref.fallback) box.dataset["fallback"] = "true";
  if (ref.frame !== null && options.framed !== false) {
    box.classList.add("gm-icon-framed");
    box.style.setProperty("--icon-frame", ref.frame.colour);
    box.style.setProperty("--icon-shadow", ref.frame.shadow);
    box.style.setProperty("--icon-light", ref.frame.light);
    box.style.setProperty("--icon-px", `${scale}px`);
  }
  return box;
}
