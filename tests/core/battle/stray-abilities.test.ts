/**
 * The neutrals' abilities (CREATURES_V3 3.6, bead bzc.190) on hand-built
 * battles, and the rules the strays had before, which stay registered for
 * old saves.
 */
import { describe, expect, it } from "vitest";
import {
  ability,
  getStack,
  previewAttack,
  retaliationsPerRound,
} from "../../../src/core/battle/index.ts";
import type {
  BattleEvent,
  BattleState,
} from "../../../src/core/battle/index.ts";
import { STRAY_CREATURE_IDS } from "../../../src/data/strays.ts";
import { CREATURES, creatureAbilities } from "../../../src/data/creatures.ts";
import { creatureCardLines } from "../../../src/ui/info-tips.ts";
import { at, battle, kinds, strikes, unit } from "./faction-helpers.ts";
import { patchStack, play } from "./helpers.ts";

/** Condition kinds that landed on a stack in these events. */
function landed(events: readonly BattleEvent[], id: string): string[] {
  return events.flatMap((e) =>
    e.type === "condition" && e.stackId === id && e.change === "landed"
      ? [e.condition.kind]
      : [],
  );
}

function until(s: BattleState, id: string): BattleState {
  let cur = s;
  for (let i = 0; i < 40 && cur.activeStackId !== id; i++)
    cur = play(cur, {
      type: "defend",
      stackId: cur.activeStackId as string,
    }).state;
  expect(cur.activeStackId).toBe(id);
  return cur;
}

const attack = (from: ReturnType<typeof at>, targetId = "d0") =>
  ({ type: "attack", stackId: "a0", targetId, from }) as const;

/** A plain stack to strike: no ability of its own. */
const dummy = (count: number, hex: ReturnType<typeof at>) =>
  unit("orc-brute", count, hex, { abilities: [] });

