import { dispatchGlobalToast } from '@/context/ToastContext';
import type { ReceptionTemplate } from '@/api/consignmentApi';

export const showReceptionError = (message: string) =>
  dispatchGlobalToast({ variant: 'error', message });

export const DEFAULT_RECEPTION_TEMPLATE: ReceptionTemplate = {
  title: 'HỢP ĐỒNG DỊCH VỤ KÝ GỬI THỜI TRANG',
  organizationName: 'Cửa hàng Old Clothes Store (OCS)',
  headerText: 'Chuỗi Cửa Hàng và Ký Gửi Thời Trang Tuyển Chọn',
  footerText: 'Hợp đồng này được lập thành 02 bản có giá trị pháp lý như nhau.',
  defaultTerms:
    '1. Bên A nhận giữ và bán hộ hàng hóa theo giá niêm yết đã thỏa thuận.\n2. Phí dịch vụ (hoa hồng) được trừ trực tiếp khi sản phẩm bán thành công.\n3. Khi hết hạn hợp đồng, sản phẩm chưa bán sẽ được xử lý theo thỏa thuận đã cam kết.',
  version: '00000000-0000-0000-0000-000000000000',
};

export type CustomerExtra = {
  identityNumber: string;
  address: string;
  bankCode: string;
  bankAccountNumber: string;
  bankAccountHolderName: string;
};

export const emptyExtra = (): CustomerExtra => ({
  identityNumber: '',
  address: '',
  bankCode: '',
  bankAccountNumber: '',
  bankAccountHolderName: '',
});

export const extraFields = [
  ['identityNumber', 'CCCD'],
  ['address', 'Địa chỉ'],
  ['bankCode', 'Ngân hàng'],
  ['bankAccountNumber', 'Số tài khoản'],
  ['bankAccountHolderName', 'Chủ tài khoản'],
] as const;

export interface ConsignmentItemRow {
  id: string;
  name: string;
  size: string;
  material?: string;
  description?: string;
  category: string;
  categoryId: string;
  brandId: string;
  brand?: string;
  brandTier?: string;
  commissionRate?: number;
  condition: string;
  conditionPercent: number;
  listedPrice: number;
  customerPayout: number;
  images?: string[];
}

export interface ItemFormState {
  name: string;
  brandId: string;
  brand: string;
  categoryId: string;
  category: string;
  size: string;
  material: string;
  description: string;
  conditionPercent: number;
  conditionPercentInput: string;
  listedPrice: number;
  commissionRate?: number;
  commissionRateInput: string;
  images: string[];
}

export const capitalizeFirstLetter = (value: string) => {
  if (!value) return value;
  const match = value.match(/^(\s*)(.*)$/s);
  if (!match || !match[2]) return value;
  const [, leadingSpaces, rest] = match;
  const [firstChar, ...tail] = Array.from(rest);
  return `${leadingSpaces}${firstChar.toLocaleUpperCase('vi-VN')}${tail.join('')}`;
};

export const emptyItemForm = (defaultRate = 20): ItemFormState => ({
  name: '',
  brandId: '',
  brand: '',
  categoryId: '',
  category: '',
  size: '',
  material: '',
  description: '',
  conditionPercent: 100,
  conditionPercentInput: '100',
  listedPrice: 0,
  commissionRate: defaultRate,
  commissionRateInput: String(defaultRate),
  images: [],
});
