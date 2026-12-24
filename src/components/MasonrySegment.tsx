import { memo } from 'react';
import { useInView } from 'react-intersection-observer';
import { Download, Heart } from 'lucide-react';
import type { WallpaperImage } from '../types';
import { ProgressiveImage } from './ProgressiveImage';
import type { FeedSegment, PlacedTile } from '../lib/gallery-layout';
import { recordRatio } from '../lib/aspect-ratios';
import { fileExtension, formatBytes } from '../lib/filters';
import { wallpaperKey } from '../lib/identity';
import { cn } from '../lib/utils';
import { ui } from '../lib/ui';

export interface GalleryActions {
  onImageClick: (image: WallpaperImage) => void;
  onDownload: (image: WallpaperImage) => void;
  onToggleSaved: (image: WallpaperImage) => void;
}

interface MasonrySegmentProps {
  segment: FeedSegment;
  columns: number;
  isSaved: (image: WallpaperImage) => boolean;
  actions: GalleryActions;
}

/** Tiles further than this from the screen are taken off the page, so a long scroll stays light. */
const KEEP_MOUNTED = '2000px 0px';

const roundButton = `${ui.focus} tap-target pointer-events-auto grid h-9 w-9 place-items-center rounded-full bg-white/90 text-zinc-900 transition hover:scale-105 hover:bg-white`;

interface PinProps {
  image: WallpaperImage;
  ratio: number;
  grows: boolean;
  saved: boolean;
  actions: GalleryActions;
}

const Pin = memo(function Pin({ image, ratio, grows, saved, actions }: PinProps) {
  return (
    <div data-tile={wallpaperKey(image)} className={cn('pin group relative overflow-hidden rounded-2xl bg-muted', grows && 'flex flex-1 flex-col')}>
      <ProgressiveImage
        grows={grows}
        thumbnail={image.thumbnailUrl}
        alt={image.name}
        ratio={ratio}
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
});

/** Takes the exact height of a column of tiles, so the page keeps its length without them. */
function ColumnSpacer({ tiles }: { tiles: PlacedTile[] }) {
  if (!tiles.length) return null;
  const ratio = tiles.reduce((sum, tile) => sum + tile.ratio, 0);
  return (
    <div style={{ paddingBottom: `calc(${tiles.length - 1} * var(--tile-gap))` }}>
      <div style={{ aspectRatio: `1 / ${ratio}` }} />
    </div>
  );
}

/** One block of the masonry feed. Its tiles exist only while it is near the screen. */
export const MasonrySegment = memo(function MasonrySegment({ segment, columns, isSaved, actions }: MasonrySegmentProps) {
  const { ref, inView, entry } = useInView({ rootMargin: KEEP_MOUNTED, initialInView: true });
  // Removing the focused tile would send keyboard users back to the top of the page.
  const mounted = inView || Boolean(entry?.target.contains(document.activeElement));
  const byColumn = Array.from({ length: columns }, (_, column) => segment.tiles.filter((tile) => tile.column === column));

  return (
    <div ref={ref} className={cn('flex gap-[var(--tile-gap)] [--tile-gap:10px] sm:[--tile-gap:16px]', segment.even ? 'items-stretch' : 'items-start')}>
      {byColumn.map((tiles, column) => (
        <div key={column} className="flex min-w-0 flex-1 flex-col gap-[var(--tile-gap)]">
          {mounted
            ? tiles.map(({ image, ratio, grows }) => (
              <Pin key={wallpaperKey(image)} image={image} ratio={ratio} grows={grows} saved={isSaved(image)} actions={actions} />
            ))
            : <ColumnSpacer tiles={tiles} />}
        </div>
      ))}
    </div>
  );
});
