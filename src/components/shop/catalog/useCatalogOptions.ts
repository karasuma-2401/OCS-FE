import { useEffect, useSyncExternalStore } from 'react';
import { catalogApi, type CatalogOptions } from '@/api/catalogs';

// Dùng chung cho mọi ô kích thước và chất liệu đang mở, để thêm ở một ô thì các ô khác thấy ngay.
let state: CatalogOptions & { failed: boolean } = { sizes: [], materials: [], failed: false };
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const set = (next: typeof state) => { state = next; listeners.forEach(notify => notify()); };
const subscribe = (notify: () => void) => { listeners.add(notify); return () => { listeners.delete(notify); }; };

function load() {
  loading ??= catalogApi.options()
    .then(options => set({ ...options, failed: false }), () => set({ ...state, failed: true }))
    .finally(() => { loading = null; });
}

export function addCatalogOption(type: 'sizes' | 'materials', name: string) {
  if (!state[type].includes(name)) set({ ...state, [type]: [...state[type], name] });
}

export function useCatalogOptions() {
  useEffect(load, []);
  return useSyncExternalStore(subscribe, () => state);
}
