/** Colors the browser bars to match the surface next to them. Returns the color it replaced. */
export function setBarColor(color: string): string {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  const previous = meta?.content ?? '';
  if (meta) meta.content = color;
  return previous;
}
