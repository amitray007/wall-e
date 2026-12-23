import { Coffee, Star } from 'lucide-react';
import { GitHubIcon } from './BrandIcons';
import { SITE_LINKS } from '../lib/links';
import { ui } from '../lib/ui';

const button = `${ui.focus} group inline-flex h-10 items-center phone:h-11 gap-2 rounded-full px-4 text-sm font-medium transition-colors`;

export function SiteFooter() {
  return (
    <footer className="mx-auto flex max-w-lg flex-col items-center gap-4 px-4 pb-24 pt-14 phone:pb-10 text-center text-sm text-muted-foreground">
      <div className="flex w-full flex-wrap items-center justify-center gap-2 border-t border-border pt-7">
        <a
          href={SITE_LINKS.repo}
          target="_blank"
          rel="noopener noreferrer"
          className={`${button} text-foreground ring-1 ring-inset ring-border hover:bg-muted`}
        >
          <GitHubIcon className="h-4 w-4" />
          Star on GitHub
          <Star className="h-3.5 w-3.5 text-muted-foreground transition-colors group-hover:fill-[#ffdd00] group-hover:text-[#ffdd00]" aria-hidden="true" />
        </a>
        {SITE_LINKS.buyMeACoffee && (
          <a href={SITE_LINKS.buyMeACoffee} target="_blank" rel="noopener noreferrer" className={`${button} bg-[#ffdd00] text-zinc-900 hover:bg-[#ffe433]`}>
            <Coffee className="h-4 w-4" aria-hidden="true" />
            Buy me a coffee
          </a>
        )}
      </div>
      <p>
        Made by{' '}
        <a href={SITE_LINKS.authorX} target="_blank" rel="noopener noreferrer" className="tap-target font-medium text-foreground hover:underline">
          {SITE_LINKS.authorHandle}
        </a>
      </p>
    </footer>
  );
}
