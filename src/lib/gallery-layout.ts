import type { ThumbnailSize, WallpaperImage } from '../types';
import { wallpaperKey } from './identity';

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
const GAP_RATIO = 0.06;

/** How many images before the full size a segment may end, to finish with even columns. */
const CUT_WINDOW = 10;

/**
 * How many of a segment's last images wait off the page until it closes. Only these may stretch
 * to level the columns, so a wide screen needs several for each column.
 */
function heldBack(columns: number): number {
  return Math.max(30, columns * 5);
}

/** Tiles at the end of each column that may grow to line up the bottoms. */
const GROW_TILES = 3;
/** Most a growing tile may stretch, as a share of column width, before the segment stays ragged. */
const MAX_GROW = 0.3;
/** A column this close to the tallest one, as a share of column width, already looks even. */
const EVEN_ENOUGH = 0.02;

export interface PlacedTile {
  image: WallpaperImage;
  column: number;
  /** Height / width the tile keeps, even when a slow thumbnail later turns out to have another shape. */
  ratio: number;
  /** Whether the tile may stretch so its column ends level with the others. */
  grows: boolean;
}

/** One masonry block. A closed segment ended on its best cut and never changes again. */
export interface FeedSegment {
  tiles: PlacedTile[];
  closed: boolean;
  /** The column bottoms line up. */
  even: boolean;
}

export interface FeedLayout {
  columns: number;
  segments: FeedSegment[];
}

interface LayoutOptions {
  columns: number;
  segmentSize: number;
  /** More images will follow, so the last ones wait until the segment they end can be cut. */
  hasMore: boolean;
  /** Height / width of an image. */
  ratioOf: (image: WallpaperImage) => number;
}

function columnHeights(tiles: PlacedTile[], columns: number): number[] {
  const heights: number[] = new Array(columns).fill(0);
  for (const tile of tiles) heights[tile.column] += tile.ratio + GAP_RATIO;
  return heights;
}

/** Adds each image to the shortest column. */
function placeAfter(tiles: PlacedTile[], images: WallpaperImage[], { columns, ratioOf }: LayoutOptions): PlacedTile[] {
  const heights = columnHeights(tiles, columns);
  const added = images.map((image) => {
    const column = heights.indexOf(Math.min(...heights));
    const ratio = ratioOf(image);
    heights[column] += ratio + GAP_RATIO;
    return { image, column, ratio, grows: false };
  });
  return [...tiles, ...added];
}

/** Where the columns are most even, among the ends that keep every tile already on the page. */
function bestCut(tiles: PlacedTile[], firstEnd: number, columns: number): number {
  let best = tiles.length;
  let bestSpread = Infinity;
  for (let end = firstEnd; end <= tiles.length; end += 1) {
    const heights = columnHeights(tiles.slice(0, end), columns);
    const spread = Math.max(...heights) - Math.min(...heights);
    if (spread <= bestSpread) {
      bestSpread = spread;
      best = end;
    }
  }
  return best;
}

/** Closes a segment, stretching only tiles that were not on the page yet, so nothing visible moves. */
function closeSegment(tiles: PlacedTile[], onPage: number, columns: number): FeedSegment {
  const heights = columnHeights(tiles, columns);
  const tallest = Math.max(...heights);
  const growing = new Set<PlacedTile>();
  const even = heights.every((height, column) => {
    const missing = tallest - height;
    const last = tiles.slice(onPage).filter((tile) => tile.column === column).slice(-GROW_TILES);
    last.forEach((tile) => growing.add(tile));
    return missing <= EVEN_ENOUGH || missing <= last.length * MAX_GROW;
  });
  return { closed: true, even, tiles: even ? tiles.map((tile) => (growing.has(tile) ? { ...tile, grows: true } : tile)) : tiles };
}

/** The same layout showing the current image objects, or null when the list is no longer the same images in order. */
function carryOver(layout: FeedLayout, images: WallpaperImage[], columns: number): FeedLayout | null {
  if (layout.columns !== columns) return null;
  const segments: FeedSegment[] = [];
  let index = 0;
  for (const segment of layout.segments) {
    const current = images.slice(index, index + segment.tiles.length);
    index += segment.tiles.length;
    if (current.length < segment.tiles.length) return null;
    if (segment.tiles.every((tile, i) => tile.image === current[i])) {
      segments.push(segment);
      continue;
    }
    if (!segment.tiles.every((tile, i) => wallpaperKey(tile.image) === wallpaperKey(current[i]))) return null;
    segments.push({ ...segment, tiles: segment.tiles.map((tile, i) => ({ ...tile, image: current[i] })) });
  }
  return { columns, segments };
}

/**
 * Lays out the feed in masonry segments of up to `segmentSize`. A placed tile keeps its segment,
 * column and shape, so new pages never move what is on the page. Closed segments keep their
 * identity between calls. A different list or column count starts a fresh layout.
 */
export function extendLayout(previous: FeedLayout | null, images: WallpaperImage[], options: LayoutOptions): FeedLayout {
  const { columns, segmentSize, hasMore } = options;
  const segments = (previous && carryOver(previous, images, columns)?.segments.slice()) ?? [];
  const last = segments.at(-1);
  let open = last && !last.closed ? segments.pop()!.tiles : [];
  let start = segments.reduce((sum, segment) => sum + segment.tiles.length, 0);

  while (images.length - start >= segmentSize) {
    const full = placeAfter(open, images.slice(start + open.length, start + segmentSize), options);
    const end = bestCut(full, Math.max(segmentSize - CUT_WINDOW, open.length), columns);
    segments.push(closeSegment(full.slice(0, end), open.length, columns));
    start += end;
    open = [];
  }

  const until = hasMore ? Math.min(images.length, start + segmentSize - heldBack(columns)) : images.length;
  const added = images.slice(start + open.length, until);
  if (added.length) segments.push({ closed: false, even: false, tiles: placeAfter(open, added, options) });
  else if (last && open.length) segments.push(last);
  return { columns, segments };
}
