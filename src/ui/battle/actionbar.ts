/**
 * The commands on the battle's rail and the parchment of an act being aimed
 * (DOM only; the rules are in actions.ts and targeting.ts): one picture per
 * action, its hover card with the full name, the key, the exact rule text,
 * when it may be used and why it is disabled; and the targeting panel of an
 * act (its choices, Use, Back and Cancel). Hit and Run's "then step to"
 * choice uses the same panel.
 */

import { iconElement } from "../icons.ts";
import { rulesText } from "../keywords.ts";
import { painted } from "../painted-scene.ts";
import { setTip, tipCard } from "../tooltip.ts";
import { BATTLE_RAIL, SCENE_CLOSE } from "../../assets/painted-ui.ts";
import { keysShown, words } from "../touch.ts";
import { actionTooltip } from "./actions.ts";
import { drawnIcon } from "./bar-icons.ts";
import { dress } from "./rail.ts";
import type { ActionIcon, BarAction } from "./actions.ts";
import type { CastPreview, ConditionOption } from "./magic.ts";

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  text = "",
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.textContent = words(text);
  return e;
}

/** An action's icon: a content icon, or a drawn one in the same 32 px box. */
export function actionIcon(icon: ActionIcon): HTMLElement {
  if ("drawn" in icon) {
    const g = el("span", "bm-act-drawn");
    g.append(drawnIcon(icon.drawn));
    g.setAttribute("aria-hidden", "true");
    return g;
  }
  const e = iconElement(icon.icon, icon.id, {
    className: "bm-act-icon",
    framed: false,
  });
  // The button's own card names the action; the icon may be borrowed (Tend
  // shows the Watering Can), so its name would mislead.
  e.removeAttribute("title");
  e.querySelector("img")?.setAttribute("alt", "");
  return e;
}

/** The commands on the rail's brass discs, with their 64 px pictures. */
function discOf(a: BarAction): HTMLElement | null {
  if (a.key === "spells") return drawnIcon("book", 64);
  if (a.key === "wait") return drawnIcon("wait", 64);
  if (a.key === "defend") return drawnIcon("shield", 64);
  if (!a.key.startsWith("command:") || !("icon" in a.icon)) return null;
  // The icon's 64 px picture at its own size.
  const picture = iconElement(a.icon.icon, a.icon.id, {
    framed: false,
    scale: 2,
  });
  picture.removeAttribute("title");
  picture.querySelector("img")?.setAttribute("alt", "");
  return picture;
}

/** Small compartments a rail has room for beside its discs. */
const CELLS = { wide: 12, narrow: 8 } as const;

/** What a badge says that the picture does not: how many shots are left. */
function badgeOf(a: BarAction): string | null {
  return a.key.startsWith("shoot-hex:") ? a.badge : null;
}

export interface BarHandlers {
  onPress(a: BarAction): void;
}

/**
 * Fills `box` with the commands: the hero's book and Command and the turn's
 * Wait and Defend as pictures on brass discs, everything else in small
 * compartments two deep. No words on them: the name, the key and the rule
 * are in the card on hover (or a long press).
 */
export function renderActionBar(
  box: HTMLElement,
  actions: readonly BarAction[],
  active: ReadonlySet<string>,
  h: BarHandlers,
  wide = true,
): void {
  box.replaceChildren();
  const hero = el("div", "bm-act-group bm-act-hero");
  const cells = el("div", "bm-act-group bm-act-cells");
  const turn = el("div", "bm-act-group bm-act-turn");
  const small = actions.filter((a) => discOf(a) === null).length;
  // A very full hero in a small window: the turn's two go small as well.
  const crowded = small > (wide ? CELLS.wide : CELLS.narrow);
  for (const a of actions) {
    const ending = a.group === "turn";
    const picture = crowded && ending ? null : discOf(a);
    const b = el("button", `bm-act bm-act-st-${a.state}`);
    b.type = "button";
    b.dataset["key"] = a.key;
    b.disabled = a.state !== "ready";
    b.setAttribute(
      "aria-label",
      `${a.label}${a.hotkey ? ` (${a.hotkey})` : ""}${a.reason ? `: ${a.reason}` : ""}`,
    );
    if (a.on !== undefined) b.classList.toggle("bm-on", a.on);
    if (active.has(a.key)) b.classList.add("bm-aiming");
    b.classList.add(picture === null ? "bm-cell" : "bm-disc");
    dress(b, picture === null ? BATTLE_RAIL.cell : BATTLE_RAIL.disc);
    b.append(picture ?? actionIcon(a.icon));
    const badge = badgeOf(a);
    if (badge !== null) b.append(el("span", "bm-act-badge", badge));
    b.addEventListener("click", () => h.onPress(a));
    // Disabled buttons get no pointer events in some browsers: listen on
    // a wrapper so the tooltip still explains why.
    const wrap = el("span", "bm-act-wrap");
    wrap.append(b);
    setTip(wrap, () => actionCard(a));
    (picture === null ? cells : ending ? turn : hero).append(wrap);
  }
  for (const group of [hero, cells, turn])
    if (group.childElementCount > 0) box.append(group);
}

