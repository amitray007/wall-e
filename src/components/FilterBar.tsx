import { ArrowUpDown, ChevronDown, Grid2x2, Grid3x3, Rows2, SlidersHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';
import type { SortOption, ThumbnailSize } from '../types';
import { FILTER_OPTIONS, SORT_OPTIONS, activeFilterKeys, filterLabel } from '../lib/filters';
import type { FilterKey, ImageFilters } from '../lib/filters';
import { Popover, MenuHeading, MenuItem } from './Popover';
import { cn } from '../lib/utils';
import { ui } from '../lib/ui';

export interface FilterControls {
  filters: ImageFilters;
  onFilterChange: <K extends FilterKey>(key: K, value: ImageFilters[K]) => void;
  facetCount: <K extends FilterKey>(key: K, value: ImageFilters[K]) => number;
  sort: SortOption;
  onSortChange: (sort: SortOption) => void;
}

interface FilterBarProps extends FilterControls {
  title: string;
  capitalizeTitle: boolean;
  count: number | null;
  canClear: boolean;
  onClearAll: () => void;
  thumbnailSize: ThumbnailSize;
  onThumbnailSizeChange: (size: ThumbnailSize) => void;
  onOpenSheet: () => void;
}

const SIZES: { value: ThumbnailSize; label: string; icon: ReactNode }[] = [
  { value: 'small', label: 'Small tiles', icon: <Grid3x3 className="w-4 h-4" /> },
  { value: 'medium', label: 'Medium tiles', icon: <Grid2x2 className="w-4 h-4" /> },
  { value: 'large', label: 'Large tiles', icon: <Rows2 className="w-4 h-4" /> },
];

function FilterPill<K extends FilterKey>({ filterKey, controls }: { filterKey: K; controls: FilterControls }) {
  const value = controls.filters[filterKey];
  const active = value !== 'any';
  return (
    <Popover
      title={FILTER_OPTIONS[filterKey].label}
      trigger={({ open, toggle }) => (
        <button type="button" onClick={toggle} aria-haspopup="menu" aria-expanded={open} className={cn(ui.pill, active && ui.pillOn, open && !active && 'bg-muted')}>
          {active ? filterLabel(filterKey, value) : FILTER_OPTIONS[filterKey].label}
          <ChevronDown className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
        </button>
      )}
    >
      {(close) => (
        <div role="menu" aria-label={FILTER_OPTIONS[filterKey].label}>
          <MenuHeading>{FILTER_OPTIONS[filterKey].label}</MenuHeading>
          {FILTER_OPTIONS[filterKey].options.map((option) => {
            const count = controls.facetCount(filterKey, option.value);
            return (
              <MenuItem
                key={option.value}
                checked={option.value === value}
                count={count}
                disabled={option.value !== 'any' && count === 0}
                onSelect={() => { controls.onFilterChange(filterKey, option.value); close(); }}
              >
                {option.label}
              </MenuItem>
            );
          })}
        </div>
      )}
    </Popover>
  );
}

function SortPill({ sort, onSortChange }: Pick<FilterControls, 'sort' | 'onSortChange'>) {
  const label = SORT_OPTIONS.find((option) => option.value === sort)?.label;
  return (
    <Popover
      title="Sort by"
      align="end"
      trigger={({ open, toggle }) => (
        <button type="button" onClick={toggle} aria-haspopup="menu" aria-expanded={open} className={cn(ui.pill, 'phone:max-w-full', open && 'bg-muted')}>
          <ArrowUpDown className="w-4 h-4 text-muted-foreground sm:hidden" aria-hidden="true" />
          <span className="hidden font-normal text-muted-foreground sm:inline">Sort:</span>
          <span className="sr-only sm:hidden">Sort:</span>
          <span className="phone:truncate [@media(max-width:359px)]:sr-only">{label}</span>
          <ChevronDown className="w-3.5 h-3.5 opacity-70 phone:hidden" aria-hidden="true" />
        </button>
      )}
    >
      {(close) => (
        <div role="menu" aria-label="Sort by">
          <MenuHeading>Sort by</MenuHeading>
          {SORT_OPTIONS.map((option) => (
            <MenuItem key={option.value} checked={option.value === sort} onSelect={() => { onSortChange(option.value); close(); }}>
              {option.label}
            </MenuItem>
          ))}
        </div>
      )}
    </Popover>
  );
}

export function FilterBar(props: FilterBarProps) {
  const { title, capitalizeTitle, count, canClear, onClearAll, thumbnailSize, onThumbnailSizeChange, onOpenSheet } = props;
  const activeCount = activeFilterKeys(props.filters).length;
  return (
    <div className="mx-auto flex max-w-[1920px] flex-wrap items-center gap-3 px-4 pt-5 sm:px-6">
      <div className="mr-auto flex min-w-0 items-baseline gap-2.5">
        <h1 className={cn('truncate text-lg font-semibold tracking-tight sm:text-xl', capitalizeTitle && 'capitalize')}>{title}</h1>
        {count !== null && <span className={ui.count}>{count.toLocaleString()} {count === 1 ? 'image' : 'images'}</span>}
        {canClear && (
          <button type="button" onClick={onClearAll} className={ui.textLink}>
            Clear all
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 phone:flex-nowrap phone:portrait:w-full">
        <div className="hidden items-center gap-2 lg:flex">
          {(Object.keys(FILTER_OPTIONS) as FilterKey[]).map((key) => <FilterPill key={key} filterKey={key} controls={props} />)}
          <span className="mx-0.5 h-5 w-px bg-border" aria-hidden="true" />
        </div>
        <button type="button" onClick={onOpenSheet} className={cn(ui.pill, 'shrink-0 lg:hidden', activeCount > 0 && ui.pillOn)}>
          <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
          {activeCount ? `Filters · ${activeCount}` : 'Filters'}
        </button>
        <SortPill sort={props.sort} onSortChange={props.onSortChange} />
        <div role="radiogroup" aria-label="Tile size" className="inline-flex gap-0.5 rounded-full bg-muted p-[3px] phone:ml-auto">
          {SIZES.map((size) => (
            <button
              key={size.value}
              type="button"
              role="radio"
              aria-checked={thumbnailSize === size.value}
              aria-label={size.label}
              title={size.label}
              onClick={() => onThumbnailSizeChange(size.value)}
              className={cn(
                `${ui.focus} tap-target grid h-[30px] w-8 place-items-center rounded-full text-muted-foreground phone:h-8 phone:w-9`,
                thumbnailSize === size.value && 'bg-card text-foreground shadow-sm'
              )}
            >
              {size.icon}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
