import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { ui } from '../lib/ui';

interface InlineNoticeProps {
  leading: ReactNode;
  title: ReactNode;
  text?: ReactNode;
  action?: { label: string; onSelect: () => void };
  onDismiss: () => void;
}

/** A dismissible notice that sits in the page flow instead of floating over the gallery. */
export function InlineNotice({ leading, title, text, action, onDismiss }: InlineNoticeProps) {
  return (
    <div role="status" className="mx-4 mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-card p-3 ring-1 ring-inset ring-border sm:mx-6 sm:flex-nowrap">
      <div className="shrink-0">{leading}</div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium phone:whitespace-normal">{title}</p>
        {text && <p className="text-sm text-muted-foreground">{text}</p>}
      </div>
      {action && (
        <button type="button" onClick={action.onSelect} className={`${ui.solid} h-9 order-last w-full sm:order-none sm:w-auto`}>
          {action.label}
        </button>
      )}
      <button type="button" onClick={onDismiss} className={ui.icon} aria-label="Dismiss">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
