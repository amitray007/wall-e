# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

WALL·E Gallery is a high-performance wallpaper gallery app that displays images from **any public GitHub repository**. It supports multiple wallpaper sources (engines) and implements aggressive performance optimizations to handle heavy images efficiently.

**Tech Stack:** React 19 + TypeScript + Vite + Tailwind CSS v3

## Development Commands

```bash
# Start development server (localhost:5173)
npm run dev

# Type check and build for production
npm run build

# Preview production build
npm run preview

# Lint code
npm run lint
```

## Docker Deployment

```bash
# Build and run with Docker Compose
docker-compose up -d --build

# View logs
docker logs wall-e-gallery

# Stop
docker-compose down
```

Uses Caddy as web server (configured in `Caddyfile`). Exposes port 80.

## Architecture

### Engine System (Multi-Source Support)

The app supports multiple wallpaper sources called "engines". Each engine represents a different GitHub repository:

**Engine Storage:**
- **Default engines**: Stored in `src/data/default-engines.json` (15 built-in repositories; the first is the default, and the order is the order people see)
- **Custom engines**: User-added, stored in localStorage under `'wallpaper-engines'`
- **Active engine**: Tracked in localStorage under engine metadata

**Engine Properties:**
```typescript
{
  id: string;                    // Unique identifier
  name: string;                  // Display name (e.g., "<owner>/<repoName>")
  repoOwner: string;             // GitHub username
  repoName: string;              // Repository name
  branch: string;                // Branch to fetch from (usually "main")
  treeSha: string;               // Git commit SHA (40-char hex); the file list and the images both come from it
  excludedFolders: string[];     // Folders to ignore (e.g., [".github", "docs"])
  imageExtensions: string[];     // Supported formats (e.g., [".png", ".jpg"])
  isDefault: boolean;            // True for built-in engines
  avatarUrl?: string;            // GitHub user avatar
  createdAt?: number;            // Timestamp for custom engines
}
```

**Adding New Default Engines:**
Update `src/data/default-engines.json` with the new engine configuration. Fetch tree SHA using:
```bash
curl -s https://api.github.com/repos/{owner}/{repo}/branches/{branch} | grep '"sha"' | head -1
```

### Data Flow & Caching Strategy

The app fetches repository trees once per engine and caches them for the session:

1. **GitHub API** (`src/lib/github-api.ts:fetchRepoTree()`) - Fetches recursive tree structure
2. **Per-engine cache** (`treeCache` Map) - Each engine's data cached separately
3. **Request deduplication** (`inflightRequests` Map) - Prevents concurrent duplicate API calls
4. **Client-side operations** - All filtering, searching, sorting happen on cached data

**Cache Management:**
- Cached per repo, branch and commit, so saving an opened link does not load it again
- Cache cleared when switching engines
- Each engine can maintain its own cache simultaneously
- No automatic refresh (requires page reload or engine re-selection)

### Performance Optimization System

The app uses a **three-tier image loading strategy** to handle heavy wallpapers:

#### 1. Image Proxy Service (wsrv.nl)
- **Location:** `src/lib/github-api.ts:getThumbnailUrl()`
- Generates WebP thumbnails on-the-fly (from ~10MB originals to ~50KB)
- All gallery images use thumbnails only
- **Three sizes available:**
  - Small: 300px width, 75% quality
  - Medium: 400px width, 80% quality (default)
  - Large: 600px width, 85% quality
- User can toggle between sizes (persisted to localStorage as `'thumbnailSize'`)

#### 2. Progressive Loading Components
- **ProgressiveImage** (`src/components/ProgressiveImage.tsx`) - Shows skeleton → thumbnail with blur → sharp
- **MasonrySegment** (`src/components/MasonrySegment.tsx`) - One block of the gallery: thumbnails only, and its tiles are on the page only within 2000px of the screen
- **OptimizedImageModal** (`src/components/OptimizedImageModal.tsx`) - Lazy-loaded; shows the cached thumbnail blurred at full size, then a screen-sized proxy preview (`getPreviewUrl`, max 3840px). Open and Download use the original file

#### 3. Code Splitting & Lazy Loading
Heavy components are lazy-loaded with React.lazy() and Suspense:
- **OptimizedImageModal** - Loaded when user clicks an image
- **EnginesModal** - Loaded when user opens Settings

Skeleton fallbacks during lazy load:
- **GallerySkeleton** (`src/components/GallerySkeleton.tsx`) - Grid placeholder during initial load
- **ModalSkeleton** (`src/components/ModalSkeleton.tsx`) - Modal loading fallback
- **ImageCardSkeleton** (`src/components/ImageCardSkeleton.tsx`) - Single image placeholder

Vite manual chunks configured in `vite.config.ts` for `react-vendor` and `icons`.

