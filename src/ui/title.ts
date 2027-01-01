/**
 * The title (bead border_marches-bzc.322.5, docs/art/classes/ui.md): the
 * first thing a player sees. One painted land with a piece of every faction
 * in it, the game's name in the sky, and a signpost whose boards are the
 * choices: Continue (when there is a game), New game, Gallery, Options.
 *
 * The scene is one stage of 1920x1080 picture pixels that covers the
 * window; what the window cannot show is not fetched.
 */
import {
  paintedUrl,
  TITLE_BOARDS,
  TITLE_CLOUD,
  TITLE_KNIGHT,
  TITLE_PARTS,
  TITLE_SCENE,
} from "../assets/painted-ui.ts";
import { frameLoop } from "../render/frames.ts";
import { dialog } from "./dialog.ts";
import { el, kbd } from "./dom.ts";
import { onMotionChange, reducedMotion } from "./motion.ts";
import { painted } from "./painted-scene.ts";
import { soundControl } from "./sound-control.ts";
import { touchDevice } from "./touch.ts";
import "./title.css";

/** Where the castle's spire begins: the sky over it is the name's. */
const SKY_FOOT = 520;
const LOGO = { w: 720, h: 190 } as const;
/** The signpost's boards, from the top one down. */
const BOARD_PLACES = [
  { side: "right", x: 1062, y: 676 },
  { side: "left", x: 1050, y: 736 },
  { side: "right", x: 1062, y: 788 },
  { side: "left", x: 1050, y: 848 },
] as const;
/** The boards' outer ends: always inside the window. */
const BOARDS_TO = 1345;
/** What glows in the scene (title.css has their places). */
const LIGHTS = ["castle", "chapel", "fire", "lava", "lantern"] as const;
const KNIGHT_AT = { x: 470, y: 720 } as const;
/** The knight's pennant in its picture; its pole is on the right side. */
const PENNANT = { x: 12, y: 22, w: 42, h: 96 } as const;

export interface TitleFit {
  /** CSS pixels to a picture pixel. */
  readonly scale: number;
  /** The picture's left and top edge in the window. */
  readonly left: number;
  readonly top: number;
  /** The name's top edge in the picture, and how large it is there. */
  readonly logo: number;
  readonly logoScale: number;
}

/**
 * How the scene lies in a window: it covers it, a whole number of screen
 * pixels to a picture pixel where the window is large enough, and stands on
 * the window's foot. A window under 1024x768 gets it smaller, and a narrow
 * one is turned to the signpost.
 */
export function titleFit(view: { w: number; h: number }, dpr = 1): TitleFit {
  const cover = Math.max(view.w / TITLE_SCENE.w, view.h / TITLE_SCENE.h);
  const scale =
    cover > 1
      ? Math.ceil(cover * dpr) / dpr
      : Math.min(1, Math.max(cover, Math.min(view.w / 1024, view.h / 768)));
  const w = view.w / scale;
  const middle = Math.min(
    TITLE_SCENE.w - w / 2,
    Math.max(TITLE_SCENE.w / 2, BOARDS_TO - w / 2),
  );
  const top = TITLE_SCENE.h - view.h / scale;
  // A high sky has room for a larger name.
  const sky = SKY_FOOT - top;
  const logoScale = Math.min(1.4, w / LOGO.w, Math.max(1, sky / 330));
  return {
    scale,
    left: Math.round(-(middle - w / 2) * scale),
    top: Math.round(-top * scale),
    logo: Math.round(top + Math.max(12, (sky - LOGO.h * logoScale) / 2)),
    logoScale,
  };
}

export interface TitleChoice {
  readonly label: string;
  /** A smaller word after it. */
  readonly note?: string;
  readonly className: string;
  readonly choose: () => void;
}

export interface TitleScreen {
  readonly root: HTMLElement;
  /** One line under the boards: what went wrong, what was upgraded. */
  say(text: string): void;
  /** Puts the focus on the first board. */
  focus(): void;
  close(): void;
}

export function createTitle(choices: readonly TitleChoice[]): TitleScreen {
  const status = el("p.tl-status.gm-menu-status");
  status.setAttribute("role", "status");
  const boards = choices.map((c, i) => {
    const place = BOARD_PLACES[i] ?? BOARD_PLACES[0];
    const b = el(
      "button.tl-board",
      painted(TITLE_BOARDS[place.side]),
      el(
        "span.tl-word",
        c.label,
        c.note === undefined ? null : el("small", ` ${c.note}`),
      ),
    );
    b.type = "button";
    b.classList.add(`tl-${place.side}`, ...c.className.split(" "));
    b.style.left = `${place.x}px`;
    b.style.top = `${place.y}px`;
    b.addEventListener("click", c.choose);
    return b;
  });
  const parts = TITLE_PARTS.map(({ x, y, picture }) => {
    const part = el("div.tl-part");
    part.style.left = `${x}px`;
    part.style.top = `${y}px`;
    return { part, x, y, picture, shown: false };
  });
  const knight = createKnight();
  const logo = createLogo();
  const scene = el(
    "div.tl-scene.ps-stage",
    ...parts.map((p) => p.part),
    el("div.tl-stars"),
    el("div.tl-cloud", painted(TITLE_CLOUD)),
    ...LIGHTS.map((name) => {
      const glow = el("div.tl-glow", el("i"));
      glow.classList.add(`tl-glow-${name}`);
      return glow;
    }),
    el("div.tl-blink", el("i"), el("i")),
    knight.root,
    logo,
    el("nav.tl-boards", ...boards),
    status,
  );
  scene.querySelector(".tl-boards")?.setAttribute("aria-label", "Main menu");
  const root = el("div.tl.ps-backdrop", scene);

  const fit = (): void => {
    const f = titleFit({ w: innerWidth, h: innerHeight }, devicePixelRatio);
    scene.style.setProperty("--ps-scale", String(f.scale));
    scene.style.left = `${f.left}px`;
    scene.style.top = `${f.top}px`;
    logo.style.top = `${f.logo}px`;
    logo.style.left = `${Math.round((innerWidth / 2 - f.left) / f.scale - LOGO.w / 2)}px`;
    logo.style.scale = String(f.logoScale);
    root.classList.toggle("ps-shrunk", f.scale < 1);
    const right = (innerWidth - f.left) / f.scale;
    for (const p of parts) {
      if (p.shown) continue;
      const seen =
        p.x + p.picture.w > -f.left / f.scale &&
        p.x < right &&
        p.y + p.picture.h > -f.top / f.scale;
      if (!seen) continue;
      p.shown = true;
      p.part.append(painted(p.picture));
    }
  };
  fit();
  window.addEventListener("resize", fit);

  // Up and down go from board to board, as on any title.
  root.addEventListener("keydown", (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step === undefined) return;
    const at = boards.findIndex((b) => b === document.activeElement);
    boards[(at + step + boards.length) % boards.length]?.focus();
    e.preventDefault();
  });

  return {
    root,
    say: (text) => {
      status.textContent = text;
    },
    focus: () => boards[0]?.focus({ preventScroll: true }),
    close: () => {
      window.removeEventListener("resize", fit);
      knight.close();
      root.remove();
    },
  };
}

