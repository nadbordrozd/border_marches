/**
 * The town screen (rebuilt in bead border_marches-bzc.275): one picture and
 * two bars. The top bar says which town this is, what it earns and what is
 * in the treasury; the panorama takes the whole width between the bars; the
 * bottom bar holds what a player can do here (Build and Recruit large, each
 * with a line that says whether there is anything to do; the Magic Guild,
 * the Tavern, the Market and, on the coast, a ship) beside the armies.
 *
 * Build (town-build.ts), Recruit (town-recruit.ts) and the shops
 * (town-shops.ts) are dialogs over the dimmed panorama, never a second
 * screen. A click on a building in the panorama opens what it is for.
 */
import {
  FOREST_SETS,
  GROUND_TEXTURES,
  TOWN_3X2_ASSETS,
} from "../assets/manifest.ts";
import {
  buildingArt,
  FALLBACK_TOWN_FAMILY,
  townArt,
} from "../assets/town-art.ts";
import { artMissing } from "../assets/missing-art.ts";
import {
  BUILDER_PICTURES,
  marketPictures,
  musterPictures,
  sceneRoom,
  TAVERN_PICTURES,
} from "../assets/painted-ui.ts";
import { panoramaLayout } from "../assets/town-panorama.ts";
import {
  build,
  buyShip,
  finishTown,
  hasMarketplace,
  heroInTownOf,
  isDemo,
  isNavalMap,
  recruitAllPlan,
  shipBuyReason,
  shipBuyStatus,
  shipPrice,
  tavernOffer,
  townDock,
  townIncome,
} from "../core/game/index.ts";
import type {
  CommandResult,
  GameState,
  TownState,
} from "../core/game/index.ts";
import { guildLevelOf } from "../core/magic/index.ts";
import { SHIP_BELL_DELAY, townCue } from "../audio/cues.ts";
import { fxEvent } from "../audio/fx.ts";
import { playSound } from "../audio/sound.ts";
import { getCreature } from "../data/creatures.ts";
import { RESOURCE_IDS } from "../data/economy.ts";
import { buildingDef, findFaction, townTree } from "../data/factions.ts";
import { HARBOUR_SHIPYARD } from "../data/naval.ts";
import type { BuildingId, CreatureId } from "../data/types.ts";
import { townCrest } from "./crest.ts";
import {
  button,
  costView,
  el,
  img,
  kbd,
  keyButton,
  paintBehind,
  toast,
} from "./dom.ts";
import { guildLevels, guildView } from "./guild-learning.ts";
import { preloadHeroPortraits } from "./hero-portrait.ts";
import { openHeroScreen } from "./hero-screen.ts";
import type { HeroScreenHost } from "./hero-screen.ts";
import { preloadPainted } from "./painted-scene.ts";
import { hideTip, setTip, tipCard } from "./tooltip.ts";
import type { TipContent } from "./tooltip.ts";
import { townArmyRows } from "./town-armies.ts";
import { openBuildDialog } from "./town-build.ts";
import type { BuildChoice } from "./town-build.ts";
import {
  dwellingBadge,
  dwellingStrip,
  growthNote,
  recruitSummary,
} from "./town-dwellings.ts";
import { guildDialog, showLearnt } from "./town-guild.ts";
import { buildPlots, buildSummary } from "./town-hall.ts";
import type { BuildPlot } from "./town-hall.ts";
import { townPanoramaView } from "./town-panorama.ts";
import { openRecruitDialog } from "./town-recruit.ts";
import type { RecruitControls } from "./town-recruit.ts";
import { openMarket, openTavern } from "./town-shops.ts";

export interface TownHost {
  state(): GameState;
  /** Applies a command result (toasts the error when it failed). */
  run(result: CommandResult): boolean;
  /** The resource bar element to show at the top (kept up to date by the host). */
  resourceBar(): HTMLElement;
}

/**
 * Opens a hero's sheet over the town screen (bead bzc.94) and redraws the
 * town when it closes, so it shows whatever the sheet changed (the army,
 * the items). The sheet's spellbook is read only here (the host has no
 * canCast): a spell is cast from the map. `open` is the hero screen (tests
 * stub it).
 */
