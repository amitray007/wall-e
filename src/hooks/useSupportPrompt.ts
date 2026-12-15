import { useCallback, useState } from 'react';
import { useStoredState } from './useStoredState';
import { SITE_LINKS } from '../lib/links';

/** Downloads before the first ask. */
const ASK_AFTER_DOWNLOADS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;
const SNOOZE_MS = 30 * DAY_MS;
const AFTER_SUPPORT_MS = 180 * DAY_MS;
/** Wait after a download so the ask does not compete with the browser's download UI. */
const SHOW_DELAY_MS = 1200;

interface SupportState {
  downloads: number;
  hiddenUntil: number;
}

/**
 * A one-card ask for support, shown after a few downloads.
 * "Not now" hides it for 30 days; opening the support page hides it for 180 days.
 */
export function useSupportPrompt() {
  const [state, setState] = useStoredState<SupportState>('supportPrompt', { downloads: 0, hiddenUntil: 0 });
  const [visible, setVisible] = useState(false);

  const noteDownload = useCallback(() => {
    if (!SITE_LINKS.buyMeACoffee) return;
    setState((current) => ({ ...current, downloads: current.downloads + 1 }));
    if (state.downloads + 1 >= ASK_AFTER_DOWNLOADS && Date.now() >= state.hiddenUntil) {
      window.setTimeout(() => setVisible(true), SHOW_DELAY_MS);
    }
  }, [state, setState]);

  const hideFor = useCallback((ms: number) => {
    setVisible(false);
    setState((current) => ({ ...current, hiddenUntil: Date.now() + ms }));
  }, [setState]);

  return {
    visible,
    noteDownload,
    snooze: () => hideFor(SNOOZE_MS),
    supported: () => hideFor(AFTER_SUPPORT_MS),
  };
}
