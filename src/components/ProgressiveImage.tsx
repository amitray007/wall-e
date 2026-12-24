import { useEffect, useState } from 'react';
import { cn } from '../lib/utils';

interface ProgressiveImageProps {
  thumbnail: string;
  alt: string;
  /** Height / width of the tile. The image is cropped to it when its own shape differs. */
  ratio: number;
  onSize?: (width: number, height: number) => void;
  /** Stretch with the parent, keeping `ratio` as the least height. */
  grows?: boolean;
}

const RETRY_MS = 3000;

/** Thumbnails that already faded in once, so tiles that come back on the page show at once. */
const shown = new Set<string>();

/** A lazily loaded thumbnail that fades in over a placeholder. A failed load is tried once more. */
export function ProgressiveImage({ thumbnail, alt, ratio, onSize, grows = false }: ProgressiveImageProps) {
  const [loaded, setLoaded] = useState(() => shown.has(thumbnail));
  const [failures, setFailures] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const givenUp = !loaded && failures > 1;

  useEffect(() => {
    if (failures !== 1) return;
    const timer = window.setTimeout(() => setAttempt(1), RETRY_MS);
    return () => window.clearTimeout(timer);
  }, [failures]);

  return (
    <div className={cn('relative overflow-hidden bg-muted', grows && 'flex-1')} style={{ aspectRatio: `1 / ${ratio}` }}>
      {!loaded && !givenUp && <div className="absolute inset-0 animate-pulse bg-muted" />}
      {givenUp && <p className="absolute inset-0 grid place-items-center text-xs text-muted-foreground">Preview unavailable</p>}
      <img
        key={attempt}
        src={thumbnail}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={(event) => {
          onSize?.(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight);
          shown.add(thumbnail);
          setLoaded(true);
        }}
        onError={() => setFailures((count) => count + 1)}
        className={cn('absolute inset-0 h-full w-full object-cover transition-opacity duration-500', loaded ? 'opacity-100' : 'opacity-0')}
      />
    </div>
  );
}
