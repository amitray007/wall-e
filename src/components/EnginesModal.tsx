import { useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Check, KeyRound, Plus, Search, Trash2 } from 'lucide-react';
import { AddEngineForm } from './AddEngineForm';
import { Modal } from './Modal';
import type { ModalHandle } from './Modal';
import { useEngine } from '../contexts/EngineContext';
import { useIsPhone } from '../hooks/useIsPhone';
import { useToast } from '../hooks/useToast';
import { avatarFor } from '../lib/engines';
import { cn } from '../lib/utils';
import { ui } from '../lib/ui';
import type { Engine } from '../types';

interface EnginesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitch: (engineId: string) => void;
  onOpenToken: () => void;
}

const SEARCH_FROM = 7;

function matchesQuery(engine: Engine, query: string): boolean {
  const q = query.trim().toLowerCase();
  return !q || engine.name.toLowerCase().includes(q) || engine.branch.toLowerCase().includes(q);
}

interface EngineRowProps {
  engine: Engine;
  active: boolean;
  confirmingRemove: boolean;
  onSelect: () => void;
  onAskRemove?: () => void;
  onRemove?: () => void;
}

function EngineRow({ engine, active, confirmingRemove, onSelect, onAskRemove, onRemove }: EngineRowProps) {
  return (
    <li className={cn('group flex items-center gap-1 rounded-2xl pr-1.5 transition-colors', active ? 'bg-muted' : 'hover:bg-muted/60 touch:active:bg-muted/60')}>
      <button type="button" onClick={onSelect} aria-current={active} className={`${ui.focus} flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-2.5 text-left`}>
        <img src={avatarFor(engine)} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded-full bg-muted" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{engine.name}</span>
          <span className="block truncate font-mono text-[11px] text-muted-foreground">{engine.branch}</span>
        </span>
        {active && <Check className="w-4 h-4 shrink-0" aria-label="Current collection" />}
      </button>
      {onAskRemove && onRemove && (
        confirmingRemove ? (
          <button type="button" onClick={onRemove} className={`${ui.focus} tap-target h-8 shrink-0 rounded-full bg-red-500 px-3 text-xs font-medium text-white hover:bg-red-600`}>
            Remove
          </button>
        ) : (
          <button type="button" onClick={onAskRemove} className={cn(ui.icon, 'h-8 w-8 hover:text-red-500')} aria-label={`Remove ${engine.name}`}>
            <Trash2 className="w-4 h-4" />
          </button>
        )
      )}
    </li>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-4 first:mt-0">
      <h3 className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</h3>
      <ul className="space-y-0.5">{children}</ul>
    </section>
  );
}

export function EnginesModal({ isOpen, onClose, onSwitch, onOpenToken }: EnginesModalProps) {
  const toast = useToast();
  const phone = useIsPhone();
  const modal = useRef<ModalHandle>(null);
  const { activeEngine, allEngines, removeEngine, refreshEngines } = useEngine();
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState('');
  const [confirmingRemove, setConfirmingRemove] = useState<string | null>(null);

  const visible = useMemo(() => allEngines.filter((engine) => matchesQuery(engine, query)), [allEngines, query]);
  const custom = visible.filter((engine) => !engine.isDefault);
  const builtIn = visible.filter((engine) => engine.isDefault);

  if (!isOpen) return null;

  const select = (engine: Engine) => {
    onSwitch(engine.id);
    if (engine.id !== activeEngine.id) toast(`Showing ${engine.name}`);
    modal.current?.close();
  };

  const remove = (engine: Engine) => {
    removeEngine(engine.id);
    refreshEngines();
    setConfirmingRemove(null);
    toast(`Removed ${engine.name}`);
  };

  const row = (engine: Engine) => (
    <EngineRow
      key={engine.id}
      engine={engine}
      active={engine.id === activeEngine.id}
      confirmingRemove={confirmingRemove === engine.id}
      onSelect={() => select(engine)}
      onAskRemove={engine.isDefault ? undefined : () => setConfirmingRemove(engine.id)}
      onRemove={engine.isDefault ? undefined : () => remove(engine)}
    />
  );

  if (adding) {
    return (
      <Modal title="Add a GitHub repo" subtitle="Any public repo with images works." onClose={onClose} onBack={() => setAdding(false)}>
        <AddEngineForm
          onSuccess={() => {
            setAdding(false);
            refreshEngines();
            toast('Collection added');
          }}
          onCancel={() => setAdding(false)}
        />
      </Modal>
    );
  }

  return (
    <Modal
      ref={modal}
      tall
      title="Collections"
      subtitle={`${allEngines.length} repos`}
      onClose={onClose}
      footer={
        <button type="button" onClick={() => setAdding(true)} className={`${ui.solid} w-full`}>
          <Plus className="w-4 h-4" />
          Add a GitHub repo
        </button>
      }
    >
      {allEngines.length >= SEARCH_FROM && (
        <div className="mb-3 phone:sticky phone:top-0 phone:z-10 phone:-mx-1 phone:bg-card phone:px-1 phone:pb-2 phone:pt-1">
          <label className="flex h-10 items-center gap-2 rounded-xl bg-muted px-3.5 focus-within:ring-2 focus-within:ring-ring/30 phone:h-11">
            <Search className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Find a collection"
              aria-label="Find a collection"
              autoComplete="off"
              enterKeyHint="search"
              onKeyDown={(event) => event.key === 'Enter' && phone && event.currentTarget.blur()}
              className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none phone:text-base placeholder:text-muted-foreground"
            />
          </label>
        </div>
      )}
      {custom.length > 0 && <Section title="Added by you">{custom.map(row)}</Section>}
      {builtIn.length > 0 && <Section title="Built in">{builtIn.map(row)}</Section>}
      {phone && !query && (
        <button type="button" onClick={onOpenToken} className={cn(ui.focus, 'mt-3 flex h-12 w-full items-center gap-3 rounded-2xl px-2.5 text-left text-sm font-medium active:bg-muted/60')}>
          <span className="grid h-9 w-9 shrink-0 place-items-center"><KeyRound className="h-[18px] w-[18px] text-muted-foreground" aria-hidden="true" /></span>
          Increase usage limit
        </button>
      )}
      {!visible.length && <p className="py-10 text-center text-sm text-muted-foreground">No collections match “{query}”.</p>}
    </Modal>
  );
}

export default EnginesModal;
