import { useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '../lib/utils';

const MOD_KEY = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
const keycap = 'hidden h-6 shrink-0 items-center gap-1 rounded-md border border-b-2 border-border bg-background px-1.5 text-[11px] font-medium leading-none text-muted-foreground sm:flex';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export function SearchBar({ value, onChange, placeholder = 'Search wallpapers' }: SearchBarProps) {
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const focusOnShortcut = (event: KeyboardEvent) => {
      const typing = document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement;
      if ((event.key === 'k' && (event.metaKey || event.ctrlKey)) || (event.key === '/' && !typing)) {
        event.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    };
    document.addEventListener('keydown', focusOnShortcut);
    return () => document.removeEventListener('keydown', focusOnShortcut);
  }, []);

  return (
    <label className="flex h-10 w-full items-center gap-2 rounded-full border border-transparent bg-muted px-3.5 transition-colors focus-within:border-border focus-within:bg-card">
      <Search className="w-4 h-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <input
        ref={input}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => event.key === 'Escape' && onChange('')}
        placeholder={placeholder}
        aria-label="Search wallpapers"
        autoComplete="off"
        className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button type="button" onClick={() => onChange('')} className="grid h-6 w-6 place-items-center rounded-full text-muted-foreground hover:bg-background" aria-label="Clear search">
          <X className="w-3.5 h-3.5" />
        </button>
      ) : (
        <kbd className={keycap} aria-hidden="true">
          <span className={cn(MOD_KEY === '⌘' && 'text-[13px]')}>{MOD_KEY}</span>
          <span>K</span>
        </kbd>
      )}
    </label>
  );
}
