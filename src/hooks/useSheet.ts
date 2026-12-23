import { useCallback, useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { SpeedMeter, readTransform, sheetCloses } from '../lib/sheet-drag';
import { prefersReducedMotion } from '../lib/phone';
import { useOverlay } from './useOverlay';

const DRAG_START_PX = 6;
const SETTLE = 'transform 260ms cubic-bezier(0.2, 0.8, 0.2, 1)';

interface SheetOptions {
  onClose: () => void;
  /** Whether the panel is attached to the bottom edge, so it can be pulled down and slides away. */
  isSheet: boolean;
  initialFocus?: RefObject<HTMLElement | null>;
}

function slideAway(panel: HTMLElement, scrim: HTMLElement | null, speed: number, onDone: () => void): void {
  // A new pull would cancel the exit and leave a closed sheet on screen.
  panel.style.pointerEvents = 'none';
  const { y } = readTransform(panel);
  const height = panel.offsetHeight;
  // The rest of the way takes as long as the finger's own speed needs, within a quick exit.
  const duration = speed > 0 ? Math.max(120, Math.min(220, (height - y) / speed)) : 200;
  const timing = { duration, easing: speed > 0 ? 'ease-out' : 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' } as const;
  scrim?.animate({ opacity: 0 }, timing);
  panel.animate([{ transform: `translateY(${y}px)` }, { transform: 'translateY(100%)' }], timing).onfinish = onDone;
}

/** The scrolling element under the finger, if the touch started inside one. */
function scrollerAt(target: EventTarget | null, panel: HTMLElement): HTMLElement | null {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== panel) {
    if (node.scrollHeight > node.clientHeight && /auto|scroll/.test(getComputedStyle(node).overflowY)) return node;
    node = node.parentElement;
  }
  return null;
}

/** Lets a finger pull the panel down from anywhere, once the content under it is at its top. */
function attachDrag(panel: HTMLElement, getScrim: () => HTMLElement | null, close: (speed: number) => void): () => void {
  const speed = new SpeedMeter();
  let start: { x: number; y: number; scroller: HTMLElement | null } | null = null;
  let origin = 0;
  let offset = 0;
  let dragging = false;

  const place = (y: number) => {
    offset = Math.max(0, y);
    panel.style.transform = `translateY(${offset}px)`;
    const scrim = getScrim();
    if (scrim) scrim.style.opacity = String(1 - offset / panel.offsetHeight);
  };

  const onStart = (event: TouchEvent) => {
    const touch = event.touches[0];
    const editing = event.target === document.activeElement && event.target instanceof HTMLInputElement;
    start = event.touches.length === 1 && !editing
      ? { x: touch.clientX, y: touch.clientY, scroller: scrollerAt(event.target, panel) }
      : null;
  };

  const onMove = (event: TouchEvent) => {
    const touch = event.touches[0];
    if (!start) return;
    if (!dragging) {
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < DRAG_START_PX) return;
      if (dy < Math.abs(dx) || (start.scroller?.scrollTop ?? 0) > 0 || !event.cancelable) {
        start = null;
        return;
      }
      dragging = true;
      // A sheet that is still arriving is picked up where it is.
      const { y } = readTransform(panel);
      panel.getAnimations().forEach((animation) => animation.cancel());
      panel.style.transition = 'none';
      origin = touch.clientY - y;
      speed.reset(touch.clientY, event.timeStamp);
    }
    event.preventDefault();
    speed.move(touch.clientY, event.timeStamp);
    place(touch.clientY - origin);
  };

  const onEnd = (event: TouchEvent) => {
    start = null;
    if (!dragging) return;
    dragging = false;
    const thrown = speed.release(event.timeStamp);
    if (event.type === 'touchend' && sheetCloses(offset, thrown, panel.offsetHeight)) {
      close(thrown);
      return;
    }
    panel.style.transition = SETTLE;
    panel.style.transform = '';
    const scrim = getScrim();
    if (scrim) scrim.style.opacity = '';
  };

  panel.addEventListener('touchstart', onStart, { passive: true });
  panel.addEventListener('touchmove', onMove, { passive: false });
  panel.addEventListener('touchend', onEnd);
  panel.addEventListener('touchcancel', onEnd);
  return () => {
    panel.removeEventListener('touchstart', onStart);
    panel.removeEventListener('touchmove', onMove);
    panel.removeEventListener('touchend', onEnd);
    panel.removeEventListener('touchcancel', onEnd);
  };
}

/** Behaviour of a panel over a scrim. `close` plays the exit before it calls `onClose`. */
export function useSheet({ onClose, isSheet, initialFocus }: SheetOptions) {
  const panel = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const latest = useRef({ onClose, isSheet });
  useEffect(() => { latest.current = { onClose, isSheet }; });
  const closing = useRef(false);
  const releasePage = useRef(() => {});

  const close = useCallback((speed = 0) => {
    if (closing.current) return;
    closing.current = true;
    releasePage.current();
    const finish = () => latest.current.onClose();
    if (latest.current.isSheet && panel.current && !prefersReducedMotion()) slideAway(panel.current, scrim.current, speed, finish);
    else finish();
  }, []);

  const release = useOverlay(panel, close, initialFocus);
  useEffect(() => {
    releasePage.current = release;
    closing.current = false;
  }, [release]);

  useEffect(() => {
    if (!isSheet || !panel.current) return;
    return attachDrag(panel.current, () => scrim.current, close);
  }, [isSheet, close]);

  return { panel, scrim, close };
}
