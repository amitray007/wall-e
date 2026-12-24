import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Download, Heart, Link2, Loader2, X } from 'lucide-react';
import { useOverlay } from '../hooks/useOverlay';
import { cancelImage, preloadImage, useSharpImage } from '../hooks/useSharpImage';
import { setBarColor } from '../lib/bar-color';
import { fileExtension, formatBytes } from '../lib/filters';
import { getPreviewUrl } from '../lib/github-api';
import { wallpaperKey } from '../lib/identity';
import { prefersReducedMotion } from '../lib/phone';
import { cn } from '../lib/utils';
import { SLIDE_GAP, attachViewerGestures } from '../lib/viewer-gestures';
import type { ViewerGestureHandlers } from '../lib/viewer-gestures';
import type { WallpaperImage } from '../types';
import type { OptimizedImageModalProps } from './OptimizedImageModal';

const VIEWER_BLACK = '#070708';
/** How much more detail a zoomed image asks the proxy for. */
const ZOOM_DETAIL = 2.5;
/** Slides on each side: the first loads its preview, the second only its thumbnail, for fast swipes. */
const NEIGHBOURS = [-2, -1, 0, 1, 2];

const round = 'grid h-11 w-11 shrink-0 place-items-center rounded-full text-zinc-100 transition-colors active:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70';

const shownWhole = 'h-full w-full select-none object-contain';

/** Swaps in a more detailed image once it has loaded, for a wallpaper being zoomed. */
function useDetail(image: WallpaperImage, zoomed: boolean): string | null {
  const [detail, setDetail] = useState<string | null>(null);
  useEffect(() => {
    if (!zoomed) return;
    const url = getPreviewUrl(image.url, ZOOM_DETAIL);
    const img = preloadImage(url, () => setDetail(url));
    return () => cancelImage(img);
  }, [image, zoomed]);
  return detail;
}

function SharpSlide({ image, current, zoomed }: { image: WallpaperImage; current: boolean; zoomed: boolean }) {
  const { src, isSharp } = useSharpImage(image);
  const detail = useDetail(image, zoomed);
  return (
    <>
      <img src={detail ?? src} alt={current ? image.name : ''} draggable={false} className={cn(shownWhole, 'transition-[filter] duration-300', !isSharp && 'blur-md')} />
      {current && !isSharp && (
        <span className="pointer-events-none absolute left-1/2 top-[calc(64px+env(safe-area-inset-top))] flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-xs text-zinc-300">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Loading
        </span>
      )}
    </>
  );
}

function RelatedStrip({ related, image, onOpen }: { related: WallpaperImage[]; image: WallpaperImage; onOpen: (image: WallpaperImage) => void }) {
  const strip = useRef<HTMLDivElement>(null);
  const currentThumb = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const row = strip.current;
    const thumb = currentThumb.current;
    if (row && thumb) row.scrollLeft = thumb.offsetLeft - (row.clientWidth - thumb.offsetWidth) / 2;
  }, [image]);
  return (
    <div ref={strip} aria-label={`More in ${image.category}`} role="group" className="relative -mx-4 flex gap-2 overflow-x-auto overscroll-x-contain px-4 py-0.5 scrollbar-none landscape:hidden">
      {related.map((item) => {
        const isCurrent = wallpaperKey(item) === wallpaperKey(image);
        return (
          <button
            key={item.path}
            type="button"
            ref={isCurrent ? currentThumb : undefined}
            onClick={() => onOpen(item)}
            aria-label={`Open ${item.name}`}
            aria-current={isCurrent}
            className={cn('h-12 w-20 shrink-0 overflow-hidden rounded-lg bg-white/5', isCurrent ? 'ring-2 ring-zinc-100' : 'opacity-60 active:opacity-100')}
          >
            <img src={item.thumbnailUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
          </button>
        );
      })}
    </div>
  );
}

