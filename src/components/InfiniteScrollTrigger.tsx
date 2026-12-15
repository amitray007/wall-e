import { useEffect } from 'react';
import { useInView } from 'react-intersection-observer';
import { Loader2 } from 'lucide-react';

interface InfiniteScrollTriggerProps {
  onIntersect: () => void;
  hasMore: boolean;
  /** Wait instead of loading more, for example while the last page is still being measured. */
  paused?: boolean;
}

export function InfiniteScrollTrigger({ onIntersect, hasMore, paused = false }: InfiniteScrollTriggerProps) {
  const { ref, inView } = useInView({
    threshold: 0,
    rootMargin: '200px',
  });

  useEffect(() => {
    if (inView && hasMore && !paused) {
      onIntersect();
    }
  }, [inView, hasMore, paused, onIntersect]);

  // The feed ending takes over once everything is loaded.
  if (!hasMore) return null;

  return (
    <div ref={ref} className="flex justify-center py-8">
      <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
    </div>
  );
}
