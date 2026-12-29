/** Draws a random map's picture off the page's thread (random-map.ts). */
import { randomMapPicture } from "./random-map.ts";
import type { RandomMapChoice } from "./random-map.ts";

addEventListener("message", (e: MessageEvent<RandomMapChoice>) => {
  postMessage(randomMapPicture(e.data));
});
