import { Grid2x2, Heart, Library, Search } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../lib/utils';
import { ui } from '../lib/ui';

interface TabProps {
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
  current?: boolean;
  filled?: boolean;
}

function Tab({ label, icon: Icon, onSelect, current = false, filled = false }: TabProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={current ? 'page' : undefined}
      className={cn(
        ui.focus,
        'flex h-14 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium text-muted-foreground transition-colors active:text-foreground landscape:h-12 landscape:flex-row landscape:gap-2',
        current && 'text-foreground'
      )}
    >
      <Icon className={cn('h-[22px] w-[22px]', filled && 'fill-red-500 text-red-500')} strokeWidth={current ? 2.25 : 1.75} aria-hidden="true" />
      {label}
    </button>
  );
}

interface TabBarProps {
  showingSaved: boolean;
  onBrowse: () => void;
  onSearch: () => void;
  onCollections: () => void;
  onSaved: () => void;
}

/** Phone navigation, in reach of the thumb. */
export function TabBar({ showingSaved, onBrowse, onSearch, onCollections, onSaved }: TabBarProps) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
    >
      <div className="mx-auto flex max-w-lg px-2">
        <Tab label="Browse" icon={Grid2x2} current={!showingSaved} onSelect={onBrowse} />
        <Tab label="Search" icon={Search} onSelect={onSearch} />
        <Tab label="Collections" icon={Library} onSelect={onCollections} />
        <Tab label="Saved" icon={Heart} current={showingSaved} filled={showingSaved} onSelect={onSaved} />
      </div>
    </nav>
  );
}
