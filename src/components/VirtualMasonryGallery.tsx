import { useEffect, useMemo, useState } from 'react';
import { Download, Heart } from 'lucide-react';
import type { ThumbnailSize, WallpaperImage } from '../types';
import { ProgressiveImage } from './ProgressiveImage';
import { getColumnCount } from '../lib/gallery-layout';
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
}

function useColumnCount(thumbnailSize: ThumbnailSize): number {
  const [columns, setColumns] = useState(() => getColumnCount(thumbnailSize));
  useEffect(() => {
    const update = () => setColumns(getColumnCount(thumbnailSize));
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [thumbnailSize]);
  return columns;
}

const roundButton = `${ui.focus} pointer-events-auto grid h-9 w-9 place-items-center rounded-full bg-white/90 text-zinc-900 transition hover:scale-105 hover:bg-white`;

function Pin({ image, actions }: { image: WallpaperImage; actions: GalleryActions }) {
  const saved = actions.isSaved(image);
  return (
    <div className="pin group relative overflow-hidden rounded-2xl bg-muted">
      <ProgressiveImage thumbnail={image.thumbnailUrl} alt={image.name} />
      <button
        type="button"
        onClick={() => actions.onImageClick(image)}
        aria-label={`Open ${image.name}`}
        className={`${ui.focus} absolute inset-0 cursor-zoom-in bg-black/0 transition-colors group-hover:bg-black/25`}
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

/** Masonry columns filled round-robin, so appending a page never reshuffles what is on screen. */
export function VirtualMasonryGallery({ images, thumbnailSize, ...actions }: VirtualMasonryGalleryProps) {
  const columns = useColumnCount(thumbnailSize);

  const columnedImages = useMemo(() => {
    const cols: WallpaperImage[][] = Array.from({ length: columns }, () => []);
    images.forEach((image, index) => cols[index % columns].push(image));
    return cols;
  }, [images, columns]);

  return (
    <div className="flex items-start gap-2.5 sm:gap-4">
      {columnedImages.map((column, columnIndex) => (
        <div key={columnIndex} className="flex min-w-0 flex-1 flex-col gap-2.5 sm:gap-4">
          {column.map((image) => <Pin key={image.path} image={image} actions={actions} />)}
        </div>
      ))}
    </div>
  );
}
