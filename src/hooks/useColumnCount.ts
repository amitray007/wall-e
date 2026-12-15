import { useEffect, useState } from 'react';
import type { ThumbnailSize } from '../types';
import { getColumnCount } from '../lib/gallery-layout';

/** Column count for the current window width and tile size. */
export function useColumnCount(thumbnailSize: ThumbnailSize): number {
  const [columns, setColumns] = useState(() => getColumnCount(thumbnailSize));
  useEffect(() => {
    const update = () => setColumns(getColumnCount(thumbnailSize));
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [thumbnailSize]);
  return columns;
}
