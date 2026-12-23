import { useEffect, useRef } from 'react';
import type { ReactNode, WheelEvent } from 'react';
import { isPhone } from '../lib/phone';
import { cn } from '../lib/utils';
import { ui } from '../lib/ui';

export interface ChipItem {
  key: string;
  label: string;
  count: number;
  icon?: ReactNode;
}

interface CategoryChipsProps {
  items: ChipItem[];
  selected: string;
  onSelect: (key: string) => void;
  label: string;
  className?: string;
}

// A vertical wheel scrolls the row sideways, so mouse users reach every chip.
function scrollSideways(event: WheelEvent<HTMLElement>) {
  if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) event.currentTarget.scrollLeft += event.deltaY;
}

export function CategoryChips({ items, selected, onSelect, label, className }: CategoryChipsProps) {
  const row = useRef<HTMLElement>(null);

  // A phone shows about three chips, so the chosen one moves to the middle.
  useEffect(() => {
    const chip = row.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!row.current || !chip || !isPhone()) return;
    row.current.scrollTo({ left: chip.offsetLeft - (row.current.clientWidth - chip.offsetWidth) / 2, behavior: 'smooth' });
  }, [selected]);

  return (
    <div className={cn('relative mx-auto max-w-[1920px]', className)}>
      <nav ref={row} aria-label={label} onWheel={scrollSideways} className="flex gap-2 overflow-x-auto overscroll-x-contain px-4 pb-3 scrollbar-none sm:px-6 phone:-mt-1 phone:pt-1">
        {items.map((item) => {
          const active = item.key === selected;
          return (
            <button key={item.key} type="button" aria-pressed={active} onClick={() => onSelect(item.key)} className={cn(ui.chip, active && ui.chipOn)}>
              {item.icon}
              <span>{item.label}</span>
              <span className={cn('font-mono text-[11px]', active ? 'opacity-60' : 'text-muted-foreground')}>{item.count.toLocaleString()}</span>
            </button>
          );
        })}
      </nav>
      <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-background" aria-hidden="true" />
    </div>
  );
}
