import { Fragment, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import type { ThumbnailSize, WallpaperImage } from '../types';
import { MasonrySegment } from './MasonrySegment';
import type { GalleryActions } from './MasonrySegment';
import { useColumnCount } from '../hooks/useColumnCount';
import { extendLayout } from '../lib/gallery-layout';
import type { FeedLayout, FeedSegment } from '../lib/gallery-layout';
import { ratioFor } from '../lib/aspect-ratios';
import { WhenVisible } from './WhenVisible';

interface WallpaperFeedProps extends GalleryActions {
  images: WallpaperImage[];
  hasMore: boolean;
  thumbnailSize: ThumbnailSize;
  segmentSize: number;
  /** Changes with each save, so tiles show the new state. */
  isSaved: (image: WallpaperImage) => boolean;
  /** Content placed after segment n (1-based); return null for none. */
  renderBreak: (segment: number) => ReactNode;
  /** Called once when the visitor scrolls past the given segment. */
  onPassSegment?: { segment: number; callback: () => void };
}

function useFeedSegments(images: WallpaperImage[], columns: number, segmentSize: number, hasMore: boolean): FeedSegment[] {
  const layout = useRef<FeedLayout | null>(null);
  return useMemo(() => {
    layout.current = extendLayout(layout.current, images, { columns, segmentSize, hasMore, ratioOf: (image) => ratioFor(image.url) });
    return layout.current.segments;
  }, [images, columns, segmentSize, hasMore]);
}

/** The gallery split into masonry segments that end on an even edge, with optional content between them. */
export function WallpaperFeed({ images, hasMore, thumbnailSize, segmentSize, isSaved, renderBreak, onPassSegment, onImageClick, onDownload, onToggleSaved }: WallpaperFeedProps) {
  const columns = useColumnCount(thumbnailSize);
  const segments = useFeedSegments(images, columns, segmentSize, hasMore);
  const actions = useMemo<GalleryActions>(() => ({ onImageClick, onDownload, onToggleSaved }), [onImageClick, onDownload, onToggleSaved]);
  return (
    <div className="mx-auto max-w-[1920px] px-4 pt-5 sm:px-6">
      {/* One keyed list, so the open segment keeps its tiles when it closes. */}
      {segments.map((segment, index) => (
        <Fragment key={index}>
          <MasonrySegment segment={segment} columns={columns} isSaved={isSaved} actions={actions} />
          {segment.closed && (index < segments.length - 1 || hasMore) && (renderBreak(index + 1) ?? <div className="h-2.5 sm:h-4" />)}
          {segment.closed && onPassSegment?.segment === index + 1 && <WhenVisible onVisible={onPassSegment.callback} />}
        </Fragment>
      ))}
    </div>
  );
}