/** Full-screen image view for phones: swipe to browse, pull down to close, pinch or double tap to zoom, tap to hide the controls. */
export function PhoneViewer({ images, index, related, onIndexChange, onOpenRelated, onClose, onDownload, isSaved, onToggleSaved, onCopyLink }: OptimizedImageModalProps) {
  const image = images[index];
  const saved = isSaved(image);
  const [chromeHidden, setChromeHidden] = useState(false);
  const [zoomedUrl, setZoomedUrl] = useState<string | null>(null);
  const [downloadingUrl, setDownloadingUrl] = useState<string | null>(null);
  const downloading = downloadingUrl === image.url;

  const viewer = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const chrome = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const releasePage = useRef(() => {});

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    releasePage.current();
    if (!viewer.current || prefersReducedMotion()) {
      onClose();
      return;
    }
    viewer.current.style.pointerEvents = 'none';
    viewer.current.animate({ opacity: 0 }, { duration: 200, easing: 'ease-out', fill: 'forwards' }).onfinish = onClose;
  }, [onClose]);

  const release = useOverlay(viewer, close);
  useEffect(() => {
    releasePage.current = release;
    closing.current = false;
    const previous = setBarColor(VIEWER_BLACK);
    return () => { setBarColor(previous); };
  }, [release]);

  const step = (delta: -1 | 1) => {
    if (images[index + delta]) onIndexChange(index + delta);
  };

  const handlers = useRef<ViewerGestureHandlers>(null!);
  handlers.current = {
    hasPrevious: index > 0,
    hasNext: index < images.length - 1,
    onStep: (delta) => flushSync(() => step(delta)),
    onDismiss: close,
    onTap: () => setChromeHidden((hidden) => !hidden),
    onZoom: () => setZoomedUrl(image.url),
  };

  const gestures = useRef<ReturnType<typeof attachViewerGestures> | null>(null);
  useEffect(() => {
    if (!stage.current || !track.current || !backdrop.current || !chrome.current) return;
    const attached = attachViewerGestures(
      { stage: stage.current, track: track.current, backdrop: backdrop.current, chrome: chrome.current },
      () => handlers.current
    );
    gestures.current = attached;
    return attached.detach;
  }, []);
  useLayoutEffect(() => gestures.current?.resetZoom(), [image]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') step(1);
      else if (event.key === 'ArrowLeft') step(-1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const download = async () => {
    setDownloadingUrl(image.url);
    await onDownload(image);
    setDownloadingUrl((current) => (current === image.url ? null : current));
  };

  return (
    <div ref={viewer} role="dialog" aria-modal="true" aria-label={image.name} tabIndex={-1} className="fixed inset-0 z-50 overflow-hidden text-zinc-100 outline-none animate-in-fade">
      <div ref={backdrop} className="absolute inset-0" style={{ background: VIEWER_BLACK }} />

      <div ref={stage} className="absolute inset-0 touch-none">
        <div ref={track} className="h-full w-full">
          {NEIGHBOURS.map((offset) => {
            const slide = images[index + offset];
            if (!slide) return null;
            return (
              <div
                key={index + offset}
                data-current={offset === 0 ? true : undefined}
                aria-hidden={offset !== 0}
                className="absolute inset-0"
                style={{ transform: `translateX(calc(${offset * 100}% + ${offset * SLIDE_GAP}px))` }}
              >
                <div data-zoom className="h-full w-full">
                  {Math.abs(offset) <= 1
                    ? <SharpSlide key={slide.url} image={slide} current={offset === 0} zoomed={zoomedUrl === slide.url} />
                    : <img src={slide.thumbnailUrl} alt="" draggable={false} className={cn(shownWhole, 'blur-md')} />}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div
        ref={chrome}
        inert={chromeHidden}
        className={cn('pointer-events-none absolute inset-0 flex flex-col justify-between transition-opacity duration-200 [&>*]:pointer-events-auto', chromeHidden && 'opacity-0')}
      >
        <div className="flex items-center gap-2 bg-gradient-to-b from-black/75 via-black/50 to-transparent pb-8 pl-[max(8px,env(safe-area-inset-left))] pr-[max(16px,env(safe-area-inset-right))] pt-[calc(6px+env(safe-area-inset-top))]">
          <button type="button" onClick={close} className={round} aria-label="Close">
            <X className="h-[22px] w-[22px]" />
          </button>
          <span className="font-mono text-xs text-zinc-300">{index + 1} / {images.length}</span>
          {index > 0 && <button type="button" onClick={() => step(-1)} className="sr-only">Previous wallpaper</button>}
          {index < images.length - 1 && <button type="button" onClick={() => step(1)} className="sr-only">Next wallpaper</button>}
        </div>

        <div className="space-y-3 bg-gradient-to-t from-black/85 via-black/70 via-70% to-transparent pb-[calc(12px+env(safe-area-inset-bottom))] pl-[max(16px,env(safe-area-inset-left))] pr-[max(16px,env(safe-area-inset-right))] pt-14 landscape:flex landscape:items-center landscape:gap-3 landscape:space-y-0">
          <div className="flex min-w-0 flex-1 items-center gap-1">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{image.name.replace(/\.[^.]+$/, '')}</p>
              <p className="truncate font-mono text-xs capitalize text-zinc-300">
                {image.category} · {fileExtension(image).toUpperCase()} · {formatBytes(image.size)}
              </p>
            </div>
            <button type="button" onClick={() => onToggleSaved(image)} aria-pressed={saved} aria-label={saved ? 'Saved' : 'Save'} className={cn(round, saved && 'text-red-400')}>
              <Heart className={cn('h-[22px] w-[22px]', saved && 'fill-current')} />
            </button>
            <button type="button" onClick={() => onCopyLink(image)} aria-label="Copy link" className={cn(round, '-mr-2 landscape:mr-0')}>
              <Link2 className="h-[22px] w-[22px]" />
            </button>
          </div>
          {related.length > 1 && <RelatedStrip related={related} image={image} onOpen={onOpenRelated} />}
          <button
            type="button"
            onClick={download}
            disabled={downloading}
            className="flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-zinc-100 text-[15px] font-semibold text-zinc-900 transition active:scale-[.98] active:bg-white disabled:opacity-70 landscape:h-11 landscape:w-auto landscape:px-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            {downloading ? <Loader2 className="h-[18px] w-[18px] animate-spin" /> : <Download className="h-[18px] w-[18px]" />}
            {downloading ? 'Downloading…' : 'Download'}
          </button>
        </div>
      </div>
    </div>
  );
}
