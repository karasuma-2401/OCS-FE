import type { CatalogType } from '@/api/catalogs';
import type { ComboboxOption } from '@/components/shared';
import type { BrandTierType } from '@/types';

/** Tên gọi trong câu, ví dụ: Thêm thương hiệu. */
export const catalogNouns: Record<CatalogType, string> = {
  categories: 'danh mục sản phẩm', brands: 'thương hiệu', sizes: 'kích thước', materials: 'chất liệu',
};
export const catalogNameLimits: Record<CatalogType, number> = { categories: 100, brands: 200, sizes: 30, materials: 100 };
export const brandTierLabels: Record<BrandTierType, string> = {
  NoBrand: 'Không thương hiệu', LocalBrand: 'Thương hiệu nội địa', Commercial: 'Thương hiệu phổ thông', Luxury: 'Cao cấp',
};

const LETTER_SIZES = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', 'XXXL', '3XL', '4XL', '5XL', 'FREESIZE'];
const letterRank = (name: string) => {
  const rank = LETTER_SIZES.indexOf(name.toUpperCase());
  return rank < 0 ? LETTER_SIZES.length : rank;
};
export const isNumberSize = (name: string) => /^\d+([.,]\d+)?$/.test(name.trim());

/** Cỡ chữ theo thứ tự nhỏ đến lớn, rồi đến cỡ số tăng dần. */
export function compareSizes(a: string, b: string) {
  const numeric = Number(isNumberSize(a)) - Number(isNumberSize(b));
  if (numeric) return numeric;
  if (isNumberSize(a)) return Number(a.replace(',', '.')) - Number(b.replace(',', '.'));
  return letterRank(a) - letterRank(b) || a.localeCompare(b, 'vi');
}

/** Giữ cả giá trị đang có của sản phẩm cũ dù không nằm trong danh mục. */
export function textOptions(type: 'sizes' | 'materials', names: string[], current: string): ComboboxOption[] {
  const all = current && !names.includes(current) ? [...names, current] : names;
  if (type === 'materials') return all.map(name => ({ value: name, label: name }));
  return [...all].sort(compareSizes).map(name => ({ value: name, label: name, group: isNumberSize(name) ? 'Cỡ số' : 'Cỡ chữ' }));
}
