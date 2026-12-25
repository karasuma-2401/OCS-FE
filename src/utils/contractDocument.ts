import type { JSONContent } from '@tiptap/core';

/** Tài liệu hợp đồng soạn trên trang mẫu; cấu trúc giữ khớp với ContractContent ở backend. */
export type ContractNode = JSONContent;

export interface ContractField {
  key: string;
  label: string;
  group: string;
  /** Trường của cửa hàng: có mã và nội dung nhập sẵn. Không có mã là trường tự động, điền theo từng hợp đồng. */
  value?: string | null;
  id?: number | null;
  version?: string | null;
  /** Dữ liệu mẫu sửa được của trường tự động; bỏ trống khi hệ thống tự tính, ví dụ ngày và tổng tiền. */
  sample?: string | null;
}

export interface ContractDocumentProduct {
  id?: string;
  name: string;
  barcode?: string;
  size?: string;
  material?: string | null;
  description?: string | null;
  conditionPercentage?: number;
  listedPrice: number;
  agreedCommissionRate?: number | null;
  customerPayout?: number;
  brandName?: string;
  categoryName?: string;
}

export interface ContractFieldSource {
  contractNumber?: string | null;
  signedAt?: string | null;
  endsAt?: string | null;
  expiryHandling?: string | null;
  feeRate?: number | null;
  note?: string | null;
  customerName?: string | null;
  customerIdentity?: string | null;
  customerAddress?: string | null;
  customerPhone?: string | null;
  customerEmail?: string | null;
  bankCode?: string | null;
  bankAccountNumber?: string | null;
  bankAccountHolderName?: string | null;
  employeeName?: string | null;
  employeeTitle?: string | null;
  employeePhone?: string | null;
  products?: ContractDocumentProduct[];
}

/** In ra khi trường chưa có dữ liệu, để điền tay. */
export const FIELD_BLANK = '……………';

export const PRODUCT_COLUMNS = [
  { key: 'index', label: 'STT', heading: 'STT', share: 0.075, align: 'center' },
  { key: 'name', label: 'Tên hàng hóa', heading: 'Tên hàng hóa', share: 0.355, align: 'left' },
  { key: 'barcode', label: 'Mã hàng', heading: 'Mã hàng', share: 0.15, align: 'left' },
  { key: 'category', label: 'Danh mục', heading: 'Danh mục', share: 0.15, align: 'left' },
  { key: 'size', label: 'Kích cỡ', heading: 'Kích cỡ', share: 0.1, align: 'center' },
  { key: 'material', label: 'Chất liệu', heading: 'Chất liệu', share: 0.12, align: 'left' },
  { key: 'condition', label: 'Độ mới', heading: 'Độ mới', share: 0.09, align: 'center' },
  { key: 'price', label: 'Giá niêm yết', heading: 'Giá niêm yết (đồng)', share: 0.145, align: 'right' },
  { key: 'commission', label: 'Hoa hồng', heading: 'Hoa hồng', share: 0.09, align: 'center' },
  { key: 'payout', label: 'Bên B nhận', heading: 'Bên B dự kiến nhận (đồng)', share: 0.145, align: 'right' },
] as const;
export type ProductColumn = typeof PRODUCT_COLUMNS[number]['key'];
/** Hợp đồng luôn phải có tên và giá của từng sản phẩm. */
export const REQUIRED_COLUMNS: readonly ProductColumn[] = ['name', 'price'];
const DEFAULT_COLUMNS: readonly ProductColumn[] = ['index', 'name', 'size', 'condition', 'price', 'commission', 'payout'];

export const productColumns = (chosen: unknown) => {
  const keys = Array.isArray(chosen) ? [...chosen, ...REQUIRED_COLUMNS] : DEFAULT_COLUMNS;
  return PRODUCT_COLUMNS.filter(column => keys.includes(column.key));
};

export const signatureTitle = (attrs: ContractNode['attrs'], side: 'store' | 'customer') =>
  String(attrs?.[side === 'store' ? 'storeTitle' : 'customerTitle'] ?? '').trim() || (side === 'store' ? 'ĐẠI DIỆN BÊN A' : 'ĐẠI DIỆN BÊN B');

/** Độ rộng từng cột theo phần trăm; tỷ lệ không khớp số cột thì chia đều. */
export const columnShares = (widths: unknown, count: number): number[] => {
  const valid = Array.isArray(widths) && widths.length === count && widths.every(width => Number(width) > 0);
  const values = valid ? widths.map(Number) : Array<number>(count).fill(1);
  const total = values.reduce((sum, value) => sum + value, 0);
  return values.map(value => (value / total) * 100);
};

const money = new Intl.NumberFormat('vi-VN');
export const contractAmount = (value: number) => money.format(Math.round(value));
export const productPayout = (product: ContractDocumentProduct) => product.customerPayout
  ?? (product.agreedCommissionRate == null ? null : (product.listedPrice || 0) * (1 - product.agreedCommissionRate / 100));

const joinText = (...values: (string | null | undefined)[]) => values.map(value => value?.trim()).filter(Boolean).join(' - ');

const dateValues = (value?: string | null) => {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  // Hợp đồng ghi theo giờ Việt Nam dù máy đang đặt múi giờ khác.
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' })
    .formatToParts(date).map(part => [part.type, part.value]));
  return {
    short: `${parts.day}/${parts.month}/${parts.year}`,
    long: `ngày ${parts.day} tháng ${parts.month} năm ${parts.year}`,
    day: Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)) / 86400000,
  };
};

