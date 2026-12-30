/**
 * Everything the game drew without a picture of its own (bead
 * border_marches-bzc.321.2): a stand-in, or nothing where something should
 * be. The game goes on; the browser checks read the list from the window
 * (tests/ui/screen-audit.mjs) and fail when it is not empty.
 */
const missing: string[] = [];

declare global {
  interface Window {
    __bmMissingArt?: readonly string[];
  }
}
if (typeof window !== "undefined") window.__bmMissingArt = missing;

/** Notes that `what` was drawn without its art, once. */
export function artMissing(what: string): void {
  if (!missing.includes(what)) missing.push(what);
}
