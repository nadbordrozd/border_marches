/** Types of pixel-size.mjs, for tests/assets/pixel-size.test.ts. */
export interface Raster {
  readonly width: number;
  readonly height: number;
  /** RGBA, 8 bits a channel, row-major. */
  readonly data: Uint8Array;
}

export interface PixelSize {
  /** 1 for art drawn on its own grid, else the enlargement's period. */
  readonly size: number;
  readonly strength: number;
  /** False when the raster has too few colour edges to judge. */
  readonly judged: boolean;
}

export const PIXEL_SIZE: {
  readonly strength: number;
  readonly minEdges: number;
  readonly edge: number;
};

export function pixelSize(raster: Raster): PixelSize;
export function pixelSizeOfFile(file: string): PixelSize;
export function pngFiles(at: string): string[];
