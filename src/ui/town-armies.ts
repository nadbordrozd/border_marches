/**
 * The armies on the town bar (beads border_marches-bzc.61 and bzc.275): the
 * garrison and, when a hero stands in the gate, the hero's army under it,
 * slot for slot. A click picks a stack up and a click elsewhere puts it
 * down (move, merge or swap; shift: half); a stack can also be dragged. The
 * strip above the bar says how many of the picked stack go (bead bzc.288).
 * With no hero there is one row and one short line, so the panorama keeps
 * the room.
 */
import { buildingArt, townArt } from "../assets/town-art.ts";
import { siegeWorksText } from "../core/battle/siege.ts";
import {
  fortLevel,
  takeGarrison,
  takeGarrisonPlan,
  transferStack,
} from "../core/game/index.ts";
import type {
  ArmySlots,
  CommandResult,
  GameState,
  HeroState,
  SlotRef,
  TownState,
} from "../core/game/index.ts";
import { buildingDef } from "../data/factions.ts";
import { getHeroClass } from "../data/hero.ts";
import { ArmyPick, wireArmyDrag, type ArmyDrag } from "./army.ts";
import { creatureFigure } from "./creature-backdrop.ts";
import { button, el, img, toast } from "./dom.ts";
import { creatureCount } from "./format.ts";
import { heroFace, heroStory, specialLine } from "./hero-portrait.ts";
import { armyBand, armySlotViews } from "./hero-screen.ts";
import type { ArmySlotView } from "./hero-screen.ts";
import { pixelGlyph } from "./side-panel.ts";
import { setTip, tipCard } from "./tooltip.ts";

/**
 * The visiting hero at the head of the hero's row: portrait and name. A
 * click (or Enter) opens the hero sheet over the town (bead bzc.94).
 */
export function visitingHeroLead(
  hero: HeroState,
  onOpen: (heroId: string) => void,
): HTMLButtonElement {
  const story = heroStory(hero.defId);
  const lead = el(
    "button.gm-town-army-lead.gm-town-army-hero",
    heroFace(hero, 48, "gm-town-army-portrait"),
    el("span.gm-town-army-caption", hero.name),
  );
  lead.type = "button";
  lead.dataset["hero"] = hero.id;
  lead.setAttribute("aria-label", `${hero.name}: open the hero sheet`);
  setTip(lead, () =>
    tipCard(
      hero.name,
      [
        story === null ? null : specialLine(story),
        "Visiting the town: move stacks between the hero and the garrison.",
        "Click the portrait for the hero sheet.",
      ],
      {
        icon: heroFace(hero, 48),
        subtitle: `${getHeroClass(hero.heroClass).name}, level ${hero.level}`,
      },
    ),
  );
  lead.addEventListener("click", () => onOpen(hero.id));
  return lead;
}

/** An arrow down, from the garrison to the hero under it. */
const DOWN = [
  "...##...",
  "...##...",
  "...##...",
  "########",
  ".######.",
  "..####..",
  "...##...",
  "........",
];

/**
 * What "Take all" leaves in the garrison and why, in few words; null when
 * everything goes along.
 */
export function takeAllLeft(state: GameState, townId: string): string | null {
  const { full, barred } = takeGarrisonPlan(state, townId);
  const garrison = state.towns[townId]?.garrison ?? [];
  const stay = (slots: readonly number[]): string => {
    const only = slots.length === 1 ? garrison[slots[0] ?? 0] : null;
    if (only == null) return `${slots.length} stacks stay`;
    const verb = only.count === 1 ? "stays" : "stay";
    return `${creatureCount(only.creature, only.count)} ${verb}`;
  };
  const lines = [
    full.length > 0 ? `No free slot: ${stay(full)}.` : null,
    barred.length > 0 ? `A vow bars them: ${stay(barred)}.` : null,
  ].filter((s) => s !== null);
  return lines.length > 0 ? lines.join(" ") : null;
}