#### 4. Rendering Strategy
- **Infinite scroll** (`src/hooks/useInfiniteScroll.ts`) - Loads 20 images per batch
- **Intersection Observer** - Images load 200px before entering viewport
- **Flexbox masonry** - Each image goes into the shortest column (`extendLayout` in `src/lib/gallery-layout.ts`), using thumbnail shapes recorded in `src/lib/aspect-ratios.ts`. A placed image keeps its segment, column and shape, so new pages never move what is on screen. A thumbnail that arrives after its tile was placed is cropped to the tile
- **Measured pages** - `useMeasuredImages` loads a new page's thumbnails before placing it (at most 1.5 s), and the scroll trigger pauses meanwhile
- **Even segment ends** - `extendLayout` ends each segment where the columns are most even (within the last 10 images). The last 30 or more images of a segment wait off the page until it closes; the last tiles of short columns stretch slightly so the edge above a discovery band is flat

**Result:** 99.5% bandwidth reduction, 90% memory reduction (see PERFORMANCE.md for details)

### Component Architecture

#### Core Layout
- **App.tsx** - Main orchestrator: data loading, the filter pipeline (scope → search → filters → sort), and which state to show
- **TopBar.tsx** - Brand, `RepoSwitcher`, search (⌘K or `/`), social links, optional Buy Me a Coffee button, theme toggle; `CategoryChips` render inside it
- **FilterBar.tsx** / **FilterSheet.tsx** - Title, count, Clear all, File type and File size filters with live counts, sort, tile size; the sheet is the phone layout
- **WallpaperFeed.tsx** - Splits the feed into masonry segments of up to 60 images that end on an even edge, and places `DiscoveryBand` suggestions between them
- **MasonrySegment.tsx** - Pinterest-style tiles (thumbnails only) with save and download. Tiles are memoized: pass them stable callbacks (`useStableCallback`)
- **FeedStates.tsx** - Context-aware endings and empty states (no results, nothing saved, empty repo, load error, rate limit) built on `StatePanel`
- **OptimizedImageModal.tsx** - Full-screen preview: arrow keys and swipe, save (S), copy link, more-in-category strip; screen-sized preview, neighbours preloaded
- **InlineNotice.tsx** - In-flow banners for a repo opened from a link, a low rate limit, a rejected token and a partial file list
- **ErrorBoundary.tsx** - Wraps the app, so a crash or a missing script after a deploy offers a reload instead of a blank page

#### Phone Layout
The `phone:` screen (`tailwind.config.js`, same query as `PHONE_QUERY` in `src/lib/phone.ts`) covers phones in both orientations. `touch:` covers any screen without hover. Wider windows must not change when you edit these.
- **TabBar.tsx** - Bottom navigation: Browse, Search, Collections, Saved. The top bar scrolls away except the category chips (`.top-bar` in `src/index.css`)
- **Modal.tsx** and **Popover.tsx** - Become bottom sheets on phones, so a new dialog or menu gets the phone layout for free. `useSheet` adds pull down to close and the exit animation
- **useOverlay** (`src/hooks/useOverlay.ts`) - Every dialog, sheet and phone viewer uses it: focus in and back, Escape, Tab trap, page scroll lock, and the back button (`src/lib/overlays.ts` holds one history entry per open level)
- **PhoneViewer.tsx** - Full-screen image view; gestures live in `src/lib/viewer-gestures.ts` and write transforms directly
- **useKeyboardInset** - Sets `--keyboard`, the height the on-screen keyboard covers
- **`tap-target`** class - 44px touch area around a control that looks smaller

#### State Management
- **useTheme** (`src/hooks/useTheme.ts`) - Dark/light mode with localStorage persistence
- **useInfiniteScroll** (`src/hooks/useInfiniteScroll.ts`) - Pagination logic, 20 images per page
- **useSaved** (`src/hooks/useSaved.ts`) - Hearted wallpapers in localStorage (`savedWallpapers`), across collections and tabs. Compare images with `wallpaperKey` (`src/lib/identity.ts`), never by URL, because the URL changes with the pinned commit
- **useStoredState** (`src/hooks/useStoredState.ts`) - localStorage-backed state for thumbnail size, sort and hidden suggestions
- **useToast** + `ToastProvider` - Short confirmations such as "Saved" and "Link copied"
- Filter, sort and category helpers are pure functions in `src/lib/filters.ts`
- Local state in App.tsx - No external state management library

#### Type System
- **WallpaperImage** interface includes both `url` (full res) and `thumbnailUrl` (proxy)
- All GitHub API responses typed in `src/types/index.ts`

### Styling Approach

