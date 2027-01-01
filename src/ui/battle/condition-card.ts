/**
 * The hover card of a stack's conditions (UI_V2 UI2-04): one row per
 * condition with its icon, name, "Bloom bane, size 3, 2 rounds left" and
 * what it does now, in the order its badges are drawn (Holds, links, banes,
 * boons).
 */
import {
  conditionIconId,
  conditionKind,
  isAdjacent,
  pendingShells,
  sameHex,
} from "../../core/battle/index.ts";
import type {
  BattleStack,
  BattleState,
  GroundFeature,
  Hex,
} from "../../core/battle/index.ts";
import { MARKER_ICONS } from "../../assets/icons.ts";
import { assetUrl } from "../../assets/manifest.ts";
import {
  APPOINTMENT_ICON,
  badgeOrder,
  isPassingWall,
  pipOf,
} from "../../render/battle/grammar-view.ts";
import { el } from "../dom.ts";
import { iconElement } from "../icons.ts";
import { highlightKeywords, lookUpSign } from "../keywords.ts";
import { appointmentsOf } from "./due.ts";
import { conditionParts, groundTooltip } from "./grammar.ts";
import { creatureName } from "./preview.ts";

/**
 * The shells in the air that will hit `hex` (FACTION_DWARVES 5, Lob): one
 * line each, for the target hex or a hex of its splash.
 */
export function shellLines(state: BattleState, hex: Hex): string[] {
  const out: string[] = [];
  for (const p of pendingShells(state)) {
    const by = state.stacks.find((x) => x.id === p.stackId);
    const who = by ? `the ${creatureName(by.creature, by.count)}'` : "a";
    if (sameHex(p.hex, hex))
      out.push(
        `Shell: ${who} shell lands here at the start of round ${p.round}, a shot on whatever stands here, friend or foe.`,
      );
    else if (isAdjacent(p.hex, hex))
      out.push(
        `Splash: ${who} shell lands next door at the start of round ${p.round}; half a shot on whatever stands here.`,
      );
  }
  return out;
}

/** The conditions of `stack` (and the ground under it) as a hover card. */
export function conditionCard(
  state: BattleState,
  stack: BattleStack | null,
  ground: GroundFeature | null,
  hex: Hex | null = null,
  /** Plain lines after the rest: a siege's wall, moat or shot note. */
  extra: readonly string[] = [],
): HTMLElement | null {
  const rows: HTMLElement[] = [];
  if (stack) {
    const order = badgeOrder(stack.conditions.map((c) => ({ ...pipOf(c), c })));
    for (const { c } of order) {
      const p = conditionParts(state, c);
      const def = conditionKind(c.kind);
      const icon = iconElement("condition", conditionIconId(c), {
        framed: false,
      });
      icon.removeAttribute("title");
      const meta = el("span.bm-cond-meta", ` · ${p.meta}`);
      meta.dataset["kwSkip"] = "";
      const row = el(
        "div.bm-cond-row",
        icon,
        el(
          "div.bm-cond-body",
          el(
            "div.bm-cond-head",
            el(`span.bm-cond-name.bm-cond-${def.polarity}`, p.name),
            meta,
          ),
          el("div.bm-cond-text", p.text),
        ),
      );
      row.dataset["condition"] = c.kind;
      rows.push(row);
    }
    for (const due of appointmentsOf(state, stack.id)) {
      const icon = iconElement("condition", APPOINTMENT_ICON, {
        framed: false,
      });
      icon.removeAttribute("title");
      const row = el(
        "div.bm-cond-row",
        icon,
        el(
          "div.bm-cond-body",
          el(
            "div.bm-cond-head",
            el("span.bm-cond-name.bm-cond-bane", due.name),
          ),
          el("div.bm-cond-text", due.text),
        ),
      );
      row.dataset["condition"] = "appointment";
      rows.push(row);
    }
    if (stack.wary > 0)
      rows.push(
        el(
          "div.bm-cond-row.bm-cond-plain",
          el("div.bm-cond-text", `Wary: refuses Holds (${stack.wary})`),
        ),
      );
  }
  // A wall that goes by itself (Iron Wall) says for how long it stands.
  if (ground && (ground.class !== "blocking" || isPassingWall(ground)))
    rows.push(
      el(
        "div.bm-cond-row.bm-cond-plain",
        el("div.bm-cond-text", groundTooltip(ground)),
      ),
    );
  for (const line of hex === null ? [] : shellLines(state, hex)) {
    const img = el("img");
    img.src = assetUrl(MARKER_ICONS.shell[16], import.meta.env.BASE_URL);
    img.alt = "";
    img.width = 16;
    img.height = 16;
    rows.push(
      el(
        "div.bm-cond-row.bm-cond-shell",
        el("span.gm-icon", img),
        el("div.bm-cond-text", line),
      ),
    );
  }
  for (const line of extra)
    rows.push(
      el(
        "div.bm-cond-row.bm-cond-plain.bm-cond-siege",
        el("div.bm-cond-text", line),
      ),
    );
  if (rows.length === 0) return null;
  const brief = !rows.some((r) => r.dataset["condition"] !== undefined);
  const card = el(`div.bm-cond-card${brief ? ".bm-cond-brief" : ""}`, ...rows);
  // The names are keywords; the meta line ("size 3") is skipped.
  if (highlightKeywords(card).length > 0) card.append(lookUpSign());
  return card;
}
