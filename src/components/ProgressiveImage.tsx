import { useState } from 'react';
import { cn } from '../lib/utils';

interface ProgressiveImageProps {
  thumbnail: string;
  alt: string;
  className?: string;
  /** Expected height / width, used for the placeholder until the image loads. */
  ratio?: number;
  onSize?: (width: number, height: number) => void;
  /** Grow with the parent and crop to fill it, keeping `ratio` as the starting height. */
  fill?: boolean;
}

/** A lazily loaded thumbnail that fades in over a placeholder shaped like the expected image. */
export function ProgressiveImage({ thumbnail, alt, className, ratio, onSize, fill = false }: ProgressiveImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={cn('relative overflow-hidden bg-muted', fill && 'flex-1', !loaded && !ratio && 'min-h-44')}
      style={(fill || !loaded) && ratio ? { aspectRatio: `1 / ${ratio}` } : undefined}
    >
      {!loaded && !failed && <div className="absolute inset-0 animate-pulse bg-muted" />}
      {failed && <p className="absolute inset-0 grid place-items-center text-xs text-muted-foreground">Preview unavailable</p>}
      <img
        src={thumbnail}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={(event) => {
          onSize?.(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight);
          setLoaded(true);
        }}
        onError={() => setFailed(true)}
        className={cn('block h-auto w-full transition-[opacity,transform] duration-500', (fill || !loaded) && 'absolute inset-0 h-full', fill && 'object-cover', loaded ? 'opacity-100' : 'opacity-0', className)}
      />
    </div>
  );
}