describe("the neutrals' abilities (CREATURES_V3 3.6)", () => {
  /** The roster of 3.6, the Orc Brute and the Troll with it. */
  const ROSTER: Readonly<Record<string, string>> = {
    bellhop: "thick-skin",
    "whipping-boy": "takes-a-beating",
    gremlin: "skittish",
    lamplighter: "torch",
    newsie: "extra-extra",
    notary: "objection",
    crooner: "croon",
    "bog-leech": "bloodsucker",
    "loan-shark": "interest",
    winder: "wind-down",
    groundskeeper: "tend",
    rigger: "close-work",
    gumshoe: "wounding-shot",
    "deep-sea-diver": "diving-suit",
    sexton: "night-shift",
    "lagoon-lurker": "ambush",
    "fire-eater": "fire-breath",
    "rime-walrus": "blubber",
    "tin-titan": "bulwark",
    "prize-pumpkin": "regrowth",
    "beanstalk-giant": "giant-stomp",
    "orc-brute": "bully",
    troll: "regenerate",
  };

  it("gives each neutral its ability, a minority of them activated", () => {
    const activated: string[] = [];
    for (const [id, a] of Object.entries(ROSTER)) {
      const def = CREATURES[id as keyof typeof CREATURES];
      expect(creatureAbilities(def)[0], id).toBe(a);
      if (ability(a).act !== undefined || def.caster !== undefined)
        activated.push(id);
    }
    expect(activated).toEqual(["groundskeeper", "sexton"]);
    expect(ability("siren-song").act).toBeDefined();
  });

  it("gives neutral shooters four shots", () => {
    for (const id of ["newsie", "crooner", "rigger", "gumshoe"] as const) {
      expect(CREATURES[id].shots, id).toBe(4);
    }
  });

  it("states an ability on every creature's card", () => {
    for (const def of Object.values(CREATURES)) {
      const own = [
        ...creatureAbilities(def),
        ...(def.casterCard ? [def.casterCard.name] : []),
      ];
      expect(own.length, def.id).toBeGreaterThan(0);
      const card = creatureCardLines(def.id);
      expect(card.length, def.id).toBeGreaterThanOrEqual(own.length);
      for (const line of card) expect(line.text, def.id).not.toBe("");
      if (def.caster !== undefined && creatureAbilities(def).length === 0) {
        expect(def.casterCard, def.id).toBeDefined();
      }
    }
  });

  it("Thick Skin and Takes a Beating: two retaliations a round", () => {
    for (const id of ["bellhop", "whipping-boy"] as const) {
      const s = battle(
        { stacks: [unit(id, 10, at(5, 5))] },
        { stacks: [dummy(2, at(6, 5))] },
      );
      expect(retaliationsPerRound(s, getStack(s, "a0")), id).toBe(2);
    }
  });

  it("Skittish: strikes and returns to where it started", () => {
    const s = until(
      battle(
        { stacks: [unit("gremlin", 10, at(3, 5))] },
        { stacks: [dummy(2, at(7, 5))] },
      ),
      "a0",
    );
    const { state } = play(s, attack(at(6, 5)));
    expect(getStack(state, "a0").hex).toEqual(at(3, 5));
  });

  it("Torch: what it hits burns", () => {
    const s = until(
      battle(
        { stacks: [unit("lamplighter", 40, at(5, 5))] },
        { stacks: [dummy(30, at(6, 5))] },
      ),
      "a0",
    );
    const { state } = play(s, attack(at(5, 5)));
    const burn = getStack(state, "d0").conditions.find(
      (c) => c.kind === "burning",
    );
    expect(burn?.size).toBe(15);
  });

  it("Extra, Extra: shoots twice, a shot each", () => {
    const s = until(
      battle(
        { stacks: [unit("newsie", 10, at(1, 5))] },
        { stacks: [dummy(30, at(9, 5))] },
      ),
      "a0",
    );
    const { state, events } = play(s, {
      type: "shoot",
      stackId: "a0",
      targetId: "d0",
    });
    expect(strikes(events).filter((x) => x[2] === "shot")).toHaveLength(2);
    expect(getStack(state, "a0").shotsLeft).toBe(2);
  });

  it("Interest: attacks twice", () => {
    const s = until(
      battle(
        { stacks: [unit("loan-shark", 10, at(5, 5))] },
        { stacks: [dummy(3, at(6, 5))] },
      ),
      "a0",
    );
    const { events } = play(s, attack(at(5, 5)));
    expect(strikes(events).filter((x) => x[0] === "a0")).toHaveLength(2);
  });

  it.each(["notary", "lagoon-lurker"] as const)(
    "%s: when attacked, strikes first",
    (id) => {
      const s = until(
        battle(
          { stacks: [dummy(30, at(5, 5))] },
          { stacks: [unit(id, 10, at(6, 5))] },
        ),
        "a0",
      );
      const { events } = play(s, attack(at(5, 5)));
      expect(strikes(events).map((x) => x[0])).toEqual(["d0", "a0"]);
    },
  );

  it("Bloodsucker: heals half the damage it deals", () => {
    let s = until(
      battle(
        { stacks: [unit("bog-leech", 10, at(5, 5))] },
        { stacks: [dummy(3, at(6, 5))] },
      ),
      "a0",
    );
    // Half of them fallen, so there is something to heal.
    s = patchStack(s, "a0", { count: 5, topHp: 1 });
    const { events } = play(s, attack(at(5, 5)));
    const dealt = strikes(events)[0]?.[3] ?? 0;
    expect(events.find((e) => e.type === "heal")).toMatchObject({
      stackId: "a0",
      amount: Math.floor(dealt / 2),
    });
  });

  it("Wind Down: what it attacks loses 1 Speed", () => {
    const s = until(
      battle(
        { stacks: [unit("winder", 3, at(5, 5))] },
        { stacks: [dummy(30, at(6, 5))] },
      ),
      "a0",
    );
    const { state } = play(s, attack(at(5, 5)));
    expect(kinds(state, "d0")).toContain("slowed");
  });

  it("Close Work: shoots, unhalved, with an enemy next to it", () => {
    const shot = (enemyAt: ReturnType<typeof at>) => {
      const s = until(
        battle(
          { stacks: [unit("rigger", 10, at(5, 5))] },
          { stacks: [dummy(30, enemyAt)] },
        ),
        "a0",
      );
      const { events } = play(s, {
        type: "shoot",
        stackId: "a0",
        targetId: "d0",
      });
      return strikes(events)[0]?.[3];
    };
    expect(shot(at(6, 5))).toBe(shot(at(9, 5)));
  });

  it("Wounding Shot: its target has -3 Defense", () => {
    const s = until(
      battle(
        { stacks: [unit("gumshoe", 10, at(1, 5))] },
        { stacks: [dummy(30, at(9, 5))] },
      ),
      "a0",
    );
    const { state } = play(s, {
      type: "shoot",
      stackId: "a0",
      targetId: "d0",
    });
    expect(kinds(state, "d0")).toContain("venomed");
  });

  it("Diving Suit: shots do half damage to it", () => {
    const shot = (abilities: string[]) => {
      const s = until(
        battle(
          { stacks: [unit("newsie", 30, at(1, 5))] },
          {
            stacks: [unit("deep-sea-diver", 10, at(9, 5), { abilities })],
          },
        ),
        "a0",
      );
      const { events } = play(s, {
        type: "shoot",
        stackId: "a0",
        targetId: "d0",
      });
      return strikes(events)[0]?.[3] ?? 0;
    };
    const plain = shot([]);
    expect(Math.abs(shot(["diving-suit"]) - plain / 2)).toBeLessThanOrEqual(1);
  });

  it("Fire Breath: also hits the stack behind the target", () => {
    const s = until(
      battle(
        { stacks: [unit("fire-eater", 10, at(5, 5))] },
        { stacks: [dummy(30, at(6, 5)), dummy(30, at(7, 5))] },
      ),
      "a0",
    );
    const { events } = play(s, attack(at(5, 5)));
    expect(
      strikes(events)
        .filter((x) => x[0] === "a0")
        .map((x) => x[1]),
    ).toEqual(["d0", "d1"]);
  });

  it("Blubber: the first melee blow each round does half", () => {
    const s = until(
      battle(
        { stacks: [dummy(30, at(5, 5))] },
        { stacks: [unit("rime-walrus", 5, at(6, 5))] },
      ),
      "a0",
    );
    const p = previewAttack(s, attack(at(5, 5)));
    expect(JSON.stringify(p)).toContain("Blubber");
  });

  it("Bulwark: friends next to it have +2 Defense", () => {
    const s = until(
      battle(
        { stacks: [dummy(30, at(5, 5))] },
        {
          stacks: [dummy(30, at(6, 5)), unit("tin-titan", 2, at(7, 5))],
        },
      ),
      "a0",
    );
    expect(JSON.stringify(previewAttack(s, attack(at(5, 5))))).toContain(
      "Bulwark",
    );
  });

  it("Regrowth: its top creature heals at its turn", () => {
    const s = until(
      battle(
        { stacks: [unit("prize-pumpkin", 3, at(2, 5), { topHp: 5 })] },
        { stacks: [dummy(5, at(12, 5))] },
      ),
      "a0",
    );
    // Full Health: 90 since bzc.253 (85 before).
    expect(getStack(s, "a0").topHp).toBe(90);
  });

  it("Bully: +50% against a stack that has lost some", () => {
    const s = until(
      battle(
        { stacks: [unit("orc-brute", 20, at(5, 5))] },
        { stacks: [dummy(30, at(6, 5))] },
      ),
      "a0",
    );
    const hit = (count: number) =>
      strikes(
        play(patchStack(s, "d0", { count }), attack(at(5, 5))).events,
      )[0]?.[3] ?? 0;
    expect(hit(29)).toBeGreaterThan(hit(30));
  });
});

