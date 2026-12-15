import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, ExternalLink, Heart, Link2, Loader2, X } from 'lucide-react';
import { getPreviewUrl } from '../lib/github-api';
import type { WallpaperImage } from '../types';
import { fileExtension, formatBytes } from '../lib/filters';
import { cn } from '../lib/utils';

interface OptimizedImageModalProps {
  images: WallpaperImage[];
  index: number;
  related: WallpaperImage[];
  onIndexChange: (index: number) => void;
  onOpenRelated: (image: WallpaperImage) => void;
  onClose: () => void;
  onDownload: (image: WallpaperImage) => void;
  isSaved: (image: WallpaperImage) => boolean;
  onToggleSaved: (image: WallpaperImage) => void;
  onCopyLink: (image: WallpaperImage) => void;
}

const SWIPE_PX = 50;
const action = 'inline-flex h-10 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium text-zinc-100 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70';
const navButton = 'absolute top-1/2 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-zinc-100 hover:bg-white/20 md:grid';

function preload(url: string, onLoad?: () => void, onError?: () => void): HTMLImageElement {
  const img = new Image();
  if (onLoad) img.onload = onLoad;
  if (onError) img.onerror = onError;
  img.src = url;
  return img;
}

/** Thumbnail first (already cached), then a screen-sized preview; the original only if the proxy fails. */
function useSharpImage(image: WallpaperImage) {
  const [src, setSrc] = useState(image.thumbnailUrl);
  useEffect(() => {
    setSrc(image.thumbnailUrl);
    const preview = getPreviewUrl(image.url);
    const img = preload(preview, () => setSrc(preview), () => setSrc(image.url));
    return () => { img.onload = null; img.onerror = null; };
  }, [image]);
  return { src, isSharp: src !== image.thumbnailUrl };
}

export function OptimizedImageModal(props: OptimizedImageModalProps) {
  const { images, index, related, onIndexChange, onOpenRelated, onClose, onDownload, isSaved, onToggleSaved, onCopyLink } = props;
  const image = images[index];
  const { src, isSharp } = useSharpImage(image);
  const saved = isSaved(image);
  const touchX = useRef<number | null>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const currentThumb = useRef<HTMLButtonElement>(null);

  const step = (delta: number) => {
    const next = index + delta;
    if (next >= 0 && next < images.length) onIndexChange(next);
  };

  useEffect(() => {
    [images[index - 1], images[index + 1]].forEach((neighbour) => neighbour && preload(getPreviewUrl(neighbour.url)));
  }, [images, index]);

  useEffect(() => {
    currentThumb.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [image]);

  useEffect(() => {
    closeButton.current?.focus();
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      else if (event.key === 'ArrowRight') step(1);
      else if (event.key === 'ArrowLeft') step(-1);
      else if (event.key.toLowerCase() === 's' && !event.metaKey && !event.ctrlKey) onToggleSaved(image);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const onTouchEnd = (x: number) => {
    if (touchX.current === null) return;
    const dx = x - touchX.current;
    if (Math.abs(dx) > SWIPE_PX) step(dx < 0 ? 1 : -1);
    touchX.current = null;
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={image.name} className="fixed inset-0 z-50 grid grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto_auto] bg-[#070708] text-zinc-100 animate-in-fade">
      <div className="flex items-center justify-between px-4 py-3 sm:px-5">
        <span className="font-mono text-xs text-zinc-400">{index + 1} / {images.length}</span>
        <span className="hidden font-mono text-[11px] text-zinc-500 md:block">← → browse · S save · Esc close</span>
        <button ref={closeButton} type="button" onClick={onClose} className={cn(action, 'w-10 px-0')} aria-label="Close">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div
        className="relative isolate grid min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] place-items-center overflow-hidden px-2 md:px-20"
        onClick={(event) => event.target === event.currentTarget && onClose()}
        onTouchStart={(event) => { touchX.current = event.touches[0].clientX; }}
        onTouchEnd={(event) => onTouchEnd(event.changedTouches[0].clientX)}
      >
        <img src={src} alt={image.name} className={cn('h-full min-h-0 w-full min-w-0 object-contain transition-[filter] duration-300', !isSharp && 'blur-md')} />
        {!isSharp && (
          <span className="pointer-events-none absolute left-1/2 top-4 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-xs text-zinc-300 backdrop-blur">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Loading
          </span>
        )}
        {index > 0 && (
          <button type="button" onClick={() => step(-1)} className={cn(navButton, 'left-4')} aria-label="Previous wallpaper">
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}
        {index < images.length - 1 && (
          <button type="button" onClick={() => step(1)} className={cn(navButton, 'right-4')} aria-label="Next wallpaper">
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className="flex items-center gap-3 px-4 py-3 sm:px-5">
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{image.name.replace(/\.[^.]+$/, '')}</p>
          <p className="font-mono text-xs capitalize text-zinc-400">
            {image.category} · {fileExtension(image).toUpperCase()} · {formatBytes(image.size)}
          </p>
        </div>
        <div className="flex gap-1">
          <button type="button" onClick={() => onToggleSaved(image)} aria-pressed={saved} className={cn(action, saved && 'text-red-400')}>
            <Heart className={cn('w-[17px] h-[17px]', saved && 'fill-current')} />
            <span className="hidden sm:inline">{saved ? 'Saved' : 'Save'}</span>
          </button>
          <button type="button" onClick={() => onCopyLink(image)} className={action} aria-label="Copy link">
            <Link2 className="w-4 h-4" />
            <span className="hidden sm:inline">Copy link</span>
          </button>
          <a href={image.url} target="_blank" rel="noopener noreferrer" className={cn(action, 'hidden sm:inline-flex')}>
            <ExternalLink className="w-4 h-4" />
            Open
          </a>
          <button type="button" onClick={() => onDownload(image)} className={cn(action, 'bg-zinc-100 text-zinc-900 hover:bg-white')} aria-label="Download">
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Download</span>
          </button>
        </div>
      </div>

      {related.length > 1 && (
        <div className="flex min-w-0 items-center gap-3 px-4 pb-4 sm:px-5">
          <span className="hidden shrink-0 font-mono text-[11px] uppercase tracking-wider text-zinc-400 sm:block">More in {image.category}</span>
          <div className="flex min-w-0 gap-2 overflow-x-auto scrollbar-none">
            {related.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => onOpenRelated(item)}
                aria-label={`Open ${item.name}`}
                ref={item.url === image.url ? currentThumb : undefined}
                aria-current={item.url === image.url}
                className={cn('h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-white/5 opacity-60 transition hover:opacity-100', item.url === image.url && 'opacity-100 ring-2 ring-inset ring-zinc-100')}
              >
                <img src={item.thumbnailUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default OptimizedImageModal;
