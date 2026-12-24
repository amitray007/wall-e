import type { CategoryNode, SortOption, WallpaperImage } from '../types';
import { findCategoryNode, flattenCategoryPaths } from './category-tree';

export type FileTypeFilter = 'any' | 'jpg' | 'png' | 'webp';
export type FileSizeFilter = 'any' | 'small' | 'medium' | 'large';

export interface ImageFilters {
  type: FileTypeFilter;
  size: FileSizeFilter;
}

export type FilterKey = keyof ImageFilters;

export interface Option<T extends string> {
  value: T;
  label: string;
}

export const NO_FILTERS: ImageFilters = { type: 'any', size: 'any' };

export const FILTER_OPTIONS: { [K in FilterKey]: { label: string; options: Option<ImageFilters[K]>[] } } = {
  type: {
    label: 'File type',
    options: [
      { value: 'any', label: 'Any' },
      { value: 'jpg', label: 'JPG' },
      { value: 'png', label: 'PNG' },
      { value: 'webp', label: 'WebP' },
    ],
  },
  size: {
    label: 'File size',
    options: [
      { value: 'any', label: 'Any' },
      { value: 'small', label: 'Under 1 MB' },
      { value: 'medium', label: '1 – 5 MB' },
      { value: 'large', label: 'Over 5 MB' },
    ],
  },
};

export const SORT_OPTIONS: Option<SortOption>[] = [
  { value: 'default', label: 'Default' },
  { value: 'shuffle', label: 'Shuffle' },
  { value: 'name-asc', label: 'Name A → Z' },
  { value: 'name-desc', label: 'Name Z → A' },
  { value: 'size-asc', label: 'Smallest file' },
  { value: 'size-desc', label: 'Largest file' },
];

export function isSortOption(value: unknown): value is SortOption {
  return SORT_OPTIONS.some((option) => option.value === value);
}

const MB = 1024 * 1024;

export function fileExtension(image: WallpaperImage): string {
  const ext = image.name.split('.').pop()?.toLowerCase() ?? '';
  return ext === 'jpeg' ? 'jpg' : ext;
}

const FILTER_TESTS: { [K in FilterKey]: (image: WallpaperImage, value: ImageFilters[K]) => boolean } = {
  type: (image, value) => fileExtension(image) === value,
  size: (image, value) => {
    const bytes = image.size ?? 0;
    if (value === 'small') return bytes < MB;
    if (value === 'medium') return bytes >= MB && bytes < 5 * MB;
    return bytes >= 5 * MB;
  },
};

export function matchesFilters(image: WallpaperImage, filters: ImageFilters, skip?: FilterKey): boolean {
  return (Object.keys(filters) as FilterKey[]).every((key) => {
    const value = filters[key];
    if (key === skip || value === 'any') return true;
    return (FILTER_TESTS[key] as (img: WallpaperImage, v: string) => boolean)(image, value);
  });
}

export function activeFilterKeys(filters: ImageFilters): FilterKey[] {
  return (Object.keys(filters) as FilterKey[]).filter((key) => filters[key] !== 'any');
}

export function filterLabel<K extends FilterKey>(key: K, value: ImageFilters[K]): string {
  return FILTER_OPTIONS[key].options.find((option) => option.value === value)?.label ?? value;
}

/** Counts the images a filter option would show, holding every other filter fixed. */
export function facetCount<K extends FilterKey>(images: WallpaperImage[], filters: ImageFilters, key: K, value: ImageFilters[K]): number {
  return images.filter((image) => matchesFilters(image, { ...filters, [key]: value })).length;
}

export function filterByCategory(images: WallpaperImage[], tree: CategoryNode[], category: string | null): WallpaperImage[] {
  if (!category) return images;
  if (category === 'uncategorized') return images.filter((image) => image.pathSegments.length === 1);
  const node = findCategoryNode(tree, category);
  if (!node) return images.filter((image) => image.category === category);
  const paths = flattenCategoryPaths(node);
  return images.filter((image) => {
    const folder = image.pathSegments.slice(0, -1).join('/');
    return paths.some((path) => folder === path || folder.startsWith(path + '/'));
  });
}

/** Lower case without accents, so "cafe" finds "Café" however the file name spells it. */
function foldText(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Images whose path holds every word of the query, in any order. */
export function filterBySearch(images: WallpaperImage[], query: string): WallpaperImage[] {
  const words = foldText(query).split(/\s+/).filter(Boolean);
  if (!words.length) return images;
  return images.filter((image) => {
    const path = foldText(image.path);
    return words.every((word) => path.includes(word));
  });
}

// FNV-1a, so a shuffle keeps one stable order per seed while new images stream in.
function hashWithSeed(text: string, seed: number): number {
  let hash = 2166136261 ^ seed;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Counts numbers as numbers: wall 2 comes before wall 10. */
const byName = new Intl.Collator(undefined, { numeric: true });

export function sortImages(images: WallpaperImage[], sort: SortOption, shuffleSeed: number): WallpaperImage[] {
  const compare: Record<Exclude<SortOption, 'default'>, (a: WallpaperImage, b: WallpaperImage) => number> = {
    shuffle: (a, b) => hashWithSeed(a.path, shuffleSeed) - hashWithSeed(b.path, shuffleSeed),
    'name-asc': (a, b) => byName.compare(a.name, b.name),
    'name-desc': (a, b) => byName.compare(b.name, a.name),
    'size-asc': (a, b) => (a.size ?? 0) - (b.size ?? 0),
    'size-desc': (a, b) => (b.size ?? 0) - (a.size ?? 0),
  };
  return sort === 'default' ? images : [...images].sort(compare[sort]);
}

/** Top-level categories after the current one, wrapping around, largest first. */
export function relatedCategories(tree: CategoryNode[], current: string | null, limit: number): CategoryNode[] {
  const ranked = [...tree].sort((a, b) => b.count - a.count);
  const top = current?.split('/')[0];
  const at = ranked.findIndex((node) => node.fullPath === top);
  const rotated = at < 0 ? ranked : [...ranked.slice(at + 1), ...ranked.slice(0, at)];
  return rotated.slice(0, limit);
}

export function formatBytes(bytes = 0): string {
  return bytes >= MB ? `${(bytes / MB).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
