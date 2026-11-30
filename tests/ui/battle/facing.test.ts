/**
 * Battle facing (bead bzc.207): stacks look toward the enemy side at rest,
 * turn toward the hex they walk to and the stack they strike, and turn back
 * when the action ends.
 */
import { describe, expect, it } from "vitest";
import { applyAction, legalActions } from "../../../src/core/battle/index.ts";
import {
  createScene,
  faceToward,
  homeFacing,
} from "../../../src/render/battle/scene.ts";
import type { Facing } from "../../../src/render/battle/scene.ts";
import { Animator } from "../../../src/ui/battle/animate.ts";
import { at, battle, unit } from "./helpers.ts";

describe("battle facing", () => {
  it("attackers look right and defenders left at rest", () => {
    expect(homeFacing("attacker")).toBe("right");
    expect(homeFacing("defender")).toBe("left");
    const scene = createScene(
      battle([unit("raptor", 7, at(2, 5))], [unit("orc-brute", 9, at(8, 5))]),
    );
    const facings = [...scene.units.values()].map((u) => [u.side, u.facing]);
    expect(facings).toEqual([
      ["attacker", "right"],
      ["defender", "left"],
    ]);
  });

  it("turns toward a point, and not for one straight above or below", () => {
    const scene = createScene(
      battle([unit("raptor", 7, at(2, 5))], [unit("orc-brute", 9, at(8, 5))]),
    );
    const u = [...scene.units.values()][0];
    if (!u) throw new Error("no unit");
    faceToward(u, u.x - 40);
    expect(u.facing).toBe("left");
    faceToward(u, u.x);
    expect(u.facing).toBe("left");
    faceToward(u, u.x + 40);
    expect(u.facing).toBe("right");
  });

  it("a stack striking backwards turns to its target, then back", async () => {
    // The attacker stands right of the defender: its blow goes left.
    const before = {
      ...battle(
        [unit("raptor", 7, at(6, 5))],
        [unit("orc-brute", 9, at(4, 5))],
      ),
      activeStackId: "a0",
    };
    const attack = legalActions(before).find(
      (a) => a.type === "attack" && a.stackId === "a0",
    );
    if (!attack) throw new Error("no attack");
    const step = applyAction(before, attack);
    const scene = createScene(before);
    const animator = new Animator(scene, {
      onTurn() {},
      onRound() {},
      onLog() {},
    });
    const seen = new Set<Facing>();
    let done = false;
    const p = animator
      .play(step.events, before, step.state, attack)
      .then(() => {
        done = true;
      });
    for (let t = 16; !done && t < 20000; t += 16) {
      scene.now = t;
      animator.tick(t);
      const a0 = scene.units.get("a0");
      if (a0) seen.add(a0.facing);
      for (let i = 0; i < 6; i++) await Promise.resolve();
    }
    await p;
    expect(seen.has("left")).toBe(true);
    for (const u of scene.units.values())
      expect(u.facing, u.id).toBe(homeFacing(u.side));
  });
});