/** The town's fort (its hall without one) at the head of the garrison. */
function garrisonLead(
  town: TownState,
  hero: HeroState | undefined,
  takeAll: () => void,
): HTMLElement {
  const level = fortLevel(town);
  const hall = town.buildings.filter(
    (b) => buildingDef(town.faction, b)?.hallIncome !== undefined,
  );
  const art =
    (level > 0 ? buildingArt(town.faction, `fort-${level}`) : null) ??
    buildingArt(town.faction, hall.at(-1) ?? "village-hall");
  // A town with no building art (neutral): its map sprite, shrunk.
  let take: HTMLElement | null = null;
  if (hero !== undefined && town.garrison.some((s) => s !== null)) {
    take = button("", takeAll, "gm-btn gm-town-take");
    take.append(pixelGlyph(DOWN, 1.5), "Take all");
    setTip(take, `The garrison joins ${hero.name}, as far as it fits.`);
  }
  const lead = el(
    "div.gm-town-army-lead.gm-town-army-garrison",
    art !== null
      ? img(art.key, "gm-town-army-art")
      : img(townArt(town.faction, level).key, "gm-town-army-art-town"),
    el("span.gm-town-army-caption", "Garrison", take),
  );
  const fort =
    level === 0
      ? null
      : (buildingDef(town.faction, `fort-${level}`)?.name ?? `Fort ${level}`);
  setTip(lead, () =>
    tipCard(
      `${town.name} garrison`,
      [
        "Defends the town when it is attacked.",
        siegeWorksText(level),
        hero === undefined
          ? "Recruits join the garrison while no hero is visiting."
          : `Recruits join ${hero.name}'s army (the garrison when it is full).`,
      ],
      { subtitle: fort ?? "No fort" },
    ),
  );
  return lead;
}

/** What the armies need from the town screen they stand on. */
export interface TownArmyHost {
  readonly townId: string;
  /** Holds both rows: a drag's highlight is cleared under it. */
  readonly root: HTMLElement;
  state(): GameState;
  /** Runs a command and redraws the town. */
  run(result: CommandResult): boolean;
  redraw(): void;
  openHero(heroId: string): void;
}

export interface TownArmyRows {
  /** The rows for the town as it is now. */
  view(town: TownState, hero: HeroState | undefined): HTMLElement;
}

/** The army rows of one open town: they remember the stack picked up. */
export function townArmyRows(host: TownArmyHost): TownArmyRows {
  const pick = new ArmyPick();
  const dragging: ArmyDrag = { from: null };
  /** The armies on screen, by row. */
  let rows: { garrison: ArmySlots; hero: ArmySlots | undefined } = {
    garrison: [],
    hero: undefined,
  };
  let heroId: string | undefined;

  const move = (from: SlotRef, to: SlotRef, half: boolean): void =>
    pick.put(
      rows,
      from,
      to,
      half,
      (plan) =>
        host.run(
          transferStack(host.state(), {
            ...(heroId !== undefined ? { heroId } : {}),
            townId: host.townId,
            ...plan,
          }),
        ),
      () => host.redraw(),
    );

  /** Everybody who fits joins the hero; a line says who does not. */
  const takeAll = (): void => {
    pick.drop();
    const state = host.state();
    const left = takeAllLeft(state, host.townId);
    if (takeGarrisonPlan(state, host.townId).takes.length > 0)
      host.run(takeGarrison(state, host.townId));
    else host.redraw();
    if (left !== null) toast(left);
  };

  const band = (army: "garrison" | "hero", slots: ArmySlots): HTMLElement => {
    const from = pick.ref;
    const elsewhere: ArmySlotView | null =
      from === null || from.army === army
        ? null
        : (armySlotViews(rows[from.army as "garrison" | "hero"] ?? [])[
            from.slot
          ] ?? null);
    const node = armyBand(slots, {
      portraits: true,
      selected: pick.slotOf(army),
      pickedElsewhere: elsewhere,
      part: (count) => pick.partOf(count),
      onSlot: (slot, e) => {
        const held = pick.ref;
        if (held === null) {
          if (slots[slot] != null) pick.take({ army, slot });
          host.redraw();
        } else if (held.army === army && held.slot === slot) {
          pick.drop();
          host.redraw();
        } else move(held, { army, slot }, e.shiftKey);
      },
    });
    // In a large window the whole creature stands there (town.css).
    slots.forEach((stack, i) => {
      if (stack !== null)
        node.children[i]
          ?.querySelector(".hs-army-portrait")
          ?.after(creatureFigure(stack.creature));
    });
    wireArmyDrag(node, army, slots, dragging, host.root, move);
    return node;
  };

  const row = (
    army: "garrison" | "hero",
    lead: HTMLElement,
    slots: ArmySlots,
  ): HTMLElement => {
    const node = el("div.gm-town-army-row", lead, band(army, slots));
    node.dataset["army"] = army;
    return node;
  };

  return {
    view(town, hero) {
      rows = { garrison: town.garrison, hero: hero?.army };
      heroId = hero?.id;
      const box = el(
        "div.gm-town-armies",
        pick.strip(rows),
        row("garrison", garrisonLead(town, hero, takeAll), town.garrison),
      );
      if (hero === undefined) {
        box.append(
          el(
            "div.gm-town-army-none",
            "No hero in town. Move one into the gate to trade troops.",
          ),
        );
        return box;
      }
      const lead = visitingHeroLead(hero, (id) => {
        // A stack picked up is put back: the sheet may move the army.
        pick.drop();
        host.openHero(id);
      });
      box.append(row("hero", lead, hero.army));
      return box;
    },
  };
}
