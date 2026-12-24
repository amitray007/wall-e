import { useEffect, useReducer, useRef } from 'react';
import type { WallpaperImage } from '../types';
import { knownRatio, recordRatio } from '../lib/aspect-ratios';

/** How long an image may keep its page waiting for its thumbnail before it is placed with a guessed shape. */
const MAX_WAIT_MS = 1500;
/** Timers may fire a little early; without this slack nothing would expire and the feed would stop. */
const TIMER_SLACK_MS = 50;

/**
 * Returns the leading images whose thumbnail shape is known, so the masonry layout
 * can place each one in the shortest column. Thumbnails of the next images start
 * loading once; any that fail or take longer than MAX_WAIT_MS are placed as 16:9.
 * Each image's wait starts when it first appears and is never reset, so a slow
 * image proxy delays a page by at most MAX_WAIT_MS.
 */
export function useMeasuredImages(images: WallpaperImage[]): WallpaperImage[] {
  const [, rerender] = useReducer((count: number) => count + 1, 0);
  const givenUp = useRef(new Set<string>());
  const firstSeen = useRef(new Map<string, number>());
  const loading = useRef(new Map<string, HTMLImageElement>());
  const isReady = (image: WallpaperImage) => knownRatio(image.url) !== undefined || givenUp.current.has(image.url);

  let readyCount = 0;
  while (readyCount < images.length && isReady(images[readyCount])) readyCount += 1;
  const pending = images.slice(readyCount).filter((image) => !isReady(image));
  const pendingKey = pending.map((image) => image.url).join('\n');

  useEffect(() => {
    if (!pendingKey) return;
    const now = Date.now();
    for (const image of pending) {
      if (!firstSeen.current.has(image.url)) firstSeen.current.set(image.url, now);
      if (loading.current.has(image.url)) continue;
      const img = new Image();
      img.onload = () => {
        recordRatio(image.url, img.naturalWidth, img.naturalHeight);
        loading.current.delete(image.url);
        rerender();
      };
      img.onerror = () => {
        givenUp.current.add(image.url);
        loading.current.delete(image.url);
        rerender();
      };
      img.src = image.thumbnailUrl;
      loading.current.set(image.url, img);
    }

    const deadlines = pending.map((image) => (firstSeen.current.get(image.url) ?? now) + MAX_WAIT_MS);
    const timer = window.setTimeout(() => {
      const expired = Date.now() + TIMER_SLACK_MS;
      for (const image of pending) {
        if (knownRatio(image.url) === undefined && (firstSeen.current.get(image.url) ?? expired) + MAX_WAIT_MS <= expired) {
          givenUp.current.add(image.url);
        }
      }
      rerender();
    }, Math.max(0, Math.min(...deadlines) - now));
    return () => window.clearTimeout(timer);
    // pendingKey captures the pending list; `pending` itself is a new array every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingKey]);

  return readyCount === images.length ? images : images.slice(0, readyCount);
}
