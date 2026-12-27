/**
 * The screen between the menu and the map (bead bzc.284): it covers the menu
 * from the click on New game or Continue until the map's first picture. A
 * bar fills with the bytes of the map's art; the player's hero walks along
 * it (it only steps, without a bob, when motion is reduced). When files do
 * not come it says so and offers to try again.
 *
 * For a screen reader the panel takes the focus and names itself, the stage
 * line is a live region (three short lines in all), the bar is a
 * progressbar, and a failure is an alert whose button has the focus.
 */
import { button, el } from "./dom.ts";
import "./loading-screen.css";

/** The bar's share for the files; the rest is painting the map. */
const FILES_SHARE = 94;

export interface LoadingLook {
  /** What starts, e.g. "The Realm, day 12". */
  readonly title: string;
  /** The hero that walks along the bar. */
  readonly hero: HTMLImageElement;
}

export interface LoadingScreen {
  /** The next stage, in a few words. */
  stage(text: string): void;
  /** Bytes of the map's art that are here. */
  progress(received: number, total: number): void;
  /** Says that files did not come; what the player chose. */
  failed(): Promise<"retry" | "menu">;
  /** The map is painted: the bar full, the screen gone. */
  close(): void;
}

/** "1.6 of 3.5 MB". */
export function megabytes(received: number, total: number): string {
  const mb = (n: number): string => (n / 1e6).toFixed(1);
  return `${mb(received)} of ${mb(total)} MB`;
}

/** The bar's percent for the bytes that are here (never full: painting). */
export function filesPercent(received: number, total: number): number {
  return total <= 0 ? 0 : Math.floor((FILES_SHARE * received) / total);
}

/**
 * Resolves once the page has painted what changed. A hidden tab paints
 * nothing, so it waits a moment at most.
 */
export function painted(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 150);
    requestAnimationFrame(() => setTimeout(resolve, 0));
  });
}

export function openLoadingScreen(
  host: HTMLElement,
  look: LoadingLook,
): LoadingScreen {
  look.hero.classList.add("gm-load-hero");
  const title = el("h2.gm-load-title", look.title);
  title.id = "gm-load-title";
  const fill = el("div.gm-load-fill");
  const track = el("div.gm-load-track", fill);
  track.setAttribute("role", "progressbar");
  track.setAttribute("aria-label", "Map art loaded");
  track.setAttribute("aria-valuemin", "0");
  track.setAttribute("aria-valuemax", "100");
  const stage = el("p.gm-load-stage");
  stage.setAttribute("role", "status");
  const amount = el("p.gm-load-amount");
  const problem = el("div.gm-load-problem");
  const box = el(
    "div.gm-load-box",
    title,
    el("div.gm-load-road", look.hero, track),
    el("div.gm-load-line", stage, amount),
    problem,
  );
  const root = el("div.gm-load", box);
  root.tabIndex = -1;
  root.setAttribute("role", "region");
  root.setAttribute("aria-labelledby", title.id);

  const show = (percent: number): void => {
    root.style.setProperty("--gm-load", `${percent}%`);
    track.setAttribute("aria-valuenow", String(percent));
  };
  show(0);
  host.append(root);
  root.focus({ preventScroll: true });

  return {
    stage(text) {
      stage.textContent = text;
    },
    progress(received, total) {
      show(filesPercent(received, total));
      amount.textContent = megabytes(received, total);
    },
    failed() {
      return new Promise((resolve) => {
        const choose = (choice: "retry" | "menu") => (): void => {
          problem.replaceChildren();
          root.classList.remove("gm-load-failed");
          root.focus({ preventScroll: true });
          resolve(choice);
        };
        const text = el(
          "p",
          "Some of the map's pictures did not load. Check your connection and try again; what has loaded is kept. If it keeps failing, reload the page.",
        );
        text.setAttribute("role", "alert");
        const retry = button(
          "Try again",
          choose("retry"),
          "gm-btn gm-primary gm-load-retry",
        );
        problem.replaceChildren(
          text,
          el(
            "div.gm-load-buttons",
            retry,
            button("Back to the menu", choose("menu"), "gm-btn gm-load-back"),
          ),
        );
        stage.textContent = "";
        root.classList.add("gm-load-failed");
        retry.focus();
      });
    },
    close() {
      root.remove();
    },
  };
}
