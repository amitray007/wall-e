import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { ui } from '../lib/ui';

interface ModalProps {
  title: string;
  subtitle?: ReactNode;
  onClose: () => void;
  onBack?: () => void;
  footer?: ReactNode;
  children: ReactNode;
}

/** Dialog shell: a bottom sheet on phones, a centered card from `sm` up. */
export function Modal({ title, subtitle, onClose, onBack, footer, children }: ModalProps) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Keep a field's autoFocus; otherwise start keyboard focus on Close.
    if (!dialog.current?.contains(document.activeElement)) closeButton.current?.focus();
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-in-fade" onClick={onClose} />
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative flex max-h-[88vh] w-full flex-col overflow-hidden rounded-t-3xl bg-card shadow-2xl ring-1 ring-border animate-in-sheet sm:max-w-lg sm:rounded-3xl sm:animate-in-up"
      >
        <div className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-border sm:hidden" />
        <header className="flex shrink-0 items-center gap-2 px-5 pt-3 pb-3 sm:pt-5">
          {onBack && (
            <button type="button" onClick={onBack} className={`${ui.icon} -ml-2`} aria-label="Back">
              <ArrowLeft className="w-[18px] h-[18px]" />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-semibold tracking-tight">{title}</h2>
            {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
          </div>
          <button ref={closeButton} type="button" onClick={onClose} className={`${ui.icon} -mr-2`} aria-label="Close">
            <X className="w-[18px] h-[18px]" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">{children}</div>
        {footer && <footer className="shrink-0 border-t border-border px-5 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] sm:pb-4">{footer}</footer>}
      </div>
    </div>
  );
}
