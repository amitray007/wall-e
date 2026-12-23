import { useSyncExternalStore } from 'react';
import { PHONE_QUERY, isPhone } from '../lib/phone';

function subscribe(notify: () => void): () => void {
  const query = window.matchMedia(PHONE_QUERY);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
}

/** True while the window has the phone layout: a tab bar, bottom sheets and the full-screen viewer. */
export function useIsPhone(): boolean {
  return useSyncExternalStore(subscribe, isPhone);
}
