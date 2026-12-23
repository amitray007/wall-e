/** Phones in either orientation. The `phone:` screen in tailwind.config.js uses the same query. */
export const PHONE_QUERY = '(max-width: 639.98px), (max-height: 500px) and (pointer: coarse)';

export function isPhone(): boolean {
  return window.matchMedia(PHONE_QUERY).matches;
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
