/**
 * The map's packed files over the network (bead border_marches-bzc.284):
 * which are here, how many bytes of the wanted ones have come, and what
 * failed. A file is fetched once a page and kept; one that failed is asked
 * for again by the next load. The names are those of packs.ts, the
 * addresses, sizes and hashes of src/assets/map-packs.json.
 */
import PACKS from "../../assets/map-packs.json";

/** Where a sprite lies on its sheet: x, y, w, h. */
export type SpriteBox = readonly [number, number, number, number];

export interface PackedFile {
  /** Relative to public/. */
  readonly path: string;
  /** Of its bytes: a new file gets a new address, never a stale copy. */
  readonly hash: string;
  readonly bytes: number;
  /** A sheet's sprites by manifest key. */
  readonly sprites?: Readonly<Record<string, SpriteBox>>;
  /** A texture's PNG, relative to public/. */
  readonly source?: string;
}

export const PACKED_FILES = PACKS.files as unknown as Readonly<
  Record<string, PackedFile>
>;

export function packedFile(name: string): PackedFile {
  const file = PACKED_FILES[name];
  if (file === undefined) throw new Error(`map renderer: no packed ${name}`);
  return file;
}

/** The files that did not come; the next load asks for them again. */
export class FilesFailedError extends Error {
  constructor(readonly names: readonly string[]) {
    super(`Could not load ${names.join(", ")}`);
    this.name = "FilesFailedError";
  }
}

export type Progress = (received: number, total: number) => void;

/** A download with no new bytes for this long has failed. */
export const STALL_MS = 20_000;
/** Files fetched ahead of need go out this many at a time. */
export const AHEAD_AT_ONCE = 2;

interface Entry {
  received: number;
  readonly blob: Promise<Blob>;
}

export type Fetch = (
  url: string,
  init: { signal: AbortSignal },
) => Promise<Response>;

/** The packed files of one page; `base` is Vite's BASE_URL. */
export class AssetFiles {
  private readonly entries = new Map<string, Entry>();
  private readonly watchers = new Set<() => void>();
  private ahead: string[] = [];
  private aheadRunning = 0;

  constructor(
    private readonly base: string,
    private readonly fetchFile: Fetch = (url, init) => fetch(url, init),
  ) {}

  /** The bytes of these files that are here, and how many they are. */
  progress(names: readonly string[]): { received: number; total: number } {
    let received = 0;
    let total = 0;
    for (const name of names) {
      const { bytes } = packedFile(name);
      total += bytes;
      received += Math.min(bytes, this.entries.get(name)?.received ?? 0);
    }
    return { received, total };
  }

  /**
   * Loads all of these files at once, telling `onProgress` as bytes come.
   * Rejects with a {@link FilesFailedError} once every one has come or
   * failed, so a retry asks only for what is missing.
   */
  async load(
    names: readonly string[],
    onProgress?: Progress,
  ): Promise<Map<string, Blob>> {
    const tell = (): void => {
      const { received, total } = this.progress(names);
      onProgress?.(received, total);
    };
    this.watchers.add(tell);
    tell();
    try {
      const blobs = new Map<string, Blob>();
      const failed: string[] = [];
      await Promise.all(
        names.map(async (name) => {
          try {
            blobs.set(name, await this.start(name).blob);
          } catch (error) {
            console.error(error);
            failed.push(name);
          }
        }),
      );
      if (failed.length > 0) throw new FilesFailedError(failed);
      return blobs;
    } finally {
      this.watchers.delete(tell);
    }
  }

  /**
   * Fetches files ahead of need (the menu, while the player chooses), a few
   * at a time in this order; a call replaces what an earlier one has not
   * started. Failures are left for {@link load} to report.
   */
  fetchAhead(names: readonly string[]): void {
    this.ahead = names.filter((name) => !this.entries.has(name));
    while (this.aheadRunning < AHEAD_AT_ONCE && this.ahead.length > 0)
      void this.nextAhead();
  }

  private async nextAhead(): Promise<void> {
    this.aheadRunning += 1;
    try {
      for (;;) {
        const name = this.ahead.shift();
        if (name === undefined) return;
        await this.start(name).blob.catch(() => undefined);
      }
    } finally {
      this.aheadRunning -= 1;
    }
  }

  private start(name: string): Entry {
    const have = this.entries.get(name);
    if (have !== undefined) return have;
    const entry: Entry = {
      received: 0,
      // A microtask later, so that `entry` is there for the bytes to count.
      blob: Promise.resolve().then(() =>
        this.download(name, (received) => {
          entry.received = received;
          for (const tell of this.watchers) tell();
        }),
      ),
    };
    this.entries.set(name, entry);
    entry.blob.catch(() => {
      this.entries.delete(name);
      for (const tell of this.watchers) tell();
    });
    return entry;
  }

  private async download(
    name: string,
    onBytes: (received: number) => void,
  ): Promise<Blob> {
    const file = packedFile(name);
    const url = `${this.base}${file.path}?v=${file.hash}`;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const alive = (): void => {
      clearTimeout(timer);
      timer = setTimeout(() => abort.abort(), STALL_MS);
    };
    alive();
    try {
      const response = await this.fetchFile(url, { signal: abort.signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      if (response.body === null) return await response.blob();
      const reader = response.body.getReader();
      const parts: BlobPart[] = [];
      let received = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        alive();
        parts.push(value);
        received += value.length;
        onBytes(received);
      }
      // A connection cut short can end a body early without an error.
      if (received !== file.bytes)
        throw new Error(`${received} of ${file.bytes} bytes`);
      return new Blob(parts, { type: "image/webp" });
    } catch (error) {
      throw new Error(`map renderer: cannot load ${url}`, { cause: error });
    } finally {
      clearTimeout(timer);
    }
  }
}
