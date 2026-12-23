import { useEffect } from 'react';

/** Browser bars resize the viewport too, but by less than any on-screen keyboard. */
const MIN_KEYBOARD_PX = 120;

/**
 * Keeps `--keyboard` on the root element at the height the on-screen keyboard covers.
 * Phones draw the keyboard over the page, so anything fixed to the bottom edge must move up by it.
 */
export function useKeyboardInset(): void {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    let inset = 0;
    const update = () => {
      // A pinch-zoomed page has a small visual viewport and no keyboard.
      const covered = viewport.scale > 1.01 ? 0 : Math.round(window.innerHeight - viewport.height - viewport.offsetTop);
      const next = covered > MIN_KEYBOARD_PX ? covered : 0;
      if (next === inset) return;
      inset = next;
      document.documentElement.style.setProperty('--keyboard', `${inset}px`);
      const field = document.activeElement;
      if (inset && field?.closest('[role="dialog"]')) field.scrollIntoView({ block: 'nearest' });
    };
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);
}
