import { useCallback, useEffect, useMemo, useState } from 'react';
import { useStoredState } from './useStoredState';
import { SITE_LINKS } from '../lib/links';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Who sees the card: any one of these signals that WALL·E was useful, or a one-off signal (see noteEngaged). */
const MIN_VISIT_DAYS = 3;
const MIN_DOWNLOADS = 2;
const MIN_SAVES = 3;
/** Segments of the feed (about 55 images each) scrolled past in one visit. */
export const DEEP_SCROLL_SEGMENTS = 3;
/** How often: once per visit, never within this many days of the last time. */
const COOLDOWN_MS = 45 * DAY_MS;
/** Two "Not now" answers end the card for good. */
const MAX_DISMISSALS = 2;
/** A collection that ends on screen right at load is not a pause; wait this long first. */
const MIN_TIME_ON_PAGE_MS = 20_000;
/** A short beat after the pause, so the card does not land on the same frame. */
const SHOW_DELAY_MS = 900;

interface SupportState {
  visitDays: number;
  lastVisitDay: string;
  downloads: number;
  saves: number;
  dismissals: number;
  lastShown: number;
  supported: boolean;
  /** Set only for one check by a one-off signal (deep scroll, collection switch, token); never stored. */
  engaged?: boolean;
}

const INITIAL: SupportState = { visitDays: 0, lastVisitDay: '', downloads: 0, saves: 0, dismissals: 0, lastShown: 0, supported: false };

function today(): string {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

function qualifies(state: SupportState): boolean {
  return !state.supported
    && state.dismissals < MAX_DISMISSALS
    && (state.visitDays >= MIN_VISIT_DAYS || state.downloads >= MIN_DOWNLOADS || state.saves >= MIN_SAVES || Boolean(state.engaged))
    && Date.now() - state.lastShown >= COOLDOWN_MS;
}

/**
 * Decides when to ask for support. The app reports downloads and saves, and calls
 * `offer` at a natural pause (closing the viewer after a download, reaching the end
 * of a collection, a save from the MIN_SAVES-th on). The card shows only when the rules above allow it.
 */
export function useSupportPrompt() {
  const [stored, setState] = useStoredState<SupportState>('supportPrompt', INITIAL);
  // Older builds stored a different shape; fill in anything missing.
  const state = useMemo<SupportState>(() => ({ ...INITIAL, ...stored }), [stored]);
  const [visible, setVisible] = useState(false);
  const [askedThisVisit, setAskedThisVisit] = useState(false);

  useEffect(() => {
    const day = today();
    setState((current) => {
      const merged = { ...INITIAL, ...current };
      return merged.lastVisitDay === day ? merged : { ...merged, visitDays: merged.visitDays + 1, lastVisitDay: day };
    });
  }, [setState]);

  const noteDownload = useCallback(() => {
    setState((current) => ({ ...INITIAL, ...current, downloads: (current.downloads ?? 0) + 1 }));
  }, [setState]);


  const tryOffer = useCallback((current: SupportState, waitForPage: boolean, delayMs = SHOW_DELAY_MS) => {
    if (!SITE_LINKS.buyMeACoffee || askedThisVisit || !qualifies(current)) return;
    if (waitForPage && performance.now() < MIN_TIME_ON_PAGE_MS) return;
    setAskedThisVisit(true);
    setState((latest) => ({ ...INITIAL, ...latest, lastShown: Date.now() }));
    window.setTimeout(() => setVisible(true), delayMs);
  }, [askedThisVisit, setState]);

  /**
   * A one-off sign of real use that is also the moment to ask: scrolling past
   * DEEP_SCROLL_SEGMENTS, switching collections, adding a GitHub token.
   * `waitForPage` keeps it out of the first seconds, for signals that can fire on load.
   */
  const noteEngaged = useCallback(
    (options: { waitForPage?: boolean; delayMs?: number } = {}) =>
      tryOffer({ ...state, engaged: true }, options.waitForPage ?? false, options.delayMs),
    [tryOffer, state]
  );

  /** For pauses that can happen without the visitor doing anything, such as a collection ending on screen. */
  const offer = useCallback(() => tryOffer(state, true), [tryOffer, state]);

  /** Counts a save; from the MIN_SAVES-th save on, a save is itself a moment to ask. */
  const noteSave = useCallback(() => {
    const next = { ...state, saves: state.saves + 1 };
    setState((current) => ({ ...INITIAL, ...current, saves: (current.saves ?? 0) + 1 }));
    if (next.saves >= MIN_SAVES) tryOffer(next, false);
  }, [state, setState, tryOffer]);

  const dismiss = useCallback(() => {
    setVisible(false);
    setState((current) => ({ ...INITIAL, ...current, dismissals: (current.dismissals ?? 0) + 1 }));
  }, [setState]);

  const supported = useCallback(() => {
    setVisible(false);
    setState((current) => ({ ...INITIAL, ...current, supported: true }));
  }, [setState]);

  return { visible, noteDownload, noteSave, noteEngaged, offer, dismiss, supported };
}
