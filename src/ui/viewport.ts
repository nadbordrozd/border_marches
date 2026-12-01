/**
 * The page's viewport on tablets (bead border_marches-bzc.223), installed
 * once for every route by main.ts:
 *
 * - Re-layout on turning: `orientationchange`, the screen orientation's
 *   `change` and the visual viewport's `resize` (Safari reports the new
 *   size late, or only there) are gathered, and once the size has settled
 *   a `resize` event goes to the window, which every screen already
 *   listens for (the map's canvas and zoom, the minimap, the magic wheel;
 *   the battle stage follows its own ResizeObserver). A window `resize` the
 *   browser sends itself is never repeated.
 * - The game is played in landscape: on a touch-first device (no hover, a
 *   coarse pointer) held upright, a card asks to turn it sideways
 *   (viewport.css shows it by media query alone). A narrow desktop window
 *   never sees it.
 * - Safari's page pinch zoom (`gesturestart`) is refused: the map pinches
 *   its own zoom, and a zoomed page would no longer fit the screen.
 */
import "./theme.css";
import "./viewport.css";

let installed = false;

/** Two looks at the size after a turn: Safari settles late. */
const SETTLE_MS = [120, 450] as const;

/** The rotate card (also used by the check scripts: #bm-rotate). */
function rotateCard(): HTMLElement {
  const box = document.createElement("div");
  box.id = "bm-rotate";
  box.setAttribute("role", "alert");
  box.setAttribute("aria-live", "polite");
  const card = document.createElement("div");
  card.className = "bm-rotate-card gm-frame";
  const icon = document.createElement("div");
  icon.className = "bm-rotate-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.append(document.createElement("span"));
  const title = document.createElement("div");
  title.className = "bm-rotate-title";
  title.textContent = "Turn your device sideways";
  const text = document.createElement("div");
  text.className = "bm-rotate-text";
  text.textContent = "Border Marches is played in landscape.";
  card.append(icon, title, text);
  box.append(card);
  return box;
}

function sizeKey(): string {
  const vv = window.visualViewport;
  return [
    window.innerWidth,
    window.innerHeight,
    Math.round(vv?.width ?? 0),
    Math.round(vv?.height ?? 0),
  ].join("x");
}

export function installViewport(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;
  document.body.append(rotateCard());
  let seen = sizeKey();
  let timers: number[] = [];
  const kick = (): void => {
    const now = sizeKey();
    if (now === seen) return;
    seen = now;
    window.dispatchEvent(new Event("resize"));
  };
  const settle = (): void => {
    for (const t of timers) window.clearTimeout(t);
    timers = SETTLE_MS.map((ms) => window.setTimeout(kick, ms));
  };
  // The browser's own resize: every screen has had it already.
  window.addEventListener("resize", (e) => {
    if (e.isTrusted) seen = sizeKey();
  });
  window.addEventListener("orientationchange", settle);
  screen.orientation?.addEventListener("change", settle);
  window.visualViewport?.addEventListener("resize", settle);
  document.addEventListener("gesturestart", (e) => e.preventDefault());
}
