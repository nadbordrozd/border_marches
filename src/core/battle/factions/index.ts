/**
 * Registers the battle content of the v0.2 factions (abilities, condition
 * kinds, acts and effects) in the battle registries: the Realm, the
 * Restless, the Goblin Horde, the Candy Kingdom, the Deepforge and the Lost
 * World (data and rules; not playable until its integration bead).
 * Imported for its side effect by src/core/battle/index.ts.
 */

import { registerCandy } from "./candy.ts";
import { registerStampede } from "./common.ts";
import { registerDwarves } from "./dwarves.ts";
import { registerGoblins } from "./goblins.ts";
import { registerLostWorld } from "./lostworld.ts";
import { registerHumans } from "./humans.ts";
import { registerUndead } from "./undead.ts";

registerStampede();
registerHumans();
registerUndead();
registerGoblins();
registerCandy();
registerDwarves();
registerLostWorld();

export { commandBonus, commandC } from "./common.ts";
export { CHAPEL_OF_OATHS } from "./humans.ts";
export { LAUNCH_RAMP, lineDirection } from "./goblins.ts";
export { reelInLimits } from "./candy.ts";
export { SHELL_EFFECT, isMachine, pendingShells } from "./dwarves.ts";
export {
  STAMPING_GROUND,
  runningStartCap,
  spearTossTarget,
  tameGate,
} from "./lostworld.ts";
export type { PendingShell } from "./dwarves.ts";
