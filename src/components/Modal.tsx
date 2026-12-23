import { useImperativeHandle, useRef } from 'react';
import type { ReactNode, Ref } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { useBackLevel } from '../hooks/useOverlay';
import { useIsPhone } from '../hooks/useIsPhone';
import { useSheet } from '../hooks/useSheet';
import { cn } from '../lib/utils';
import { ui } from '../lib/ui';

export interface ModalHandle {
  /** Closes with the exit animation, then calls `onClose`. */
  close: () => void;
}

interface ModalProps {
  title: string;
  subtitle?: ReactNode;
  onClose: () => void;
  onBack?: () => void;
  footer?: ReactNode;
  /** On a phone, keep the full height, so a list that filters does not move under the finger. */
  tall?: boolean;
  ref?: Ref<ModalHandle>;
  children: ReactNode;
}

/** Dialog shell: a bottom sheet on phones, a centered card on wider screens. */
export function Modal({ title, subtitle, onClose, onBack, footer, tall = false, ref, children }: ModalProps) {
  const isSheet = useIsPhone();
  const closeButton = useRef<HTMLButtonElement>(null);
  const { panel, scrim, close } = useSheet({ onClose, isSheet, initialFocus: isSheet ? undefined : closeButton });
  useBackLevel(onBack);
  useImperativeHandle(ref, () => ({ close: () => close() }), [close]);

  return (
    <div className={cn('fixed inset-0 z-50 flex justify-center', isSheet ? 'items-end pb-[var(--keyboard,0px)]' : 'items-center p-6')}>
      <div ref={scrim} className={cn('absolute inset-0 animate-in-fade', isSheet ? 'touch-none bg-black/60' : 'bg-black/50 backdrop-blur-sm')} onClick={() => close()} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn(
          'relative flex w-full flex-col overflow-hidden bg-card shadow-2xl outline-none',
          isSheet ? 'sheet-panel max-w-[640px] rounded-t-3xl animate-in-slide' : 'max-h-[88vh] max-w-lg rounded-3xl ring-1 ring-border animate-in-up',
          isSheet && tall && 'sheet-tall'
        )}
      >
        {isSheet && <div className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-foreground/20" aria-hidden="true" />}
        <header className={cn('flex shrink-0 items-center gap-2 px-5 pb-3', isSheet ? 'pt-3' : 'pt-5')}>
          {onBack && (
            <button type="button" onClick={onBack} className={cn(ui.icon, '-ml-2')} aria-label="Back">
              <ArrowLeft className="w-[18px] h-[18px]" />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-semibold tracking-tight">{title}</h2>
            {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
          </div>
          <button ref={closeButton} type="button" onClick={() => close()} className={cn(ui.icon, '-mr-2')} aria-label="Close">
            <X className="w-[18px] h-[18px]" />
          </button>
        </header>
        <div className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain px-5', isSheet && !footer ? 'pb-[var(--sheet-end)]' : 'pb-5')}>{children}</div>
        {footer && <footer className={cn('shrink-0 border-t border-border px-5 pt-3', isSheet ? 'pb-[calc(12px+env(safe-area-inset-bottom))]' : 'pb-4')}>{footer}</footer>}
      </div>
    </div>
  );
}
