import { isPhone } from './phone';

/**
 * Open overlays, and how the phone's back button closes them. Each level that back should undo
 * holds one history entry, tagged with its depth. Entries are matched to the open levels a tick
 * after a change, so an overlay that closes as another opens reuses the entry.
 */
const DEPTH_KEY = 'overlayDepth';

interface Level {
  onBack: () => void;
}

const levels: Level[] = [];
let locks = 0;
let syncQueued = false;
let traversing = false;
/** The address when we stepped back ourselves. */
let address = '';

function historyDepth(): number {
  return (window.history.state as Record<string, number> | null)?.[DEPTH_KEY] ?? 0;
}

function syncHistory(): void {
  syncQueued = false;
  // A push during our own history.go() would land in the wrong place; popstate syncs again.
  if (traversing) return;
  const depth = historyDepth();
  if (levels.length < depth) {
    traversing = true;
    address = window.location.href;
    window.history.go(levels.length - depth);
  } else if (levels.length > depth && isPhone()) {
    // Closing an overlay goes back in history, which must not undo a scroll made meanwhile.
    window.history.scrollRestoration = 'manual';
    for (let next = depth + 1; next <= levels.length; next += 1) {
      window.history.pushState({ ...window.history.state, [DEPTH_KEY]: next }, '');
    }
  }
}

function queueSync(): void {
  if (syncQueued) return;
  syncQueued = true;
  window.setTimeout(syncHistory);
}

// A reload keeps the history entries but closes every overlay, so step back over them.
if (historyDepth() > 0) queueSync();

window.addEventListener('popstate', () => {
  const depth = historyDepth();
  if (depth === 0) window.history.scrollRestoration = 'auto';
  if (traversing) {
    traversing = false;
    // Closing an overlay is not a navigation: a collection chosen in it keeps the new address.
    if (window.location.href !== address) window.history.replaceState(window.history.state, '', address);
    queueSync();
    return;
  }
  // Forward cannot reopen a closed overlay, so leave its entry again.
  if (depth > levels.length) {
    queueSync();
    return;
  }
  for (const level of levels.slice(depth).reverse()) level.onBack();
});

/** Adds one step that back undoes. Returns a function that removes it; calling that twice is safe. */
export function pushBackLevel(onBack: () => void): () => void {
  const level: Level = { onBack };
  levels.push(level);
  queueSync();
  return () => {
    const index = levels.indexOf(level);
    if (index < 0) return;
    levels.splice(index, 1);
    queueSync();
  };
}

/** Holds the page still behind an overlay. Counted, because one overlay can open while another closes. */
export function lockPageScroll(): () => void {
  let held = true;
  locks += 1;
  document.body.style.overflow = 'hidden';
  document.documentElement.classList.add('overlay-open');
  return () => {
    if (!held) return;
    held = false;
    locks -= 1;
    if (locks > 0) return;
    document.body.style.overflow = '';
    document.documentElement.classList.remove('overlay-open');
  };
}
