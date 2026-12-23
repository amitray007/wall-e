import { X } from 'lucide-react';
import { FILTER_OPTIONS } from '../lib/filters';
import type { FilterKey } from '../lib/filters';
import type { FilterControls } from './FilterBar';
import { useIsPhone } from '../hooks/useIsPhone';
import { useSheet } from '../hooks/useSheet';
import { cn } from '../lib/utils';
import { ui } from '../lib/ui';

interface FilterSheetProps extends FilterControls {
  resultCount: number;
  onClose: () => void;
}

const tile = cn(
  ui.focus,
  'flex h-14 flex-col items-start justify-center gap-0.5 rounded-xl px-3.5 text-left ring-1 ring-inset ring-border transition-colors',
  'active:bg-foreground/[0.06] disabled:opacity-40'
);
const tileOn = 'bg-foreground/[0.06] ring-2 ring-foreground';

/** Phone layout for the filters: each option is a tile with its result count. Sort stays in the toolbar. */
export function FilterSheet({ resultCount, onClose, filters, onFilterChange, facetCount }: FilterSheetProps) {
  const phone = useIsPhone();
  const { panel, scrim, close } = useSheet({ onClose, isSheet: phone });

  const keys = Object.keys(FILTER_OPTIONS) as FilterKey[];
  const hasFilters = keys.some((key) => filters[key] !== 'any');

  return (
    <div className="fixed inset-0 z-50">
      <div ref={scrim} className="absolute inset-0 touch-none bg-black/50 animate-in-fade phone:bg-black/60" onClick={() => close()} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Filters"
        tabIndex={-1}
        className={cn(
          'absolute inset-x-0 bottom-0 mx-auto flex flex-col rounded-t-3xl bg-card shadow-2xl outline-none',
          phone ? 'sheet-panel max-w-[640px] animate-in-slide' : 'max-h-[86vh] animate-in-sheet'
        )}
      >
        <div className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-border phone:bg-foreground/20" aria-hidden="true" />
        <div className="flex items-center gap-2 px-5 pb-2 pt-2">
          <h2 className="flex-1 text-lg font-semibold">Filters</h2>
          <button
            type="button"
            onClick={() => keys.forEach((key) => onFilterChange(key, 'any'))}
            disabled={!hasFilters}
            className={cn(ui.focus, 'tap-target h-9 rounded-full px-3 text-sm font-medium text-muted-foreground disabled:opacity-40 enabled:hover:text-foreground')}
          >
            Reset
          </button>
          <button type="button" onClick={() => close()} className={cn(ui.icon, '-mr-2')} aria-label="Close filters">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto overscroll-contain px-5 pb-5 pt-1">
          {keys.map((key) => (
            <section key={key} role="radiogroup" aria-label={FILTER_OPTIONS[key].label}>
              <h3 className="mb-2 text-xs font-medium text-muted-foreground">{FILTER_OPTIONS[key].label}</h3>
              <div className="grid grid-cols-2 gap-2">
                {FILTER_OPTIONS[key].options.map((item) => {
                  const count = facetCount(key, item.value);
                  const active = filters[key] === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={item.value !== 'any' && count === 0}
                      onClick={() => onFilterChange(key, item.value)}
                      className={cn(tile, active && tileOn)}
                    >
                      <span className="text-sm font-medium">{item.label}</span>
                      <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{count.toLocaleString()}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        <div className="border-t border-border px-5 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3">
          <button type="button" onClick={() => close()} className={`${ui.solid} h-11 w-full`}>
            Show {resultCount.toLocaleString()} {resultCount === 1 ? 'wallpaper' : 'wallpapers'}
          </button>
        </div>
      </div>
    </div>
  );
}
