import type { ReactNode } from 'react';
import { CardRail } from './CollectionCards';
import { ui } from '../lib/ui';

interface DiscoveryBandProps {
  title: string;
  onHide: () => void;
  children: ReactNode;
}

/** Suggestions placed between batches of the feed, replacing the old floating popup. */
export function DiscoveryBand({ title, onHide, children }: DiscoveryBandProps) {
  return (
    <section aria-label={title} className="my-7 rounded-3xl bg-muted/60 p-4 sm:p-5">
      <div className="mb-3.5 flex items-center justify-between gap-3">
        <h2 className="font-semibold">{title}</h2>
        <button type="button" onClick={onHide} className={ui.textLink}>
          Hide
        </button>
      </div>
      <CardRail>{children}</CardRail>
    </section>
  );
}