/** Giá trị của các trường hệ thống trong một hợp đồng; giữ khớp với ContractFieldCatalog.Values ở backend. */
export function contractFieldValues(source: ContractFieldSource): Record<string, string> {
  const signed = dateValues(source.signedAt);
  const ends = dateValues(source.endsAt);
  const products = source.products ?? [];
  const payouts = products.map(productPayout);
  const account = source.bankAccountNumber?.trim();
  const values: Record<string, string | number | null | undefined> = {
    contractNumber: source.contractNumber,
    signDateLong: signed?.long,
    signDate: signed?.short,
    endDate: ends?.short,
    termDays: signed && ends ? ends.day - signed.day : null,
    expiryHandling: source.expiryHandling === 'Donate' ? 'quyên góp từ thiện theo chính sách của Bên A' : 'trả lại cho Bên B',
    feeRate: source.feeRate,
    note: source.note,
    productCount: products.length,
    listedTotal: contractAmount(products.reduce((sum, product) => sum + (product.listedPrice || 0), 0)),
    payoutTotal: payouts.some(payout => payout == null) ? null : contractAmount(payouts.reduce<number>((sum, payout) => sum + (payout ?? 0), 0)),
    customerName: source.customerName,
    customerIdentity: source.customerIdentity,
    customerAddress: source.customerAddress,
    customerPhone: source.customerPhone,
    customerEmail: source.customerEmail,
    bankAccount: account && joinText(`${account}${source.bankCode?.trim() ? ` (${source.bankCode.trim()})` : ''}`, source.bankAccountHolderName),
    bankAccountNumber: account,
    bankCode: source.bankCode,
    bankAccountHolder: source.bankAccountHolderName,
    employeeName: source.employeeName,
    employeeTitle: source.employeeTitle,
    employeePhone: source.employeePhone,
  };
  return Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value == null ? '' : String(value).trim()]));
}

export const fieldValue = (node: ContractNode, values: Record<string, string>) => String(node.attrs?.value ?? values[node.attrs?.key] ?? '').trim();

/** Dòng chỉ gồm các trường chưa có dữ liệu và được đánh dấu ẩn khi trống. */
export const isHiddenLine = (node: ContractNode, values: Record<string, string>) => {
  const fields = node.content?.filter(child => child.type === 'field') ?? [];
  return Boolean(node.attrs?.hideEmpty) && fields.length > 0 && fields.every(field => !fieldValue(field, values));
};

export function* contractNodes(node: ContractNode): Generator<ContractNode> {
  yield node;
  for (const child of node.content ?? []) yield* contractNodes(child);
}

/** Những phần bắt buộc còn thiếu để áp dụng mẫu; backend kiểm tra lại khi áp dụng. */
export function missingContractParts(content: ContractNode): string[] {
  const nodes = [...contractNodes(content)];
  const has = (key: string, within = nodes) => within.some(node => node.type === 'field' && node.attrs?.key === key);
  const terms = nodes.find(node => node.type === 'termsSection');
  const title = nodes.some(node => node.type === 'heading' && node.attrs?.level === 1 && node.content?.some(child => child.type === 'field' || child.text?.trim()));
  const checks: [boolean, string][] = [
    [title, 'tên hợp đồng'],
    [has('contractNumber'), 'số hợp đồng'],
    [has('signDate') || has('signDateLong'), 'ngày ký'],
    [has('endDate') || has('termDays'), 'thời hạn ký gửi'],
    [has('expiryHandling'), 'cách xử lý khi hết hạn'],
    [has('customerName'), 'họ tên khách hàng'],
    [nodes.some(node => node.type === 'productTable'), 'bảng sản phẩm'],
    [Boolean(terms) && has('feeRate', [...contractNodes(terms!)]), 'điều khoản phí rút hàng sớm có trường Tỷ lệ phí rút sớm'],
    [nodes.some(node => node.type === 'signatureBlock'), 'phần chữ ký'],
  ];
  return checks.filter(([present]) => !present).map(([, label]) => label);
}

/** Dữ liệu minh họa khi soạn mẫu. */
export const SAMPLE_PRODUCTS: ContractDocumentProduct[] = [
  { id: '1', name: 'Áo khoác denim', barcode: 'OCS-MAU-001', size: 'M', material: 'Denim', conditionPercentage: 90, listedPrice: 250000, agreedCommissionRate: 20, brandName: "Levi's", categoryName: 'Áo khoác' },
  { id: '2', name: 'Đầm linen dáng suông', barcode: 'OCS-MAU-002', size: 'S', material: 'Linen', conditionPercentage: 95, listedPrice: 320000, agreedCommissionRate: 20, brandName: 'Zara', categoryName: 'Đầm' },
];
export const sampleFieldValues = (fields: ContractField[], termDays: number, expiryHandling?: string) => {
  const sample = Object.fromEntries(fields.map(field => [field.key, field.sample]));
  return contractFieldValues({
    ...sample,
    signedAt: new Date().toISOString(),
    endsAt: new Date(Date.now() + termDays * 86400000).toISOString(),
    expiryHandling,
    feeRate: 10,
    bankAccountHolderName: sample.bankAccountHolder,
    products: SAMPLE_PRODUCTS,
  });
};