export async function openHeroFromTown(
  host: TownHost,
  heroId: string,
  redraw: () => void,
  open: (
    host: HeroScreenHost,
    heroId: string,
  ) => Promise<unknown> = openHeroScreen,
): Promise<void> {
  await open({ state: () => host.state(), run: (r) => host.run(r) }, heroId);
  redraw();
}

/** One action of the bottom bar. */
interface BarAction {
  readonly id: "build" | "recruit" | "guild" | "tavern" | "market" | "ship";
  readonly label: string;
  /** The live line under the label. */
  readonly line: string | Node;
  readonly icon: HTMLElement | null;
  readonly key?: string;
  /** The one thing to do next: gold. */
  readonly primary?: boolean;
  /** Not built here: greyed, and a click shows it in the Build dialog. */
  readonly unbuilt?: boolean;
  /** Why it cannot be used now (disables it). */
  readonly blocked?: string | null;
  readonly tip?: TipContent;
  readonly run: () => void;
}

function actionButton(a: BarAction, big: boolean): HTMLButtonElement {
  const b = el(
    "button.gm-btn.gm-town-act",
    el("span.gm-town-act-icon", a.icon),
    el(
      "span.gm-town-act-text",
      el(
        "span.gm-town-act-label",
        a.label,
        a.key === undefined ? null : kbd(a.key),
      ),
      el("span.gm-town-act-line", a.line),
    ),
  );
  b.type = "button";
  b.dataset["action"] = a.id;
  if (big) b.classList.add("gm-town-act-big");
  if (a.primary === true) b.classList.add("gm-primary");
  if (a.unbuilt === true) b.classList.add("gm-town-act-unbuilt");
  if (a.key !== undefined) b.setAttribute("aria-keyshortcuts", a.key);
  if (a.blocked != null) {
    b.disabled = true;
    // A disabled button gets no hover card: the reason is its title.
    b.title = a.blocked;
  } else if (a.tip !== undefined) setTip(b, a.tip);
  b.addEventListener("click", () => {
    hideTip();
    a.run();
  });
  return b;
}

/** Where the clearing's palms stand: percent from the side and the foot. */
const TREE_SPOTS: readonly (readonly [number, number])[] = [
  [22, 50],
  [8, 48],
  [-6, 46],
  [14, 34],
  [0, 30],
  [-8, 12],
];

/** A town with no panorama (the Warlord's Hold): its map town in a clearing. */
function clearing(town: TownState): HTMLElement {
  const view = el("div.gm-town-clearing");
  paintBehind(view, GROUND_TEXTURES.jungle.key);
  view.append(el("div.gm-town-sky"));
  const trees = FOREST_SETS.jungle.pieces.filter((p) => p.shape === "2x2");
  // Two rows of palms down each side, nearer the edge nearer the eye; the
  // middle stays clear for the town.
  for (const side of ["left", "right"] as const)
    TREE_SPOTS.forEach(([across, up], i) => {
      const piece = trees[(i + (side === "left" ? 0 : 1)) % trees.length];
      if (piece === undefined) return;
      const tree = img(piece.key, "gm-town-tree", 2);
      tree.style[side] = `${across}%`;
      tree.style.bottom = `${up}%`;
      view.append(tree);
    });
  const art = TOWN_3X2_ASSETS.find(
    (t) =>
      t.faction === (townTree(town.faction)?.art ?? FALLBACK_TOWN_FAMILY) &&
      t.stage === "fort",
  );
  view.append(img(art?.key ?? townArt(town.faction, 3).key, "gm-town-city", 2));
  return view;
}

/**
 * Fetches the painted rooms behind this town's buttons (the tavern with its
 * heroes, the recruiting yard) while the player looks at the town.
 */
function fetchRooms(state: GameState, townId: string): void {
  const town = state.towns[townId];
  if (town === undefined || town.owner === null) return;
  preloadPainted([
    ...Object.values(sceneRoom(town.faction)),
    ...TAVERN_PICTURES,
    ...musterPictures([town.faction]),
    ...marketPictures([town.faction]),
    ...BUILDER_PICTURES,
  ]);
  preloadHeroPortraits(tavernOffer(state, town.owner));
}

