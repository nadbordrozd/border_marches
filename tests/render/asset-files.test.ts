/** Loading the map's packed files: progress, failures, fetching ahead. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AHEAD_AT_ONCE,
  AssetFiles,
  FilesFailedError,
  STALL_MS,
  packedFile,
} from "../../src/render/map/asset-files.ts";

const GRASS = "ground-grass";
const SNOW = "ground-snow";
const SAND = "ground-sand";

/** A server whose answers the test gives, by file name. */
function server() {
  const asked: string[] = [];
  const waiting = new Map<string, (r: Response | Error) => void>();
  const nameOf = (url: string): string =>
    /packed\/(.+)\.webp/.exec(url)?.[1] ?? url;
  const files = new AssetFiles("/base/", (url, { signal }) => {
    asked.push(url);
    return new Promise((resolve, reject) => {
      signal.addEventListener("abort", () => reject(new Error("aborted")));
      waiting.set(nameOf(url), (r) =>
        r instanceof Error ? reject(r) : resolve(r),
      );
    });
  });
  const answer = async (name: string, r: Response | Error): Promise<void> => {
    await vi.waitFor(() => expect(waiting.has(name)).toBe(true));
    waiting.get(name)?.(r);
    waiting.delete(name);
  };
  const whole = (name: string): Response =>
    new Response(new Uint8Array(packedFile(name).bytes));
  return { asked, files, answer, whole, names: () => asked.map(nameOf) };
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("AssetFiles", () => {
  it("loads each file once and tells the bytes that came", async () => {
    const s = server();
    const seen: [number, number][] = [];
    const total = packedFile(GRASS).bytes + packedFile(SNOW).bytes;
    const loading = s.files.load([GRASS, SNOW], (r, t) => seen.push([r, t]));
    await s.answer(GRASS, s.whole(GRASS));
    await s.answer(SNOW, s.whole(SNOW));
    const blobs = await loading;
    expect(blobs.get(GRASS)?.size).toBe(packedFile(GRASS).bytes);
    expect(seen[0]).toEqual([0, total]);
    expect(seen.at(-1)).toEqual([total, total]);
    expect(seen.map(([r]) => r)).toEqual(
      seen.map(([r]) => r).sort((a, b) => a - b),
    );
    await s.files.load([GRASS]);
    expect(s.asked).toHaveLength(2);
    expect(s.asked[0]).toBe(
      `/base/${packedFile(GRASS).path}?v=${packedFile(GRASS).hash}`,
    );
  });

  it("names what failed, keeps the rest, asks again only for that", async () => {
    const s = server();
    const loading = s.files.load([GRASS, SNOW, SAND]);
    const failure = loading.catch((error: unknown) => error);
    await s.answer(GRASS, s.whole(GRASS));
    await s.answer(SNOW, new Response("gone", { status: 404 }));
    // A body cut short is a failure too.
    await s.answer(SAND, new Response(new Uint8Array(10)));
    const error = await failure;
    expect(error).toBeInstanceOf(FilesFailedError);
    expect([...(error as FilesFailedError).names].sort()).toEqual([SAND, SNOW]);
    expect(s.files.progress([GRASS, SNOW, SAND]).received).toBe(
      packedFile(GRASS).bytes,
    );
    const again = s.files.load([GRASS, SNOW, SAND]);
    await s.answer(SNOW, s.whole(SNOW));
    await s.answer(SAND, s.whole(SAND));
    expect([...(await again).keys()].sort()).toEqual([GRASS, SAND, SNOW]);
    expect(s.names()).toEqual([GRASS, SNOW, SAND, SNOW, SAND]);
  });

  it("gives up on a download that stops coming", async () => {
    vi.useFakeTimers();
    const s = server();
    const failure = s.files.load([GRASS]).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(STALL_MS + 1);
    expect(await failure).toBeInstanceOf(FilesFailedError);
  });

  it("fetches ahead a few at a time; a load joins what is on its way", async () => {
    const s = server();
    const land = ["land-grass", "land-snow"];
    s.files.fetchAhead([GRASS, SNOW, SAND, ...land]);
    await vi.waitFor(() => expect(s.asked).toHaveLength(AHEAD_AT_ONCE));
    await s.answer(GRASS, s.whole(GRASS));
    await vi.waitFor(() => expect(s.names()).toEqual([GRASS, SNOW, SAND]));
    // The game starts: what it does not need is no longer fetched.
    s.files.fetchAhead([]);
    const loading = s.files.load([SNOW, "common"]);
    await s.answer(SNOW, s.whole(SNOW));
    await s.answer("common", s.whole("common"));
    await loading;
    await s.answer(SAND, s.whole(SAND));
    await s.files.load([SAND]);
    expect(s.names()).toEqual([GRASS, SNOW, SAND, "common"]);
  });
});