/** An action's card: its name and key, the rule, why it cannot be used. */
export function actionCard(a: BarAction): HTMLElement {
  const t = actionTooltip(a);
  const [rule, ...more] = t.lines;
  return tipCard(
    keysShown() ? t.title : a.label,
    [
      rule,
      ...more.map((line) => el("div", "gm-tip-line gm-tip-dim", line)),
      t.reason
        ? el("div", "gm-tip-line gm-tip-bad", `Unavailable: ${t.reason}`)
        : null,
    ],
    { icon: actionIcon(a.icon) },
  );
}

export interface ActPanelModel {
  readonly icon: ActionIcon;
  readonly name: string;
  /** "Ogres' ability · every turn" and the like. */
  readonly kind: string;
  readonly rule: string;
  readonly conditions: readonly ConditionOption[] | null;
  readonly preview: CastPreview | null;
  /** The preview is of a hovered target, not of the chosen ones. */
  readonly hovered: boolean;
  /** The chosen targets, in order ("1 Squires", "2 Ghouls"). */
  readonly chosen: readonly string[];
  readonly canUse: boolean;
  /** The Use button's label ("Use (Enter)", "Stay (Enter)"). */
  readonly useLabel: string;
  readonly canBack: boolean;
}

export interface ActPanelHandlers {
  onCondition(o: ConditionOption): void;
  onUse(): void;
  onBack(): void;
  onCancel(): void;
}

/** Kinds of icon that were painted at 64 px. */
const LARGE: ReadonlySet<string> = new Set(["spell", "artifact", "skill"]);

/** The picture of what is aimed, on the parchment; its card is the rule. */
export function slipIcon(
  icon: ActionIcon,
  name: string,
  rule: string,
): HTMLElement {
  const box = el("span", "bm-slip-icon");
  if ("drawn" in icon)
    box.append(drawnIcon(icon.drawn, icon.drawn === "catapult" ? 64 : 32));
  else {
    const picture = iconElement(icon.icon, icon.id, {
      framed: false,
      ...(LARGE.has(icon.icon) ? { scale: 2 as const } : {}),
    });
    picture.removeAttribute("title");
    picture.querySelector("img")?.setAttribute("alt", "");
    box.append(picture);
  }
  setTip(box, () => tipCard(name, [rule]));
  return box;
}

/** A round way back or out of what is being aimed: a picture, its name. */
export function slipButton(
  kind: "back" | "cancel",
  press: () => void,
): HTMLButtonElement {
  const b = el("button", `bm-slip-btn bm-slip-${kind}`);
  b.type = "button";
  if (kind === "back") dress(b, BATTLE_RAIL.cell);
  b.append(kind === "back" ? drawnIcon("undo") : painted(SCENE_CLOSE));
  setTip(b, kind === "back" ? "Back one target (Backspace)" : "Cancel (Esc)");
  b.setAttribute(
    "aria-label",
    kind === "back" ? "Back (Backspace)" : "Cancel (Esc)",
  );
  b.addEventListener("click", press);
  return b;
}

/** Fills `box`, the parchment on the rail, with the act being aimed. */
export function renderActPanel(
  box: HTMLElement,
  m: ActPanelModel,
  h: ActPanelHandlers,
): void {
  box.replaceChildren();
  const head = el("div", "bm-slip-head");
  head.append(
    el("span", "bm-cast-name", m.name),
    el("span", "bm-strip-cost", m.kind),
  );
  setTip(head, () => tipCard(m.name, [m.rule]));
  const more = el("div", "bm-slip-more");
  if (m.chosen.length > 0)
    more.append(el("span", "bm-act-chosen", m.chosen.join(" · ")));
  if (m.conditions) {
    if (m.conditions.length === 0)
      more.append(el("span", "bm-slip-note", "Nothing there to choose."));
    for (const c of m.conditions) {
      const b = el("button", "bm-toggle bm-toggle-two");
      b.type = "button";
      b.append(
        el("b", "", c.label),
        el("span", "bm-act-cond-effect", c.effect),
      );
      b.addEventListener("click", () => h.onCondition(c));
      more.append(b);
    }
  }
  const p = m.preview;
  // What is chosen and waits for Use; a pointed target has its own card.
  if (p && !m.hovered) {
    if (!p.legal)
      more.append(el("span", "bm-cast-refused", `Cannot: ${p.message ?? ""}`));
    else
      more.append(
        el(
          "span",
          "bm-cast-sum",
          (p.summary.length > 0 ? p.summary : p.lines).join("; ") ||
            "No visible effect.",
        ),
      );
  }
  // The status line says what to click; here is what the act does.
  if (more.childElementCount === 0)
    more.append(
      rulesText(m.rule, {
        tag: "span",
        className: "bm-slip-rule",
        hover: true,
      }),
    );
  box.classList.toggle("bm-many", (m.conditions?.length ?? 0) > 3);
  const row = el("div", "bm-slip-buttons");
  if (m.canUse) {
    const use = el("button", "bm-btn bm-primary", m.useLabel);
    dress(use, BATTLE_RAIL.cell, "round");
    use.type = "button";
    use.addEventListener("click", h.onUse);
    row.append(use);
  }
  if (m.canBack) row.append(slipButton("back", h.onBack));
  row.append(slipButton("cancel", h.onCancel));
  box.append(slipIcon(m.icon, m.name, m.rule), head, more, row);
}
