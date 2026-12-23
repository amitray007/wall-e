import { useCallback, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ToastContext } from '../hooks/useToast';

const TOAST_MS = 2200;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const show = useCallback((text: string) => {
    setMessage(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(null), TOAST_MS);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div role="status" aria-live="polite" className="fixed inset-x-0 bottom-6 z-[70] flex justify-center px-4 phone:bottom-[calc(72px+env(safe-area-inset-bottom)+var(--keyboard,0px))] pointer-events-none">
        {message && (
          <div className="rounded-xl bg-foreground text-background px-4 py-2.5 text-sm shadow-lg animate-in-up">
            {message}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
