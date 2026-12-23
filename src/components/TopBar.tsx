import type { ReactNode, RefObject } from 'react';
import { Coffee, Moon, Sun } from 'lucide-react';
import { GitHubIcon, XIcon } from './BrandIcons';
import { BrandMark } from './BrandMark';
import { SearchBar } from './SearchBar';
import { SITE_LINKS } from '../lib/links';
import { ui } from '../lib/ui';
import type { Theme } from '../hooks/useTheme';

interface TopBarProps {
  repoSwitcher: ReactNode;
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder: string;
  searchInput: RefObject<HTMLInputElement | null>;
  theme: Theme;
  onToggleTheme: () => void;
  children?: ReactNode;
}

export function TopBar({ repoSwitcher, search, onSearchChange, searchPlaceholder, searchInput, theme, onToggleTheme, children }: TopBarProps) {
  return (
    <header data-searching={search ? true : undefined} className="top-bar sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex max-w-[1920px] flex-wrap items-center gap-x-3 gap-y-2.5 px-4 py-2.5 sm:px-6 md:h-[60px] md:flex-nowrap md:py-0">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 md:flex-none">
          <a href="/" className="tap-target flex items-center gap-2 whitespace-nowrap font-mono text-[15px] font-semibold tracking-wide" aria-label="WALL·E home">
            <BrandMark />
            <span className="[@media(max-width:374px)]:hidden">WALL·E</span>
          </a>
          <span className="text-lg font-light text-muted-foreground/60" aria-hidden="true">/</span>
          {repoSwitcher}
        </div>

        <div className="order-last w-full md:order-none md:mx-auto md:max-w-xl md:flex-1">
          <SearchBar value={search} onChange={onSearchChange} placeholder={searchPlaceholder} inputRef={searchInput} />
        </div>

        <div className="flex items-center gap-1.5">
          <a href={SITE_LINKS.repo} target="_blank" rel="noopener noreferrer" className={`${ui.icon} hidden md:inline-grid`} aria-label="WALL·E on GitHub" title="WALL·E on GitHub">
            <GitHubIcon className="w-[17px] h-[17px]" />
          </a>
          <a href={SITE_LINKS.authorX} target="_blank" rel="noopener noreferrer" className={`${ui.icon} hidden md:inline-grid`} aria-label="X profile" title="X">
            <XIcon className="w-[15px] h-[15px]" />
          </a>
          {SITE_LINKS.buyMeACoffee && (
            <a
              href={SITE_LINKS.buyMeACoffee}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Buy me a coffee"
              className={`${ui.focus} tap-target group inline-flex h-9 items-center gap-2 rounded-full px-0 text-sm font-medium ring-1 ring-inset ring-border transition-colors hover:bg-[#ffdd00] hover:text-zinc-900 hover:ring-[#ffdd00] w-9 justify-center lg:w-auto lg:px-3.5`}
            >
              <Coffee className="w-4 h-4 text-amber-500 group-hover:text-zinc-900" />
              <span className="hidden lg:inline">Buy me a coffee</span>
            </a>
          )}
          <button
            type="button"
            onClick={onToggleTheme}
            className={ui.icon}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="w-[17px] h-[17px]" /> : <Moon className="w-[17px] h-[17px]" />}
          </button>
        </div>
      </div>
      {children}
    </header>
  );
}