export function openTownScreen(host: TownHost, townId: string): Promise<void> {
  return new Promise((resolve) => {
    const root = el("div.gm-town");
    (document.getElementById("ui") ?? document.body).append(root);
    /** Closes the open Build dialog (its B key), else null. */
    let closeBuild: (() => void) | null = null;
    /** The open Recruit dialog's R key, else null. */
    let recruiting: RecruitControls | null = null;
    /** The building being raised, while the town is drawn with it. */
    let raised: BuildingId | null = null;
    fetchRooms(host.state(), townId);
    // A one-shot of the faction's town life as the screen opens.
    const ambience = townCue(host.state().towns[townId]?.faction);
    if (ambience !== null) playSound(ambience);

    const close = (): void => {
      window.removeEventListener("keydown", onKey);
      root.remove();
      resolve();
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toUpperCase();
      const dialogs = document.querySelectorAll(
        ".gm-backdrop:not(.gm-closing)",
      ).length;
      if (dialogs > 0) {
        // B closes the Build dialog it opened, R recruits all in Recruit;
        // a dialog over either keeps its own keys.
        const act =
          key === "B"
            ? closeBuild
            : key === "R"
              ? recruiting?.recruitAll
              : null;
        if (dialogs !== 1 || act == null) return;
        if (e.target instanceof HTMLInputElement && e.target.type !== "range")
          return;
        e.preventDefault();
        act();
        return;
      }
      if (e.key === "Escape" || e.key === "Enter") {
        // Enter on a focused button presses it; elsewhere it leaves.
        if (e.key === "Enter" && e.target instanceof HTMLButtonElement) return;
        e.preventDefault();
        close();
      } else if (key === "R" || key === "B") {
        const a = root.querySelector<HTMLButtonElement>(
          `[data-action="${key === "B" ? "build" : "recruit"}"]`,
        );
        if (a === null || a.disabled) return;
        e.preventDefault();
        a.click();
      }
    };
    window.addEventListener("keydown", onKey);

    const run = (result: CommandResult): boolean => {
      const ok = host.run(result);
      render();
      return ok;
    };

    const armies = townArmyRows({
      townId,
      root,
      state: () => host.state(),
      run,
      redraw: () => render(),
      openHero: (id) => void openHeroFromTown(host, id, render),
    });

    // ------------------------------------------------------- actions

    /** Buys a ship at the Shipyard onto the dock (NAVAL 2.2). */
    const doBuyShip = (): void => {
      if (!run(buyShip(host.state(), townId))) return;
      // Hammering and a bell (NAVAL 11).
      playSound("build");
      playSound("ship.bought", { delay: SHIP_BELL_DELAY });
      toast("A new ship waits, moored, at the town's dock.", "gain");
    };

    const doBuild = (id: BuildingId): void => {
      const result = build(host.state(), townId, id);
      // The new building drops into place where it stands.
      raised = id;
      const ok = run(result);
      raised = null;
      if (!ok) return;
      playSound("build");
      fxEvent("ui.build.complete");
      // A guild level built while a hero is in town: its new pages.
      const owner = host.state().towns[townId]?.owner ?? null;
      if (result.ok && owner !== null)
        void showLearnt(host.state(), result.events, owner);
    };

    /** Raises everything the town still lacks (a demo map, bead bzc.289). */
    const doFinish = (): void => {
      if (!run(finishTown(host.state(), townId))) return;
      playSound("build");
      fxEvent("ui.build.complete");
      const name = host.state().towns[townId]?.name ?? "The town";
      toast(`${name} is finished: every building stands.`, "gain");
    };

    /** Opens the Magic Guild: every level and the visiting hero's states. */
    const openGuild = (): void => {
      const state = host.state();
      const town = state.towns[townId];
      if (town === undefined) return;
      const view = guildView(state, town, heroInTownOf(state, town));
      if (view !== null) void guildDialog(town, view);
    };

    const visitTavern = (): void => void openTavern(host, townId, render);
    const visitMarket = (): void => {
      const town = host.state().towns[townId];
      if (town !== undefined) void openMarket(host, town, render).then(render);
    };

    const follow = (choice: BuildChoice): void => {
      switch (choice.kind) {
        case "build":
          doBuild(choice.id);
          break;
        case "recruit":
          openRecruit(choice.creature);
          break;
        case "guild":
          openGuild();
          break;
        case "tavern":
          visitTavern();
          break;
        case "market":
          visitMarket();
          break;
        case "ship":
          doBuyShip();
          break;
      }
    };

    /** Opens the Build dialog, on a building when given. */
    const openBuild = (id: BuildingId | null = null): void => {
      const state = host.state();
      const town = state.towns[townId];
      if (town === undefined || townTree(town.faction) === undefined) return;
      void openBuildDialog(state, town, id, (end) => {
        closeBuild = end;
      }).then((choice) => {
        closeBuild = null;
        if (choice !== null) follow(choice);
      });
    };

    /** Opens the Recruit dialog, at a creature's card when given. */
    const openRecruit = (creature: CreatureId | null = null): void => {
      void openRecruitDialog(host, townId, creature, render, (controls) => {
        recruiting = controls;
      }).then((building) => {
        recruiting = null;
        render();
        if (building !== null) openBuild(building);
      });
    };

    // ------------------------------------------------------- the panorama

    /** The hover card of a building in the panorama. */
    const panoramaTip = (town: TownState, id: string): HTMLElement | string => {
      const def = buildingDef(town.faction, id);
      if (def === undefined) return id;
      const creature = def.dwelling;
      const hint =
        creature !== undefined
          ? `Click to recruit ${getCreature(creature).plural} (${town.dwellings[creature]?.available ?? 0} waiting).`
          : def.guildLevel !== undefined
            ? "Click to open the Magic Guild."
            : def.tavern === true
              ? "Click to visit the Tavern."
              : def.marketplace === true
                ? "Click to trade at the Marketplace."
                : "Click to see it in the Build dialog.";
      return tipCard(def.name, [
        def.effect,
        el("div.gm-tip-line.gm-tip-dim", hint),
      ]);
    };

    /** The hover card of a building site: what it gives, costs and needs. */
    const plotTip = (
      state: GameState,
      town: TownState,
      plot: BuildPlot,
    ): HTMLElement | string => {
      const def = buildingDef(town.faction, plot.building);
      if (def === undefined) return plot.tip;
      const have = state.players.find((p) => p.id === town.owner)?.resources;
      return tipCard(def.name, [
        def.effect,
        def.needsKeystone === true
          ? null
          : el(
              "div.gm-tip-line.gm-town-tip-cost",
              "Cost",
              costView(def.cost, have),
            ),
        el("div.gm-tip-line.gm-tip-dim", `${plot.tip}.`),
      ]);
    };

    /** A click on a building in the panorama: what it is for, else Build. */
    const pickInPanorama = (id: string): void => {
      const town = host.state().towns[townId];
      const def =
        town === undefined ? undefined : buildingDef(town.faction, id);
      if (def === undefined) return;
      if (def.dwelling !== undefined) openRecruit(def.dwelling);
      else if (def.guildLevel !== undefined) openGuild();
      else if (def.tavern === true) visitTavern();
      else if (def.marketplace === true) visitMarket();
      else openBuild(id);
    };

    const scene = (state: GameState, town: TownState): HTMLElement => {
      const layout = panoramaLayout(town.faction);
      const plots = buildPlots(state, town);
      let finish: HTMLElement | null = null;
      if (isDemo(state) && plots.length > 0) {
        finish = button(
          "Finish this town",
          doFinish,
          "gm-btn gm-primary gm-town-finish",
        );
        setTip(
          finish,
          "Raises every building this town still lacks, at no cost. Only on this demo map.",
        );
      }
      return el(
        "div.gm-town-scene",
        layout === undefined
          ? clearing(town)
          : townPanoramaView({
              layout,
              built: town.buildings,
              coastal: townDock(state.map, town.id) !== null,
              tip: (b) => panoramaTip(town, b),
              onPick: pickInPanorama,
              plots: plots.map((p) => ({
                ...p,
                tip: () => plotTip(state, town, p),
              })),
              onPickPlot: openBuild,
              badge: (b) => dwellingBadge(town, b),
              raised,
            }),
        finish,
      );
    };

    // ------------------------------------------------------- the bars

    /** Which town, what it earns, the treasury, the way out. */
    const topBar = (town: TownState): HTMLElement => {
      const faction = findFaction(town.faction);
      const income = townIncome(town);
      const earns = RESOURCE_IDS.some((r) => income[r] > 0);
      const earned = el(
        "span.gm-town-income",
        ...(earns ? ["earns ", costView(income), " a day"] : ["no income"]),
      );
      setTip(earned, () =>
        tipCard("What this town earns", [
          "Paid into your treasury every morning. A better hall pays more gold; a Resource Silo and some special buildings add to it.",
        ]),
      );
      return el(
        "header.gm-town-header",
        el(
          "div.gm-town-title",
          townCrest(town),
          el(
            "div.gm-town-names",
            el("h1.gm-town-name", town.name),
            el(
              "div.gm-town-sub",
              el("span.gm-town-faction", faction?.name ?? "No faction"),
              earned,
            ),
          ),
        ),
        host.resourceBar(),
        el(
          "div.gm-town-exit",
          keyButton("Leave", "Esc", close, "gm-btn gm-town-leave"),
        ),
      );
    };

    /** Everything to do in this town, the two that matter most first. */
    const actionBar = (state: GameState, town: TownState): HTMLElement => {
      const owned = town.owner !== null;
      const has = (id: BuildingId): boolean => town.buildings.includes(id);
      const name = (id: BuildingId): string =>
        buildingDef(town.faction, id)?.name ?? id;
      const art = (id: BuildingId): HTMLElement | null => {
        // A town of no faction borrows the pictures of its family.
        const a =
          buildingArt(town.faction, id) ??
          buildingArt(FALLBACK_TOWN_FAMILY, id);
        if (a === null) artMissing(`building ${id}`);
        return a === null ? null : img(a.key);
      };
      const big: BarAction[] = [];
      const small: BarAction[] = [];

      const todo = buildSummary(state, town);
      const strip = dwellingStrip(town);
      const stock = recruitSummary(strip);
      const plan = recruitAllPlan(state, town.id);
      const canBuild = todo.ready.length > 0;
      if (townTree(town.faction) !== undefined) {
        const hall = town.buildings.filter(
          (b) => buildingDef(town.faction, b)?.hallIncome !== undefined,
        );
        big.push({
          id: "build",
          label: "Build",
          line: todo.text,
          icon: art(hall.at(-1) ?? "village-hall"),
          key: "B",
          primary: canBuild,
          tip: () =>
            tipCard("Build", [
              canBuild
                ? `Can go up today: ${todo.ready.map(name).join(", ")}.`
                : `${todo.text}.`,
              el(
                "div.gm-tip-line.gm-tip-dim",
                // Not "raise": that is a battle keyword, and its card would open.
                isDemo(state)
                  ? "On this demo map a town can build as often as you like."
                  : "Each town can build once a day.",
              ),
            ]),
          run: () => openBuild(),
        });
        // The strongest creature with anyone waiting, else the first.
        const face =
          strip.filter((d) => d.available > 0).at(-1) ??
          strip.find((d) => d.built) ??
          strip[0];
        big.push({
          id: "recruit",
          label: "Recruit",
          line: stock.text,
          icon:
            face === undefined
              ? null
              : img(`portrait-${getCreature(face.creature).sprite}`),
          key: "R",
          // With no building to raise, buying troops is the next thing.
          primary: !canBuild && plan.steps.length > 0,
          tip: () =>
            tipCard("Recruit", [
              ...strip
                .filter((d) => d.built)
                .map(
                  (d) => `${getCreature(d.creature).plural}: ${d.available}`,
                ),
              el("div.gm-tip-line.gm-tip-dim", growthNote(state.day)),
            ]),
          run: () => openRecruit(),
        });
      }

      if (guildLevels(town) > 0) {
        const level = guildLevelOf(town);
        small.push({
          id: "guild",
          label: "Magic Guild",
          line: level > 0 ? `Level ${level}` : "Not built",
          icon: art(`magic-guild-${Math.max(1, level)}`),
          unbuilt: level === 0,
          tip: () =>
            tipCard("Magic Guild", [
              level > 0
                ? "Teaches its spells free to every hero who visits, as far as the hero's schools of magic allow."
                : "Not built yet. Click to see it in the Build dialog.",
            ]),
          run: () => (level > 0 ? openGuild() : openBuild("magic-guild-1")),
        });
      }
      const inn = townTree(town.faction) === undefined || has("tavern");
      small.push({
        id: "tavern",
        label: "Tavern",
        line: inn ? "Hire heroes" : "Not built",
        icon: art("tavern"),
        unbuilt: !inn,
        blocked: owned ? null : "Not your town.",
        tip: () =>
          tipCard("Tavern", ["Hire a new hero; the offer changes every week."]),
        run: () => (inn ? visitTavern() : openBuild("tavern")),
      });
      const trade = town.owner !== null && hasMarketplace(state, town.owner);
      const canShow = buildingDef(town.faction, "marketplace") !== undefined;
      small.push({
        id: "market",
        label: "Market",
        line: trade ? "Trade" : "Not built",
        icon: art("marketplace"),
        unbuilt: !trade,
        blocked:
          trade || canShow ? null : "Build a Marketplace in a town first.",
        tip: () =>
          tipCard("Marketplace", [
            trade
              ? "Trade one resource for another."
              : "Not built yet. Click to see it in the Build dialog.",
          ]),
        run: () => (trade ? visitMarket() : openBuild("marketplace")),
      });
      // A coastal town sells ships at its Shipyard (NAVAL 2.2).
      if (
        isNavalMap(state.map) &&
        townDock(state.map, town.id) !== null &&
        buildingDef(town.faction, HARBOUR_SHIPYARD) !== undefined
      ) {
        const yard = has(HARBOUR_SHIPYARD);
        const status = shipBuyStatus(state, town.id);
        const why = shipBuyReason(state, town.id, status);
        small.push({
          id: "ship",
          label: "Buy a ship",
          line: !yard
            ? "No shipyard"
            : status === "dock-occupied"
              ? "Dock taken"
              : costView(
                  shipPrice(state, town.id),
                  state.players.find((p) => p.id === town.owner)?.resources,
                ),
          icon: img("map-object-moored-boat"),
          unbuilt: !yard,
          blocked: yard ? why : null,
          tip: () =>
            tipCard("Buy a ship", [
              yard
                ? "The ship waits, moored, at the town's dock; a hero boards it from the shore."
                : `Needs the ${name(HARBOUR_SHIPYARD)}. Click to see it in the Build dialog.`,
              yard
                ? el(
                    "div.gm-tip-line",
                    "Price: ",
                    costView(shipPrice(state, town.id)),
                  )
                : null,
            ]),
          run: () => (yard ? doBuyShip() : openBuild(HARBOUR_SHIPYARD)),
        });
      }

      const row = (cls: string, list: BarAction[]): HTMLElement | null =>
        list.length === 0
          ? null
          : el(
              `div.${cls}`,
              ...list.map((a) => actionButton(a, cls === "gm-town-acts-big")),
            );
      const box = el(
        "div.gm-town-actions",
        row("gm-town-acts-big", big) ??
          el(
            "p.gm-town-acts-none",
            "A camp with no buildings to raise and no creatures to recruit.",
          ),
        row("gm-town-acts-small", small),
      );
      box.dataset["shops"] = String(small.length);
      return box;
    };

    const render = (): void => {
      const state = host.state();
      const town = state.towns[townId];
      if (town === undefined) {
        close();
        return;
      }
      root.replaceChildren(
        topBar(town),
        scene(state, town),
        el(
          "footer.gm-town-bar",
          actionBar(state, town),
          armies.view(town, heroInTownOf(state, town)),
        ),
      );
    };

    render();
  });
}
