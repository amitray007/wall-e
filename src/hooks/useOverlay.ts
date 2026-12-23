import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { lockPageScroll, pushBackLevel } from '../lib/overlays';

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), [tabindex="0"]';

/** The page control behind the open overlay, so a sheet opened from another sheet still returns to it. */
let pageOpener: Element | null = null;

function findOpener(): Element | null {
  const active = document.activeElement;
  if (!active?.closest('[role="dialog"]')) pageOpener = active;
  return pageOpener;
}

function keepTabInside(event: KeyboardEvent, panel: HTMLElement): void {
  const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((item) => item.checkVisibility?.() ?? true);
  if (!items.length) return;
  const edge = event.shiftKey ? items[0] : items[items.length - 1];
  const active = document.activeElement;
  if (active !== edge && active !== panel && panel.contains(active)) return;
  if (active === panel && !event.shiftKey) return;
  event.preventDefault();
  (event.shiftKey ? items[items.length - 1] : items[0]).focus();
}

/**
 * What every dialog, sheet and viewer shares: focus moves in and returns, Escape and the phone's
 * back button dismiss, Tab stays inside and the page behind does not scroll.
 * Returns a function that gives the page back early, for an overlay that animates out.
 */
export function useOverlay(panel: RefObject<HTMLElement | null>, onDismiss: () => void, initialFocus: RefObject<HTMLElement | null> = panel) {
  const [opener] = useState(findOpener);
  const firstFocus = useRef(initialFocus);
  const dismiss = useRef(onDismiss);
  useEffect(() => { dismiss.current = onDismiss; });
  const releases = useRef<(() => void)[]>([]);
  const release = useCallback(() => releases.current.forEach((undo) => undo()), []);

  useEffect(() => {
    releases.current = [lockPageScroll(), pushBackLevel(() => dismiss.current())];
    // Keep a field's autoFocus.
    if (!panel.current?.contains(document.activeElement)) firstFocus.current.current?.focus({ preventScroll: true });

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss.current();
      else if (event.key === 'Tab' && panel.current) keepTabInside(event, panel.current);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      release();
      const focusIsFree = !document.activeElement || document.activeElement === document.body;
      if (focusIsFree && opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, [panel, opener, release]);

  return release;
}

/** A second screen inside an overlay: back returns to the first screen before it closes the overlay. */
export function useBackLevel(onBack: (() => void) | undefined): void {
  const back = useRef(onBack);
  useEffect(() => { back.current = onBack; });
  const active = onBack !== undefined;
  useEffect(() => {
    if (!active) return;
    return pushBackLevel(() => back.current?.());
  }, [active]);
}
