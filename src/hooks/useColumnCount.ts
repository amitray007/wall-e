import { useSyncExternalStore } from 'react';
import type { ThumbnailSize } from '../types';
import { getColumnCount } from '../lib/gallery-layout';

function subscribe(notify: () => void): () => void {
  window.addEventListener('resize', notify);
  return () => window.removeEventListener('resize', notify);
}

/** Column count for the current window width and tile size. */
export function useColumnCount(thumbnailSize: ThumbnailSize): number {
  return useSyncExternalStore(subscribe, () => getColumnCount(thumbnailSize));
}
