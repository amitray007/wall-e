import type {
  GitHubTreeResponse,
  WallpaperImage,
  Category,
  CategoryNode,
  Engine,
  ThumbnailSize,
} from "../types";
import { getAuthHeaders, parseRateLimitFromHeaders, setRateLimitInfo as saveRateLimitInfo, getCachedRateLimitInfo as getStoredRateLimitInfo, getValidCachedRateLimitInfo as getValidStoredRateLimitInfo, type RateLimitInfo } from "./github-token";

// Image proxy for thumbnails - wsrv.nl supports on-the-fly resizing
const IMAGE_PROXY_URL = "https://wsrv.nl";

// Thumbnail size configurations
const THUMBNAIL_SIZES = {
  small: { width: 300, quality: 75 },
  medium: { width: 400, quality: 80 },
  large: { width: 600, quality: 85 },
};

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

// Cache tree data per engine
const engineCache = new Map<string, GitHubTreeResponse>();
// Track in-flight requests to prevent duplicate API calls
const inflightRequests = new Map<string, Promise<GitHubTreeResponse>>();

/**
 * Fetch the complete repository tree structure for an engine
 */
export async function fetchRepoTree(
  engine: Engine,
): Promise<GitHubTreeResponse> {
  // Check cache first
  if (engineCache.has(engine.id)) {
    return engineCache.get(engine.id)!;
  }

  // Check if there's already a request in flight for this engine
  if (inflightRequests.has(engine.id)) {
    return inflightRequests.get(engine.id)!;
  }

  // Start new request and track it
  const requestPromise = (async () => {
    try {
      const response = await fetch(
        `https://api.github.com/repos/${engine.repoOwner}/${engine.repoName}/git/trees/${engine.treeSha}?recursive=1`,
        { headers: getAuthHeaders() }
      );

      // Parse rate limit info from headers and save to shared storage
      const rateLimitInfo = parseRateLimitFromHeaders(response.headers);
      if (rateLimitInfo) {
        saveRateLimitInfo(rateLimitInfo);
      }

      if (!response.ok) {
        if (response.status === 403) {
          // Check if it's a rate limit error
          const errorData = await response.json().catch(() => ({}));
          if (errorData.message && errorData.message.includes('rate limit')) {
            throw new Error(
              `GitHub API rate limit exceeded. ${rateLimitInfo ? `Limit resets in ${Math.ceil((rateLimitInfo.reset * 1000 - Date.now()) / 60000)} minutes.` : 'Please try again later or add a GitHub token.'}`
            );
          }
          throw new Error('Access forbidden. Repository may be private or unavailable.');
        }
        throw new Error(
          `Failed to fetch repository tree: ${response.statusText}`,
        );
      }

      const data: GitHubTreeResponse = await response.json();
      engineCache.set(engine.id, data);
      return data;
    } finally {
      // Remove from in-flight requests when done
      inflightRequests.delete(engine.id);
    }
  })();

  // Store the promise so concurrent calls can reuse it
  inflightRequests.set(engine.id, requestPromise);
  return requestPromise;
}

/**
 * Check if a file is an image based on extension
 */
function isImageFile(path: string, extensions: string[]): boolean {
  const ext = path.toLowerCase().substring(path.lastIndexOf("."));
  return extensions.includes(ext);
}

/**
 * Get all categories (folders containing images) for an engine
 * @deprecated Use getCategoryTree() for hierarchical structure
 */
