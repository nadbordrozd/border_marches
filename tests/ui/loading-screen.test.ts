/**
 * The loading screen (bead border_marches-bzc.284): what it shows and says
 * to a screen reader, and the choice after a failure.
 */
import { describe, expect, it } from "vitest";
import {
  filesPercent,
  megabytes,
  openLoadingScreen,
} from "../../src/ui/loading-screen.ts";
import { FakeElement, useFakeDocument } from "./fake-dom.ts";

useFakeDocument();

function open() {
  const host = new FakeElement("div");
  const screen = openLoadingScreen(host as unknown as HTMLElement, {
    title: "The Realm, day 12",
    hero: new FakeElement("img") as unknown as HTMLImageElement,
  });
  const one = (cls: string): FakeElement => {
    const found = host.one(cls);
    if (found === undefined) throw new Error(`no .${cls}`);
    return found;
  };
  return { host, screen, one };
}

describe("the loading screen", () => {
  it("names itself, takes the focus and announces its stages", () => {
    const { screen, one } = open();
    const root = one("gm-load");
    expect(FakeElement.focused).toBe(root);
    expect(root.getAttribute("aria-labelledby")).toBe(one("gm-load-title").id);
    expect(one("gm-load-title").textContent).toBe("The Realm, day 12");
    expect(one("gm-load-stage").getAttribute("role")).toBe("status");
    screen.stage("Painting the map...");
    expect(one("gm-load-stage").textContent).toBe("Painting the map...");
  });

  it("fills the bar with the bytes that came, never to the end", () => {
    const { screen, one } = open();
    const bar = one("gm-load-track");
    expect(bar.getAttribute("role")).toBe("progressbar");
    expect(bar.getAttribute("aria-valuenow")).toBe("0");
    screen.progress(1_600_000, 3_500_000);
    expect(bar.getAttribute("aria-valuenow")).toBe("42");
    expect(one("gm-load").style["--gm-load"]).toBe("42%");
    expect(one("gm-load-amount").textContent).toBe("1.6 of 3.5 MB");
    expect(filesPercent(5, 5)).toBeLessThan(100);
    expect(filesPercent(0, 0)).toBe(0);
    expect(megabytes(0, 802_070)).toBe("0.0 of 0.8 MB");
  });

  it.each([
    ["gm-load-retry", "retry"],
    ["gm-load-back", "menu"],
  ] as const)("says that files failed and offers %s", async (cls, choice) => {
    const { host, screen, one } = open();
    const chosen = screen.failed();
    const text = one("gm-load-problem").children[0];
    expect(text?.getAttribute("role")).toBe("alert");
    expect(text?.textContent).toMatch(/did not load.*try again/);
    expect(FakeElement.focused).toBe(one("gm-load-retry"));
    one(cls).listeners.get("click")?.[0]?.({});
    expect(await chosen).toBe(choice);
    expect(host.one("gm-load-retry")).toBeUndefined();
    expect(FakeElement.focused).toBe(one("gm-load"));
  });
});
