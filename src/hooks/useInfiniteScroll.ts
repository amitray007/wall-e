import { useState, useCallback, useEffect, useRef } from 'react';
import type { WallpaperImage } from '../types';

interface UseInfiniteScrollProps {
  allImages: WallpaperImage[];
  pageSize?: number;
  /** Changing this starts again from the first page; a new list with the same key keeps the loaded pages. */
  resetKey?: string;
}

export function useInfiniteScroll({ allImages, pageSize = 20, resetKey }: UseInfiniteScrollProps) {
  const [displayedImages, setDisplayedImages] = useState<WallpaperImage[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);

  const lastKey = useRef(resetKey);
  const pageRef = useRef(page);
  pageRef.current = page;

  // A new key starts from the first page; the same key keeps how many pages were loaded.
  useEffect(() => {
    const keepPages = resetKey !== undefined && resetKey === lastKey.current;
    lastKey.current = resetKey;
    const nextPage = keepPages ? pageRef.current : 0;
    const end = (nextPage + 1) * pageSize;

    setPage(nextPage);
    setDisplayedImages(allImages.slice(0, end));
    setHasMore(end < allImages.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allImages]);

  const loadMore = useCallback((currentPage: number) => {
    const start = currentPage * pageSize;
    const end = start + pageSize;
    const newImages = allImages.slice(start, end);

    if (newImages.length === 0) {
      setHasMore(false);
      return;
    }

    setDisplayedImages(prev => {
      if (currentPage === 0) return newImages;
      return [...prev, ...newImages];
    });
    setHasMore(end < allImages.length);
  }, [allImages, pageSize]);

  const fetchMore = useCallback(() => {
    if (hasMore) {
      const nextPage = page + 1;
      setPage(nextPage);
      loadMore(nextPage);
    }
  }, [page, hasMore, loadMore]);

  return {
    displayedImages,
    hasMore,
    fetchMore
  };
}
