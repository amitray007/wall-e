import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '../lib/utils';

interface PopoverProps {
  trigger: (state: { open: boolean; toggle: () => void }) => ReactNode;
  children: (close: () => void) => ReactNode;
  align?: 'start' | 'end';
  className?: string;
}

/** A button-anchored panel that closes on outside click and Escape. */
export function Popover({ trigger, children, align = 'start', className }: PopoverProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      {trigger({ open, toggle: () => setOpen((value) => !value) })}
      {open && (
        <div
          className={cn(
            'absolute top-full mt-2 z-40 min-w-[208px] max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-popover p-1.5 text-popover-foreground shadow-[0_16px_40px_-12px_rgb(0_0_0/0.45)] animate-in-down',
            align === 'end' ? 'right-0' : 'left-0',
            className
          )}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function MenuHeading({ children }: { children: ReactNode }) {
  return <p className="px-2.5 pb-1 pt-1.5 text-xs font-medium text-muted-foreground">{children}</p>;
}

interface MenuItemProps {
  children: ReactNode;
  onSelect: () => void;
  checked?: boolean;
  count?: number;
  disabled?: boolean;
  leading?: ReactNode;
}

/** Choice rows show the check in a left slot; rows with a leading icon show it on the right. */
export function MenuItem({ children, onSelect, checked, count, disabled, leading }: MenuItemProps) {
  const isChoice = checked !== undefined;
  const check = <Check className={cn('h-4 w-4 shrink-0', !checked && 'invisible')} strokeWidth={2.25} aria-hidden="true" />;
  return (
    <button
      type="button"
      role={isChoice ? 'menuitemradio' : 'menuitem'}
      aria-checked={checked}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        'flex h-9 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-left text-sm transition-colors',
        'hover:bg-foreground/[0.06] focus-visible:bg-foreground/[0.06] focus-visible:outline-none',
        'disabled:pointer-events-none disabled:opacity-40',
        checked && 'bg-foreground/[0.06] font-medium'
      )}
    >
      {isChoice && !leading && check}
      {leading}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {count !== undefined && <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{count.toLocaleString()}</span>}
      {isChoice && leading && check}
    </button>
  );
}

export function MenuSeparator() {
  return <div className="-mx-1.5 my-1.5 h-px bg-border" />;
}
