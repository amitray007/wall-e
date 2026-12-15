import { useEffect } from 'react';
import { useInView } from 'react-intersection-observer';

/** Calls `onVisible` once, the first time this spot scrolls into view. */
export function WhenVisible({ onVisible }: { onVisible: () => void }) {
  const { ref, inView } = useInView({ triggerOnce: true, threshold: 0 });
  useEffect(() => {
    if (inView) onVisible();
  }, [inView, onVisible]);
  return <div ref={ref} aria-hidden="true" />;
}
