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
