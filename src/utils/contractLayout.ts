/** Cách trình bày hợp đồng, lưu trong mẫu và chụp lại trong từng hợp đồng. */
export interface ContractLayout {
  fontFamily: 'Times New Roman' | 'Arial';
  /** pt */
  fontSize: number;
  lineSpacing: number;
  /** pt */
  paragraphSpacing: number;
  /** mm */
  firstLineIndent: number;
  /** mm */
  marginTop: number;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
  textAlign: 'justify' | 'left';
  /** right: Quốc hiệu bên phải, tên cửa hàng bên trái; center: Quốc hiệu ở giữa. */
  nationalHeader: 'right' | 'center';
  /** header: dưới tên cửa hàng; title: dưới tên hợp đồng. */
  numberPosition: 'header' | 'title';
  /** header: dưới Quốc hiệu; signature: trên phần chữ ký. */
  datePosition: 'header' | 'signature';
  productsPosition: 'beforeTerms' | 'afterTerms';
  signatureOrder: 'storeFirst' | 'customerFirst';
  showPageNumbers: boolean;
  place: string;
  legalBasis: string;
  organizationAddress: string;
  organizationPhone: string;
  organizationTaxCode: string;
}

/** Thể thức theo Nghị định 30/2020/NĐ-CP; giữ khớp với ContractLayout ở backend. */
export const DEFAULT_CONTRACT_LAYOUT: ContractLayout = {
  fontFamily: 'Times New Roman',
  fontSize: 13,
  lineSpacing: 1.2,
  paragraphSpacing: 6,
  firstLineIndent: 10,
  marginTop: 20,
  marginBottom: 20,
  marginLeft: 30,
  marginRight: 15,
  textAlign: 'justify',
  nationalHeader: 'right',
  numberPosition: 'header',
  datePosition: 'header',
  productsPosition: 'beforeTerms',
  signatureOrder: 'storeFirst',
  showPageNumbers: true,
  place: 'TP. Hồ Chí Minh',
  legalBasis: 'Căn cứ Bộ luật Dân sự số 91/2015/QH13 ngày 24 tháng 11 năm 2015;\nCăn cứ nhu cầu và sự thỏa thuận tự nguyện của hai bên.',
  organizationAddress: '123 Đường Thời Trang, Quận 1, TP. Hồ Chí Minh',
  organizationPhone: '1900 6868',
  organizationTaxCode: '',
};

export const contractFontStack = (font: ContractLayout['fontFamily']) => font === 'Arial'
  ? 'Arial, "Liberation Sans", Arimo, Helvetica, sans-serif'
  : '"Times New Roman", "Liberation Serif", Tinos, Times, serif';

/** Hợp đồng cũ chưa lưu cách trình bày thì dùng thể thức chuẩn. */
export const resolveContractLayout = (layout?: Partial<ContractLayout> | null): ContractLayout => ({ ...DEFAULT_CONTRACT_LAYOUT, ...layout });

export type LayoutMeasure = 'fontSize' | 'lineSpacing' | 'paragraphSpacing' | 'firstLineIndent' | 'marginTop' | 'marginBottom' | 'marginLeft' | 'marginRight';

/** Khoảng được phép lưu (allowed) và khoảng đúng thể thức (standard). */
export const LAYOUT_MEASURES: Record<LayoutMeasure, { label: string; unit: string; allowed: [number, number]; standard: [number, number] }> = {
  fontSize: { label: 'Cỡ chữ', unit: 'pt', allowed: [11, 15], standard: [13, 14] },
  lineSpacing: { label: 'Giãn dòng', unit: '', allowed: [1, 2], standard: [1, 1.5] },
  paragraphSpacing: { label: 'Khoảng cách đoạn', unit: 'pt', allowed: [0, 18], standard: [6, 18] },
  firstLineIndent: { label: 'Thụt đầu dòng', unit: 'mm', allowed: [0, 20], standard: [10, 12.7] },
  marginTop: { label: 'Lề trên', unit: 'mm', allowed: [10, 40], standard: [20, 25] },
  marginBottom: { label: 'Lề dưới', unit: 'mm', allowed: [10, 40], standard: [20, 25] },
  marginLeft: { label: 'Lề trái', unit: 'mm', allowed: [10, 40], standard: [30, 35] },
  marginRight: { label: 'Lề phải', unit: 'mm', allowed: [10, 40], standard: [15, 20] },
};

const measures = Object.keys(LAYOUT_MEASURES) as LayoutMeasure[];
const inside = (value: number, [min, max]: [number, number]) => Number.isFinite(value) && value >= min && value <= max;
const range = ([min, max]: [number, number], unit: string) => `${min.toLocaleString('vi-VN')}–${max.toLocaleString('vi-VN')}${unit && ` ${unit}`}`;

export function layoutMeasureErrors(layout: ContractLayout): Partial<Record<LayoutMeasure, string>> {
  return Object.fromEntries(measures.filter(key => !inside(layout[key], LAYOUT_MEASURES[key].allowed))
    .map(key => [key, `Nhập từ ${range(LAYOUT_MEASURES[key].allowed, LAYOUT_MEASURES[key].unit)}.`]));
}

/** Các mục người soạn chỉnh được trên trang soạn. */
const EDITABLE = ['fontFamily', 'fontSize', 'lineSpacing', 'paragraphSpacing', 'firstLineIndent', 'textAlign', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'showPageNumbers'] as const satisfies readonly (keyof ContractLayout)[];

/** Giá trị đúng thể thức của các mục chỉnh được. */
export const standardLayout = (): Partial<ContractLayout> => Object.fromEntries(EDITABLE.map(key => [key, DEFAULT_CONTRACT_LAYOUT[key]]));

/** Những điểm khác thể thức Nghị định 30/2020/NĐ-CP, để quản lý biết trước khi lưu. */
export function layoutStandardNotes(layout: ContractLayout): string[] {
  return EDITABLE.flatMap(key => {
    if (key === 'fontFamily') return layout.fontFamily === 'Times New Roman' ? [] : ['Phông chữ: Times New Roman'];
    if (key === 'textAlign') return layout.textAlign === 'justify' ? [] : ['Canh chữ: đều hai lề'];
    if (key === 'showPageNumbers') return layout.showPageNumbers ? [] : ['Số trang: giữa lề trên, từ trang 2'];
    const measure = LAYOUT_MEASURES[key];
    return inside(layout[key], measure.standard) ? [] : [`${measure.label}: ${range(measure.standard, measure.unit)}`];
  });
}
