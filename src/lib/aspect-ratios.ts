/**
 * Thumbnail shapes learned as images load. The GitHub tree API has no image
 * dimensions, so the masonry layout uses these to fill the shortest column.
 * Ratios are height / width, keyed by the original image URL.
 */
const ratios = new Map<string, number>();

/** Most wallpapers are 16:9, so unknown images are placed as if they were. */
export const DEFAULT_RATIO = 9 / 16;

export function ratioFor(imageUrl: string): number {
  return ratios.get(imageUrl) ?? DEFAULT_RATIO;
}

export function knownRatio(imageUrl: string): number | undefined {
  return ratios.get(imageUrl);
}

export function recordRatio(imageUrl: string, width: number, height: number): void {
  if (width > 0 && height > 0) ratios.set(imageUrl, height / width);
}
