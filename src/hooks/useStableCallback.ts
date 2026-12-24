import { useCallback, useLayoutEffect, useRef } from 'react';

/** A function that never changes identity but always runs the latest version, so memoized tiles can take it. */
export function useStableCallback<Args extends unknown[], Result>(callback: (...args: Args) => Result): (...args: Args) => Result {
  const latest = useRef(callback);
  useLayoutEffect(() => { latest.current = callback; });
  return useCallback((...args: Args) => latest.current(...args), []);
}
