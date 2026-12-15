import { Fragment } from 'react';
import type { ReactNode } from 'react';
import type { ThumbnailSize, WallpaperImage } from '../types';
import { VirtualMasonryGallery } from './VirtualMasonryGallery';
import type { GalleryActions } from './VirtualMasonryGallery';

interface WallpaperFeedProps extends GalleryActions {
  images: WallpaperImage[];
  hasMore: boolean;
  thumbnailSize: ThumbnailSize;
  segmentSize: number;
  /** Content placed after segment n (1-based); return null for none. */
  renderBreak: (segment: number) => ReactNode;
}

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
}

/** The gallery split into masonry segments, with optional content between full segments. */
export function WallpaperFeed({ images, hasMore, segmentSize, renderBreak, ...galleryProps }: WallpaperFeedProps) {
  const segments = chunk(images, segmentSize);
  return (
    <div className="mx-auto max-w-[1920px] px-4 pt-5 sm:px-6">
      {segments.map((segment, index) => {
        const isFull = segment.length === segmentSize;
        const moreFollows = index < segments.length - 1 || hasMore;
        return (
          <Fragment key={index}>
            <VirtualMasonryGallery images={segment} {...galleryProps} />
            {isFull && moreFollows && (renderBreak(index + 1) ?? <div className="h-2.5 sm:h-4" />)}
          </Fragment>
        );
      })}
    </div>
  );
}
