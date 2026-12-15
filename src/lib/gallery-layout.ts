import type { ThumbnailSize } from '../types';

// Phones keep two columns (one at the largest size); wider screens scale with the tile size.
export function getColumnCount(thumbnailSize: ThumbnailSize): number {
  const width = window.innerWidth;
  const multiplier = { small: 1.5, medium: 1, large: 0.67 }[thumbnailSize];
  if (width >= 1536) return Math.max(2, Math.round(5 * multiplier));
  if (width >= 1280) return Math.max(2, Math.round(4 * multiplier));
  if (width >= 1024) return Math.max(2, Math.round(3 * multiplier));
  if (width >= 640) return Math.max(1, Math.round(2.5 * multiplier));
  return thumbnailSize === 'large' ? 1 : 2;
}

/** Gap between tiles as a share of column width, so column heights compare in one unit. */
export const GAP_RATIO = 0.06;

/** How many images before the full size a segment may end, to finish with even columns. */
const CUT_WINDOW = 10;

/**
 * Splits images into masonry segments of up to `size`. Each full segment ends at the point
 * in its last CUT_WINDOW images where shortest-column placement leaves the columns most even,
 * so the row of content after it does not sit under a ragged edge.
 * `ratioOf` gives height / width for an image.
 */
export function splitSegments<T>(images: T[], size: number, columns: number, ratioOf: (image: T) => number) {
  const closed: T[][] = [];
  let start = 0;
  while (images.length - start >= size) {
    const heights: number[] = new Array(columns).fill(0);
    let bestEnd = start + size;
    let bestSpread = Infinity;
    for (let i = start; i < start + size; i += 1) {
      const column = heights.indexOf(Math.min(...heights));
      heights[column] += ratioOf(images[i]) + GAP_RATIO;
      const end = i + 1;
      if (end >= start + size - CUT_WINDOW) {
        const spread = Math.max(...heights) - Math.min(...heights);
        if (spread <= bestSpread) {
          bestSpread = spread;
          bestEnd = end;
        }
      }
    }
    closed.push(images.slice(start, bestEnd));
    start = bestEnd;
  }
  return { closed, open: images.slice(start) };
}
