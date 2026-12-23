import { useEffect, useState } from 'react';
import { getPreviewUrl } from '../lib/github-api';
import type { WallpaperImage } from '../types';

export function preloadImage(url: string, onLoad?: () => void, onError?: () => void): HTMLImageElement {
  const img = new Image();
  if (onLoad) img.onload = onLoad;
  if (onError) img.onerror = onError;
  img.src = url;
  return img;
}

/** Thumbnail first (already cached), then a screen-sized preview; the original only if the proxy fails. */
export function useSharpImage(image: WallpaperImage) {
  const [src, setSrc] = useState(image.thumbnailUrl);
  useEffect(() => {
    setSrc(image.thumbnailUrl);
    const preview = getPreviewUrl(image.url);
    const img = preloadImage(preview, () => setSrc(preview), () => setSrc(image.url));
    return () => { img.onload = null; img.onerror = null; };
  }, [image]);
  return { src, isSharp: src !== image.thumbnailUrl };
}
