import { useState, useEffect, useMemo, useRef, lazy, Suspense, useCallback } from 'react';
import UmamiAnalytics from '@danielgtmn/umami-react';
import { AlertTriangle, Heart } from 'lucide-react';
import type { WallpaperImage, CategoryNode, ThumbnailSize, SortOption, Engine } from './types';
import { getAllImages, getCategoryTree } from './lib/github-api';
import { fetchRateLimitInfo, hasGitHubToken } from './lib/github-token';
import type { RateLimitInfo } from './lib/github-token';
import { findCategoryNode } from './lib/category-tree';
import {
  NO_FILTERS, activeFilterKeys, facetCount, filterByCategory, filterBySearch, filterLabel, matchesFilters, relatedCategories, sortImages,
} from './lib/filters';
import type { FilterKey, ImageFilters } from './lib/filters';
import { buildImageShareUrl, clearImageFromUrl, getImageFromUrl, updateUrlWithEngine } from './lib/url-params';
import { useTheme } from './hooks/useTheme';
import { useInfiniteScroll } from './hooks/useInfiniteScroll';
import { useSaved } from './hooks/useSaved';
import { useStoredState } from './hooks/useStoredState';
import { useToast } from './hooks/useToast';
import { useIsPhone } from './hooks/useIsPhone';
import { useKeyboardInset } from './hooks/useKeyboardInset';
import { useEngine } from './contexts/EngineContext';
import { useUrlEngine } from './hooks/useUrlEngine';
import { TabBar } from './components/TabBar';
import { TopBar } from './components/TopBar';
import { RepoSwitcher } from './components/RepoSwitcher';
import { CategoryChips } from './components/CategoryChips';
import type { ChipItem } from './components/CategoryChips';
import { FilterBar } from './components/FilterBar';
import type { FilterControls } from './components/FilterBar';
import { FilterSheet } from './components/FilterSheet';
import { WallpaperFeed } from './components/WallpaperFeed';
import { useMeasuredImages } from './hooks/useMeasuredImages';
import { DEEP_SCROLL_SEGMENTS, useSupportPrompt } from './hooks/useSupportPrompt';
import { SupportPrompt } from './components/SupportPrompt';
import { WhenVisible } from './components/WhenVisible';
import { DiscoveryBand } from './components/DiscoveryBand';
import { AddRepoCard, CategoryCard, RepoCard } from './components/CollectionCards';
import { avatarFor } from './lib/engines';
import { InfiniteScrollTrigger } from './components/InfiniteScrollTrigger';
import { GallerySkeleton } from './components/GallerySkeleton';
import { ModalSkeleton } from './components/ModalSkeleton';
import { InlineNotice } from './components/InlineNotice';
import { SiteFooter } from './components/SiteFooter';
import { EmptyCollection, FeedEnding, LoadError, NoResults, RateLimitPanel, SavedEmpty } from './components/FeedStates';
import type { FeedContext, Loosen, LoosenKey } from './components/FeedStates';

const OptimizedImageModal = lazy(() => import('./components/OptimizedImageModal'));
const EnginesModal = lazy(() => import('./components/EnginesModal'));
const SettingsModal = lazy(() => import('./components/SettingsModal'));

const PAGE_SIZE = 20;
const SEGMENT_SIZE = 60;
const LOW_LIMIT = 10;
const RELATED_LIMIT = 24;

type ChipKey = 'all' | 'saved' | string;

interface ViewerState {
  images: WallpaperImage[];
  index: number;
}

function isSameRepo(a: Engine, b: Engine): boolean {
  return a.repoOwner === b.repoOwner && a.repoName === b.repoName && a.branch === b.branch;
}

function firstImagesByTopCategory(images: WallpaperImage[], perCategory: number): Map<string, WallpaperImage[]> {
  const previews = new Map<string, WallpaperImage[]>();
  for (const image of images) {
    if (image.pathSegments.length < 2) continue;
    const list = previews.get(image.pathSegments[0]) ?? [];
    if (list.length < perCategory) previews.set(image.pathSegments[0], [...list, image]);
  }
  return previews;
}

function subcategoryItems(tree: CategoryNode[], category: string | null): ChipItem[] {
  const top = category ? findCategoryNode(tree, category.split('/')[0]) : null;
  if (!top?.children.length) return [];
  return [
    { key: top.fullPath, label: 'All', count: top.count },
    ...top.children.map((child) => ({ key: child.fullPath, label: child.name, count: child.count })),
  ];
}

