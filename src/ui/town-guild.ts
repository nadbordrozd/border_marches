/**
 * The Magic Guild (bead bzc.81): each guild spell and where it stands for
 * the hero in the town (learnt, needs a hero level or a school rank, not
 * built), whose spell it is (the faction's own first, MAGIC_V3.md) and how a
 * school rank is had. The detail pane of a guild building lists its own
 * level; the Magic Guild button opens the guild's own book on a lectern of
 * the town's faction (a painted screen, bead bzc.322.3): a chapter a level,
 * and the visiting hero beside what they can learn. The models are
 * guild-learning.ts's.
 */
import { heroPicture } from "../assets/unit-art.ts";
import type { GameEvent, GameState, HeroState } from "../core/game/index.ts";
import { iconElement } from "./icons.ts";
import { heroMagic } from "../core/magic/index.ts";
import { el, img } from "./dom.ts";
import { dialog } from "./dialog.ts";
import { learntDialog } from "./dialog-kinds.ts";
import { guildStateShort, learntModel } from "./guild-learning.ts";
import type {
  GuildLevelView,
  GuildSpellView,
  GuildView,
} from "./guild-learning.ts";
import {
  BOOK_STAGE,
  fitTitle,
  miniature,
  paintedBook,
  readOut,
} from "./painted-book.ts";
import { enterScene } from "./painted-scene.ts";
import { spellLines, spellMeta, spellTip, spellView } from "./spell-card.ts";
import { NO_RANKS, wheelBookmark } from "./spellbook-spread.ts";
import { rulesText } from "./keywords.ts";
import { setInspect, setPinTip } from "./tooltip.ts";

/** One guild spell: icon, name and its state for the hero `reader`. */
export function guildSpellRow(
  s: GuildSpellView,
  reader: HeroState | null = null,
): HTMLElement {
  const icon = iconElement("spell", s.id);
  icon.removeAttribute("title");
  const row = el(
    "div.gm-guild-spell",
    icon,
    el(
      "span.gm-guild-spell-text",
      el(
        "span.gm-guild-spell-name",
        s.name,
        s.owner === null ? null : el("span.gm-guild-owner", s.owner),
      ),
      rulesText(s.text, {
        className: `gm-guild-state gm-guild-${s.tone}`,
        hover: true,
      }),
    ),
  );
  row.dataset["spell"] = s.id;
  row.dataset["state"] = s.state.kind;
  if (s.owner !== null) row.classList.add("gm-guild-own");
  if (s.state.kind === "not-built") row.classList.add("gm-guild-unbuilt");
  // Offered spells open the spellbook's card on click too (bead bzc.108).
  setInspect(icon, () => spellTip(s.id, { hero: reader }), `spell:${s.id}`);
  return row;
}

/** The spells of one guild level, for the building's detail pane. */
export function guildLevelPane(view: GuildView, level: number): HTMLElement {
  const lv = view.levels.find((l) => l.level === level);
  const box = el("div.gm-guild-pane");
  if (lv === undefined) return box;
  box.append(
    el(
      "div.gm-guild-pane-head",
      view.hero === null ? "Teaches" : `Teaches · for ${view.hero.name}`,
    ),
    el(
      "div.gm-guild-list",
      ...lv.spells.map((s) => guildSpellRow(s, view.reader)),
    ),
  );
  return box;
}

const ROMAN = ["", "I", "II", "III", "IV", "V"];

/**
 * The guild's book: levels 1 to 3 on the left page, the rest on the right
 * over the hero in the town and what the guild does for them.
 */
