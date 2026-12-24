import type { Engine } from "../types";
import defaultEnginesData from "../data/default-engines.json";

/**
 * Default engines loaded from JSON configuration
 */
export const DEFAULT_ENGINES: Engine[] = defaultEnginesData as Engine[];

/**
 * Get default engine
 */
export function getDefaultEngine(): Engine {
  return DEFAULT_ENGINES[0];
}

/**
 * Check if an engine ID is a default engine
 */
export function isDefaultEngine(engineId: string): boolean {
  return DEFAULT_ENGINES.some((engine) => engine.id === engineId);
}

/**
 * Find an engine by ID in the default engines list
 */
export function findDefaultEngine(engineId: string): Engine | undefined {
  return DEFAULT_ENGINES.find((engine) => engine.id === engineId);
}

/** A small avatar; without a size GitHub serves the original upload, up to 700 KB. */
export function avatarFor(engine: Engine): string {
  const url = new URL(engine.avatarUrl || `https://github.com/${engine.repoOwner}.png`);
  url.searchParams.set('size', '80');
  return url.toString();
}
