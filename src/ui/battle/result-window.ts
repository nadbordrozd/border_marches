/**
 * The window after a battle (bead bzc.321.9): a painting made for the
 * moment (the field at sunset after a victory, in the rain after a defeat,
 * the town itself when one was won or held), the hero's portrait on a
 * standard in the player's colour, and over the picture what was won and
 * the experience bar filling up; on the dark earth at its foot both sides'
 * losses as pictures with a number. After a defeat it says where the hero
 * is now and offers one thing to do about it. A creature's or an artifact's
 * name and numbers are on its card (hover, tap). Every picture is shown at
 * its own size, so the window has one pixel size. The words are result.ts's.
 */
import {
  HERO_STANDARD,
  RESULT_LOST,
  RESULT_WON,
} from "../../assets/battle-results.ts";
import { panoramaLayout, panoramaSize } from "../../assets/town-panorama.ts";
import { heroPicture } from "../../assets/unit-art.ts";
import { getCreature } from "../../data/creatures.ts";
import { PRIMARY_STATS, STAT_NAMES } from "../../data/effects.ts";
import type { PrimaryStat } from "../../data/effects.ts";
import type { CreatureId } from "../../data/types.ts";
import { creaturePortraitUrl } from "../../render/battle/assets.ts";
import { recolourFlag } from "../../render/map/owner-flag.ts";
import { countUp } from "../anim.ts";
import { dialogBox, dialog, type DialogBox } from "../dialog.ts";
import type { DialogButton, DialogOptions } from "../dialog.ts";
import { el, img, paintBehind, resourceIcon, wait } from "../dom.ts";
import { heroPortraitFrame } from "../hero-portrait.ts";
import { iconElement } from "../icons.ts";
import { creatureTip } from "../info-tips.ts";
import { inspectTiles } from "../inspect.ts";
import { reducedMotion } from "../motion.ts";
import { NOTHING_SPENT, spentTiles, type Spent } from "../spent.ts";
import { townPanoramaView } from "../town-panorama.ts";
import { setInspect, setTip } from "../tooltip.ts";
import { NO_LOSSES, type LossRow } from "./losses.ts";
import type {
  NextStep,
  ResultHero,
  ResultModel,
  ResultTown,
  ResultXp,
  XpStretch,
} from "./result.ts";
import "./result.css";

/** One stretch of the experience bar fills in this long (ms). */
const FILL_MS = 520;
/** The standard is up before the bar starts. */
const START_MS = 420;

const percent = (share: number): string => `${Math.round(share * 1000) / 10}%`;

function creaturePicture(creature: CreatureId): HTMLImageElement {
  const image = el("img.br-creature");
  image.src = creaturePortraitUrl(creature);
  image.alt = "";
  return image;
}

/** A creature type's losses: its picture, the number under it, its card. */
function lossTile(row: LossRow, enemy: boolean): HTMLElement {
  const def = getCreature(row.creature);
  const tile = el(
    "button.br-loss",
    creaturePicture(row.creature),
    el("b", `−${row.lost}`),
  );
  tile.setAttribute("type", "button");
  tile.setAttribute(
    "aria-label",
    `${row.lost} ${row.lost === 1 ? def.name : def.plural} lost`,
  );
  return setInspect(
    tile,
    () => creatureTip(row.creature, undefined, enemy ? [] : undefined),
    `creature:${row.creature}`,
  );
}

function lossColumn(
  head: string,
  rows: readonly LossRow[],
  enemy: boolean,
  spent: Spent = NOTHING_SPENT,
): HTMLElement {
  const used = spentTiles(spent, "−");
  return el(
    `div.br-side.br-side-${enemy ? "enemy" : "own"}`,
    el("div.br-side-head", head),
    rows.length === 0
      ? el("div.br-none", used.length === 0 ? NO_LOSSES : "No creatures, only")
      : null,
    rows.length + used.length === 0
      ? null
      : el("div.br-losses", ...rows.map((r) => lossTile(r, enemy)), ...used),
  );
}

/** The town won or held, as it stands: its own panorama, 1:1; or null. */
function townScene(town: ResultTown): HTMLElement | null {
  const layout = panoramaLayout(town.faction);
  if (layout === undefined) return null;
  const view = townPanoramaView({
    layout,
    built: town.built,
    coastal: town.coastal,
    tip: () => "",
    onPick: () => {},
  });
  const size = panoramaSize(layout);
  const box = el("div.br-town", view);
  box.style.width = `${size.w}px`;
  box.style.height = `${size.h}px`;
  box.setAttribute("aria-hidden", "true");
  return box;
}

/** The painting behind everything, and the rain in the sombre one. */
function scenery(model: ResultModel): HTMLElement {
  const won = model.outcome === "won";
  const land = el("div.br-land");
  const town = won && model.town !== null ? townScene(model.town) : null;
  if (town !== null) land.append(town);
  else {
    paintBehind(land, (won ? RESULT_WON : RESULT_LOST).key);
    if (!won) land.append(el("div.br-rain"));
  }
  return land;
}