const SVG_NS = "http://www.w3.org/2000/svg";

/** The game's name on a shallow arc: gold letters with a dark edge. */
function createLogo(): HTMLElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${LOGO.w} ${LOGO.h}`);
  svg.setAttribute("aria-hidden", "true");
  const text = (className: string, fill = ""): string =>
    `<text class="${className}"${fill}><textPath href="#tl-arc" startOffset="50%" text-anchor="middle">Border Marches</textPath></text>`;
  svg.innerHTML =
    `<defs><path id="tl-arc" d="M20 158Q${LOGO.w / 2} 86 ${LOGO.w - 20} 158"/>` +
    `<linearGradient id="tl-gold" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="58" y2="160">` +
    `<stop offset="0" stop-color="#fffbe0"/><stop offset="0.4" stop-color="#ffdc6a"/>` +
    `<stop offset="0.7" stop-color="#f2a530"/><stop offset="1" stop-color="#c2641e"/>` +
    `</linearGradient></defs>` +
    text("tl-logo-shade") +
    text("tl-logo-edge") +
    text("tl-logo-rim") +
    text("tl-logo-gold", ` fill="url(#tl-gold)"`);
  const name = el("h1.tl-logo", svg);
  name.setAttribute("aria-label", "Border Marches");
  return name;
}

/** The knight, whose pennant waves while motion is on. */
function createKnight(): { root: HTMLCanvasElement; close: () => void } {
  const canvas = el("canvas.tl-knight.ps-img");
  canvas.width = TITLE_KNIGHT.w;
  canvas.height = TITLE_KNIGHT.h;
  canvas.style.left = `${KNIGHT_AT.x}px`;
  canvas.style.top = `${KNIGHT_AT.y}px`;
  const image = new Image();
  const draw = (time: number | null): void => {
    const ctx = canvas.getContext("2d");
    if (ctx === null || !image.complete || image.naturalWidth === 0) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0);
    if (time === null) return;
    const { x, y, w, h } = PENNANT;
    ctx.clearRect(x, y, w, h);
    for (let i = 0; i < w; i++) {
      // Still at the pole, the more the further out.
      const loose = (w - i) / w;
      const shift = Math.round(Math.sin(time / 330 + i / 7) * 3.4 * loose);
      ctx.drawImage(image, x + i, y, 1, h, x + i, y + shift, 1, h);
    }
  };
  let stop: (() => void) | null = null;
  let last = 0;
  const run = (): void => {
    stop?.();
    stop = null;
    draw(null);
    if (reducedMotion()) return;
    stop = frameLoop("the title", (now) => {
      // Twelve pictures a second, as the sprites have; none while hidden.
      if (now - last < 80 || canvas.offsetParent === null) return;
      last = now;
      draw(now);
    });
  };
  image.addEventListener("load", run, { once: true });
  image.src = paintedUrl(TITLE_KNIGHT, import.meta.env.BASE_URL);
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

/** What a tablet, which has no keys, reads there. */
const TOUCH_HINT =
  "Tap a cell to plan a path, tap it again to walk. Long-press anything for its card.";

/** The title's Options: sound, motion and what the hands do, on a scroll. */
export async function openTitleOptions(): Promise<void> {
  const key = (k: string, what: string): HTMLElement =>
    el("li", kbd(k), ` ${what}`);
  const keys = el(
    "ul.tl-keys",
    el("li", "Click the map: plan a path. Again: walk."),
    key("Space", "walk"),
    key("E", "end turn"),
    key("H", "next hero"),
    key("T", "town"),
    key("?", "how to play, all keys"),
  );
  const touch = touchDevice();
  if (touch) keys.classList.add("bm-keys-only");
  await dialog<null>({
    title: "Options",
    className: "tl-options",
    body: el(
      "div",
      soundControl(),
      touch ? el("p.tl-touch.bm-touch-only", TOUCH_HINT) : null,
      keys,
    ),
    buttons: [{ label: "Done", value: null, primary: true }],
    cancel: null,
  });
}
