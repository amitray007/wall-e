import { lazy, Suspense } from 'react';
import type { ReactNode } from 'react';
import type { StickerName } from '../types';
import { ErrorBoundary } from './ErrorBoundary';

const StickerArt = lazy(() => import('./StickerArt'));

interface StatePanelProps {
  title: ReactNode;
  sticker?: StickerName;
  text?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}

/** Centered block for empty states and feed endings: art, one headline, one line, one action row. */
export function StatePanel({ title, sticker, text, actions, children }: StatePanelProps) {
  return (
    <section className="mx-auto flex max-w-5xl flex-col items-center px-4 pt-14 pb-2 text-center sm:px-6">
      {sticker && (
        <div className="mb-4 h-32 w-32 sm:h-36 sm:w-36" aria-hidden="true">
          <ErrorBoundary fallback={null}>
            <Suspense fallback={null}>
              <StickerArt name={sticker} />
            </Suspense>
          </ErrorBoundary>
        </div>
      )}
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      {text && <p className="mt-1.5 max-w-md text-muted-foreground">{text}</p>}
      {actions && <div className="mt-6 flex flex-wrap justify-center gap-2">{actions}</div>}
      {children}
    </section>
  );
}

export function PanelSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-12 w-full">
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</h3>
      {children}
    </div>
  );
}
