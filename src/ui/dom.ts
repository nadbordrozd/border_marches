/**
 * Small DOM helpers shared by the game screens: element builder, modal
 * dialogs (the shell in dialog.ts), toasts and image URLs of manifest
 * assets.
 */
import {
  assetByKey,
  assetUrl,
  RESOURCE_ITEMS,
  RESOURCE_SYMBOLS,
} from "../assets/manifest.ts";
import type { ResourceId } from "../core/map/types.ts";
import { RESOURCE_IDS, RESOURCE_NAMES } from "../data/economy.ts";
import type { ResourceAmounts } from "../data/types.ts";
import { words } from "./touch.ts";

type Child = Node | string | null | undefined | false;

/**
 * `el("div.a.b", child, ...)`: a tag with optional classes, and children.
 * Texts are put in the words of the input in use ("tap" by finger).
 */
export function el<K extends keyof HTMLElementTagNameMap>(
  spec: K | `${K}.${string}`,
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const [tag, ...classes] = spec.split(".");
  const node = document.createElement(tag as K);
  if (classes.length > 0) node.className = classes.join(" ");
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    node.append(typeof c === "string" ? words(c) : c);
  }
  return node;
}

export function button(
  label: string,
  onClick: (e: MouseEvent) => void,
  className = "gm-btn",
): HTMLButtonElement {
  const b = el("button");
  b.type = "button";
  b.className = className;
  b.textContent = words(label);
  b.addEventListener("click", onClick);
  return b;
}

/** A small key chip ("E") shown on buttons and in hints. */
export function kbd(key: string): HTMLElement {
  const chip = el("kbd.gm-kbd");
  chip.textContent = key;
  return chip;
}

/**
 * A button that shows its keyboard shortcut as a chip after the label and
 * announces it (aria-keyshortcuts).
 */
export function keyButton(
  label: string,
  key: string,
  onClick: (e: MouseEvent) => void,
  className = "gm-btn",
): HTMLButtonElement {
  const b = button(label, onClick, className);
  b.append(kbd(key));
  b.setAttribute("aria-keyshortcuts", key);
  return b;
}

/** The URL of a manifest image by key. */
export function imageUrl(key: string): string {
  return assetUrl(assetByKey(key), import.meta.env.BASE_URL);
}

/**
 * Paints an asset behind an element. Always inline on the element, never
 * handed to a stylesheet in a custom property: the build's asset URLs are
 * relative ("./assets/..."), and a url() that arrives through var() is
 * resolved against the stylesheet's own folder, assets/, not the page
 * (bead bzc.312: the published Build window asked for assets/assets/...).
 */
export function paintBehind(node: HTMLElement, key: string): void {
  node.style.backgroundImage = `url("${imageUrl(key)}")`;
}

export function img(key: string, className = "", scale = 1): HTMLImageElement {
  const asset = assetByKey(key);
  const image = el("img");
  image.src = assetUrl(asset, import.meta.env.BASE_URL);
  image.width = asset.w * scale;
  image.height = asset.h * scale;
  image.alt = "";
  image.draggable = false;
  if (className) image.className = className;
  return image;
}

/** A resource at 32 px; a price's "gm-cost-icon" is its own 16 px take. */
export function resourceIcon(
  r: ResourceId,
  className = "gm-res-icon",
): HTMLImageElement {
  const of = className === "gm-cost-icon" ? RESOURCE_SYMBOLS : RESOURCE_ITEMS;
  const image = img(of[r].key, className);
  image.alt = RESOURCE_NAMES[r];
  image.title = RESOURCE_NAMES[r];
  return image;
}

/** A cost as icons and numbers; resources the player lacks shown in red. */
export function costView(
  cost: ResourceAmounts,
  have?: Readonly<Record<ResourceId, number>>,
): HTMLElement {
  const box = el("span.gm-cost");
  let any = false;
  for (const r of RESOURCE_IDS) {
    const n = cost[r] ?? 0;
    if (n <= 0) continue;
    any = true;
    const part = el(
      "span.gm-cost-part",
      resourceIcon(r, "gm-cost-icon"),
      String(n),
    );
    if (have !== undefined && have[r] < n) part.classList.add("gm-short");
    box.append(part);
  }
  if (!any) box.append("free");
  return box;
}

// ---------------------------------------------------------------- modals

// Every dialog is built by the one shell in dialog.ts (UI2-15).
export {
  alertModal,
  dialog as modal,
  modalOpen,
  onModalChange,
} from "./dialog.ts";
export type {
  DialogButton as ModalButton,
  DialogChoice,
  DialogOptions as ModalOptions,
} from "./dialog.ts";

// ---------------------------------------------------------------- toasts

/** A short message that floats up and fades (e.g. "+5 wood"). */
export function toast(
  text: string,
  kind: "info" | "gain" | "week" = "info",
): void {
  const host = document.getElementById("ui") ?? document.body;
  let stack = host.querySelector<HTMLElement>(".gm-toasts");
  if (stack === null) {
    stack = el("div.gm-toasts");
    host.append(stack);
  }
  const node = el("div.gm-toast", text);
  node.classList.add(`gm-toast-${kind}`);
  stack.append(node);
  setTimeout(() => node.remove(), kind === "week" ? 3200 : 2200);
}

/**
 * Takes the map's passing messages off the screen (toasts, floating lines,
 * the day's banner): what they said is over once a battle opens. The log
 * keeps them.
 */
export function clearMapMessages(): void {
  document
    .querySelectorAll(".gm-toast, .gm-float, .gm-daybanner")
    .forEach((n) => n.remove());
}

export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * No button in `node` looks pointed at until the mouse moves (bead
 * bzc.321.32): a battle closed over it, and the one now under the resting
 * pointer looked chosen.
 */
export function awaitPointer(node: HTMLElement): void {
  node.classList.add("gm-unpointed");
  const moved = (e: PointerEvent): void => {
    if (e.movementX === 0 && e.movementY === 0) return;
    node.classList.remove("gm-unpointed");
    window.removeEventListener("pointermove", moved, true);
  };
  window.addEventListener("pointermove", moved, true);
}
