import { cn } from '../lib/utils';

/** The WALL·E mark: a masonry grid with one saved tile in yellow. Inverts with the theme. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('h-6 w-6 shrink-0', className)} aria-hidden="true">
      <rect width="32" height="32" rx="8" className="fill-foreground" />
      <g className="fill-background">
        <rect x="6" y="6" width="5.5" height="11" rx="1.6" />
        <rect x="6" y="19" width="5.5" height="7" rx="1.6" />
        <rect x="13.25" y="14" width="5.5" height="12" rx="1.6" />
        <rect x="20.5" y="6" width="5.5" height="9" rx="1.6" />
        <rect x="20.5" y="17" width="5.5" height="9" rx="1.6" />
      </g>
      <rect x="13.25" y="6" width="5.5" height="6" rx="1.6" fill="#facc15" />
    </svg>
  );
}