export function guildBook(view: GuildView, faction: string): HTMLElement {
  const { root, pages, slip } = paintedBook("full", faction);
  let shown: HTMLElement | null = null;
  const show = (cell: HTMLElement, s: GuildSpellView): void => {
    if (shown === cell) return;
    shown?.classList.remove("sb-shown");
    cell.classList.add("sb-shown");
    shown = cell;
    const v = spellView(s.id, view.reader);
    if (v === null) return;
    readOut(slip, {
      name: s.name,
      meta: spellMeta(v),
      side: [
        el(
          `div.sb-read-why${s.tone === "bad" ? "" : `.gm-guild-${s.tone}`}`,
          s.text,
        ),
      ],
      text: spellLines(v, { text: "sb-read-line", more: "sb-read-more" }, true),
      spell: s.id,
    });
  };
  const cells: Array<[HTMLElement, GuildSpellView]> = [];
  const chapter = (lv: GuildLevelView): HTMLElement => {
    const row = el("div.sb-chapter-row");
    row.style.setProperty("--cols", String(Math.max(3, lv.spells.length)));
    for (const s of lv.spells) {
      const b = el("button.sb-cell");
      b.type = "button";
      b.dataset["spell"] = s.id;
      b.dataset["state"] = s.state.kind;
      if (s.tone === "bad" || !lv.built) b.classList.add("sb-off");
      b.setAttribute("aria-label", `${s.name}. ${s.text}`);
      b.append(
        miniature(s.id, {
          school: s.school,
          gilded: s.state.kind === "learnt",
        }),
        el("span.sb-name", s.name),
        el(`span.sb-meta.gm-guild-${s.tone}`, guildStateShort(s.state)),
      );
      b.addEventListener("pointerenter", () => show(b, s));
      b.addEventListener("focus", () => show(b, s));
      b.addEventListener("click", () => show(b, s));
      setPinTip(b, () => spellTip(s.id, { hero: view.reader }));
      cells.push([b, s]);
      row.append(b);
    }
    return el(
      `div.sb-chapter${lv.built ? "" : ".sb-chapter-unbuilt"}`,
      el(
        "div.sb-chapter-head",
        el("b", `Level ${ROMAN[lv.level] ?? lv.level}`),
        lv.built ? null : el("i", "not built"),
      ),
      row,
    );
  };
  const [left, right] = [view.levels.slice(0, 3), view.levels.slice(3)];
  pages[0].append(el("div.sb-chapters", ...left.map(chapter)));
  const hero = view.reader;
  pages[1].append(
    el("div.sb-chapters", ...right.map(chapter)),
    el(
      "div.sb-visitor",
      hero === null
        ? null
        : img(
            heroPicture(hero.defId, "face", hero.heroClass).key,
            "sb-visitor-face",
          ),
      el(
        "div",
        el("p.sb-visitor-now", view.summary),
        view.howTo === null
          ? null
          : rulesText(view.howTo, { className: "sb-visitor-how", hover: true }),
      ),
    ),
  );
  const wheel = wheelBookmark(
    hero === null ? NO_RANKS : heroMagic(hero).schoolRanks,
  );
  if (wheel !== null) root.append(wheel);
  // First what is new to the hero, else the first page.
  const first = cells.find(([, s]) => s.state.kind === "learns") ?? cells[0];
  if (first) show(...first);
  return root;
}

/**
 * Shows a learn dialog for each `spells-learnt` event of a hero of
 * `player` (bead bzc.81): never for the AI's or another player's heroes.
 */
export async function showLearnt(
  state: GameState,
  events: readonly GameEvent[],
  player: number,
): Promise<void> {
  for (const e of events) {
    if (e.type !== "spells-learnt") continue;
    const hero = state.heroes.find((h) => h.id === e.heroId);
    if (hero === undefined || hero.owner !== player) continue;
    const model = learntModel(state, e.heroId, e.townId, e.spells);
    if (model === null) continue;
    await learntDialog(
      model,
      heroPicture(hero.defId, "face", hero.heroClass).key,
    );
  }
}

/** Opens the Magic Guild's book, in a room of the town's faction. */
export async function guildDialog(
  town: { readonly name: string; readonly faction: string },
  view: GuildView,
): Promise<void> {
  const body = guildBook(view, town.faction);
  let leave: () => void = () => undefined;
  await dialog<undefined>({
    title: `Magic Guild of ${town.name}`,
    className: "gm-guild-dialog",
    body,
    buttons: [{ label: "Close", value: undefined, primary: true }],
    cancel: undefined,
    onOpen: (buttons) => {
      leave = enterScene(body, buttons[0], BOOK_STAGE.full, town.faction);
      fitTitle(body.closest(".ps-stage"));
    },
  });
  leave();
}
