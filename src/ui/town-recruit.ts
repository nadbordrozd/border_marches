/**
 * The recruiting yard (beads border_marches-bzc.61, bzc.275, bzc.322.4): a
 * painted scene (docs/art/classes/ui.md). On the town's own ground stand
 * its six dwellings, in front of each the creatures that wait there, with
 * their number and price; one not built is a shadow of a house, whose click
 * leads to the Build dialog. Under the yard the chosen creature's scroll
 * and the red plaque that recruits; at the foot the army they join; the
 * drum calls them all. It stays open while the player recruits.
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
import type { GameState } from "../core/game/index.ts";
import { armyLand, MUSTER, musterYard } from "../assets/painted-ui.ts";
import { getCreature } from "../data/creatures.ts";
import type { BuildingId, CreatureId } from "../data/types.ts";
import { unitPortrait } from "../assets/unit-art.ts";
import { bump, countUp, flyTo } from "./anim.ts";
import { townCrest } from "./crest.ts";
import { costView, el, img, kbd, modal, toast } from "./dom.ts";
import { heroFace } from "./hero-portrait.ts";
import { armyBand } from "./hero-screen.ts";
import { abilityText, creatureTip } from "./info-tips.ts";
import {
  company,
  fitWords,
  musterDesk,
  treasury,
  type MusterOffer,
} from "./muster.ts";
import { fitTitle } from "./painted-book.ts";
import { enterScene, painted } from "./painted-scene.ts";
import { hideTip, setTip, tipCard } from "./tooltip.ts";
import {
  dwellingStrip,
  daysToGrowth,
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

/** The army `creature` would join here: the visiting hero's or the garrison. */
function receiver(
  state: GameState,
  townId: string,
  creature: CreatureId | null,
): { readonly garrison: boolean; readonly slot: number | null } {
  const town = state.towns[townId];
  const hero = town === undefined ? undefined : heroInTownOf(state, town);
  const none = { garrison: hero === undefined, slot: null };
  if (town === undefined || creature === null) return none;
  // One more of them, were it free: who has one more afterwards?
  const slotOf = (
    before: GameState["towns"][string]["garrison"],
    after: GameState["towns"][string]["garrison"],
  ): number =>
    after.findIndex((s, i) => (s?.count ?? 0) > (before[i]?.count ?? 0));
  const r = recruit(rich(state), townId, creature, 1);
  if (!r.ok) return none;
  if (hero !== undefined) {
    const after = r.state.heroes.find((h) => h.id === hero.id);
    const slot = after === undefined ? -1 : slotOf(hero.army, after.army);
    if (slot >= 0) return { garrison: false, slot };
  }
  const after = r.state.towns[townId];
  const slot = after === undefined ? -1 : slotOf(town.garrison, after.garrison);
  return { garrison: true, slot: slot < 0 ? null : slot };
}

/** The same state with every treasury full: only the room for them counts. */
function rich(state: GameState): GameState {
  const plenty = 1e6;
  return {
    ...state,
    players: state.players.map((p) => ({
      ...p,
      resources: { gold: plenty, wood: plenty, ore: plenty, essence: plenty },
    })),
  };
}

/** The drills `creature` has learnt, by name and rule. */
function learnt(
  creature: CreatureId,
  drills: readonly string[],
): NonNullable<MusterOffer["learnt"]> {
  return drills
    .filter((d) => d.startsWith(`${creature}:`))
    .map((d) => abilityText(d.slice(creature.length + 1)));
}

/** "8 more in 3 days" (a Recruiting Poster's share counted in). */
export function arrivals(v: DwellingView, day: number): string {
  const days = daysToGrowth(day);
  const when = days === 1 ? "tomorrow" : `in ${days} days`;
  const poster =
    v.poster > 0 ? `, +${v.poster} from the Recruiting Poster` : "";
  return `${growthText(v.growth)}${poster}, next ${when}`;
}

/** What the town screen can do with the open dialog (the R key). */
export interface RecruitControls {
  recruitAll(): void;
}

