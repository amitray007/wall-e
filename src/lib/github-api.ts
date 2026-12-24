import type {
  GitHubTreeItem,
  GitHubTreeResponse,
  WallpaperImage,
  CategoryNode,
  Engine,
  ThumbnailSize,
} from "../types";
import { engineKey } from "./identity";
import { getAuthHeaders, getGitHubToken, isTokenRejected, markTokenRejected, parseRateLimitFromHeaders, setRateLimitInfo as saveRateLimitInfo, getCachedRateLimitInfo as getStoredRateLimitInfo, getValidCachedRateLimitInfo as getValidStoredRateLimitInfo, type RateLimitInfo } from "./github-token";

// Image proxy for thumbnails - wsrv.nl supports on-the-fly resizing
const IMAGE_PROXY_URL = "https://wsrv.nl";

// Thumbnail size configurations
const THUMBNAIL_SIZES = {
  small: { width: 300, quality: 75 },
  medium: { width: 400, quality: 80 },
  large: { width: 600, quality: 85 },
};

export function isThumbnailSize(value: unknown): value is ThumbnailSize {
  return typeof value === "string" && Object.hasOwn(THUMBNAIL_SIZES, value);
}

/**
 * Screen-sized preview through the image proxy: sharp on this display, far lighter than the original
 */
export function getPreviewUrl(originalUrl: string, detail = 1): string {
  const width = Math.min(3840, Math.ceil(window.innerWidth * (window.devicePixelRatio || 1) * detail));
  return `${IMAGE_PROXY_URL}/?url=${encodeURIComponent(originalUrl)}&w=${width}&q=85&output=webp&we`;
}

/**
 * Generate thumbnail URL using image proxy
 */
export function getThumbnailUrl(
  originalUrl: string,
  size: ThumbnailSize = "medium"
): string {
  const config = THUMBNAIL_SIZES[size];
  // wsrv.nl params: w=width, q=quality, output=webp for better compression
  return `${IMAGE_PROXY_URL}/?url=${encodeURIComponent(originalUrl)}&w=${config.width}&q=${config.quality}&output=webp`;
}

const RATE_LIMIT_MESSAGE = "GitHub API rate limit exceeded.";

async function isRateLimited(response: Response): Promise<boolean> {
  if (response.status === 429) return true;
  if (response.status !== 403) return false;
  if (response.headers.get("x-ratelimit-remaining") === "0" || response.headers.has("retry-after")) return true;
  const body = await response.clone().json().catch(() => ({}));
  return typeof body.message === "string" && body.message.includes("rate limit");
}

/** GitHub asks for at least this wait when a secondary limit names none. */
const SECONDARY_WAIT_S = 60;

function rememberRateLimit(response: Response, limited: boolean): void {
  const info = parseRateLimitFromHeaders(response.headers);
  const retryAfter = Number(response.headers.get("retry-after"));
  // A secondary limit has its own wait, while the hourly numbers still look fine.
  if (limited && (retryAfter > 0 || !info || info.remaining > 0)) {
    const reset = Math.ceil(Date.now() / 1000) + (retryAfter || SECONDARY_WAIT_S);
    saveRateLimitInfo({ limit: 60, used: 60, ...info, remaining: 0, reset });
  } else if (info) {
    saveRateLimitInfo(info);
  }
}

/** Calls the GitHub API. An expired token must not block public repos, so a 401 is retried without it. */
async function githubFetch(path: string): Promise<Response> {
  const request = () => fetch(`https://api.github.com${path}`, { headers: getAuthHeaders() });
  const token = isTokenRejected() ? null : getGitHubToken();
  let response = await request();
  if (response.status === 401 && token) {
    markTokenRejected(token);
    response = await request();
  }
  const limited = await isRateLimited(response);
  rememberRateLimit(response, limited);
  if (limited) throw new Error(RATE_LIMIT_MESSAGE);
  return response;
}

const treeCache = new Map<string, GitHubTreeResponse>();
const inflightRequests = new Map<string, Promise<GitHubTreeResponse>>();

