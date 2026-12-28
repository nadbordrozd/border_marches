/**
 * A row of 7 army slots (portrait + count), used by the hero panel; and
 * the move rules of the screens that draw the hero sheet's army band: the
 * town's garrison and visiting-hero rows (bead bzc.61) and the meeting of
 * two heroes (bead bzc.64), with its whole-army swap and stack drag; and
 * the stack picked up on any of them, with the strip that says how many of
 * it move (bead bzc.288).
 */
import type { SlotRef } from "../core/game/index.ts";
import type { ArmySlots } from "../core/game/types.ts";
import { getCreature } from "../data/creatures.ts";
import { creatureCount } from "./format.ts";
import { button, el, img, toast } from "./dom.ts";
import { creatureTip } from "./info-tips.ts";
import { setTip } from "./tooltip.ts";
import "./army.css";

export interface ArmyRowOptions {
  /** Slot index highlighted as selected. */
  selected?: number | null;
  onClick?: (slot: number, e: MouseEvent) => void;
  small?: boolean;
}

export function armyRow(
  army: ArmySlots,
  options: ArmyRowOptions = {},
): HTMLElement {
  const row = el("div.gm-army");
  if (options.small === true) row.classList.add("gm-army-small");
  army.forEach((stack, i) => {
    const slot = el("div.gm-slot");
    if (stack !== null) {
      const def = getCreature(stack.creature);
      slot.append(img(`portrait-${def.sprite}`, "gm-slot-portrait"));
      slot.append(el("span.gm-slot-count", String(stack.count)));
      slot.setAttribute(
        "aria-label",
        creatureCount(stack.creature, stack.count),
      );
      setTip(slot, () => creatureTip(stack.creature, stack.count));
    } else {
      slot.classList.add("gm-empty");
    }
    if (options.selected === i) slot.classList.add("gm-selected");
    const onClick = options.onClick;
    if (onClick !== undefined) {
      slot.classList.add("gm-clickable");
      slot.addEventListener("click", (e) => onClick(i, e));
    }
    row.append(slot);
  });
  return row;
}

/** The two armies of a town screen: the garrison and the visiting hero's. */
export interface TownArmies {
  readonly garrison: ArmySlots;
  /** Undefined when no hero is visiting. */
  readonly hero?: ArmySlots | undefined;
}

/** A stack transfer the town screen asks for (core `transferStack`). */
export interface TownArmyMove {
  readonly from: SlotRef;
  readonly to: SlotRef;
  /** Only part of the stack (shift: half); the whole stack without it. */
  readonly count?: number;
}

/**
 * The transfer a click or a drop from `from` onto `to` asks for in the
 * town's two rows (bead bzc.61): the whole stack, or half of it with
 * `half` (shift held). Null when there is nothing to do: the same slot, an
 * empty source, no visiting hero, or half of a single creature.
 */
export function townArmyMove(
  armies: TownArmies,
  from: SlotRef,
  to: SlotRef,
  half: boolean,
): TownArmyMove | null {
  return armyMove(
    { garrison: armies.garrison, hero: armies.hero },
    from,
    to,
    half,
  );
}

/** The armies a screen shows, by the slot references that name them. */
export type ArmiesByRef = Partial<
  Record<SlotRef["army"], ArmySlots | undefined>
>;

/**
 * The transfer a click or a drop asks for between any armies on one screen
 * (the town's rows, bead bzc.61; the meeting's two heroes, bzc.64): the
 * whole stack, or half of it with `half`. Null when there is nothing to do:
 * the same slot, an empty source, a missing army, or half of one creature.
 */
export function armyMove(
  armies: ArmiesByRef,
  from: SlotRef,
  to: SlotRef,
  half: boolean,
): TownArmyMove | null {
  if (from.army === to.army && from.slot === to.slot) return null;
  const source = armies[from.army];
  if (source === undefined || armies[to.army] === undefined) return null;
  const stack = source[from.slot];
  if (stack === null || stack === undefined) return null;
  if (!half) return { from, to };
  const count = Math.floor(stack.count / 2);
  return count === 0 ? null : { from, to, count };
}

/**
 * The transfers that swap two heroes' whole armies slot for slot at a
 * meeting (bead bzc.64), each a move the core's transferStack accepts in
 * this order without leaving either hero without a creature (RULES_V2
 * 5.3). `hero` is the army named "hero", `other` the one named "other".
 * Different creatures in one slot swap; the same creature moves the
 * difference; a slot only one hero fills moves across. When no slot is
 * filled on both sides, the first pair of lone stacks trades through a
 * swap across their slots first, so that neither army is ever empty.
 */
