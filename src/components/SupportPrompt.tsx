import { Coffee } from 'lucide-react';
import { SITE_LINKS } from '../lib/links';
import { ui } from '../lib/ui';

interface SupportPromptProps {
  onSupport: () => void;
  onDismiss: () => void;
}

/** A small corner card that asks for support. It never blocks the page. */
export function SupportPrompt({ onSupport, onDismiss }: SupportPromptProps) {
  if (!SITE_LINKS.buyMeACoffee) return null;
  return (
    <aside
      aria-label="Support WALL·E"
      className="fixed inset-x-3 bottom-[calc(12px+env(safe-area-inset-bottom))] z-[60] rounded-2xl border border-border bg-card p-4 shadow-[0_16px_40px_-12px_rgb(0_0_0/0.45)] animate-in-up sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[340px] phone:z-40 phone:bottom-[calc(68px+env(safe-area-inset-bottom))]"
    >
      <div className="flex gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#ffdd00] text-zinc-900" aria-hidden="true">
          <Coffee className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="font-semibold">Enjoying WALL·E?</p>
          <p className="mt-0.5 text-sm text-muted-foreground">It's free and has no ads. A coffee helps keep it running.</p>
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <a
          href={SITE_LINKS.buyMeACoffee}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onSupport}
          className={`${ui.focus} inline-flex h-10 flex-1 phone:h-11 items-center justify-center rounded-full bg-[#ffdd00] px-4 text-sm font-semibold text-zinc-900 hover:bg-[#ffe433]`}
        >
          Buy me a coffee
        </a>
        <button type="button" onClick={onDismiss} className={`${ui.focus} h-10 rounded-full px-4 phone:h-11 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground`}>
          Not now
        </button>
      </div>
    </aside>
  );
}
