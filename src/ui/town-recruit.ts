/**
 * The Recruit dialog (beads border_marches-bzc.61 and bzc.275): over the
 * dimmed town, one card per dwelling that stands (the creature, how many
 * wait, how many come each week, the price, a slider with - and + and Max,
 * and its Recruit button) and "Recruit all" with its total. A dwelling not
 * built yet is one line that leads to the Build dialog. The dialog stays
 * open while the player recruits; the town behind follows.
 */
import { recruitCue } from "../audio/cues.ts";
import { fxEvent } from "../audio/fx.ts";
import { playSound } from "../audio/sound.ts";
import {
  growthText,
  playerGrowthPercent,
  heroInTownOf,
  recruit,
  recruitAll,
  recruitAllPlan,
} from "../core/game/index.ts";
import type { GameState, TownState } from "../core/game/index.ts";
import { getCreature } from "../data/creatures.ts";
import type { BuildingId, CreatureId } from "../data/types.ts";
import { bump, countUp } from "./anim.ts";
import { standInHome } from "./creature-backdrop.ts";
import { button, costView, el, img, keyButton, modal, toast } from "./dom.ts";
import { creatureTip } from "./info-tips.ts";
import { hideTip, setTip, tipCard } from "./tooltip.ts";
import {
  dwellingStrip,
  growthNote,
  RECRUIT_ALL_BLOCKED,
  recruitAllList,
  recruitAllSummary,
  recruitQuote,
  type DwellingView,
} from "./town-dwellings.ts";
import type { TownHost } from "./town.ts";

/** Why nobody of `creature` fits the armies here, or null when they do. */
export function noRoom(
  state: GameState,
  townId: string,
  creature: CreatureId,
): string | null {
  const r = recruit(state, townId, creature, 1);
  if (r.ok) return null;
  return r.error === "army-full" || r.error === "vow"
    ? "No free slot in the armies here."
    : null;
}

/** Where new creatures go, in one sentence. */
function destination(state: GameState, town: TownState): string {
  const hero = heroInTownOf(state, town);
  return hero === undefined
    ? "They join the garrison."
    : `They join ${hero.name}'s army, or the garrison when it is full.`;
}

/** One dwelling's card. `count` is how many the player last asked for. */
function cardView(
  state: GameState,
  town: TownState,
  v: DwellingView,
  count: number | undefined,
  ask: (n: number) => void,
  buy: (n: number) => void,
): HTMLElement {
  const player = state.players.find((p) => p.id === town.owner);
  const c = getCreature(v.creature);
  const card = el("div.gm-recruit-card");
  card.dataset["creature"] = v.creature;
  if (player === undefined) return card;
  const have = player.resources;
  const first = recruitQuote(v.creature, v.available, have);
  const full = first.max > 0 ? noRoom(state, town.id, v.creature) : null;
  const max = full === null ? first.max : 0;
  const reason = full ?? first.reason;
  let n = Math.max(0, Math.min(count ?? max, max));

  const pic = el(
    "div.gm-recruit-pic",
    img(`portrait-${c.sprite}`, "gm-recruit-portrait"),
  );
  standInHome(pic, v.creature);
  setTip(pic, () => creatureTip(v.creature, undefined, player.drills ?? []));
  const waiting = el("b.gm-stock-count", String(v.available));
  const each = costView(c.cost, have);
  card.append(
    pic,
    el(
      "div.gm-recruit-facts",
      el("h3.gm-recruit-name", c.plural),
      el("div", waiting, v.available === 1 ? " waits" : " waiting"),
      el(
        "div.gm-dim",
        growthText(v.growth) +
          (v.poster > 0 ? `, +${v.poster} from the Recruiting Poster` : ""),
      ),
      el("div.gm-recruit-each", each, " each"),
    ),
  );
  if (max === 0) {
    card.classList.add("gm-recruit-idle");
    card.append(el("div.gm-recruit-why", reason ?? ""));
    return card;
  }

  const slider = el("input.gm-slider");
  slider.type = "range";
  slider.min = "0";
  slider.max = String(max);
  slider.setAttribute("aria-label", `${c.plural} to recruit`);
  const step = (label: string, aria: string, to: () => number) => {
    const b = button(label, () => set(to()), "gm-btn gm-recruit-step");
    b.setAttribute("aria-label", aria);
    return b;
  };
  const minus = step("−", `One ${c.name} fewer`, () => n - 1);
  const plus = step("+", `One ${c.name} more`, () => n + 1);
  const most = step("Max", `As many ${c.plural} as possible`, () => max);
  const act = el("button.gm-btn.gm-recruit-act");
  act.type = "button";
  act.addEventListener("click", () => buy(n));
  const show = (): void => {
    const q = recruitQuote(v.creature, v.available, have, n);
    slider.value = String(n);
    minus.disabled = n <= 0;
    plus.disabled = n >= max;
    most.disabled = n >= max;
    act.disabled = n < 1;
    act.replaceChildren(
      el("span", n < 1 ? "Recruit" : `Recruit ${n}`),
      ...(n < 1 ? [] : [costView(q.total)]),
    );
  };
  const set = (to: number): void => {
    n = Math.max(0, Math.min(max, to));
    ask(n);
    show();
  };
  slider.addEventListener("input", () => set(Number(slider.value)));
  show();
  card.append(el("div.gm-recruit-pick", minus, slider, plus, most), act);
  return card;
}

/** What the town screen can do with the open dialog (the R key). */
export interface RecruitControls {
  recruitAll(): void;
}