function treeKey(engine: Engine): string {
  return `${engineKey(engine)}#${engine.treeSha}`;
}

export function getCachedTree(engine: Engine): GitHubTreeResponse | undefined {
  return treeCache.get(treeKey(engine));
}

// HTTP/2 responses carry no status text, so each status needs its own words.
function treeErrorMessage(status: number): string {
  if (status === 403) return "Access forbidden. Repository may be private or unavailable.";
  if (status === 404) return "GitHub has no files for this collection. The repo may be renamed, private or deleted.";
  return `GitHub answered with status ${status}.`;
}

/**
 * Fetch the complete repository tree structure for an engine
 */
export async function fetchRepoTree(engine: Engine): Promise<GitHubTreeResponse> {
  const key = treeKey(engine);
  const known = treeCache.get(key) ?? inflightRequests.get(key);
  if (known) return known;

  const request = (async () => {
    try {
      const response = await githubFetch(`/repos/${engine.repoOwner}/${engine.repoName}/git/trees/${engine.treeSha}?recursive=1`);
      if (!response.ok) throw new Error(treeErrorMessage(response.status));
      const data: GitHubTreeResponse = await response.json();
      treeCache.set(key, data);
      return data;
    } finally {
      inflightRequests.delete(key);
    }
  })();

  inflightRequests.set(key, request);
  return request;
}

/**
 * Check if a file is an image based on extension
 */
function isImageFile(path: string, extensions: string[]): boolean {
  const ext = path.toLowerCase().substring(path.lastIndexOf("."));
  return extensions.includes(ext);
}

/**
 * Build a hierarchical category tree from images
 */
export function buildCategoryTree(allImages: WallpaperImage[]): CategoryNode[] {
  // Helper to get or create a node in the tree
  const getOrCreateNode = (
    map: Map<string, CategoryNode>,
    name: string,
    fullPath: string,
    level: number
  ): CategoryNode => {
    if (!map.has(name)) {
      map.set(name, {
        name,
        fullPath,
        count: 0,
        directCount: 0,
        children: [],
        level,
      });
    }
    return map.get(name)!;
  };
  
  // Build tree structure
  const rootMap = new Map<string, CategoryNode>();
  
  allImages.forEach((image) => {
    const segments = image.pathSegments.slice(0, -1); // Remove filename
    
    if (segments.length === 0) {
      // Flat structure - add to uncategorized
      const node = getOrCreateNode(rootMap, 'uncategorized', 'uncategorized', 0);
      node.count++;
      node.directCount++;
    } else {
      // Nested structure - build tree path
      let currentMap = rootMap;
      let currentPath = '';
      
      segments.forEach((segment, index) => {
        currentPath = currentPath ? `${currentPath}/${segment}` : segment;
        const node = getOrCreateNode(currentMap, segment, currentPath, index);
        node.count++; // Increment total count for all ancestors
        
        // If this is the last segment (deepest folder), increment direct count
        if (index === segments.length - 1) {
          node.directCount++;
        }
        
        // Prepare for next level - use the children of current node
        if (index < segments.length - 1) {
          // Create a map from children array for next iteration
          const childrenMap = new Map<string, CategoryNode>();
          node.children.forEach(child => childrenMap.set(child.name, child));
          
          // Get or create next child
          const nextSegment = segments[index + 1];
          const nextPath = `${currentPath}/${nextSegment}`;
          const nextNode = getOrCreateNode(childrenMap, nextSegment, nextPath, index + 1);
          
          // Update children array if we added a new node
          if (!node.children.find(c => c.name === nextSegment)) {
            node.children.push(nextNode);
          }
          
          // Move to children map for next iteration
          currentMap = childrenMap;
        }
      });
    }
  });
  
  // Recursively sort nodes and their children
  const sortNodes = (nodes: CategoryNode[]): CategoryNode[] => {
    return nodes
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(node => ({
        ...node,
        children: sortNodes(node.children),
      }));
  };
  
  return sortNodes(Array.from(rootMap.values()));
}

