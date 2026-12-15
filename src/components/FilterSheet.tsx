import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { FILTER_OPTIONS, NO_FILTERS, SORT_OPTIONS } from '../lib/filters';
import type { FilterKey } from '../lib/filters';
import type { FilterControls } from './FilterBar';
import { cn } from '../lib/utils';
import { ui } from '../lib/ui';

interface FilterSheetProps extends FilterControls {
  resultCount: number;
  onClose: () => void;
}

const option = `${ui.focus} inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium ring-1 ring-inset ring-border disabled:opacity-40`;

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="border-t border-border py-4">
      <h3 className="mb-2.5 text-sm font-semibold">{title}</h3>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

/** Phone layout for the filter toolbar: every option visible in one bottom sheet. */
export function FilterSheet({ resultCount, onClose, ...controls }: FilterSheetProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  const reset = () => {
    (Object.keys(NO_FILTERS) as FilterKey[]).forEach((key) => controls.onFilterChange(key, 'any'));
    controls.onSortChange('default');
  };

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/45 animate-in-fade" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label="Filters" className="absolute inset-x-0 bottom-0 flex max-h-[86vh] flex-col rounded-t-3xl bg-card shadow-2xl animate-in-sheet">
        <div className="mx-auto mt-2.5 h-1 w-9 rounded-full bg-border" />
        <div className="flex items-center justify-between px-5 pt-2 pb-3">
          <h2 className="text-lg font-semibold">Filters</h2>
          <button type="button" onClick={reset} className={ui.textLink}>Reset</button>
        </div>
        <div className="overflow-y-auto px-5">
          {(Object.keys(FILTER_OPTIONS) as FilterKey[]).map((key) => (
            <Group key={key} title={FILTER_OPTIONS[key].label}>
              {FILTER_OPTIONS[key].options.map((item) => {
                const count = controls.facetCount(key, item.value);
                const active = controls.filters[key] === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={item.value !== 'any' && count === 0}
                    onClick={() => controls.onFilterChange(key, item.value)}
                    className={cn(option, active && ui.pillOn)}
                  >
                    {item.label}
                    <span className={cn('font-mono text-[11px]', active ? 'opacity-60' : 'text-muted-foreground')}>{count}</span>
                  </button>
                );
              })}
            </Group>
          ))}
          <Group title="Sort by">
            {SORT_OPTIONS.map((item) => (
              <button
                key={item.value}
                type="button"
                role="radio"
                aria-checked={controls.sort === item.value}
                onClick={() => controls.onSortChange(item.value)}
                className={cn(option, controls.sort === item.value && ui.pillOn)}
              >
                {item.label}
              </button>
            ))}
          </Group>
        </div>
        <div className="border-t border-border px-5 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
          <button type="button" onClick={onClose} className={`${ui.solid} h-11 w-full`}>
            Show {resultCount.toLocaleString()} {resultCount === 1 ? 'wallpaper' : 'wallpapers'}
          </button>
        </div>
      </div>
    </div>
  );
}
