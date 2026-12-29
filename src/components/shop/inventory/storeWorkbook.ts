import * as XLSX from 'xlsx';
import type { InventoryLocation, StoreItem, StoreOptions } from '@/api/inventory';

const headers = ['Tên sản phẩm', 'Kích thước', 'Thương hiệu', 'Danh mục sản phẩm', 'Độ mới (%)',
  'Giá vốn', 'Giá bán', 'Số lượng', 'Mã vị trí', 'Màu sắc', 'Chất liệu', 'Mô tả'];

const fold = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi-VN');
const findByName = (list: StoreOptions['brands'], name: string) => list.find(item => fold(item.name) === fold(name));

/** Tệp hợp lệ về cấu trúc nhưng có thương hiệu hoặc danh mục chưa có trong hệ thống. */
export class MissingCatalogError extends Error {
  brands: string[];
  categories: string[];
  constructor(brands: string[], categories: string[]) {
    super('Tệp có thương hiệu hoặc danh mục sản phẩm chưa có trong hệ thống.');
    this.brands = brands;
    this.categories = categories;
  }
}

export function downloadTemplate(options: StoreOptions, locations: InventoryLocation[]) {
  const book = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([headers]);
  sheet['!cols'] = headers.map(() => ({ wch: 20 }));
  XLSX.utils.book_append_sheet(book, sheet, 'Nhập hàng');
  const reference = [['Thương hiệu', 'Danh mục sản phẩm', 'Mã vị trí']];
  for (let i = 0; i < Math.max(options.brands.length, options.categories.length, locations.length); i++) {
    reference.push([options.brands[i]?.name ?? '', options.categories[i]?.name ?? '', locations[i]?.code ?? '']);
  }
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(reference), 'Giá trị hợp lệ');
  XLSX.writeFile(book, 'Mau-nhap-hang-cua-hang.xlsx');
}

export function parseWorkbook(data: ArrayBuffer, options: StoreOptions, locations: InventoryLocation[]): StoreItem[] {
  if (data.byteLength > 2 * 1024 * 1024) throw new Error('Tệp Excel tối đa 2 MB.');
  const book = XLSX.read(data, { type: 'array', sheets: 0, sheetRows: 102 });
  const sheet = book.Sheets[book.SheetNames[0]];
  if (!sheet || !sheet['!ref']) throw new Error('Không có dữ liệu nhập hàng.');
  const range = XLSX.utils.decode_range(sheet['!fullref'] ?? sheet['!ref']);
  if (range.e.r > 100 || range.e.c >= headers.length) throw new Error('Vui lòng dùng đúng mẫu, tối đa 100 dòng.');
  const [titles, ...rows] = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '', blankrows: true });
  // Tệp tạo từ mẫu cũ có tiêu đề cột này là "Danh mục".
  if (!titles || headers.some((h, i) => titles[i] !== h && !(i === 3 && titles[i] === 'Danh mục'))) throw new Error('Tiêu đề không khớp mẫu nhập hàng.');
  const missingIn = (list: StoreOptions['brands'], column: number) => rows
    .map(row => String(row[column] ?? '').trim())
    .filter((name, index, names) => name && !findByName(list, name) && names.findIndex(other => fold(other) === fold(name)) === index);
  const missingBrands = missingIn(options.brands, 2);
  const missingCategories = missingIn(options.categories, 3);
  if (missingBrands.length || missingCategories.length) throw new MissingCatalogError(missingBrands, missingCategories);
  const items: StoreItem[] = [];
  rows.forEach((row, index) => {
    const cells = row.map(value => String(value).trim());
    if (cells.every(value => !value)) return;
    const [name, size, brand, category, condition, cost, price, count, code, color, material, description] = cells;
    const brandId = findByName(options.brands, brand)?.id;
    const categoryId = findByName(options.categories, category)?.id;
    const locationId = locations.find(l => l.code === code)?.id ?? null;
    if (!name || !size || !brandId || !categoryId || (code && !locationId) ||
        ![condition, cost, price, count].every(v => /^\d+$/.test(v) && Number.isSafeInteger(Number(v))) ||
        Number(condition) > 100 || !Number(price) || !Number(count)) {
      throw new Error(`Dòng ${index + 2} không hợp lệ. Kiểm tra các cột bắt buộc, số nguyên và danh sách giá trị hợp lệ.`);
    }
    items.push({ name, size, brandId, categoryId, locationId, color, material, description,
      conditionPercentage: Number(condition), purchasePrice: Number(cost), listedPrice: Number(price), quantity: Number(count) });
  });
  if (!items.length || items.reduce((sum, item) => sum + item.quantity, 0) > 100)
    throw new Error('Mỗi lần nhập từ 1 đến 100 món.');
  return items;
}

export function downloadCount(rows: string[][]) {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['Barcode', 'Tên', 'Nguồn hàng', 'Vị trí', 'Kết quả'], ...rows]), 'Kiểm kê');
  XLSX.writeFile(book, 'Kiem-ke-kho.xlsx');
}
