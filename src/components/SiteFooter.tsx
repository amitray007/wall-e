import { Coffee, Star } from 'lucide-react';
import { SITE_LINKS } from '../lib/links';
import { ui } from '../lib/ui';

export function SiteFooter() {
  return (
    <footer className="mx-auto flex max-w-lg flex-col items-center gap-3 px-4 pt-14 pb-24 text-center text-sm text-muted-foreground">
      <div className="flex w-full flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-border pt-6">
        <span>
          Made by{' '}
          <a href={SITE_LINKS.authorGitHub} target="_blank" rel="noopener noreferrer" className="font-medium text-foreground hover:underline">
            {SITE_LINKS.authorHandle}
          </a>
        </span>
        {SITE_LINKS.buyMeACoffee && (
          <a href={SITE_LINKS.buyMeACoffee} target="_blank" rel="noopener noreferrer" className={`${ui.focus} inline-flex h-9 items-center gap-2 rounded-full bg-[#ffdd00] px-3.5 font-medium text-zinc-900 hover:bg-[#ffe433]`}>
            <Coffee className="w-4 h-4" />
            Buy me a coffee
          </a>
        )}
      </div>
      <a href={SITE_LINKS.repo} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 hover:text-foreground">
        <Star className="w-3.5 h-3.5" />
        Star WALL·E on GitHub
      </a>
    </footer>
  );
}
