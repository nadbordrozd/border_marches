// Pictures painted from CSS on the published site (bead border_marches-bzc.312).
// The build's base is "./", so a game file's URL is relative; a url() that
// reaches a stylesheet through a custom property is resolved against the
// built stylesheet's folder (assets/) and misses. The dev server, whose base
// is "/", hides it. So: files are painted inline (dom.ts paintBehind), and a
// custom property may carry only pictures that hold their own bytes.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { paintBehind } from "../../src/ui/dom.ts";
import { FakeElement } from "./fake-dom.ts";

const SRC = join(import.meta.dirname, "../../src");
const sources = readdirSync(SRC, { recursive: true, encoding: "utf8" })
  .filter((f) => /\.(ts|css)$/.test(f))
  .map((f) => ({ file: f, text: readFileSync(join(SRC, f), "utf8") }));

describe("game files painted from CSS", () => {
  it("paintBehind sets the picture on the element itself", () => {
    const node = new FakeElement("div");
    paintBehind(node as unknown as HTMLElement, "panorama-goblins-panorama");
    expect(node.style["backgroundImage"]).toMatch(
      /^url\(".*assets\/towns\/panorama\/goblins\/panorama\.png"\)$/,
    );
  });

  it("no custom property carries a game file's URL", () => {
    const bad = sources.flatMap(({ file, text }) =>
      [...text.matchAll(/setProperty\(([^;]*?)\);/g)]
        .filter((m) => /url\(/.test(m[1]!) && !/toDataURL|data:/.test(m[1]!))
        .map((m) => `${file}: ${m[0]}`),
    );
    expect(bad).toEqual([]);
  });

  it("no stylesheet names a game file: only pictures it holds itself", () => {
    const bad = sources
      .filter(({ file }) => file.endsWith(".css"))
      .flatMap(({ file, text }) =>
        [...text.matchAll(/url\(\s*["']?(?!data:)([^"')]+)/g)].map(
          (m) => `${file}: ${m[1]}`,
        ),
      );
    expect(bad).toEqual([]);
  });
});