const SYMLINK_MODE = "120000";

function isWallpaper(item: GitHubTreeItem, engine: Engine): boolean {
  if (item.type !== "blob" || item.mode === SYMLINK_MODE || !isImageFile(item.path, engine.imageExtensions)) return false;
  return !engine.excludedFolders.includes(categoryOf(item.path));
}

/** Top folder of a file, or "uncategorized" for a file in the repo root. */
function categoryOf(path: string): string {
  const slash = path.indexOf("/");
  return slash < 0 ? "uncategorized" : path.slice(0, slash);
}

/**
 * List the wallpapers in a repository tree. Images load from the commit the tree was read at,
 * because files the owner moves or deletes later are gone from the branch.
 */
export function listImages(engine: Engine, tree: GitHubTreeResponse, thumbnailSize: ThumbnailSize): WallpaperImage[] {
  const repo = `${engine.repoOwner}/${engine.repoName}`;
  const rawBaseUrl = `https://raw.githubusercontent.com/${repo}/${engine.treeSha}`;

  return tree.tree
    .filter((item) => isWallpaper(item, engine))
    .map((item) => {
      const pathSegments = item.path.split("/");
      const url = `${rawBaseUrl}/${pathSegments.map(encodeURIComponent).join("/")}`;
      return {
        path: item.path,
        url,
        thumbnailUrl: getThumbnailUrl(url, thumbnailSize),
        category: categoryOf(item.path),
        name: pathSegments[pathSegments.length - 1],
        size: item.size,
        pathSegments,
        repo,
        branch: engine.branch,
      };
    });
}

/**
 * Clear cache for a specific engine
 */
export function clearEngineCache(engine: Engine): void {
  treeCache.delete(treeKey(engine));
}

/**
 * Fetch branch SHA from GitHub API
 */
export async function fetchBranchSHA(
  repoOwner: string,
  repoName: string,
  branch: string,
): Promise<string> {
  const repo = `${repoOwner}/${repoName}`;

  // First check if the repository exists
  const repoResponse = await githubFetch(`/repos/${repo}`);
  if (repoResponse.status === 404) throw new Error(`Repository '${repo}' not found or is private`);
  if (!repoResponse.ok) throw new Error(`Failed to access repository: status ${repoResponse.status}`);

  // Then check if the branch exists
  const branchResponse = await githubFetch(`/repos/${repo}/branches/${branch}`);
  if (branchResponse.status === 404) throw new Error(`Branch '${branch}' not found in ${repo}`);
  if (!branchResponse.ok) throw new Error(`Failed to fetch branch info: status ${branchResponse.status}`);

  const data = await branchResponse.json();
  return data.commit.sha;
}

/**
 * Validate repository and fetch tree SHA
 */
export async function validateRepository(
  repoOwner: string,
  repoName: string,
  branch: string,
): Promise<{ valid: boolean; error?: string; sha?: string }> {
  try {
    const sha = await fetchBranchSHA(repoOwner, repoName, branch);
    return { valid: true, sha };
  } catch (error) {
    return {
      valid: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to validate repository",
    };
  }
}

/**
 * Fetch GitHub user avatar URL
 */
export async function fetchUserAvatar(username: string): Promise<string> {
  const response = await githubFetch(`/users/${username}`);

  if (!response.ok) {
    // Return a fallback avatar if fetch fails
    return `https://github.com/${username}.png`;
  }

  const data = await response.json();
  return data.avatar_url || `https://github.com/${username}.png`;
}

/**
 * Get cached rate limit info (from shared storage in github-token.ts)
 */
export function getCachedRateLimitInfo(): RateLimitInfo | null {
  return getStoredRateLimitInfo();
}

/**
 * Get cached rate limit info only if it matches current auth state
 * Returns null if cached data appears stale (prevents UI flicker)
 */
export function getValidCachedRateLimitInfo(): RateLimitInfo | null {
  return getValidStoredRateLimitInfo();
}
