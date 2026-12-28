import type { PosProductLookupDto } from '@/api/pos';
import type { ProductSortOption } from '@/api/products';

export interface ScanAlert {
  type: 'error' | 'warning' | 'success';
  title: string;
  message: string;
  product?: PosProductLookupDto;
}

export function duplicateItemAlert(name: string, heldOrder?: string): ScanAlert {
  return {
    type: 'warning',
    title: heldOrder ? `Sản phẩm đang giữ ở ${heldOrder}` : 'Sản phẩm đã có trong giỏ hàng',
    message: heldOrder
      ? `“${name}” đang được giữ trong ${heldOrder}. Hãy bỏ món này khỏi đơn đó trước khi thêm vào đơn hiện tại.`
      : `“${name}” đã có trong giỏ. Mỗi barcode chỉ được thêm một lần.`,
  };
}

export const QUICK_SIZE_OPTIONS = ['S', 'M', 'L', 'XL', 'Free'] as const;

export const POS_SIZE_OPTIONS = [
  { value: '', label: 'Tất cả size' },
  ...QUICK_SIZE_OPTIONS.map((sz) => ({ value: sz, label: `Size ${sz}` })),
];

export const POS_SORT_OPTIONS: Array<{ value: ProductSortOption; label: string }> = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'priceAsc', label: 'Giá tăng dần' },
  { value: 'priceDesc', label: 'Giá giảm dần' },
];
