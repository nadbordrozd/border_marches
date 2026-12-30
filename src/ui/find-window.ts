/**
 * The window for a found artifact (bead bzc.321.24, find.ts): a sheet of
 * parchment with the thing itself on it, large, its one-sentence effect,
 * and what the hero does with it. It rises out of the light; a click puts
 * it in its place at once. Parchment and artifacts are both shown at twice
 * their size, so the sheet has one pixel size (docs/art/classes/ui.md).
 */
import { PARCHMENT, paintedUrl } from "../assets/painted-ui.ts";
import { dialog, dialogBox, type DialogBox } from "./dialog.ts";
import type { DialogOptions } from "./dialog.ts";
import { el } from "./dom.ts";
import type { FindModel, FoundThing } from "./find.ts";
import { iconElement } from "./icons.ts";
import { rulesText } from "./keywords.ts";
import { reducedMotion } from "./motion.ts";
import "./find.css";

export type FindChoice = "wear" | "keep";

/** Icons are 64 px pictures; `scale` counts from 32. */
const TWICE = 4;

function pictureOf(thing: FoundThing): HTMLElement {
  const icon = iconElement("artifact", thing.id, {
    scale: TWICE,
    framed: false,
    className: "gf-icon",
  });
  icon.removeAttribute("title");
  return icon;
}

function effectOf(thing: FoundThing): HTMLElement {
  return rulesText(thing.effect, { className: "gf-effect", tag: "div" });
}

export function findBody(model: FindModel): HTMLElement {
  const { thing, wear } = model;
  const found = el(
    "div.gf-found",
    el("div.gf-stage", el("div.gf-rays"), el("div.gf-glow"), pictureOf(thing)),
    el("div.gf-kind", thing.kind),
    effectOf(thing),
    model.curse === null ? null : el("div.gf-curse", model.curse),
  );
  const off = wear?.off ?? null;
  return el(
    "div.gf-body",
    model.story === null ? null : el("p.gf-story", model.story),
    el(
      `div.gf-things${off === null ? "" : ".gf-two"}`,
      found,
      off === null
        ? null
        : el(
            "div.gf-off",
            el("div.gf-stage", pictureOf(off)),
            el("div.gf-kind", `Now worn: ${off.name}`),
            effectOf(off),
          ),
    ),
    model.fate === null
      ? null
      : el(`p.gf-fate${model.fate.good ? ".gf-good" : ""}`, model.fate.text),
  );
}

export function findOptions(model: FindModel): DialogOptions<FindChoice> {
  const { wear } = model;
  return {
    title: model.thing.name,
    className: "gm-find",
    body: findBody(model),
    buttons:
      wear === null
        ? [{ label: "OK", value: "keep", primary: true }]
        : [
            {
              label: wear.label,
              value: "wear",
              ...(wear.first ? { primary: true } : { key: "W" }),
            },
            {
              label: "Keep in the backpack",
              value: "keep",
              primary: !wear.first,
            },
          ],
    cancel: "keep",
  };
}

/** The dialog's box without the page round it (unit tests). */
export function findBox(
  model: FindModel,
  close: (v: FindChoice) => void = () => {},
): DialogBox {
  return dialogBox(findOptions(model), close);
}

/** Shows the window; resolves with what to do with the thing. */
export function showFind(model: FindModel): Promise<FindChoice> {
  return dialog<FindChoice>({
    ...findOptions(model),
    onOpen: (buttons) => {
      const box = buttons[0]?.closest<HTMLElement>(".gm-find");
      if (box == null) return;
      // Inline: a stylesheet's url() is relative to the stylesheet.
      const url = paintedUrl(PARCHMENT, import.meta.env.BASE_URL);
      box.style.borderImageSource = `url("${url}")`;
      if (reducedMotion()) return;
      box.classList.add("gf-playing");
      box.addEventListener(
        "pointerdown",
        () => box.classList.remove("gf-playing"),
        { once: true },
      );
    },
  });
}