export function swapArmiesPlan(
  hero: ArmySlots,
  other: ArmySlots,
): TownArmyMove[] {
  const H = (slot: number): SlotRef => ({ army: "hero", slot });
  const O = (slot: number): SlotRef => ({ army: "other", slot });
  const steps: TownArmyMove[] = [];
  const heroOnly: number[] = [];
  const otherOnly: number[] = [];
  let shared = 0;
  const slots = Math.max(hero.length, other.length);
  for (let i = 0; i < slots; i++) {
    const a = hero[i] ?? null;
    const b = other[i] ?? null;
    if (a !== null && b !== null) {
      shared++;
      if (a.creature !== b.creature) steps.push({ from: H(i), to: O(i) });
      else if (a.count > b.count)
        steps.push({ from: H(i), to: O(i), count: a.count - b.count });
      else if (b.count > a.count)
        steps.push({ from: O(i), to: H(i), count: b.count - a.count });
    } else if (a !== null) heroOnly.push(i);
    else if (b !== null) otherOnly.push(i);
  }
  const i = heroOnly[0];
  const j = otherOnly[0];
  if (shared === 0 && i !== undefined && j !== undefined) {
    heroOnly.shift();
    otherOnly.shift();
    const a = hero[i] ?? null;
    const b = other[j] ?? null;
    if (a !== null && b !== null && a.creature !== b.creature) {
      // Swap across the two slots, then each army moves its new stack over.
      steps.push(
        { from: H(i), to: O(j) },
        { from: H(i), to: H(j) },
        { from: O(j), to: O(i) },
      );
    } else if (a !== null && b !== null) {
      // The same creature: each moves its own over, then the difference.
      steps.push({ from: H(i), to: H(j) }, { from: O(j), to: O(i) });
      if (a.count > b.count)
        steps.push({ from: H(j), to: O(i), count: a.count - b.count });
      else if (b.count > a.count)
        steps.push({ from: O(i), to: H(j), count: b.count - a.count });
    }
  }
  for (const k of heroOnly) steps.push({ from: H(k), to: O(k) });
  for (const k of otherOnly) steps.push({ from: O(k), to: H(k) });
  return steps;
}

/** Why a part of a stack cannot go onto another creature. */
export const PART_REFUSED =
  "Only a whole stack swaps places. A part goes into an empty slot or joins the same creature.";

/** What putting a stack down comes to: see {@link ArmyPick.plan}. */
export type PutDown =
  | { readonly kind: "move"; readonly move: TownArmyMove }
  /** Nothing to do: the pick is dropped. */
  | { readonly kind: "none" }
  /** Not possible, and the stack stays picked up. */
  | { readonly kind: "refused"; readonly why: string };

/**
 * The stack picked up on a screen of army bands and how many of it move
 * (bead bzc.288): all of it, until the strip's slider or its Half button
 * says fewer. One per screen: the town's rows, the meeting, the hero sheet.
 */
export class ArmyPick {
  private from: SlotRef | null = null;
  /** How many move; null: the whole stack. */
  private part: number | null = null;

  /** The slot the stack was picked up from, or null. */
  get ref(): SlotRef | null {
    return this.from;
  }

  /** The picked slot when it is one of `army`'s, else null. */
  slotOf(army: SlotRef["army"]): number | null {
    return this.from?.army === army ? this.from.slot : null;
  }

  take(from: SlotRef): void {
    this.from = from;
    this.part = null;
  }

  drop(): void {
    this.from = null;
    this.part = null;
  }

  /** How many of a stack of `count` move: 1 to all. */
  choose(n: number, count: number): void {
    const k = Math.max(1, Math.min(count, Math.round(n)));
    this.part = k === count ? null : k;
  }

  /** How many move when only a part of the stack does, else null. */
  partOf(count: number): number | null {
    return this.part !== null && this.part < count ? this.part : null;
  }

  /**
   * What a click or a drop from `from` onto `to` does: the move, with the
   * chosen part of the picked stack, or half of it with `half` (shift).
   * Drops the pick unless the part cannot go there.
   */
  plan(
    armies: ArmiesByRef,
    from: SlotRef,
    to: SlotRef,
    half: boolean,
  ): PutDown {
    const move = armyMove(armies, from, to, half);
    const stack = armies[from.army]?.[from.slot] ?? null;
    const mine =
      this.from?.army === from.army && this.from.slot === from.slot && !half;
    const part = mine && stack !== null ? this.partOf(stack.count) : null;
    if (move !== null && stack !== null && part !== null) {
      const there = armies[to.army]?.[to.slot] ?? null;
      if (there !== null && there.creature !== stack.creature)
        return { kind: "refused", why: PART_REFUSED };
      this.drop();
      return { kind: "move", move: { ...move, count: part } };
    }
    this.drop();
    return move === null ? { kind: "none" } : { kind: "move", move };
  }