/** The standard with its white cloth dyed in the player's colour. */
function standard(colour: string | null): HTMLElement {
  const { key, w, h } = HERO_STANDARD;
  const image = img(key, "br-cloth");
  const canvas = el("canvas.br-cloth");
  if (colour === null || typeof canvas.getContext !== "function") return image;
  const dye = (): void => {
    const ctx = canvas.getContext("2d");
    if (ctx === null) return;
    ctx.drawImage(image, 0, 0);
    const { data } = recolourFlag(ctx.getImageData(0, 0, w, h), colour);
    ctx.putImageData(new ImageData(new Uint8ClampedArray(data), w, h), 0, 0);
  };
  canvas.width = w;
  canvas.height = h;
  if (image.complete && image.naturalWidth > 0) dye();
  else image.addEventListener("load", dye, { once: true });
  return canvas;
}

/** The hero on the standard, the name on a ribbon at its foot. */
function heroStandard(hero: ResultHero): HTMLElement {
  return el(
    "div.br-who",
    standard(hero.colour),
    heroPortraitFrame(hero.defId, hero.heroClass, "br-portrait"),
    el(
      "div.br-ribbon",
      el("div.br-name", hero.name),
      hero.level === null ? null : el("div.br-rank", `Level ${hero.level}`),
    ),
  );
}

/**
 * The hero's experience: the gain, the level it brought, the bar between
 * this level and the next.
 */
function xpView(xp: ResultXp): HTMLElement {
  const last = xp.bar.at(-1);
  const fill = el("span.br-bar-fill");
  fill.style.width = percent(last?.to ?? 0);
  const box = el(
    "div.br-xp",
    el(
      "div.br-xp-line",
      el("span", el("b.br-xp-gain", `+${xp.gained}`), " experience"),
      levelView(xp),
    ),
    last === undefined
      ? null
      : el(
          "div.br-bar-row",
          el("b.br-bar-from", String(last.level)),
          el("div.br-bar", fill),
          el("b", String(last.level + 1)),
        ),
  );
  if (xp.missing !== null && last !== undefined)
    setTip(box, `${xp.missing} more experience to level ${last.level + 1}.`);
  return box;
}

const isStat = (s: string): s is PrimaryStat =>
  (PRIMARY_STATS as readonly string[]).includes(s);

/** "Level 5!" and what it gave at once. */
function levelView(xp: ResultXp): HTMLElement | null {
  if (xp.level === null) return null;
  const stats = PRIMARY_STATS.map((s) => ({
    s,
    n: xp.stats.filter((x) => isStat(x) && x === s).length,
  })).filter((x) => x.n > 0);
  return el(
    "div.br-level",
    el("b.br-level-word", `Level ${xp.level}!`),
    el(
      "span.br-level-stats",
      ...stats.map(({ s, n }) => {
        const icon = iconElement("stat", s);
        icon.removeAttribute("title");
        const chip = el("span.br-stat", icon, `+${n}`);
        chip.setAttribute("aria-label", `+${n} ${STAT_NAMES[s]}`);
        return setTip(chip, `+${n} ${STAT_NAMES[s]}`);
      }),
    ),
  );
}

/** The enemy hero's face, 1:1, edged in their colour; null for a guard without a name. */
function foeFace(hero: ResultHero): HTMLElement | null {
  if (hero.defId === "" && hero.heroClass === "") return null;
  const face = img(
    heroPicture(hero.defId, "face", hero.heroClass).key,
    "br-foe-face",
  );
  if (hero.colour !== null) face.style.setProperty("--br-owner", hero.colour);
  return face;
}

/**
 * Both sides' losses: over the painting, or on the earth under it when an
 * enemy hero and the spoils already fill the picture.
 */
function lossesView({ losses, spent }: ResultModel): HTMLElement {
  return el(
    "div.br-sides",
    lossColumn("You lost", losses.own, false, spent),
    lossColumn("The enemy lost", losses.enemy, true),
  );
}

/** What happened, over the painting right of the standard. */
function story(model: ResultModel): HTMLElement {
  const { foe, town, items, gains, fate, xp } = model;
  const words = el("div.br-words");
  if (model.time !== null) words.append(el("p.br-note", model.time));
  if (foe !== null || items.length > 0)
    words.append(
      el(
        "div.br-foe",
        foe === null ? null : foeFace(foe.hero),
        el(
          "div.br-foe-side",
          el("p", foe === null ? "You lose:" : foe.line),
          items.length === 0 ? null : inspectTiles(items),
        ),
      ),
    );
  if (fate.length > 0)
    words.append(el("div.br-fate", ...fate.map((line) => el("p", line))));
  for (const g of gains)
    words.append(
      el(
        "div.br-gain",
        g.creature === null
          ? resourceIcon("gold")
          : creaturePicture(g.creature),
        el("span", g.text),
      ),
    );
  if (foe === null) words.append(lossesView(model));
  if (xp !== null) words.append(xpView(xp));
  return el(
    "div.br-story",
    town === null ? null : el("p.br-lead", town.line),
    words,
  );
}

