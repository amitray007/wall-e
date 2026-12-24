import { createContext, useContext, useState, useCallback } from 'react';
import type { ReactNode } from 'react';
import type { Engine } from '../types';
import {
  loadEngineMetadata,
  getAllEngines,
  addCustomEngine as addCustomEngineToStorage,
  removeCustomEngine as removeCustomEngineFromStorage,
  setActiveEngine as setActiveEngineInStorage,
  getActiveEngine as getActiveEngineFromStorage
} from '../lib/engine-storage';
import { fetchBranchSHA, clearEngineCache, fetchUserAvatar } from '../lib/github-api';
import { engineKey } from '../lib/identity';
import { hasEngineInUrl } from '../lib/url-params';

interface EngineContextValue {
  activeEngine: Engine;
  allEngines: Engine[];
  isLoading: boolean;
  isWaitingForUrlEngine: boolean;
  switchEngine: (engineId: string) => Promise<void>;
  addEngine: (engine: Omit<Engine, 'id' | 'isDefault' | 'createdAt'>) => Promise<Engine>;
  removeEngine: (engineId: string) => void;
  fetchSHA: (owner: string, repo: string, branch: string) => Promise<string>;
  refreshEngines: () => void;
  setTemporaryEngine: (engine: Engine) => void;
  setUrlEngineResolved: () => void;
}

const EngineContext = createContext<EngineContextValue | undefined>(undefined);

interface EngineProviderProps {
  children: ReactNode;
}

export function EngineProvider({ children }: EngineProviderProps) {
  const [activeEngine, setActiveEngine] = useState<Engine>(() => getActiveEngineFromStorage());
  const [isLoading, setIsLoading] = useState(false);
  const [allEngines, setAllEngines] = useState<Engine[]>(() => {
    const metadata = loadEngineMetadata();
    return getAllEngines(metadata.customEngines);
  });
  // Track if we're waiting for a URL engine to be resolved
  // This is set synchronously on mount if URL has engine params
  const [isWaitingForUrlEngine, setIsWaitingForUrlEngine] = useState(() => hasEngineInUrl());

  const refreshEngines = useCallback(() => {
    const metadata = loadEngineMetadata();
    setAllEngines(getAllEngines(metadata.customEngines));
  }, []);

  const switchEngine = useCallback(async (engineId: string) => {
    setIsLoading(true);
    try {
      const metadata = loadEngineMetadata();
      const allEngines = getAllEngines(metadata.customEngines);
      const newEngine = allEngines.find(e => e.id === engineId);

      if (!newEngine) throw new Error(`Engine not found: ${engineId}`);

      setActiveEngine(newEngine);
      // Clear cache for old engine to free memory; saving an opened link keeps the same repo.
      if (engineKey(newEngine) !== engineKey(activeEngine)) clearEngineCache(activeEngine);

      try {
        setActiveEngineInStorage(engineId);
      } catch (error) {
        console.warn('The collection is not remembered for the next visit:', error);
      }
    } catch (error) {
      console.error('Failed to switch engine:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [activeEngine]);

  const addEngine = useCallback(async (
    engine: Omit<Engine, 'id' | 'isDefault' | 'createdAt'>
  ): Promise<Engine> => {
    try {
      // Fetch avatar URL if not provided
      let avatarUrl = engine.avatarUrl;
      if (!avatarUrl) {
        try {
          avatarUrl = await fetchUserAvatar(engine.repoOwner);
        } catch (error) {
          console.warn('Failed to fetch avatar, using fallback:', error);
          avatarUrl = `https://github.com/${engine.repoOwner}.png`;
        }
      }

      const newEngine = addCustomEngineToStorage({ ...engine, avatarUrl });
      refreshEngines();
      return newEngine;
    } catch (error) {
      console.error('Failed to add engine:', error);
      throw error;
    }
  }, [refreshEngines]);

  const removeEngine = useCallback((engineId: string) => {
    try {
      removeCustomEngineFromStorage(engineId);
      if (engineId === activeEngine.id) {
        clearEngineCache(activeEngine);
        setActiveEngine(getActiveEngineFromStorage());
      }
      refreshEngines();
    } catch (error) {
      console.error('Failed to remove engine:', error);
      throw error;
    }
  }, [activeEngine, refreshEngines]);

  const fetchSHA = useCallback(async (
    owner: string,
    repo: string,
    branch: string
  ): Promise<string> => {
    return await fetchBranchSHA(owner, repo, branch);
  }, []);

  /** Shows a repo from a link without storing it, so the next visit opens the stored collection. */
  const setTemporaryEngine = useCallback((engine: Engine) => {
    setActiveEngine(engine);
    // URL engine has been resolved
    setIsWaitingForUrlEngine(false);
  }, []);

  // Called when URL engine loading is complete (success or failure)
  const setUrlEngineResolved = useCallback(() => {
    setIsWaitingForUrlEngine(false);
  }, []);

  const value: EngineContextValue = {
    activeEngine,
    allEngines,
    isLoading,
    isWaitingForUrlEngine,
    switchEngine,
    addEngine,
    removeEngine,
    fetchSHA,
    refreshEngines,
    setTemporaryEngine,
    setUrlEngineResolved
  };

  return (
    <EngineContext.Provider value={value}>
      {children}
    </EngineContext.Provider>
  );
}

export function useEngine(): EngineContextValue {
  const context = useContext(EngineContext);
  if (!context) {
    throw new Error('useEngine must be used within an EngineProvider');
  }
  return context;
}
