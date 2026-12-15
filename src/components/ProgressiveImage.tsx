import { useState } from 'react';
import { cn } from '../lib/utils';

interface ProgressiveImageProps {
  thumbnail: string;
  alt: string;
  className?: string;
}

/** A lazily loaded thumbnail that fades in over a placeholder of fixed height. */
export function ProgressiveImage({ thumbnail, alt, className }: ProgressiveImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <div className={cn('relative overflow-hidden bg-muted', !loaded && 'min-h-44')}>
      {!loaded && !failed && <div className="absolute inset-0 animate-pulse bg-muted" />}
      {failed && <p className="absolute inset-0 grid place-items-center text-xs text-muted-foreground">Preview unavailable</p>}
      <img
        src={thumbnail}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={cn('block h-auto w-full transition-[opacity,transform] duration-500', loaded ? 'opacity-100' : 'opacity-0', className)}
      />
    </div>
  );
}