async function downloadImage(image: WallpaperImage): Promise<void> {
  const response = await fetch(image.url);
  const url = window.URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = image.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Phones read the file after the click, so the address must outlive it.
  window.setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
}

function App() {
  const toast = useToast();
  const phone = useIsPhone();
  const { theme, toggleTheme } = useTheme();
  useKeyboardInset();
  const searchInput = useRef<HTMLInputElement>(null);
  const { activeEngine, setTemporaryEngine, addEngine, switchEngine, allEngines, isWaitingForUrlEngine, setUrlEngineResolved } = useEngine();

  const [allImages, setAllImages] = useState<WallpaperImage[]>([]);
  const [categoryTree, setCategoryTree] = useState<CategoryNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showingSaved, setShowingSaved] = useState(false);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<ImageFilters>(NO_FILTERS);
  const [thumbnailSize, setThumbnailSize] = useStoredState<ThumbnailSize>('thumbnailSize', 'medium');
  const [sortOption, setSortOption] = useStoredState<SortOption>('sortOption', 'default');
  const [shuffleSeed, setShuffleSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const [suggestionsHidden, setSuggestionsHidden] = useStoredState('hideSuggestions', false);

  const [viewer, setViewer] = useState<ViewerState | null>(null);
  const [showFilterSheet, setShowFilterSheet] = useState(false);
  const [showEnginesModal, setShowEnginesModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  const [urlEngineError, setUrlEngineError] = useState<string | null>(null);
  const [urlLoadedEngine, setUrlLoadedEngine] = useState<Engine | null>(null);
  const [rateLimitInfo, setRateLimitInfo] = useState<RateLimitInfo | null>(null);
  const [lowLimitDismissed, setLowLimitDismissed] = useState(false);

  const { savedImages, savedCount, isSaved, toggleSaved } = useSaved(thumbnailSize);

  const urlEngineState = useUrlEngine({
    onEngineLoaded: (engine) => {
      const existing = allEngines.find((candidate) => isSameRepo(candidate, engine));
      setUrlEngineError(null);
      if (existing) {
        switchEngine(existing.id);
        setUrlLoadedEngine(null);
        setUrlEngineResolved();
      } else {
        // setTemporaryEngine also marks the URL engine as resolved.
        setTemporaryEngine(engine);
        setUrlLoadedEngine(engine);
      }
    },
    onError: setUrlEngineError,
    onResolved: setUrlEngineResolved,
  });

  const handleSaveUrlEngine = async () => {
    if (!urlLoadedEngine) return;
    try {
      const { name, repoOwner, repoName, branch, treeSha, excludedFolders, imageExtensions, avatarUrl } = urlLoadedEngine;
      const saved = await addEngine({ name, repoOwner, repoName, branch, treeSha, excludedFolders, imageExtensions, avatarUrl });
      await switchEngine(saved.id);
      setUrlLoadedEngine(null);
      window.history.replaceState({}, '', window.location.pathname);
      toast('Collection saved');
    } catch (err) {
      console.error('Failed to save collection:', err);
      toast('Could not save the collection. Try again.');
    }
  };

  const refreshRateLimitInfo = useCallback(async () => {
    const info = await fetchRateLimitInfo();
    if (info) setRateLimitInfo(info);
  }, []);

  useEffect(() => {
    document.title = isWaitingForUrlEngine ? 'WALL·E Gallery - Loading...' : `WALL·E Gallery - ${activeEngine.name}`;
  }, [activeEngine, isWaitingForUrlEngine]);

  // One fresh /rate_limit read per collection, after its data has loaded.
  const lastRateLimitFetch = useRef<string | null>(null);
  useEffect(() => {
    if (isWaitingForUrlEngine || loading || error || lastRateLimitFetch.current === activeEngine.id) return;
    lastRateLimitFetch.current = activeEngine.id;
    refreshRateLimitInfo();
  }, [loading, error, activeEngine.id, isWaitingForUrlEngine, refreshRateLimitInfo]);

  useEffect(() => {
    if (!activeEngine.isDefault && activeEngine.id.startsWith('url-')) {
      updateUrlWithEngine(activeEngine.repoOwner, activeEngine.repoName, activeEngine.branch);
    }
  }, [activeEngine]);

  useEffect(() => {
    if (isWaitingForUrlEngine) return;
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const [images, tree] = await Promise.all([getAllImages(activeEngine, thumbnailSize), getCategoryTree(activeEngine)]);
        if (cancelled) return;
        setAllImages(images);
        setCategoryTree(tree);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load wallpapers');
        console.error('Error loading data:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [activeEngine, thumbnailSize, isWaitingForUrlEngine]);

  useEffect(() => {
    setSelectedCategory(null);
    setFilters(NO_FILTERS);
  }, [activeEngine.id]);

  // Filtering pipeline: scope (collection or saved) → search → filters → sort.
  // Saved items feed the gallery only in the Saved view, so hearting a tile elsewhere does not rebuild it.
  const inCategory = useMemo(
    () => filterByCategory(allImages, categoryTree, selectedCategory),
    [allImages, categoryTree, selectedCategory]
  );
  const scoped = showingSaved ? savedImages : inCategory;
  const searched = useMemo(() => filterBySearch(scoped, search), [scoped, search]);
  const visible = useMemo(
    () => sortImages(searched.filter((image) => matchesFilters(image, filters)), sortOption, shuffleSeed),
    [searched, filters, sortOption, shuffleSeed]
  );

  const activeKeys = activeFilterKeys(filters);
  const isFiltered = Boolean(search.trim()) || activeKeys.length > 0;

  const loosen = useMemo<Loosen[]>(() => {
    const items: Loosen[] = [];
    if (search.trim()) {
      const extra = scoped.filter((image) => matchesFilters(image, filters)).length - visible.length;
      if (extra > 0) items.push({ key: 'search', label: 'Clear search', extra });
    }
    for (const key of activeFilterKeys(filters)) {
      const extra = searched.filter((image) => matchesFilters(image, filters, key)).length - visible.length;
      if (extra > 0) items.push({ key, label: `Remove ${filterLabel(key, filters[key])}`, extra });
    }
    return items;
  }, [search, scoped, searched, filters, visible.length]);

  // A new query starts from the top; the same query with updated items (such as unsaving in Saved) keeps its place.
  const queryKey = JSON.stringify([activeEngine.id, showingSaved, selectedCategory, search, filters, sortOption, shuffleSeed]);
  const { displayedImages, hasMore, fetchMore } = useInfiniteScroll({ allImages: visible, pageSize: PAGE_SIZE, resetKey: queryKey });
  // Each page is shown once its thumbnail shapes are known, so tiles go into the shortest column.
  const readyImages = useMeasuredImages(displayedImages);
  const measuring = readyImages.length < displayedImages.length;

  const previewsByCategory = useMemo(() => firstImagesByTopCategory(allImages, 3), [allImages]);
  const otherEngines = useMemo(() => allEngines.filter((engine) => engine.id !== activeEngine.id), [allEngines, activeEngine.id]);
  const subcategories = useMemo(() => subcategoryItems(categoryTree, selectedCategory), [categoryTree, selectedCategory]);

  const chipItems = useMemo<ChipItem[]>(() => [
    { key: 'all', label: 'All', count: allImages.length },
    { key: 'saved', label: 'Saved', count: savedCount, icon: <Heart className="w-4 h-4 fill-red-500 text-red-500" aria-hidden="true" /> },
    ...[...categoryTree].sort((a, b) => b.count - a.count).map((node) => ({ key: node.fullPath, label: node.name, count: node.count })),
  ], [allImages.length, savedCount, categoryTree]);

  const selectChip = useCallback((key: ChipKey) => {
    setShowingSaved(key === 'saved');
    setSelectedCategory(key === 'all' || key === 'saved' ? null : key);
    window.scrollTo({ top: 0 });
  }, []);

  const changeSearch = (value: string) => {
    setSearch(value);
    // The keyboard leaves half a screen on a phone, so the first matches must be in it.
    if (phone) window.scrollTo({ top: 0 });
  };

  const clearAll = () => {
    setSearch('');
    setFilters(NO_FILTERS);
    selectChip('all');
  };

  const loosenOne = (key: LoosenKey) => {
    if (key === 'search') setSearch('');
    else setFilters((current) => ({ ...current, [key]: 'any' }));
  };

  const support = useSupportPrompt();
  const { noteDownload, noteSave, noteEngaged, offer: offerSupport } = support;
  const noteDeepScroll = useCallback(() => noteEngaged(), [noteEngaged]);
  // Switching collections counts once the new one has loaded; a shared link that switches on open does not.
  const lastEngineId = useRef(activeEngine.id);
  const switchedCollection = useRef(false);
  useEffect(() => {
    if (lastEngineId.current !== activeEngine.id) switchedCollection.current = true;
    lastEngineId.current = activeEngine.id;
  }, [activeEngine.id]);
  useEffect(() => {
    if (loading || !switchedCollection.current) return;
    switchedCollection.current = false;
    noteEngaged({ waitForPage: true, delayMs: 1500 });
  }, [loading, activeEngine.id, noteEngaged]);
  // Adding a token counts when its window closes.
  const hadTokenOnOpen = useRef(false);
  useEffect(() => {
    if (showSettingsModal) hadTokenOnOpen.current = hasGitHubToken();
  }, [showSettingsModal]);
  // A download in the viewer makes closing it a good moment to ask.
  const downloadedInViewer = useRef(false);

  const handleToggleSaved = useCallback((image: WallpaperImage) => {
    const nowSaved = toggleSaved(image);
    if (nowSaved) noteSave();
    toast(nowSaved ? 'Saved' : 'Removed');
  }, [toggleSaved, toast, noteSave]);

  const handleDownload = useCallback(async (image: WallpaperImage) => {
    try {
      await downloadImage(image);
      noteDownload();
      downloadedInViewer.current = true;
    } catch (err) {
      console.error('Download failed:', err);
      toast('Download failed. Try again.');
    }
  }, [toast, noteDownload]);

  const handleCopyLink = async (image: WallpaperImage) => {
    try {
      await navigator.clipboard.writeText(buildImageShareUrl(image.url, image.path));
      toast('Link copied');
    } catch {
      toast('Could not copy the link');
    }
  };

  const relatedTo = useCallback(
    (image: WallpaperImage) => allImages.filter((item) => item.category === image.category).slice(0, RELATED_LIMIT),
    [allImages]
  );

  const openImage = useCallback((image: WallpaperImage) => {
    downloadedInViewer.current = false;
    setViewer({ images: visible, index: Math.max(0, visible.indexOf(image)) });
  }, [visible]);

  const openRelated = (image: WallpaperImage) => {
    setViewer((current) => {
      const inList = current?.images.findIndex((item) => item.url === image.url) ?? -1;
      if (current && inList >= 0) return { ...current, index: inList };
      const related = relatedTo(image);
      return { images: related, index: Math.max(0, related.findIndex((item) => item.url === image.url)) };
    });
  };

  // A shared link (?img=path) opens its wallpaper once the collection has loaded.
  const deepLinkHandled = useRef(false);
  useEffect(() => {
    if (deepLinkHandled.current || loading || isWaitingForUrlEngine || !allImages.length) return;
    deepLinkHandled.current = true;
    const path = getImageFromUrl();
    if (!path) return;
    const index = allImages.findIndex((image) => image.path === path);
    if (index >= 0) setViewer({ images: allImages, index });
    clearImageFromUrl();
  }, [loading, isWaitingForUrlEngine, allImages]);

  const filterControls: FilterControls = {
    filters,
    onFilterChange: (key, value) => setFilters((current) => ({ ...current, [key]: value })),
    facetCount: <K extends FilterKey>(key: K, value: ImageFilters[K]) => facetCount(searched, filters, key, value),
    sort: sortOption,
    onSortChange: (sort) => {
      if (sort === 'shuffle') setShuffleSeed(Math.floor(Math.random() * 1e9));
      setSortOption(sort);
    },
  };

  const feedContext: FeedContext = {
    tree: categoryTree,
    category: selectedCategory,
    showingSaved,
    search: search.trim(),
    isFiltered,
    loosen,
    otherEngines,
    previews: (category) => previewsByCategory.get(category.split('/')[0]) ?? [],
    suggestionsHidden,
    onSelectCategory: (category) => selectChip(category ?? 'all'),
    onLoosen: loosenOne,
    onSwitchEngine: (engineId) => { switchEngine(engineId); window.scrollTo({ top: 0 }); },
    onManageCollections: () => setShowEnginesModal(true),
    onShuffle: () => {
      setShuffleSeed(Math.floor(Math.random() * 1e9));
      setSortOption('shuffle');
      window.scrollTo({ top: 0 });
    },
    onShowSuggestions: () => setSuggestionsHidden(false),
  };

  const hideSuggestions = () => {
    setSuggestionsHidden(true);
    toast('Suggestions hidden');
  };

  const renderBreak = (segment: number) => {
    if (suggestionsHidden || showingSaved || selectedCategory || isFiltered) return null;
    if (segment === 1 && otherEngines.length) {
      return (
        <DiscoveryBand title="Explore other collections" onHide={hideSuggestions}>
          {otherEngines.map((engine) => <RepoCard key={engine.id} engine={engine} onSelect={feedContext.onSwitchEngine} />)}
          <AddRepoCard onClick={feedContext.onManageCollections} />
        </DiscoveryBand>
      );
    }
    if (segment === 2 && categoryTree.length > 1) {
      return (
        <DiscoveryBand title="Browse by category" onHide={hideSuggestions}>
          {relatedCategories(categoryTree, null, 8).map((node) => (
            <CategoryCard key={node.fullPath} name={node.name} count={node.count} previews={feedContext.previews(node.fullPath)} onSelect={() => selectChip(node.fullPath)} />
          ))}
        </DiscoveryBand>
      );
    }
    return null;
  };

  const showSkeleton = loading || urlEngineState.loading || isWaitingForUrlEngine;
  const displayError = urlEngineError || error;
  const isRateLimited = Boolean(displayError && (displayError.includes('rate limit') || displayError.includes('403')));
  const showLowLimit = Boolean(
    rateLimitInfo && !isRateLimited && !lowLimitDismissed && !hasGitHubToken() && rateLimitInfo.remaining <= LOW_LIMIT
  );

  const isAnalyticsEnabled = import.meta.env.VITE_ENABLE_ANALYTICS === 'true' || import.meta.env.PROD;

  const title = showingSaved ? 'Saved' : selectedCategory ? selectedCategory.split('/').pop() ?? selectedCategory : 'All wallpapers';
  const canClear = showingSaved || Boolean(selectedCategory) || isFiltered;

  const renderContent = () => {
    if (isRateLimited) return <RateLimitPanel resetAt={rateLimitInfo?.reset ?? null} onAddToken={() => setShowSettingsModal(true)} />;
    if (displayError) {
      return (
        <LoadError
          message={displayError}
          fromLink={Boolean(urlEngineError)}
          onRetry={() => (urlEngineError ? window.location.assign(window.location.pathname) : window.location.reload())}
          onPickCollection={() => setShowEnginesModal(true)}
        />
      );
    }
    if (showSkeleton) return <GallerySkeleton count={12} thumbnailSize={thumbnailSize} />;
    if (!visible.length) {
      if (!showingSaved && !allImages.length) return <EmptyCollection ctx={feedContext} repoName={activeEngine.name} />;
      if (showingSaved && !savedCount) return <SavedEmpty onBrowse={() => selectChip('all')} />;
      return <NoResults ctx={feedContext} />;
    }
    return (
      <>
        <WallpaperFeed
          images={readyImages}
          hasMore={hasMore || measuring}
          thumbnailSize={thumbnailSize}
          segmentSize={SEGMENT_SIZE}
          renderBreak={renderBreak}
          onPassSegment={{ segment: DEEP_SCROLL_SEGMENTS, callback: noteDeepScroll }}
          onImageClick={openImage}
          onDownload={handleDownload}
          isSaved={isSaved}
          onToggleSaved={handleToggleSaved}
        />
        {readyImages.length === 0 && <GallerySkeleton thumbnailSize={thumbnailSize} />}
        <InfiniteScrollTrigger onIntersect={fetchMore} hasMore={hasMore || measuring} paused={measuring} />
        {!hasMore && !measuring && (
          <>
            <FeedEnding ctx={feedContext} count={visible.length} />
            <WhenVisible onVisible={offerSupport} />
          </>
        )}
      </>
    );
  };

  return (
    <div className="min-h-screen bg-background phone:pb-[calc(56px+env(safe-area-inset-bottom))]">
      {isAnalyticsEnabled && import.meta.env.VITE_UMAMI_URL && import.meta.env.VITE_UMAMI_ID && (
        <UmamiAnalytics url={import.meta.env.VITE_UMAMI_URL} websiteId={import.meta.env.VITE_UMAMI_ID} lazyLoad={true} />
      )}

      <TopBar
        repoSwitcher={
          <RepoSwitcher
            engines={allEngines}
            activeEngine={activeEngine}
            loading={isWaitingForUrlEngine}
            onSwitch={feedContext.onSwitchEngine}
            onManage={() => setShowEnginesModal(true)}
            onOpenToken={() => setShowSettingsModal(true)}
          />
        }
        search={search}
        onSearchChange={changeSearch}
        searchInput={searchInput}
        searchPlaceholder={allImages.length ? `Search ${allImages.length.toLocaleString()} wallpapers` : 'Search wallpapers'}
        theme={theme}
        onToggleTheme={toggleTheme}
      >
        <CategoryChips items={phone ? chipItems.filter((item) => item.key !== 'saved') : chipItems} selected={showingSaved ? 'saved' : selectedCategory?.split('/')[0] ?? 'all'} onSelect={selectChip} label="Categories" />
      </TopBar>

      {urlLoadedEngine && (
        <InlineNotice
          leading={<img src={avatarFor(urlLoadedEngine)} alt="" className="h-9 w-9 rounded-full bg-muted" />}
          title={urlLoadedEngine.name}
          text="Opened from a link"
          actionLabel="Save"
          onAction={handleSaveUrlEngine}
          onDismiss={() => setUrlLoadedEngine(null)}
        />
      )}
      {showLowLimit && rateLimitInfo && (
        <InlineNotice
          leading={<AlertTriangle className="w-5 h-5 text-amber-500" />}
          title={`${rateLimitInfo.remaining} GitHub requests left this hour`}
          actionLabel="Add token"
          onAction={() => setShowSettingsModal(true)}
          onDismiss={() => setLowLimitDismissed(true)}
        />
      )}

      <main>
        {!displayError && (
          <FilterBar
            {...filterControls}
            title={title}
            capitalizeTitle={Boolean(selectedCategory)}
            count={showSkeleton ? null : visible.length}
            canClear={canClear}
            onClearAll={clearAll}
            thumbnailSize={thumbnailSize}
            onThumbnailSizeChange={setThumbnailSize}
            onOpenSheet={() => setShowFilterSheet(true)}
          />
        )}
        {!displayError && subcategories.length > 0 && (
          <CategoryChips items={subcategories} selected={selectedCategory ?? ''} onSelect={selectChip} label="Subcategories" className="pt-4 [&_nav]:pb-0" />
        )}
        {renderContent()}
      </main>

      {!showSkeleton && <SiteFooter />}

      {phone && (
        <TabBar
          showingSaved={showingSaved}
          onBrowse={() => (showingSaved ? selectChip('all') : window.scrollTo({ top: 0, behavior: 'smooth' }))}
          onSearch={() => searchInput.current?.focus({ preventScroll: true })}
          onCollections={() => setShowEnginesModal(true)}
          onSaved={() => selectChip('saved')}
        />
      )}

      {viewer && (
        <Suspense fallback={<ModalSkeleton kind="viewer" />}>
          <OptimizedImageModal
            images={viewer.images}
            index={viewer.index}
            related={relatedTo(viewer.images[viewer.index])}
            onIndexChange={(index) => setViewer((current) => (current ? { ...current, index } : current))}
            onOpenRelated={openRelated}
            onClose={() => {
              setViewer(null);
              if (downloadedInViewer.current) offerSupport();
            }}
            onDownload={handleDownload}
            isSaved={isSaved}
            onToggleSaved={handleToggleSaved}
            onCopyLink={handleCopyLink}
          />
        </Suspense>
      )}

      {showFilterSheet && <FilterSheet {...filterControls} resultCount={visible.length} onClose={() => setShowFilterSheet(false)} />}
      {support.visible && !viewer && !showFilterSheet && !showEnginesModal && !showSettingsModal && <SupportPrompt onSupport={support.supported} onDismiss={support.dismiss} />}

      {showEnginesModal && (
        <Suspense fallback={<ModalSkeleton kind="sheet" />}>
          <EnginesModal isOpen={showEnginesModal} onClose={() => setShowEnginesModal(false)} onOpenToken={() => { setShowEnginesModal(false); setShowSettingsModal(true); }} />
        </Suspense>
      )}

      {showSettingsModal && (
        <Suspense fallback={<ModalSkeleton kind="sheet" />}>
          <SettingsModal
            isOpen={showSettingsModal}
            onClose={() => {
              setShowSettingsModal(false);
              if (!hadTokenOnOpen.current && hasGitHubToken()) noteEngaged();
            }}
            onTokenChanged={() => (isRateLimited ? window.location.reload() : refreshRateLimitInfo())}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
