import { Fragment } from 'react';
import type { ReactNode } from 'react';
import type { ThumbnailSize, WallpaperImage } from '../types';
import { VirtualMasonryGallery } from './VirtualMasonryGallery';
import { useColumnCount } from '../hooks/useColumnCount';
import { splitSegments } from '../lib/gallery-layout';
import { ratioFor } from '../lib/aspect-ratios';
import { WhenVisible } from './WhenVisible';
import type { GalleryActions } from './VirtualMasonryGallery';

interface WallpaperFeedProps extends GalleryActions {
  images: WallpaperImage[];
  hasMore: boolean;
  thumbnailSize: ThumbnailSize;
  segmentSize: number;
  /** Content placed after segment n (1-based); return null for none. */
  renderBreak: (segment: number) => ReactNode;
  /** Called once when the visitor scrolls past the given segment. */
  onPassSegment?: { segment: number; callback: () => void };
}

/** The gallery split into masonry segments that end on an even edge, with optional content between them. */
export function WallpaperFeed({ images, hasMore, segmentSize, renderBreak, onPassSegment, ...galleryProps }: WallpaperFeedProps) {
  const columns = useColumnCount(galleryProps.thumbnailSize);
  const { closed, open } = splitSegments(images, segmentSize, columns, (image) => ratioFor(image.url));
  const moreAfterClosed = open.length > 0 || hasMore;
  return (
    <div className="mx-auto max-w-[1920px] px-4 pt-5 sm:px-6">
      {/* One keyed list, so the open segment keeps its layout state when it closes. */}
      {(open.length > 0 ? [...closed, open] : closed).map((segment, index) => {
        const isClosed = index < closed.length;
        const showBreak = isClosed && (index < closed.length - 1 || moreAfterClosed);
        return (
          <Fragment key={index}>
            <VirtualMasonryGallery images={segment} evenEnd={showBreak} {...galleryProps} />
            {showBreak && (renderBreak(index + 1) ?? <div className="h-2.5 sm:h-4" />)}
            {isClosed && onPassSegment?.segment === index + 1 && <WhenVisible onVisible={onPassSegment.callback} />}
          </Fragment>
        );
      })}
    </div>
  );
}
