import { ChevronsUpDown, KeyRound, Library } from 'lucide-react';
import type { Engine } from '../types';
import { Popover, MenuHeading, MenuItem, MenuSeparator } from './Popover';
import { useIsPhone } from '../hooks/useIsPhone';
import { avatarFor } from '../lib/engines';
import { ui } from '../lib/ui';

interface RepoSwitcherProps {
  engines: Engine[];
  activeEngine: Engine;
  loading: boolean;
  onSwitch: (engineId: string) => void;
  onManage: () => void;
  onOpenToken: () => void;
}

/** On phones the button opens the full collections sheet, which can search and also holds these actions. */
export function RepoSwitcher({ engines, activeEngine, loading, onSwitch, onManage, onOpenToken }: RepoSwitcherProps) {
  const phone = useIsPhone();
  return (
    <Popover
      title="Collections"
      trigger={({ open, toggle }) => (
        <button
          type="button"
          onClick={phone ? onManage : toggle}
          aria-haspopup={phone ? 'dialog' : 'menu'}
          aria-expanded={open}
          className={`${ui.focus} tap-target flex h-9 min-w-0 items-center gap-2 rounded-lg pl-1.5 pr-2 hover:bg-muted touch:active:bg-muted phone:max-w-full ${open ? 'bg-muted' : ''}`}
        >
          <img src={avatarFor(activeEngine)} alt="" className="h-6 w-6 shrink-0 rounded-full bg-muted" />
          <span className="truncate text-sm font-medium">{loading ? 'Loading…' : activeEngine.name}</span>
          <ChevronsUpDown className="w-3.5 h-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        </button>
      )}
    >
      {(close) => (
        <div role="menu" aria-label="Collections" className="w-72">
          <MenuHeading>Collections</MenuHeading>
          <div className="max-h-[min(360px,55vh)] overflow-y-auto">
            {engines.map((engine) => (
              <MenuItem
                key={engine.id}
                checked={engine.id === activeEngine.id}
                leading={<img src={avatarFor(engine)} alt="" loading="lazy" className="h-6 w-6 rounded-full bg-muted" />}
                onSelect={() => {
                  close();
                  if (engine.id !== activeEngine.id) onSwitch(engine.id);
                }}
              >
                {engine.name}
              </MenuItem>
            ))}
          </div>
          <MenuSeparator />
          <MenuItem leading={<Library className="w-4 h-4 text-muted-foreground" />} onSelect={() => { close(); onManage(); }}>
            Add or manage collections
          </MenuItem>
          <MenuItem leading={<KeyRound className="w-4 h-4 text-muted-foreground" />} onSelect={() => { close(); onOpenToken(); }}>
            Increase usage limit
          </MenuItem>
        </div>
      )}
    </Popover>
  );
}
