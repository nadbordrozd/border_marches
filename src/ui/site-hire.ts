/**
 * Hiring at a dwelling on the map (an outpost, a hut, a lodge; bead
 * border_marches-bzc.322.4): the town's recruiting yard in small, over the
 * dimmed map (docs/art/classes/ui.md). The dwelling and the creatures that
 * wait stand on the ground it stands on; under them the same scroll and red
 * plaque. It answers as the site's option does: `hire:<n>`, or "" to leave.
 */
import { groundYard, MUSTER } from "../assets/painted-ui.ts";
import { getCreature } from "../data/creatures.ts";
import { dialog } from "./dialog.ts";
import { el } from "./dom.ts";
import { creatureTip } from "./info-tips.ts";
import { company, musterDesk, treasury, type MusterOffer } from "./muster.ts";
import { fitTitle } from "./painted-book.ts";
import { enterScene, painted } from "./painted-scene.ts";
import { hideTip, setTip } from "./tooltip.ts";

/** What a map dwelling offers this hero. */
export interface SiteHire extends MusterOffer {
  /** The ground it stands on (a map cell's terrain). */
  readonly terrain: string;
  /** Why the price is lower than usual. */
  readonly discount: string | null;
}

/** Shows the window of the dwelling `title`; `house` is its map picture. */
export async function hireDialog(
  title: string,
  house: HTMLElement | null,
  hire: SiteHire,
): Promise<string> {
  let count: number | null = null;
  let close: HTMLButtonElement | null = null;
  const c = getCreature(hire.creature);
  const desk = musterDesk(
    hire,
    MUSTER.sheetSmall,
    undefined,
    () => undefined,
    (n) => {
      count = n;
      close?.click();
    },
    { verb: "Hire", small: true },
  );
  const group = el(
    "div.mu-lot.mu-chosen",
    company(hire.creature, hire.waiting),
  );
  group.tabIndex = 0;
  group.setAttribute("aria-label", `${hire.waiting} ${c.plural}`);
  setTip(group, () => creatureTip(hire.creature));
  house?.classList.add("mu-house");
  const body = el(
    "div.mu.mu-hire",
    el("div.mu-ground", painted(groundYard(hire.terrain))),
    house,
    painted(MUSTER.hire, "mu-stage"),
    group,
    desk.sheet,
    desk.act,
    treasury(hire.have, hire.each),
    hire.discount === null ? null : el("div.mu-discount", hire.discount),
  );
  let leave: () => void = () => undefined;
  await dialog<undefined>({
    // The scroll says whose dwelling it is: "Stray Hut", not "(Trolls)".
    title: title.replace(/ \([^)]*\)$/, ""),
    className: "gm-hire-dialog",
    body,
    buttons: [{ label: "Leave", value: undefined }],
    cancel: undefined,
    onOpen: ([button]) => {
      close = button ?? null;
      leave = enterScene(body, button, MUSTER.hire, null);
      fitTitle(body.closest(".ps-stage"));
      if (!desk.act.disabled) desk.act.focus({ preventScroll: true });
    },
  });
  leave();
  hideTip();
  return count === null ? "" : `hire:${count}`;
}