export async function getCategories(engine: Engine): Promise<Category[]> {
  const tree = await fetchRepoTree(engine);

  const categoryMap = new Map<string, number>();

  tree.tree.forEach((item) => {
    if (
      item.type === "blob" &&
      isImageFile(item.path, engine.imageExtensions)
    ) {
      const parts = item.path.split("/");

      // Handle both nested (folder/image.png) and flat (image.png) structures
      let category: string;
      if (parts.length >= 2) {
        // Nested: use folder name
        category = parts[0];
      } else {
        // Flat: use 'root' or 'uncategorized' as category
        category = "uncategorized";
      }

      if (!engine.excludedFolders.includes(category)) {
        categoryMap.set(category, (categoryMap.get(category) || 0) + 1);
      }
    }
  });

  return Array.from(categoryMap.entries())
    .map(([name, count]) => ({
      name,
      count,
      path: name,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Build a hierarchical category tree from images
 */
export async function getCategoryTree(engine: Engine): Promise<CategoryNode[]> {
  const allImages = await getAllImages(engine);
  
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

/**
 * Get all images from the repository for an engine
 */
export async function getAllImages(
  engine: Engine,
  thumbnailSize: ThumbnailSize = "medium"
): Promise<WallpaperImage[]> {
  const tree = await fetchRepoTree(engine);
  const rawBaseUrl = `https://raw.githubusercontent.com/${engine.repoOwner}/${engine.repoName}/${engine.branch}`;

  return tree.tree
    .filter((item) => {
      if (
        item.type !== "blob" ||
        !isImageFile(item.path, engine.imageExtensions)
      )
        return false;

      const parts = item.path.split("/");
      // Determine category based on structure
      const category = parts.length >= 2 ? parts[0] : "uncategorized";

      return !engine.excludedFolders.includes(category);
    })
    .map((item) => {
      const parts = item.path.split("/");

      // Handle both nested and flat structures
      const category = parts.length >= 2 ? parts[0] : "uncategorized";
      const fileName = parts[parts.length - 1];

      const fullUrl = `${rawBaseUrl}/${item.path}`;

      return {
        path: item.path,
        url: fullUrl,
        thumbnailUrl: getThumbnailUrl(fullUrl, thumbnailSize),
        category,
        name: fileName,
        size: item.size,
        pathSegments: parts, // Store full path hierarchy
      };
    });
}

/**
 * Get images by category
 */
export async function getImagesByCategory(
  engine: Engine,
  category: string,
  thumbnailSize: ThumbnailSize = "medium"
): Promise<WallpaperImage[]> {
  const allImages = await getAllImages(engine, thumbnailSize);
  return allImages.filter((img) => img.category === category);
}

/**
 * Search images by query (searches in category and filename)
 */
export async function searchImages(
  engine: Engine,
  query: string,
  thumbnailSize: ThumbnailSize = "medium"
): Promise<WallpaperImage[]> {
  const allImages = await getAllImages(engine, thumbnailSize);
  const lowerQuery = query.toLowerCase();

  return allImages.filter(
    (img) =>
      img.category.toLowerCase().includes(lowerQuery) ||
      img.name.toLowerCase().includes(lowerQuery),
  );
}

/**
 * Get paginated images
 */
export function paginateImages(
  images: WallpaperImage[],
  page: number,
  pageSize: number = 20,
): WallpaperImage[] {
  const start = page * pageSize;
  const end = start + pageSize;
  return images.slice(start, end);
}

/**
 * Clear cache for a specific engine
 */
export function clearEngineCache(engineId: string): void {
  engineCache.delete(engineId);
}

/**
 * Clear all engine caches
 */
export function clearAllCaches(): void {
  engineCache.clear();
}

/**
 * Fetch branch SHA from GitHub API
 */
export async function fetchBranchSHA(
  repoOwner: string,
  repoName: string,
  branch: string,
): Promise<string> {
  // First check if the repository exists
  const repoUrl = `https://api.github.com/repos/${repoOwner}/${repoName}`;
  const repoResponse = await fetch(repoUrl, { headers: getAuthHeaders() });

  // Parse rate limit
  const rateLimitInfo = parseRateLimitFromHeaders(repoResponse.headers);
  if (rateLimitInfo) {
    saveRateLimitInfo(rateLimitInfo);
  }

  if (!repoResponse.ok) {
    if (repoResponse.status === 404) {
      throw new Error(
        `Repository '${repoOwner}/${repoName}' not found or is private`,
      );
    }
    if (repoResponse.status === 403) {
      const errorData = await repoResponse.json().catch(() => ({}));
      if (errorData.message && errorData.message.includes('rate limit')) {
        throw new Error('GitHub API rate limit exceeded. Please add a GitHub token in settings.');
      }
      throw new Error('GitHub API rate limit exceeded. Please try again later.');
    }
    throw new Error(`Failed to access repository: ${repoResponse.statusText}`);
  }

  // Then check if the branch exists
  const branchUrl = `https://api.github.com/repos/${repoOwner}/${repoName}/branches/${branch}`;
  const branchResponse = await fetch(branchUrl, { headers: getAuthHeaders() });

  // Parse rate limit
  const branchRateLimitInfo = parseRateLimitFromHeaders(branchResponse.headers);
  if (branchRateLimitInfo) {
    saveRateLimitInfo(branchRateLimitInfo);
  }

  if (!branchResponse.ok) {
    if (branchResponse.status === 404) {
      throw new Error(
        `Branch '${branch}' not found in ${repoOwner}/${repoName}`,
      );
    }
    if (branchResponse.status === 403) {
      throw new Error('GitHub API rate limit exceeded. Please add a GitHub token in settings.');
    }
    throw new Error(`Failed to fetch branch info: ${branchResponse.statusText}`);
  }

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
  const url = `https://api.github.com/users/${username}`;
  const response = await fetch(url, { headers: getAuthHeaders() });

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
