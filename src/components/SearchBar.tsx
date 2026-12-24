import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { Search, X } from 'lucide-react';
import { isPhone } from '../lib/phone';
import { cn } from '../lib/utils';

const MOD_KEY = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
const keycap = 'hidden h-6 shrink-0 items-center gap-1 rounded-md border border-b-2 border-border bg-background px-1.5 text-[11px] font-medium leading-none text-muted-foreground sm:flex phone:hidden';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  inputRef: RefObject<HTMLInputElement | null>;
}

export function SearchBar({ value, onChange, placeholder = 'Search wallpapers', inputRef: input }: SearchBarProps) {
  const field = useRef<HTMLLabelElement>(null);

  useEffect(() => {
    const focusOnShortcut = (event: KeyboardEvent) => {
      if (document.querySelector('[aria-modal="true"]')) return;
      const typing = document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement;
      if ((event.key === 'k' && (event.metaKey || event.ctrlKey)) || (event.key === '/' && !typing)) {
        event.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    };
    document.addEventListener('keydown', focusOnShortcut);
    return () => document.removeEventListener('keydown', focusOnShortcut);
  }, [input]);

  // Dragging the results puts the on-screen keyboard away, so they get the whole screen.
  useEffect(() => {
    const hideKeyboard = (event: TouchEvent) => {
      if (document.activeElement === input.current && !field.current?.contains(event.target as Node)) input.current?.blur();
    };
    document.addEventListener('touchmove', hideKeyboard, { passive: true });
    return () => document.removeEventListener('touchmove', hideKeyboard);
  }, [input]);

  return (
    <label ref={field} className="flex h-10 w-full items-center gap-2 rounded-full border border-transparent bg-muted px-3.5 transition-colors focus-within:border-border focus-within:bg-card phone:h-11">
      <Search className="w-4 h-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <input
        ref={input}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onChange('');
          else if (event.key === 'Enter' && isPhone()) event.currentTarget.blur();
        }}
        placeholder={placeholder}
        aria-label="Search wallpapers"
        autoComplete="off"
        enterKeyHint="search"
        className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none phone:text-base placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button type="button" onClick={() => onChange('')} className="tap-target grid h-6 w-6 place-items-center rounded-full text-muted-foreground hover:bg-background touch:active:bg-background" aria-label="Clear search">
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