/**
 * Opens the dialog, at `focus`'s card when given. Answers with a building
 * the player wants to see in the Build dialog, or null. `changed` redraws
 * the town behind after each purchase.
 */
export async function openRecruitDialog(
  host: TownHost,
  townId: string,
  focus: CreatureId | null,
  changed: () => void,
  onOpen: (controls: RecruitControls) => void = () => {},
): Promise<BuildingId | null> {
  const body = el("div.gm-recruit");
  const asked = new Map<CreatureId, number>();
  let done: HTMLButtonElement | null = null;
  const goBuild: { id: BuildingId | null } = { id: null };

  /** Redraws the cards; the counts that fell tick down to what is left. */
  const refresh = (before?: ReadonlyMap<CreatureId, number>): void => {
    changed();
    draw();
    for (const [creature, was] of before ?? []) {
      const now =
        host.state().towns[townId]?.dwellings[creature]?.available ?? 0;
      const count = body.querySelector<HTMLElement>(
        `[data-creature="${creature}"] .gm-stock-count`,
      );
      if (count === null || now === was) continue;
      bump(count);
      void countUp(count, was, now, 420);
    }
  };

  const buy = (creature: CreatureId, n: number): void => {
    const state = host.state();
    const was = state.towns[townId]?.dwellings[creature]?.available ?? 0;
    if (!host.run(recruit(state, townId, creature, n))) {
      refresh();
      return;
    }
    const c = getCreature(creature);
    playSound(recruitCue(c.faction));
    toast(`Recruited ${n} ${n === 1 ? c.name : c.plural}.`, "gain");
    fxEvent("ui.recruit.count");
    asked.clear();
    refresh(new Map([[creature, was]]));
  };

  /**
   * "Recruit all" (bead bzc.104): from the highest tier down, as many as
   * the stock and the treasury allow, then a toast of what was bought.
   */
  const buyAll = (): void => {
    const state = host.state();
    const plan = recruitAllPlan(state, townId);
    const top = plan.steps[0];
    if (top === undefined) return;
    const before = new Map(
      plan.steps.map((s) => [
        s.creature,
        state.towns[townId]?.dwellings[s.creature]?.available ?? 0,
      ]),
    );
    if (!host.run(recruitAll(state, townId))) return;
    playSound(recruitCue(getCreature(top.creature).faction));
    toast(recruitAllSummary(plan), "gain");
    fxEvent("ui.recruit.count");
    asked.clear();
    refresh(before);
  };

  const allButton = (state: GameState): HTMLButtonElement => {
    const plan = recruitAllPlan(state, townId);
    const b = keyButton("Recruit all", "R", buyAll, "gm-btn gm-recruit-all");
    b.disabled = plan.steps.length === 0;
    if (plan.blocked !== null) b.title = RECRUIT_ALL_BLOCKED[plan.blocked];
    else {
      b.classList.add("gm-primary");
      b.append(costView(plan.cost));
      setTip(b, () =>
        tipCard("Recruit all", [
          "Buys from the highest tier down, as many as the dwellings have and the treasury allows.",
          `Now: ${recruitAllList(plan)}.`,
        ]),
      );
    }
    return b;
  };

  const draw = (): void => {
    const state = host.state();
    const town = state.towns[townId];
    if (town === undefined) return;
    const strip = dwellingStrip(
      town,
      town.owner === null ? 0 : playerGrowthPercent(state, town.owner),
    );
    const built = strip.filter((d) => d.built);
    const cards = el(
      "div.gm-recruit-cards",
      ...built.map((d) =>
        cardView(
          state,
          town,
          d,
          asked.get(d.creature),
          (n) => asked.set(d.creature, n),
          (n) => buy(d.creature, n),
        ),
      ),
    );
    cards.dataset["cards"] = String(built.length);
    const missing = el("div.gm-recruit-missing");
    for (const d of strip.filter((x) => !x.built)) {
      const b = button(
        "",
        () => {
          goBuild.id = d.building;
          done?.click();
        },
        "gm-build-link",
      );
      b.append(
        img(
          `portrait-${getCreature(d.creature).sprite}`,
          "gm-recruit-missing-pic",
        ),
        el("span", `Build ${d.name} for ${getCreature(d.creature).plural}`),
      );
      b.dataset["building"] = d.building;
      missing.append(b);
    }
    const foot = el(
      "div.gm-recruit-foot",
      el(
        "div.gm-recruit-note",
        el("div", destination(state, town)),
        el("div.gm-dim", growthNote(state.day)),
      ),
      allButton(state),
    );
    if (done !== null) foot.append(done);
    body.replaceChildren(
      built.length > 0
        ? cards
        : el("div.gm-dim", "No dwelling stands here yet."),
      ...(missing.children.length > 0 ? [missing] : []),
      foot,
    );
  };
  draw();

  const town = host.state().towns[townId];
  await modal<null>({
    title: `Recruit in ${town?.name ?? "town"}`,
    className: "gm-recruit-dialog",
    body,
    buttons: [{ label: "Done", value: null }],
    cancel: null,
    onOpen: ([close]) => {
      done = close ?? null;
      if (done !== null) body.querySelector(".gm-recruit-foot")?.append(done);
      const card =
        focus === null
          ? null
          : body.querySelector<HTMLElement>(`[data-creature="${focus}"]`);
      if (card !== null) {
        card.classList.add("gm-recruit-focus");
        card.querySelector<HTMLElement>(".gm-recruit-act")?.focus();
      }
      onOpen({ recruitAll: buyAll });
    },
  });
  hideTip();
  return goBuild.id;
}
