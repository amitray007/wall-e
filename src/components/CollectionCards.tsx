import type { ReactNode } from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import type { Engine, WallpaperImage } from '../types';
import { cn } from '../lib/utils';
import { avatarFor } from '../lib/engines';
import { ui } from '../lib/ui';

const card = `${ui.focus} flex flex-col items-start gap-2.5 rounded-2xl bg-card p-3.5 text-left ring-1 ring-inset ring-border transition hover:-translate-y-0.5 hover:ring-foreground/60 touch:active:scale-[.98]`;

export function RepoCard({ engine, onSelect }: { engine: Engine; onSelect: (engineId: string) => void }) {
  return (
    <button type="button" onClick={() => onSelect(engine.id)} className={card} aria-label={`Open ${engine.name}`}>
      <img src={avatarFor(engine)} alt="" loading="lazy" className="h-10 w-10 rounded-full bg-muted" />
      <span>
        <span className="block text-xs text-muted-foreground">{engine.repoOwner}</span>
        <span className="block font-semibold leading-tight break-words">{engine.repoName}</span>
      </span>
      <span className="mt-auto inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
        Open <ArrowRight className="w-3.5 h-3.5" />
      </span>
    </button>
  );
}

export function AddRepoCard({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={cn(card, 'items-center justify-center border-2 border-dashed border-border bg-transparent ring-0')}>
      <span className="grid h-10 w-10 place-items-center rounded-full bg-muted">
        <Plus className="w-5 h-5" />
      </span>
      <span className="font-semibold">Add a repo</span>
    </button>
  );
}

interface CategoryCardProps {
  name: string;
  count: number;
  previews: WallpaperImage[];
  onSelect: () => void;
}

export function CategoryCard({ name, count, previews, onSelect }: CategoryCardProps) {
  return (
    <button type="button" onClick={onSelect} className={`${ui.focus} rounded-2xl text-left transition hover:-translate-y-0.5 touch:active:scale-[.98]`}>
      <span className="grid h-32 grid-cols-[2fr_1fr] grid-rows-2 gap-[3px] overflow-hidden rounded-2xl bg-muted">
        {previews.map((image, index) => (
          <img key={image.path} src={image.thumbnailUrl} alt="" loading="lazy" className={cn('h-full w-full object-cover', index === 0 && 'row-span-2')} />
        ))}
      </span>
      <span className="flex items-baseline justify-between px-0.5 pt-2 font-semibold capitalize">
        {name}
        <span className="font-mono text-xs font-normal text-muted-foreground">{count.toLocaleString()}</span>
      </span>
    </button>
  );
}

/** Horizontal scroller on small widths, wrapping grid where there is room. */
export function CardRail({ children }: { children: ReactNode }) {
  return (
    <div className="-m-1.5 flex snap-x scroll-px-1.5 gap-3 overflow-x-auto overscroll-x-contain p-1.5 scrollbar-none [&>*]:w-48 [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-52">
      {children}
    </div>
  );
}

export function CardGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3 text-left phone:grid-cols-[repeat(auto-fill,minmax(136px,1fr))]">{children}</div>;
}
