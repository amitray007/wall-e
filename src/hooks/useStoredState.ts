import { useEffect, useState } from 'react';

// Older builds stored plain strings such as `medium`, which are not JSON.
function parseStored<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return typeof fallback === 'string' ? (raw as T) : fallback;
  }
}

/**
 * useState that survives reloads through localStorage. It falls back quietly when storage is
 * blocked, or when `isValid` rejects what an older build or another script left there.
 */
export function useStoredState<T>(key: string, fallback: T, isValid: (value: unknown) => value is T = (value): value is T => value !== undefined) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      const stored = parseStored(raw, fallback);
      return isValid(stored) ? stored : fallback;
    } catch {
      return fallback;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Private mode or full storage: the value still works for this visit.
    }
  }, [key, value]);

  return [value, setValue] as const;
}