- **Tailwind CSS v3** - Utility-first, configured in `tailwind.config.js`
- **CSS variables** - Theme colors defined in `src/index.css` (`:root` and `.dark`)
- **Shadcn-inspired design** - Custom components with `class-variance-authority` for variants
- **Fonts** - Inter for interface text, JetBrains Mono for counts and sizes (Google Fonts)
- **Shared control styles** - Rounded pills, chips and buttons live in `src/lib/ui.ts`
- **Isometric stickers** - `src/stickers/` vendors part of fun-isometric (MIT); `StickerArt` lazy-loads them for empty states

### Key Configuration Files

- **tailwind.config.js** - Custom theme colors using CSS variables (`hsl(var(--background))`)
- **vite.config.ts** - Build configuration
- **tsconfig.json** - TypeScript settings with `verbatimModuleSyntax` enabled (requires `type` imports)

## Important Implementation Details

### TypeScript Import Requirements
Due to `verbatimModuleSyntax`, all type-only imports must use the `type` keyword:
```typescript
// Correct
import type { WallpaperImage } from '../types';

// Will cause build error
import { WallpaperImage } from '../types';
```

### Image URL Structure
- **Full resolution:** `https://raw.githubusercontent.com/{owner}/{repo}/{treeSha}/{path}`, with each path segment encoded. Use the commit, not the branch: files the owner moves later are gone from the branch
- **Thumbnail:** `https://wsrv.nl/?url={encoded-url}&w={width}&q={quality}&output=webp`
  - Width and quality vary based on thumbnail size selection
  - URLs regenerated when user changes thumbnail size

Both URLs are generated in `src/lib/github-api.ts:listImages()` and stored in the WallpaperImage type.

### Repository Structure Support
The app handles both flat and nested repository structures:
- **Nested**: `folder/image.png` → Category = "folder"
- **Flat**: `image.png` → Category = "uncategorized"

Excluded folders are configurable per-engine in the engine configuration. Common exclusions:
- `.github` - GitHub workflows/actions
- `docs`, `pages` - Documentation folders
- `assets`, `logo` - Non-wallpaper assets

### Theme System
- Initial theme defaults to `'dark'`
- Stored in localStorage as `'theme'`
- Applied as class on `<html>` element (`light` or `dark`)
- Toggle button in the top bar

## Key Features Implemented

### Toolbar Controls
1. **Search** - Finds images whose path holds every word, ignoring case and accents (client-side)
2. **Filters** - File type and file size; each option shows how many images it would return
3. **Sort** - Default, Shuffle, Name (A→Z), Name (Z→A), Smallest file, Largest file (persisted)
4. **Tile size** - 3 thumbnail sizes that adjust both download quality and column count (persisted)
5. **Collections** - The repo switcher lists engines and opens EnginesModal and the GitHub token settings

Orientation filtering is not available: the GitHub tree API returns no image dimensions.

### Engine Management UI
- **Supported Engines** (default): Grid layout, 3 columns, 6 per page with pagination
- **Custom Engines** (user-added): List layout, 10 per page with pagination
- **Add Engine Form**:
  - Accepts multiple URL formats (full GitHub URL, short owner/repo format, manual entry)
  - Auto-parses and validates repository
  - Debounced auto-fetch of tree SHA (1-second delay)
  - **Branch auto-detection**: If "main" branch fails, automatically tries "master"
  - Advanced Settings section (collapsible) for Branch and Tree SHA
  - Comprehensive error handling with specific messages
  - Disabled save button with tooltip when validation fails

### Sorting & Filtering
All operations happen client-side on cached data:
- **Category filtering**: Category chips under the top bar; subcategory chips appear when a category has subfolders
- **Search**: Real-time text search
- **Sorting**: Name or file size, ascending or descending
- **Combined**: All filters work together

## Performance Considerations

When modifying the app, maintain these performance characteristics:

1. **Gallery must use thumbnails** - Never load full resolution in the gallery grid
2. **Batch loading** - Keep infinite scroll page size around 20 images
3. **Progressive enhancement** - Show thumbnails first, load full res only when needed
4. **Lazy loading** - All images must use `loading="lazy"` attribute
5. **Memory management** - Clear old engine cache on switch, avoid keeping full-res in state
6. **Request deduplication** - Prevent concurrent duplicate API calls
7. **Column distribution** - Place new images in the shortest column and never move placed ones, so infinite scroll does not scramble

See PERFORMANCE.md for detailed optimization documentation.

## Build Output

- Production build outputs to `dist/`
- Includes favicons: `favicon.svg` (light mode) and `favicon-dark.svg` (dark mode)
- Code-split chunks:
  - `index.js` - Main bundle (~239KB, gzipped: ~75KB)
  - `react-vendor.js` - React core (~12KB)
  - `icons.js` - Lucide icons (~12KB)
  - `EnginesModal.js` - Lazy-loaded (~13KB)
  - `OptimizedImageModal.js` - Lazy-loaded (~2KB)
- CSS: ~19KB (gzipped: ~4KB)
