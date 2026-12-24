import { useEffect, useState } from 'react';
import { ArrowRight, Shuffle, X } from 'lucide-react';
import type { CategoryNode, Engine, WallpaperImage } from '../types';
import { StatePanel, PanelSection } from './StatePanel';
import { AddRepoCard, CardGrid, CategoryCard, RepoCard } from './CollectionCards';
import { relatedCategories } from '../lib/filters';
import type { FilterKey } from '../lib/filters';
import { SITE_LINKS } from '../lib/links';
import { ui } from '../lib/ui';

export type LoosenKey = FilterKey | 'search';

export interface Loosen {
  key: LoosenKey;
  label: string;
  extra: number;
}

/** What the feed knows about where the visitor is, shared by every ending and empty state. */
export interface FeedContext {
  tree: CategoryNode[];
  category: string | null;
  showingSaved: boolean;
  search: string;
  isFiltered: boolean;
  loosen: Loosen[];
  otherEngines: Engine[];
  previews: (category: string) => WallpaperImage[];
  suggestionsHidden: boolean;
  onSelectCategory: (category: string | null) => void;
  onLoosen: (key: LoosenKey) => void;
  onSwitchEngine: (engineId: string) => void;
  onManageCollections: () => void;
  onShuffle: () => void;
  onShowSuggestions: () => void;
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function LoosenChips({ items, onLoosen }: { items: Loosen[]; onLoosen: (key: LoosenKey) => void }) {
  if (!items.length) return null;
  return (
    <div className="mt-6 flex flex-wrap justify-center gap-2">
      {items.map((item) => (
        <button key={item.key} type="button" onClick={() => onLoosen(item.key)} className={ui.pill}>
          <X className="w-3.5 h-3.5" aria-hidden="true" />
          {item.label}
          <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">+{item.extra.toLocaleString()}</span>
        </button>
      ))}
    </div>
  );
}

function CategoryCards({ ctx, limit, skip = 0 }: { ctx: FeedContext; limit: number; skip?: number }) {
  const nodes = relatedCategories(ctx.tree, ctx.category, limit + skip).slice(skip);
  if (!nodes.length) return null;
  return (
    <CardGrid>
      {nodes.map((node) => (
        <CategoryCard key={node.fullPath} name={node.name} count={node.count} previews={ctx.previews(node.fullPath)} onSelect={() => ctx.onSelectCategory(node.fullPath)} />
      ))}
    </CardGrid>
  );
}

function CollectionGrid({ ctx }: { ctx: FeedContext }) {
  return (
    <CardGrid>
      {ctx.otherEngines.map((engine) => <RepoCard key={engine.id} engine={engine} onSelect={ctx.onSwitchEngine} />)}
      <AddRepoCard onClick={ctx.onManageCollections} />
    </CardGrid>
  );
}

/** Shown after the last image: the next useful step depends on how the visitor got here. */
export function FeedEnding({ ctx, count }: { ctx: FeedContext; count: number }) {
  if (ctx.isFiltered) {
    return (
      <StatePanel title="That’s every match">
        <LoosenChips items={ctx.loosen} onLoosen={ctx.onLoosen} />
        <PanelSection title="Related categories"><CategoryCards ctx={ctx} limit={4} /></PanelSection>
      </StatePanel>
    );
  }
  if (ctx.showingSaved) {
    return (
      <StatePanel sticker="heart" title="End of your saved list" actions={<button type="button" className={ui.outline} onClick={() => ctx.onSelectCategory(null)}>Keep browsing</button>} />
    );
  }
  if (ctx.category) {
    const [next] = relatedCategories(ctx.tree, ctx.category, 1);
    const name = capitalize(ctx.category.split('/').pop() ?? ctx.category);
    return (
      <StatePanel
        title={`End of ${name}`}
        actions={
          <>
            {next && (
              <button type="button" className={ui.solid} onClick={() => ctx.onSelectCategory(next.fullPath)}>
                Next: {capitalize(next.name)} <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <button type="button" className={ui.outline} onClick={() => ctx.onSelectCategory(null)}>All wallpapers</button>
          </>
        }
      >
        <PanelSection title="More categories"><CategoryCards ctx={ctx} limit={4} skip={1} /></PanelSection>
      </StatePanel>
    );
  }
  return (
    <StatePanel
      sticker="trophy"
      title={`You’ve seen all ${count.toLocaleString()}`}
      actions={
        <>
          <button type="button" className={ui.solid} onClick={ctx.onShuffle}><Shuffle className="w-4 h-4" />Shuffle</button>
          {ctx.suggestionsHidden && <button type="button" className={ui.outline} onClick={ctx.onShowSuggestions}>Show suggestions</button>}
        </>
      }
    >
      {ctx.otherEngines.length > 0 && <PanelSection title="Other collections"><CollectionGrid ctx={ctx} /></PanelSection>}
    </StatePanel>
  );
}

export function NoResults({ ctx }: { ctx: FeedContext }) {
  const nodes = relatedCategories(ctx.tree, ctx.category, 5);
  return (
    <StatePanel sticker="search" title={ctx.search ? `No results for “${ctx.search}”` : 'No results'}>
      <LoosenChips items={ctx.loosen} onLoosen={ctx.onLoosen} />
      {nodes.length > 0 && (
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {nodes.map((node) => (
            <button key={node.fullPath} type="button" onClick={() => ctx.onSelectCategory(node.fullPath)} className={ui.chip}>
              {node.name}
              <span className="font-mono text-[11px] text-muted-foreground">{node.count.toLocaleString()}</span>
            </button>
          ))}
        </div>
      )}
    </StatePanel>
  );
}

export function SavedEmpty({ onBrowse }: { onBrowse: () => void }) {
  return (
    <StatePanel sticker="heart" title="Nothing saved yet" text="Tap ♥ on any wallpaper to save it." actions={<button type="button" className={ui.solid} onClick={onBrowse}>Browse wallpapers</button>} />
  );
}

export function EmptyCollection({ ctx, repoName }: { ctx: FeedContext; repoName: string }) {
  return (
    <StatePanel
      sticker="folder"
      title="No wallpapers here"
      text={`${repoName} has no images.`}
      actions={<button type="button" className={ui.solid} onClick={ctx.onManageCollections}>Pick a collection</button>}
    >
      {ctx.otherEngines.length > 0 && <PanelSection title="Other collections"><CollectionGrid ctx={ctx} /></PanelSection>}
    </StatePanel>
  );
}

interface LoadErrorProps {
  message: string;
  fromLink: boolean;
  onRetry: () => void;
  onPickCollection: () => void;
}

/** A shared link to a missing repo fails the same way on every retry, so it offers home instead. */
export function LoadError({ message, fromLink, onRetry, onPickCollection }: LoadErrorProps) {
  return (
    <StatePanel
      sticker="folder"
      title={fromLink ? 'Couldn’t open that repository' : 'Couldn’t load this collection'}
      text={message}
      actions={
        <>
          <button type="button" className={ui.solid} onClick={onRetry}>{fromLink ? 'Go to home' : 'Try again'}</button>
          <button type="button" className={ui.outline} onClick={onPickCollection}>Pick a collection</button>
        </>
      }
    />
  );
}

/** Replaces the page after a crash; most often a tab that was open across a deploy. */
export function PageCrash() {
  return (
    <div className="grid min-h-screen place-items-center bg-background">
      <StatePanel
        title="This page needs a reload"
        text="WALL·E may have been updated while it was open. Your saved wallpapers are safe."
        actions={<button type="button" className={ui.solid} onClick={() => window.location.reload()}>Reload</button>}
      />
    </div>
  );
}

function useCountdown(resetAt: number | null): string | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!resetAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [resetAt]);
  if (!resetAt) return null;
  const seconds = Math.max(0, Math.round(resetAt - now / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** GitHub's unauthenticated limit, explained in one line with a live wait time. */
export function RateLimitPanel({ resetAt, onAddToken }: { resetAt: number | null; onAddToken: () => void }) {
  const wait = useCountdown(resetAt);
  return (
    <StatePanel
      sticker="padlock"
      title="GitHub paused loading"
      text={
        wait ? (
          <>Too many requests this hour. Try again in <span className="font-mono">{wait}</span>, or add a free token to skip the wait.</>
        ) : (
          'Too many requests this hour. Add a free token to skip the wait.'
        )
      }
      actions={
        <>
          <button type="button" className={ui.solid} onClick={onAddToken}>Add free token</button>
          <a href={SITE_LINKS.tokenHelp} target="_blank" rel="noopener noreferrer" className={ui.outline}>What’s a token?</a>
        </>
      }
    />
  );
}
