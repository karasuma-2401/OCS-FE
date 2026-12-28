import React, { type ComponentType, type LazyExoticComponent } from 'react';

const CHUNK_RELOAD_STORAGE_KEY = 'ocs:chunk-reload-at';
const CHUNK_RELOAD_COOLDOWN_MS = 15_000;

const CHUNK_ERROR_PATTERNS = [
  'ChunkLoadError',
  'Failed to fetch dynamically imported module',
  'Importing a module script failed',
  'error loading dynamically imported module',
  'Unable to preload CSS',
  'Expected a JavaScript-or-Wasm module script',
];

export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  const name = error instanceof Error ? error.name : '';
  const message = error instanceof Error ? error.message : String(error);
  const combined = `${name} ${message}`;
  return CHUNK_ERROR_PATTERNS.some((pattern) => combined.includes(pattern));
}

/**
 * Reloads the page once when a stale Vite chunk fails to load after a new deployment.
 * Uses a short cooldown in sessionStorage to prevent infinite reload loops.
 */
export function tryReloadForChunkError(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.sessionStorage?.getItem(CHUNK_RELOAD_STORAGE_KEY);
    const lastReloadAt = raw ? Number(raw) : 0;
    const now = Date.now();
    if (Number.isFinite(lastReloadAt) && now - lastReloadAt < CHUNK_RELOAD_COOLDOWN_MS) {
      return false;
    }
    window.sessionStorage?.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}

export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
): LazyExoticComponent<T> {
  return React.lazy(async () => {
    try {
      return await importer();
    } catch (error) {
      if (isChunkLoadError(error) && tryReloadForChunkError()) {
        // Keep Suspense pending while the browser reloads the updated bundle.
        return new Promise<{ default: T }>(() => {});
      }
      throw error;
    }
  });
}

