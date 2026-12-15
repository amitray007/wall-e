import type { ThumbnailSize } from '../types';
import { getColumnCount } from '../lib/gallery-layout';

const HEIGHTS = ['h-48', 'h-72', 'h-56', 'h-40', 'h-64', 'h-52'];

export function GallerySkeleton({ count = 12, thumbnailSize = 'medium' }: { count?: number; thumbnailSize?: ThumbnailSize }) {
  const columns = getColumnCount(thumbnailSize);
  return (
    <div className="mx-auto flex max-w-[1920px] items-start gap-2.5 px-4 pt-5 sm:gap-4 sm:px-6" aria-label="Loading wallpapers">
      {Array.from({ length: columns }, (_, column) => (
        <div key={column} className="flex flex-1 flex-col gap-2.5 sm:gap-4">
          {Array.from({ length: Math.ceil(count / columns) }, (_, row) => (
            <div key={row} className={`${HEIGHTS[(column + row * 2) % HEIGHTS.length]} animate-pulse rounded-2xl bg-muted`} />
          ))}
        </div>
      ))}
    </div>
  );
}
