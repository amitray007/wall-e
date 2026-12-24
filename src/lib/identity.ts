import type { Engine, WallpaperImage } from '../types';

type RepoRef = Pick<WallpaperImage, 'repo' | 'branch'>;

/** GitHub ignores case in owner and repo names, but not in branches. */
export function repoKey({ repo, branch }: RepoRef): string {
  return `${repo.toLowerCase()}@${branch}`;
}

/** The same repo and branch give the same key, whether opened from a link, added or built in. */
export function engineKey({ repoOwner, repoName, branch }: Engine): string {
  return repoKey({ repo: `${repoOwner}/${repoName}`, branch });
}

/** Names one file across collections. Its URL cannot, because that changes with the pinned commit. */
export function wallpaperKey(image: Pick<WallpaperImage, 'repo' | 'branch' | 'path'>): string {
  return `${repoKey(image)}/${image.path}`;
}
