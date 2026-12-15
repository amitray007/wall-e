import { useCallback, useMemo, useRef, useState } from 'react';
import type { ThumbnailSize, WallpaperImage } from '../types';
import { getThumbnailUrl } from '../lib/github-api';

const STORAGE_KEY = 'savedWallpapers';

type SavedWallpaper = Omit<WallpaperImage, 'thumbnailUrl'>;

function readSaved(): SavedWallpaper[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SavedWallpaper[]) : [];
  } catch {
    return [];
  }
}

// Thumbnail URLs depend on the grid size, so only the source fields are stored.
function toRecord({ path, url, category, name, size, pathSegments }: WallpaperImage): SavedWallpaper {
  return { path, url, category, name, size, pathSegments };
}

function writeSaved(items: SavedWallpaper[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch (error) {
    console.warn('Could not store saved wallpapers:', error);
  }
}

/** Wallpapers the visitor hearted, kept in this browser across collections. */
export function useSaved(thumbnailSize: ThumbnailSize) {
  const [saved, setSaved] = useState<SavedWallpaper[]>(readSaved);
  // The latest list, so two quick toggles never work from the same stale copy.
  const latest = useRef(saved);

  const savedUrls = useMemo(() => new Set(saved.map((item) => item.url)), [saved]);

  const savedImages = useMemo<WallpaperImage[]>(
    () => saved.map((item) => ({ ...item, thumbnailUrl: getThumbnailUrl(item.url, thumbnailSize) })),
    [saved, thumbnailSize]
  );

  const isSaved = useCallback((image: WallpaperImage) => savedUrls.has(image.url), [savedUrls]);

  /** Returns true when the image is now saved. */
  const toggleSaved = useCallback((image: WallpaperImage): boolean => {
    const current = latest.current;
    const willSave = !current.some((item) => item.url === image.url);
    const next = willSave ? [toRecord(image), ...current] : current.filter((item) => item.url !== image.url);
    latest.current = next;
    setSaved(next);
    writeSaved(next);
    return willSave;
  }, []);

  return { savedImages, savedCount: saved.length, isSaved, toggleSaved };
}