/**
 * Opens the yard, at `focus`'s creature when given. Answers with a building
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
  const town = host.state().towns[townId];
  const faction = town?.faction ?? "humans";
  const live = el("div.mu-live");
  const body = el(
    "div.mu",
    painted(musterYard(faction), "mu-yard"),
    painted(armyLand(faction), "mu-land"),
    painted(MUSTER.stage, "mu-stage"),
    live,
  );
  const asked = new Map<CreatureId, number>();
  let chosen = focus;
  let done: HTMLButtonElement | null = null;
  const goBuild: { id: BuildingId | null } = { id: null };

  const stockOf = (creature: CreatureId): number =>
    host.state().towns[townId]?.dwellings[creature]?.available ?? 0;

  /** Redraws; the focus stays on the same thing, or goes to the plaque. */
  const redraw = (): void => {
    const at = document.activeElement;
    const mark =
      at instanceof HTMLElement && live.contains(at)
        ? (at.dataset["mark"] ?? "act")
        : null;
    draw();
    if (mark === null) return;
    const again = live.querySelector<HTMLButtonElement>(
      `[data-mark="${mark}"]:not(:disabled)`,
    );
    // Nothing left to do here: Enter leaves.
    (again ?? done)?.focus();
  };

  /**
   * After a purchase: the counts tick down to what is left, and the
   * creatures leap from the yard into the army that takes them.
   */
  const refresh = (before?: ReadonlyMap<CreatureId, number>): void => {
    const from = new Map<CreatureId, DOMRect>();
    for (const creature of before?.keys() ?? []) {
      const lot = live.querySelector(`[data-creature="${creature}"]`);
      if (lot !== null) from.set(creature, lot.getBoundingClientRect());
    }
    changed();
    redraw();
    let wait = 0;
    for (const [creature, was] of before ?? []) {
      const now = stockOf(creature);
      if (now === was) continue;
      const count = live.querySelector<HTMLElement>(
        `[data-creature="${creature}"] .gm-stock-count`,
      );
      if (count !== null) {
        bump(count);
        void countUp(count, was, now, 420);
      }
      const start = from.get(creature);
      const slot = live.querySelector(`.mu-army [data-holds="${creature}"]`);
      if (start === undefined || slot === null) continue;
      const node = img(unitPortrait(creature).key);
      void flyTo(
        node,
        { x: start.left + start.width / 2, y: start.top + start.height * 0.6 },
        slot,
        460,
        wait,
      ).then(() => bump(slot.querySelector(".hs-army-count")));
      wait += 90;
    }
  };

  const buy = (creature: CreatureId, n: number): void => {
    const was = stockOf(creature);
    if (!host.run(recruit(host.state(), townId, creature, n))) {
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
      plan.steps.map((s) => [s.creature, stockOf(s.creature)]),
    );
    if (!host.run(recruitAll(state, townId))) return;
    playSound(recruitCue(getCreature(top.creature).faction));
    toast(recruitAllSummary(plan), "gain");
    fxEvent("ui.recruit.count");
    asked.clear();
    refresh(before);
  };

  /** The drum and its plaque: one button. */
  const drum = (state: GameState): HTMLButtonElement => {
    const plan = recruitAllPlan(state, townId);
    const label = el(
      "span.mu-all-word",
      el("b", "Recruit all"),
      plan.steps.length > 0 ? costView(plan.cost) : null,
      kbd("R"),
    );
    const b = el("button.gm-recruit-all", label, el("i.mu-drum"));
    b.type = "button";
    b.dataset["mark"] = "all";
    b.setAttribute("aria-keyshortcuts", "R");
    b.disabled = plan.steps.length === 0;
    b.addEventListener("click", buyAll);
    const { blocked } = plan;
    setTip(b, () =>
      blocked !== null
        ? RECRUIT_ALL_BLOCKED[blocked]
        : tipCard("Recruit all", [
            "Buys from the highest tier down, as many as the dwellings have and the treasury allows.",
            `Now: ${recruitAllList(plan)}.`,
          ]),
    );
    return b;
  };

  const choose = (creature: CreatureId): void => {
    if (creature === chosen) return;
    chosen = creature;
    redraw();
  };

  /** One dwelling and those who wait before it. */
  const lot = (state: GameState, v: DwellingView): HTMLElement => {
    const c = getCreature(v.creature);
    const player = state.players.find((p) => p.id === town?.owner);
    const house = img(`panorama-${faction}-${v.building}`, "mu-house");
    const b = el("button.mu-lot", house);
    b.type = "button";
    b.dataset["mark"] = v.creature;
    if (!v.built) {
      b.classList.add("mu-unbuilt");
      b.dataset["building"] = v.building;
      b.append(
        img("panorama-plot-sign", "mu-sign"),
        el("span.mu-plate", el("b", c.plural), el("small", "Not built")),
      );
      b.setAttribute("aria-label", `Build ${v.name} for ${c.plural}`);
      setTip(b, () =>
        tipCard(v.name, [
          `Not built: no ${c.plural} here yet.`,
          "Click: see it in the Build window.",
        ]),
      );
      b.addEventListener("click", () => {
        goBuild.id = v.building;
        done?.click();
      });
      return b;
    }
    b.dataset["creature"] = v.creature;
    b.append(
      company(v.creature, v.available),
      el(
        "span.mu-plate",
        el("b", c.plural),
        costView(c.cost, player?.resources),
      ),
      el("span.mu-count.gm-stock-count", String(v.available)),
    );
    if (v.creature === chosen) b.classList.add("mu-chosen", "gm-recruit-focus");
    b.setAttribute("aria-pressed", String(v.creature === chosen));
    b.setAttribute("aria-label", `${c.plural}: ${v.available} waiting`);
    setTip(b, () => creatureTip(v.creature, undefined, player?.drills ?? []));
    b.addEventListener("click", () => choose(v.creature));
    return b;
  };

  /** What the scroll says of the chosen dwelling. */
  const offerOf = (state: GameState, v: DwellingView): MusterOffer | null => {
    const player = state.players.find((p) => p.id === town?.owner);
    if (player === undefined) return null;
    const have = player.resources;
    const first = recruitQuote(v.creature, v.available, have);
    const full = first.max > 0 ? noRoom(state, townId, v.creature) : null;
    return {
      creature: v.creature,
      waiting: v.available,
      note: arrivals(v, state.day),
      each: first.each,
      have,
      max: full === null ? first.max : 0,
      reason: full ?? first.reason,
      learnt: learnt(v.creature, player.drills ?? []),
    };
  };

  const strip = (state: GameState): DwellingView[] => {
    const now = state.towns[townId];
    return now === undefined
      ? []
      : dwellingStrip(
          now,
          now.owner === null ? 0 : playerGrowthPercent(state, now.owner),
        );
  };

  const draw = (): void => {
    const state = host.state();
    const now = state.towns[townId];
    if (now === undefined) return;
    const views = strip(state);
    const built = views.filter((d) => d.built);
    if (!built.some((d) => d.creature === chosen)) {
      // The best that can be had now, else the first that stands.
      const best = [...built]
        .reverse()
        .find((d) => (offerOf(state, d)?.max ?? 0) > 0);
      chosen = (best ?? built[0])?.creature ?? null;
    }
    const view = built.find((d) => d.creature === chosen);
    const offer = view === undefined ? null : offerOf(state, view);
    const desk =
      offer === null
        ? null
        : musterDesk(
            offer,
            MUSTER.sheet,
            asked.get(offer.creature),
            (n) => asked.set(offer.creature, n),
            (n) => buy(offer.creature, n),
            { verb: "Recruit" },
          );
    if (desk !== null) desk.act.dataset["mark"] = "act";

    // Who takes them: the visiting hero, or the garrison when it is full.
    const to = receiver(state, townId, chosen);
    const hero = heroInTownOf(state, now);
    const taker = to.garrison ? null : (hero ?? null);
    const band = armyBand(taker === null ? now.garrison : taker.army, {
      land: false,
    });
    const slots = taker === null ? now.garrison : taker.army;
    slots.forEach((s, i) => {
      const cell = band.children[i] as HTMLElement | undefined;
      if (cell === undefined) return;
      if (s !== null) cell.dataset["holds"] = s.creature;
      if (i === to.slot && (offer?.max ?? 0) > 0)
        cell.classList.add("hs-army-target");
    });
    const who = el(
      "div.mu-who",
      taker === null
        ? townCrest(now)
        : heroFace({ defId: taker.defId, heroClass: taker.heroClass }, 96),
      taker === null ? el("b", "Garrison") : null,
    );
    who.tabIndex = 0;
    const where =
      taker === null
        ? hero === undefined
          ? "They join the garrison."
          : `${hero.name}'s army is full: they join the garrison.`
        : `They join ${taker.name}'s army, or the garrison when it is full.`;
    who.setAttribute("aria-label", where);
    setTip(who, where);

    const player = state.players.find((p) => p.id === now.owner);
    live.replaceChildren(
      el("div.mu-lots", ...views.map((v) => lot(state, v))),
      ...(player === undefined ? [] : [treasury(player.resources)]),
      ...(desk !== null
        ? [desk.sheet, desk.act]
        : [
            el(
              "p.mu-empty",
              "No dwelling stands here yet. Click a shadow to build it.",
            ),
          ]),
      who,
      el("div.hs-sheet.mu-army", band),
      drum(state),
    );
    fit();
  };
  /** The longest names and sums, a size smaller where they need it. */
  const fit = (): void => {
    const word = live.querySelector<HTMLElement>(".mu-all-word");
    if (word !== null) fitWords(word, 15);
    for (const name of live.querySelectorAll<HTMLElement>(".mu-plate b"))
      fitWords(name, 14);
  };
  draw();

  // Left and right go from creature to creature, except on the slider.
  body.addEventListener("keydown", (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step === undefined || e.target instanceof HTMLInputElement) return;
    const built = strip(host.state()).filter((d) => d.built);
    const at = built.findIndex((d) => d.creature === chosen);
    const to = built[(at + step + built.length) % built.length];
    if (to === undefined) return;
    e.preventDefault();
    choose(to.creature);
  });

  let leave: () => void = () => undefined;
  await modal<null>({
    title: `Recruits of ${town?.name ?? "the town"}`,
    className: "gm-recruit-dialog",
    body,
    buttons: [{ label: "Done", value: null }],
    cancel: null,
    onOpen: ([close]) => {
      done = close ?? null;
      leave = enterScene(body, close, MUSTER.stage, faction);
      fitTitle(body.closest(".ps-stage"));
      fit();
      (
        live.querySelector<HTMLElement>(".gm-recruit-act:not(:disabled)") ??
        live.querySelector<HTMLElement>(".mu-lot.mu-chosen")
      )?.focus({ preventScroll: true });
      onOpen({ recruitAll: buyAll });
    },
  });
  leave();
  hideTip();
  return goBuild.id;
}
