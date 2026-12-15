import { useEffect, useReducer, useRef } from 'react';
import type { WallpaperImage } from '../types';
import { knownRatio, recordRatio } from '../lib/aspect-ratios';

/** How long a batch may wait for its thumbnails before it is placed with guessed shapes. */
const MAX_WAIT_MS = 1500;

/**
 * Returns the leading images whose thumbnail shape is known, so the masonry layout
 * can place each one in the shortest column. Thumbnails of the next images start
 * loading at once; any that fail or take longer than MAX_WAIT_MS are placed as 16:9.
 */
export function useMeasuredImages(images: WallpaperImage[]): WallpaperImage[] {
  const [, rerender] = useReducer((count: number) => count + 1, 0);
  const givenUp = useRef(new Set<string>());
  const isReady = (image: WallpaperImage) => knownRatio(image.url) !== undefined || givenUp.current.has(image.url);

  let readyCount = 0;
  while (readyCount < images.length && isReady(images[readyCount])) readyCount += 1;
  const pending = images.slice(readyCount).filter((image) => !isReady(image));
  const pendingKey = pending.map((image) => image.url).join('\n');

  useEffect(() => {
    if (!pendingKey) return;
    const urls = pending.map((image) => image.url);
    const loaders = pending.map((image) => {
      const img = new Image();
      img.onload = () => { recordRatio(image.url, img.naturalWidth, img.naturalHeight); rerender(); };
      img.onerror = () => { givenUp.current.add(image.url); rerender(); };
      img.src = image.thumbnailUrl;
      return img;
    });
    const timer = window.setTimeout(() => {
      urls.forEach((url) => knownRatio(url) === undefined && givenUp.current.add(url));
      rerender();
    }, MAX_WAIT_MS);
    return () => {
      window.clearTimeout(timer);
      loaders.forEach((img) => { img.onload = null; img.onerror = null; });
    };
    // pendingKey captures the pending list; `pending` itself is a new array every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingKey]);

  return readyCount === images.length ? images : images.slice(0, readyCount);
}
