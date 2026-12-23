import { useMemo, useRef } from 'react';
import { Download, Heart } from 'lucide-react';
import type { ThumbnailSize, WallpaperImage } from '../types';
import { ProgressiveImage } from './ProgressiveImage';
import { GAP_RATIO } from '../lib/gallery-layout';
import { useColumnCount } from '../hooks/useColumnCount';
import { knownRatio, ratioFor, recordRatio } from '../lib/aspect-ratios';
import { fileExtension, formatBytes } from '../lib/filters';
import { cn } from '../lib/utils';
import { ui } from '../lib/ui';

export interface GalleryActions {
  onImageClick: (image: WallpaperImage) => void;
  onDownload: (image: WallpaperImage) => void;
  isSaved: (image: WallpaperImage) => boolean;
  onToggleSaved: (image: WallpaperImage) => void;
}

interface VirtualMasonryGalleryProps extends GalleryActions {
  images: WallpaperImage[];
  thumbnailSize: ThumbnailSize;
  /** Line up the column bottoms, for a segment with content right below it. */
  evenEnd?: boolean;
}

/** Tiles at the end of each column that may grow to line up the bottoms. */
const GROW_TILES = 3;
/** Most a growing tile may stretch, as a share of column width, before the segment stays ragged. */
const MAX_GROW = 0.3;

/** Whether the column ends can be lined up by stretching their last tiles a little. */
function canEvenEnd(columns: WallpaperImage[][]): boolean {
  const heights = columns.map((column) => column.reduce((sum, image) => sum + ratioFor(image.url) + GAP_RATIO, 0));
  const tallest = Math.max(...heights);
  return columns.every((column, index) => {
    if (column.length === 0) return false;
    return (tallest - heights[index]) / Math.min(GROW_TILES, column.length) <= MAX_GROW;
  });
}

const roundButton = `${ui.focus} tap-target pointer-events-auto grid h-9 w-9 place-items-center rounded-full bg-white/90 text-zinc-900 transition hover:scale-105 hover:bg-white`;

function Pin({ image, actions, grow }: { image: WallpaperImage; actions: GalleryActions; grow: boolean }) {
  const saved = actions.isSaved(image);
  return (
    <div className={cn('pin group relative overflow-hidden rounded-2xl bg-muted', grow && 'flex flex-1 flex-col')}>
      <ProgressiveImage
        fill={grow}
        thumbnail={image.thumbnailUrl}
        alt={image.name}
        ratio={grow ? ratioFor(image.url) : knownRatio(image.url)}
        onSize={(width, height) => recordRatio(image.url, width, height)}
      />
      <button
        type="button"
        onClick={() => actions.onImageClick(image)}
        aria-label={`Open ${image.name}`}
        className={`${ui.focus} absolute inset-0 cursor-zoom-in bg-black/0 transition-colors group-hover:bg-black/25 touch:active:bg-black/25`}
      />
      <div className="pin-overlay pointer-events-none absolute inset-0 flex flex-col justify-between p-2.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => actions.onToggleSaved(image)}
            aria-pressed={saved}
            aria-label={saved ? `Remove ${image.name} from saved` : `Save ${image.name}`}
            className={cn(roundButton, 'pin-save', saved && 'bg-red-500 text-white hover:bg-red-500')}
          >
            <Heart className={cn('w-4 h-4', saved && 'fill-current')} />
          </button>
          <button type="button" onClick={() => actions.onDownload(image)} aria-label={`Download ${image.name}`} className={cn(roundButton, 'pin-hover-only')}>
            <Download className="w-4 h-4" />
          </button>
        </div>
        <div className="pin-hover-only flex items-end justify-between gap-2 text-white">
          <span className="truncate text-[13px] font-semibold drop-shadow">{image.name.replace(/\.[^.]+$/, '')}</span>
          <span className="shrink-0 rounded-full bg-black/55 px-2 py-1 font-mono text-[10.5px] leading-none backdrop-blur">
            {fileExtension(image).toUpperCase()} · {formatBytes(image.size)}
          </span>
        </div>
      </div>
    </div>
  );
}

interface Placement {
  columns: number;
  order: string[];
  columnOf: Map<string, number>;
}

/**
 * Puts each new image in the shortest column, measured with the shapes of images that already loaded.
 * A placed image keeps its column, so appending a page never moves what is on screen.
 * A new filter or column count starts a fresh layout.
 */
function useBalancedColumns(images: WallpaperImage[], columns: number): WallpaperImage[][] {
  const placement = useRef<Placement>({ columns, order: [], columnOf: new Map() });
  return useMemo(() => {
    const previous = placement.current;
    const extendsPrevious = previous.columns === columns
      && previous.order.length <= images.length
      && previous.order.every((path, index) => images[index].path === path);
    const columnOf = extendsPrevious ? previous.columnOf : new Map<string, number>();

    const cols: WallpaperImage[][] = Array.from({ length: columns }, () => []);
    const heights: number[] = new Array(columns).fill(0);
    for (const image of images) {
      let column = columnOf.get(image.path);
      if (column === undefined) {
        column = heights.indexOf(Math.min(...heights));
        columnOf.set(image.path, column);
      }
      cols[column].push(image);
      heights[column] += ratioFor(image.url) + GAP_RATIO;
    }

    placement.current = { columns, order: images.map((image) => image.path), columnOf };
    return cols;
  }, [images, columns]);
}

export function VirtualMasonryGallery({ images, thumbnailSize, evenEnd = false, ...actions }: VirtualMasonryGalleryProps) {
  const columns = useColumnCount(thumbnailSize);
  const columnedImages = useBalancedColumns(images, columns);
  const even = evenEnd && canEvenEnd(columnedImages);

  return (
    <div className={cn('flex gap-2.5 sm:gap-4', even ? 'items-stretch' : 'items-start')}>
      {columnedImages.map((column, columnIndex) => (
        <div key={columnIndex} className="flex min-w-0 flex-1 flex-col gap-2.5 sm:gap-4">
          {column.map((image, index) => (
            <Pin key={image.path} image={image} actions={actions} grow={even && index >= column.length - GROW_TILES} />
          ))}
        </div>
      ))}
    </div>
  );
}
