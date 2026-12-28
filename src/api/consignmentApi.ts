import { apiClient } from './client';
import type { CommissionTierRates } from './systemConfig';
import type { ContractLayout } from '@/utils/contractLayout';
import type { ContractNode } from '@/utils/contractDocument';
import type {
  CreateReceptionRequest,
  ReceptionContractResult,
  BrandTierType,
} from '@/types';

export interface CategoryOption {
  id: string;
  name: string;
  isActive?: boolean;
}

export interface BrandOption {
  id: string;
  name: string;
  tier: BrandTierType;
  defaultCommissionRate: number;
  isActive?: boolean;
}

export type ReceptionDraftItem = CreateReceptionRequest['items'][number] & { id?: string; coverImageUrl?: string };
export interface ReceptionDraft {
  draftId: string;
  savedAt: string;
  intakeType: 'Consignment' | 'Buyout';
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  identityNumber?: string | null;
  address?: string | null;
  bankCode?: string | null;
  bankAccountNumber?: string | null;
  bankAccountHolderName?: string | null;
  actualItemCount?: number | null;
  termDays: number;
  commissionShop: number;
  note?: string | null;
  items: ReceptionDraftItem[];
}

interface RawBrandResponse {
  id: string;
  name: string;
  tier: BrandTierType;
  defaultCommissionRate: string | number;
  isActive: boolean;
}

interface PagedBrandsResponse {
  items: RawBrandResponse[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export const DEFAULT_BRANDS: BrandOption[] = [
  {
    id: '40000000-0000-0000-0000-000000000099',
    name: 'Khác',
    tier: 'NoBrand',
    defaultCommissionRate: 10,
    isActive: true,
  },
  {
    id: '40000000-0000-0000-0000-000000000001',
    name: 'Zara',
    tier: 'Commercial',
    defaultCommissionRate: 15,
    isActive: true,
  },
  {
    id: '40000000-0000-0000-0000-000000000002',
    name: 'Uniqlo',
    tier: 'Commercial',
    defaultCommissionRate: 15,
    isActive: true,
  },
  {
    id: '40000000-0000-0000-0000-000000000003',
    name: 'Routine',
    tier: 'LocalBrand',
    defaultCommissionRate: 12,
    isActive: true,
  },
  {
    id: '40000000-0000-0000-0000-000000000004',
    name: 'Chanel',
    tier: 'Luxury',
    defaultCommissionRate: 20,
    isActive: true,
  },
];

export function getTierDefaultCommissionRate(tier?: BrandTierType, tiers?: CommissionTierRates): number {
  switch (tier) {
    case 'Luxury':
      return tiers?.luxury ?? 20;
    case 'Commercial':
      return tiers?.commercial ?? 15;
    case 'LocalBrand':
      return tiers?.localBrand ?? 12;
    case 'NoBrand':
      return tiers?.noBrand ?? 10;
    default:
      return tiers?.commercial ?? 15;
  }
}

export interface ReceptionTemplate {
  layout?: ContractLayout | null;
  content?: ContractNode | null;
  title: string;
  organizationName: string;
  headerText: string;
  footerText: string;
  defaultTerms: string;
  effectiveTerms?: string;
  earlyWithdrawalFeeRate?: number;
  version: string;
}
export const consignmentApi = {
  async getReceptionTemplate(): Promise<ReceptionTemplate> { return (await apiClient.get<ReceptionTemplate>('/consignments/reception-template')).data; },
  async getCategories(): Promise<CategoryOption[]> {
    const response = await apiClient.get<CategoryOption[]>('/categories', {
      params: { activeOnly: true },
    });
    return response.data;
  },

  async getBrands(): Promise<BrandOption[]> {
      const rows: RawBrandResponse[] = [];
      for (let page = 1, totalPages = 1; page <= totalPages; page++) {
        const { data } = await apiClient.get<PagedBrandsResponse>('/brands', { params: { page, pageSize: 100 } });
        rows.push(...(data.items || []));
        totalPages = Math.ceil(data.totalCount / data.pageSize);
      }
      const fetched: BrandOption[] = rows
        .filter((b) => b.isActive)
        .map((b) => ({
          id: b.id,
          name: b.name,
          tier: b.tier,
          defaultCommissionRate: Number(b.defaultCommissionRate) > 0 ? Number(b.defaultCommissionRate) : 0,
          isActive: b.isActive,
        }));
      return fetched;
  },

  async getCustomerItemHistoryCount(
    customerId?: string,
    phoneNumber?: string,
  ): Promise<number> {
    try {
      const response = await apiClient.get<{ count: number }>(
        '/consignments/customer-history-count',
        {
          params: { customerId, phoneNumber },
        },
      );
      return response.data.count ?? 0;
    } catch {
      return 0;
    }
  },

  async createReception(
    request: CreateReceptionRequest,
  ): Promise<ReceptionContractResult> {
    const response = await apiClient.post<ReceptionContractResult>(
      '/consignments/reception',
      request,
    );
    return response.data;
  },

  async saveDraft(request: {
    draftId?: string;
    appointmentId?: string;
    intakeType: 'Consignment' | 'Buyout';
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    identityNumber?: string; address?: string; bankCode?: string; bankAccountNumber?: string; bankAccountHolderName?: string;
    actualItemCount?: number;
    termDays: number;
    commissionShop: number;
    note?: string;
    items: ReceptionDraftItem[];
  }): Promise<{ draftId: string; savedAt: string }> {
    const response = await apiClient.post<{ draftId: string; savedAt: string }>(
      '/consignments/draft',
      request,
    );
    return response.data;
  },

  async getDraftByAppointment(appointmentId: string): Promise<ReceptionDraft | null> {
    try {
      const response = await apiClient.get<ReceptionDraft>(
        `/consignments/draft/by-appointment/${appointmentId}`,
      );
      return response.data || null;
    } catch {
      return null;
    }
  },

  async getLatestWalkInDraft(): Promise<ReceptionDraft | null> {
    try {
      const response = await apiClient.get<ReceptionDraft>('/consignments/draft/walkin');
      return response.data || null;
    } catch {
      return null;
    }
  },

  async deleteDraft(draftId: string): Promise<void> {
    try {
      await apiClient.delete(`/consignments/draft/${draftId}`);
    } catch {
    }
  },

  async deleteDraftByAppointment(appointmentId: string): Promise<void> {
    try {
      await apiClient.delete(`/consignments/draft/by-appointment/${appointmentId}`);
    } catch {
    }
  },

  async deleteWalkInDraft(): Promise<void> {
    try {
      await apiClient.delete('/consignments/draft/walkin');
    } catch {
    }
  },
};
