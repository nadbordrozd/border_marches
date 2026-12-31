/**
 * Painted screens (bead border_marches-bzc.322.1, docs/art/classes/ui.md):
 * a dialog that is one painted object standing in a room, instead of a
 * window over the map. The object is a stage of fixed size whose parts are
 * placed on its picture by pixel; everything on it has the picture's pixel
 * size. The whole stage is shown at a whole-number scale, or shrunk to fit
 * a window smaller than it.
 *
 * The dialog shell (dialog.ts) still does the keys, the focus and the
 * closing; `enterScene` is called from its `onOpen`.
 */
import {
  paintedUrl,
  sceneRoom,
  SCENE_CLOSE,
  type PaintedPicture,
} from "../assets/painted-ui.ts";
import { frameLoop } from "../render/frames.ts";
import { el } from "./dom.ts";
import { onMotionChange, reducedMotion } from "./motion.ts";
import "./painted-scene.css";

export interface StageSize {
  readonly w: number;
  readonly h: number;
}

/** The size most painted screens have. */
const FULL_STAGE: StageSize = { w: 996, h: 744 };

/**
 * How large a stage is drawn in a window whose CSS pixel is `dpr` screen
 * pixels wide: the largest scale that fits and gives every picture pixel a
 * whole number of screen pixels, never under 1; or, when 1 does not fit,
 * just small enough to fit.
 */
export function stageScale(view: StageSize, stage: StageSize, dpr = 1): number {
  const fit = Math.min(view.w / stage.w, view.h / stage.h);
  return fit < 1 ? fit : Math.max(1, Math.floor(fit * dpr) / dpr);
}

/** Pictures fetched ahead, kept so that the browser keeps them. */
const fetched = new Map<string, HTMLImageElement>();

/** Fetches painted pictures before a screen shows them. */
export function preloadPainted(pictures: Iterable<PaintedPicture>): void {
  if (typeof Image === "undefined") return;
  for (const picture of pictures) {
    const url = paintedUrl(picture, import.meta.env.BASE_URL);
    if (fetched.has(url)) continue;
    const image = new Image();
    // A failed file may be asked for again.
    image.onerror = () => fetched.delete(url);
    image.src = url;
    fetched.set(url, image);
  }
}

/** A painted picture at its own size. */
export function painted(picture: PaintedPicture, className = ""): HTMLElement {
  const image = el("img");
  image.src = paintedUrl(picture, import.meta.env.BASE_URL);
  image.width = picture.w;
  image.height = picture.h;
  image.alt = "";
  image.decoding = "sync";
  image.draggable = false;
  image.className = className === "" ? "ps-img" : `ps-img ${className}`;
  return image;
}

/**
 * A picture of something alive: while motion is on, its upper part sinks a
 * pixel and comes back, as a chest does. `make` gives the picture anew.
 */
export function breathing(
  make: () => HTMLElement,
  className = "",
): HTMLElement {
  const alive = el("span.ps-alive", make(), make());
  if (className !== "") alive.classList.add(className);
  return alive;
}

/**
 * A flame painted in a picture, alive while motion is on: the rows of `box`
 * waver, the tips furthest, the lowest `still` rows not at all. Stands over
 * the picture, at the same place of it.
 */
export function flicker(
  picture: PaintedPicture,
  box: {
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
  },
  { still, reach }: { readonly still: number; readonly reach: number },
): { readonly root: HTMLElement; close(): void } {
  const canvas = el("canvas.ps-img");
  canvas.width = box.w;
  canvas.height = box.h;
  const image = new Image();
  const draw = (time: number): void => {
    const ctx = canvas.getContext("2d");
    if (ctx === null) return;
    ctx.clearRect(0, 0, box.w, box.h);
    for (let y = 0; y < box.h; y++) {
      const loose = Math.max(0, 1 - y / (box.h - still));
      const shift = Math.round(
        (Math.sin(time / 170 + y / 9) + Math.sin(time / 97 + y / 5) * 0.6) *
          reach *
          loose,
      );
      ctx.drawImage(image, box.x, box.y + y, box.w, 1, shift, y, box.w, 1);
    }
  };
  let stop: (() => void) | null = null;
  let last = 0;
  const run = (): void => {
    stop?.();
    stop = null;
    canvas.hidden = reducedMotion();
    if (canvas.hidden) return;
    stop = frameLoop("a painted flame", (now) => {
      if (now - last < 80 || canvas.offsetParent === null) return;
      last = now;
      draw(now);
    });
  };
  image.addEventListener("load", run, { once: true });
  image.src = paintedUrl(picture, import.meta.env.BASE_URL);
  const unwatch = onMotionChange(run);
  return {
    root: canvas,
    close: () => {
      unwatch();
      stop?.();
      stop = null;
    },
  };
}

/** The faction's room, as wide as the window. */
function roomOf(faction: string): HTMLElement {
  const { wall, left, right } = sceneRoom(faction);
  const back = el("div.ps-wall");
  // Inline: a stylesheet's url() is relative to the stylesheet (dom.ts).
  back.style.backgroundImage = `url("${paintedUrl(wall, import.meta.env.BASE_URL)}")`;
  const room = el(
    "div.ps-room",
    back,
    painted(left, "ps-side ps-left"),
    painted(right, "ps-side ps-right"),
  );
  room.dataset["faction"] = faction;
  return room;
}

/**
 * Turns an open dialog into a painted scene: its room behind it, its scale,
 * and its way out as the round red button. Without a faction it has no room:
 * a smaller painted thing over the dimmed map. Returns what to call when the
 * dialog is gone.
 */
export function enterScene(
  body: HTMLElement,
  close: HTMLButtonElement | undefined,
  stage: StageSize,
  faction: string | null,
): () => void {
  const box = body.closest<HTMLElement>(".gm-dialog");
  const backdrop = body.closest<HTMLElement>(".gm-backdrop");
  if (box === null || backdrop === null) return () => undefined;
  box.classList.add("ps-stage");
  box.style.setProperty("--ps-w", `${stage.w}px`);
  box.style.setProperty("--ps-h", `${stage.h}px`);
  backdrop.classList.add("ps-backdrop");
  if (faction === null) backdrop.classList.add("ps-over");
  else backdrop.prepend(roomOf(faction));
  if (close !== undefined) {
    // The picture says it; the word is its label.
    const word = el("span.ps-word", close.textContent ?? "Close");
    close.setAttribute("aria-label", "Close");
    close.classList.add("ps-close");
    close.replaceChildren(painted(SCENE_CLOSE), word);
  }
  const fit = (): void => {
    const scale = stageScale(
      { w: innerWidth, h: innerHeight },
      // The small thing keeps the pixels of the large ones.
      faction === null ? FULL_STAGE : stage,
      devicePixelRatio,
    );
    backdrop.style.setProperty("--ps-scale", String(scale));
    backdrop.classList.toggle("ps-shrunk", scale < 1);
    // Wider than the room's sides reach: they stay near the object.
    backdrop.classList.toggle(
      "ps-wide",
      innerWidth > 1920 * Math.max(1, scale),
    );
  };
  fit();
  window.addEventListener("resize", fit);
  // The room hides the game's own panels: the Tab key does not go there.
  const hidden = [...(backdrop.parentElement?.children ?? [])].filter(
    (n): n is HTMLElement =>
      n instanceof HTMLElement &&
      !n.inert &&
      n !== backdrop &&
      n.querySelector("button") !== null &&
      !n.matches(".gm-backdrop"),
  );
  for (const n of hidden) n.inert = true;
  return () => {
    window.removeEventListener("resize", fit);
    for (const n of hidden) n.inert = false;
  };
}