  /**
   * Puts a stack down as {@link plan} says: `run` gets the move, `redraw`
   * runs when there is none; a refusal is a toast and changes nothing.
   */
  put(
    armies: ArmiesByRef,
    from: SlotRef,
    to: SlotRef,
    half: boolean,
    run: (move: TownArmyMove) => void,
    redraw: () => void,
  ): void {
    const p = this.plan(armies, from, to, half);
    if (p.kind === "move") run(p.move);
    else if (p.kind === "refused") toast(p.why);
    else redraw();
  }

  /**
   * The strip for the picked stack: "7 of 14", a slider from one to all and
   * a Half button. Null with nothing picked or a single creature. It keeps
   * its own numbers: moving the slider redraws nothing else.
   */
  strip(armies: ArmiesByRef): HTMLElement | null {
    const stack =
      this.from === null
        ? null
        : (armies[this.from.army]?.[this.from.slot] ?? null);
    if (stack === null || stack.count < 2) return null;
    const { count } = stack;
    const text = el("span.gm-split-count");
    text.style.minWidth = `${String(count).length * 2 + 3}ch`;
    const slider = el("input.gm-split-slider");
    slider.type = "range";
    slider.min = "1";
    slider.max = String(count);
    slider.step = "1";
    slider.setAttribute("aria-label", "How many to move");
    const show = (): void => {
      const n = this.partOf(count) ?? count;
      slider.value = String(n);
      slider.style.setProperty(
        "--gm-fill",
        `${((n - 1) / (count - 1)) * 100}%`,
      );
      slider.setAttribute("aria-valuetext", `${n} of ${count}`);
      text.textContent = `${n} of ${count}`;
    };
    slider.addEventListener("input", () => {
      this.choose(Number(slider.value), count);
      show();
    });
    const half = button(
      "Half",
      () => {
        this.choose(Math.floor(count / 2), count);
        show();
      },
      "gm-btn gm-split-half",
    );
    setTip(
      half,
      "Move half of the stack. Shift-click on a slot does the same.",
    );
    show();
    const strip = el("div.gm-split", text, slider, half);
    strip.setAttribute("role", "group");
    strip.setAttribute(
      "aria-label",
      `Split ${creatureCount(stack.creature, count)}`,
    );
    return strip;
  }
}

/** The stack being dragged on a screen of army bands, shared by its bands. */
export interface ArmyDrag {
  from: SlotRef | null;
}

/**
 * Lets the stacks of an army band be dragged onto any slot of the bands
 * sharing `drag` (the town's rows, bead bzc.61; the meeting, bzc.64); a
 * drop calls `drop` (shift held: half). `root` holds every band, for
 * clearing the drop highlight when a drag ends.
 */
export function wireArmyDrag(
  band: HTMLElement,
  army: SlotRef["army"],
  slots: ArmySlots,
  drag: ArmyDrag,
  root: HTMLElement,
  drop: (from: SlotRef, to: SlotRef, half: boolean) => void,
): void {
  for (const cell of band.querySelectorAll<HTMLElement>(".hs-army-slot")) {
    const slot = Number(cell.dataset["slot"]);
    if (slots[slot] != null) {
      cell.draggable = true;
      cell.addEventListener("dragstart", (e) => {
        drag.from = { army, slot };
        e.dataTransfer?.setData("text/plain", `${army}:${slot}`);
        if (e.dataTransfer !== null) e.dataTransfer.effectAllowed = "move";
        cell.classList.add("gm-dragging");
      });
      cell.addEventListener("dragend", () => {
        drag.from = null;
        cell.classList.remove("gm-dragging");
        for (const n of root.querySelectorAll(".gm-drop-over"))
          n.classList.remove("gm-drop-over");
      });
    }
    cell.addEventListener("dragover", (e) => {
      if (drag.from === null) return;
      e.preventDefault();
      if (e.dataTransfer !== null) e.dataTransfer.dropEffect = "move";
      cell.classList.add("gm-drop-over");
    });
    cell.addEventListener("dragleave", () =>
      cell.classList.remove("gm-drop-over"),
    );
    cell.addEventListener("drop", (e) => {
      e.preventDefault();
      const from = drag.from;
      drag.from = null;
      if (from === null) return;
      drop(from, { army, slot }, e.shiftKey);
    });
  }
}
