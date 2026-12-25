import { apiClient } from './client';
import type { BrandTierType } from '@/types';

export type CatalogType = 'categories' | 'brands' | 'sizes' | 'materials';
export interface CatalogItem {
  id: string; name: string; isActive: boolean; productCount: number;
  /** Chỉ có ở thương hiệu; hoa hồng 0 nghĩa là theo hạng. */
  tier?: BrandTierType | null; commissionRate?: number | null;
}
export interface CatalogItemInput { name: string; isActive?: boolean; tier?: BrandTierType; commissionRate?: number }
export interface CatalogOptions { sizes: string[]; materials: string[] }

export const catalogApi = {
  async options() { return (await apiClient.get<CatalogOptions>('/catalogs/options')).data; },
  async list(type: CatalogType, signal?: AbortSignal) { return (await apiClient.get<CatalogItem[]>(`/catalogs/${type}`, { signal })).data; },
  async create(type: CatalogType, input: CatalogItemInput) { return (await apiClient.post<CatalogItem>(`/catalogs/${type}`, input)).data; },
  async update(type: CatalogType, id: string, input: CatalogItemInput) { return (await apiClient.put<CatalogItem>(`/catalogs/${type}/${encodeURIComponent(id)}`, input)).data; },
};