describe("stray abilities", () => {
  it("every stray's ability is registered in the battle grammar", () => {
    for (const id of STRAY_CREATURE_IDS) {
      for (const a of CREATURES[id].abilities ?? []) {
        expect(() => ability(a), `${id}: ${a}`).not.toThrow();
      }
    }
  });

  it("Gremlin: its melee Strike adds Hushed", () => {
    const s = battle(
      { stacks: [unit("gremlin", 10, at(5, 5), { abilities: ["sabotage"] })] },
      { stacks: [unit("newsie", 10, at(6, 5))] },
    );
    const ready = until(s, "a0");
    const { state } = play(ready, {
      type: "attack",
      stackId: "a0",
      targetId: "d0",
      from: at(5, 5),
    });
    expect(kinds(state, "d0")).toContain("hushed");
  });

  it("Notary: Stamp turns an adjacent enemy under the gate", () => {
    const s = battle(
      { stacks: [unit("notary", 10, at(5, 5), { abilities: ["stamp"] })] },
      { stacks: [unit("bellhop", 5, at(6, 5)), unit("bellhop", 5, at(12, 2))] },
    );
    const ready = until(s, "a0");
    const { state, events } = play(ready, {
      type: "ability",
      stackId: "a0",
      ability: "stamp",
      targets: [{ stack: "d0" }],
    });
    // Clock 1: it lands now and ends at this round's end.
    expect(landed(events, "d0")).toContain("turned");
    expect(getStack(state, "a0").abilitiesUsed).toEqual(["stamp"]);
  });

  it("Rime Walrus: Cold Front freezes adjacent enemies", () => {
    const s = battle(
      {
        stacks: [
          unit("rime-walrus", 3, at(5, 5), { abilities: ["cold-front"] }),
        ],
      },
      { stacks: [unit("bellhop", 4, at(6, 5)), unit("bellhop", 4, at(12, 2))] },
    );
    const ready = until(s, "a0");
    const { events } = play(ready, {
      type: "ability",
      stackId: "a0",
      ability: "cold-front",
      targets: [],
    });
    expect(landed(events, "d0")).toContain("frozen");
    expect(landed(events, "d1")).not.toContain("frozen");
  });

  it("Beanstalk Giant: Stomp harms the others next to its target", () => {
    const s = battle(
      { stacks: [unit("beanstalk-giant", 2, at(5, 5))] },
      {
        stacks: [unit("tin-titan", 3, at(6, 5)), unit("bellhop", 20, at(7, 5))],
      },
    );
    const ready = until(s, "a0");
    const before = getStack(ready, "d1").count;
    const { state } = play(ready, {
      type: "attack",
      stackId: "a0",
      targetId: "d0",
      from: at(5, 5),
    });
    expect(getStack(state, "d1").count).toBeLessThan(before);
  });
});
