import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ThumbnailSize, WallpaperImage } from '../types';
import { getThumbnailUrl } from '../lib/github-api';
import { wallpaperKey } from '../lib/identity';

const STORAGE_KEY = 'savedWallpapers';

type SavedWallpaper = Omit<WallpaperImage, 'thumbnailUrl'>;
type StoredWallpaper = Omit<SavedWallpaper, 'repo' | 'branch'> & Partial<Pick<SavedWallpaper, 'repo' | 'branch'>>;

export interface ToggleResult {
  /** Whether the image is saved now. */
  saved: boolean;
  /** False when this browser could not store the change, so it ends with the visit. */
  stored: boolean;
}

function isStoredWallpaper(item: unknown): item is StoredWallpaper {
  const { path, url, name, category, pathSegments, repo = '', branch = '' } = (item ?? {}) as Partial<StoredWallpaper>;
  return [path, url, name, category, repo, branch].every((field) => typeof field === 'string') && Array.isArray(pathSegments);
}

/** Older records name the repo and branch only in their URL: https://raw.githubusercontent.com/{owner}/{repo}/{branch}/{path} */
function withRepo(item: StoredWallpaper): SavedWallpaper {
  const [owner, name, ...rest] = item.url.split('/').slice(3);
  const branch = rest.join('/').slice(0, -(item.path.length + 1));
  return { ...item, repo: item.repo ?? `${owner}/${name}`, branch: item.branch ?? branch };
}

function parseSaved(raw: string | null): SavedWallpaper[] {
  try {
    const items: unknown = JSON.parse(raw ?? '[]');
    return Array.isArray(items) ? items.filter(isStoredWallpaper).map(withRepo) : [];
  } catch {
    return [];
  }
}

function readSaved(): SavedWallpaper[] {
  try {
    return parseSaved(localStorage.getItem(STORAGE_KEY));
  } catch {
    return [];
  }
}

// Thumbnail URLs depend on the grid size, so only the source fields are stored.
function toRecord({ path, url, category, name, size, pathSegments, repo, branch }: WallpaperImage): SavedWallpaper {
  return { path, url, category, name, size, pathSegments, repo, branch };
}

function writeSaved(items: SavedWallpaper[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    return true;
  } catch (error) {
    console.warn('Could not store saved wallpapers:', error);
    return false;
  }
}

/** Wallpapers the visitor hearted, kept in this browser across collections and shared by its tabs. */
export function useSaved(thumbnailSize: ThumbnailSize) {
  const [saved, setSaved] = useState<SavedWallpaper[]>(readSaved);
  // The latest list, so two quick toggles never work from the same stale copy.
  const latest = useRef(saved);
  // Once a write fails, only this tab has the full list.
  const inStorage = useRef(true);

  const show = useCallback((items: SavedWallpaper[]) => {
    latest.current = items;
    setSaved(items);
  }, []);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY && inStorage.current) show(parseSaved(event.newValue));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [show]);

  const savedKeys = useMemo(() => new Set(saved.map(wallpaperKey)), [saved]);

  const savedImages = useMemo<WallpaperImage[]>(
    () => saved.map((item) => ({ ...item, thumbnailUrl: getThumbnailUrl(item.url, thumbnailSize) })),
    [saved, thumbnailSize]
  );

  const isSaved = useCallback((image: WallpaperImage) => savedKeys.has(wallpaperKey(image)), [savedKeys]);

  const toggleSaved = useCallback((image: WallpaperImage): ToggleResult => {
    const key = wallpaperKey(image);
    const willSave = !latest.current.some((item) => wallpaperKey(item) === key);
    // Another tab may have changed the list since this one read it.
    const others = (inStorage.current ? readSaved() : latest.current).filter((item) => wallpaperKey(item) !== key);
    const next = willSave ? [toRecord(image), ...others] : others;
    inStorage.current = writeSaved(next);
    show(next);
    return { saved: willSave, stored: inStorage.current };
  }, [show]);

  return { savedImages, savedCount: saved.length, isSaved, toggleSaved };
}