/** The window's parts round the title. */
export function resultBody(model: ResultModel): HTMLElement {
  return el(
    "div.br-body",
    el(
      "div.br-scene",
      scenery(model),
      model.hero === null ? null : heroStandard(model.hero),
      story(model),
    ),
    model.foe === null ? null : lossesView(model),
  );
}

/** The window as a dialog: resolves with the next step taken, or null. */
export function resultOptions(
  model: ResultModel,
): DialogOptions<NextStep | null> {
  const { next } = model;
  const buttons: Array<DialogButton<NextStep | null>> =
    next === null
      ? [
          {
            label: model.xp?.level != null ? "Choose a skill" : "OK",
            value: null,
            primary: true,
          },
        ]
      : [
          { label: next.label, value: next, primary: true },
          { label: "Not now", value: null },
        ];
  return {
    title: model.title,
    className: "gm-battle-result",
    body: resultBody(model),
    buttons,
    cancel: null,
  };
}

/** The dialog's box without the page round it (unit tests). */
export function resultBox(
  model: ResultModel,
  close: (v: NextStep | null) => void = () => {},
): DialogBox {
  const built = dialogBox(resultOptions(model), close);
  built.box.classList.add(`br-${model.outcome}`);
  return built;
}

/**
 * Fills the bar level by level, the number counting with it. Once `skip` is
 * aborted (a click) everything is at its end.
 */
async function playXp(
  box: HTMLElement,
  xp: ResultXp,
  skip: AbortSignal,
): Promise<void> {
  const fill = box.querySelector<HTMLElement>(".br-bar-fill");
  const gain = box.querySelector<HTMLElement>(".br-xp-gain");
  const level = box.querySelector<HTMLElement>(".br-level");
  const from = box.querySelector<HTMLElement>(".br-bar-from");
  const to = from?.parentElement?.lastElementChild;
  const last = xp.bar.at(-1);
  if (fill === null || gain === null || last === undefined) return;
  if (typeof fill.animate !== "function") return;
  const label = (s: XpStretch): void => {
    if (from) from.textContent = String(s.level);
    if (to) to.textContent = String(s.level + 1);
  };
  // A hero that jumps many levels shows the first and the last ones.
  const shown: XpStretch[] =
    xp.bar.length > 3
      ? [...xp.bar.slice(0, 1), ...xp.bar.slice(-2)]
      : [...xp.bar];
  level?.classList.add("br-waiting");
  fill.style.width = percent(shown[0]?.from ?? 0);
  await Promise.race([wait(START_MS), aborted(skip)]);
  if (!skip.aborted)
    void countUp(gain, 0, xp.gained, shown.length * FILL_MS, (n) => `+${n}`);
  for (const s of shown) {
    if (skip.aborted) break;
    label(s);
    const run = fill.animate(
      [{ width: percent(s.from) }, { width: percent(s.to) }],
      { duration: FILL_MS, easing: "ease-out", fill: "forwards" },
    );
    await Promise.race([run.finished, aborted(skip)]);
    fill.style.width = percent(s.to);
    run.cancel();
  }
  label(last);
  fill.style.width = percent(last.to);
  // The count under way stops with its node.
  if (skip.aborted) gain.replaceWith(el("b.br-xp-gain", `+${xp.gained}`));
  if (level === null) return;
  level.classList.remove("br-waiting");
  level.classList.add("br-arrived");
}

/** Resolves when the player skips. */
function aborted(signal: AbortSignal): Promise<void> {
  return new Promise((done) => {
    if (signal.aborted) done();
    else signal.addEventListener("abort", () => done(), { once: true });
  });
}

/** Shows the window; resolves with the next step the player took, if any. */
export function showResult(model: ResultModel): Promise<NextStep | null> {
  return dialog<NextStep | null>({
    ...resultOptions(model),
    onOpen: (buttons) => {
      const box = buttons[0]?.closest<HTMLElement>(".gm-battle-result");
      if (box == null) return;
      box.classList.add(`br-${model.outcome}`, "bm-result");
      // The button that only closes: the browser checks press it.
      buttons.at(-1)?.classList.add("bm-ok");
      if (reducedMotion()) return;
      // A click anywhere puts everything in its place at once.
      const skip = new AbortController();
      box.classList.add("br-playing");
      box.addEventListener(
        "pointerdown",
        () => {
          skip.abort();
          box.classList.remove("br-playing");
        },
        { once: true },
      );
      if (model.xp !== null) void playXp(box, model.xp, skip.signal);
    },
  });
}
