import type ExcelJS from 'exceljs';
import * as ExcelJSRaw from 'exceljs';
import type { ReportGroupBy, ReportOverview } from '@/api/reports';
import { formatPaymentMethodLabel } from './reportFormatters';

export { formatPaymentMethodLabel };

const ExcelRuntime = (ExcelJSRaw as unknown as { default?: typeof ExcelJSRaw }).default ?? ExcelJSRaw;

const VND_FORMAT = '#,##0 "₫"';
const INT_FORMAT = '#,##0';

const COLORS = {
  titleBg: 'FFFDF2F6',
  titleText: 'FF3B2335',
  subtitleBg: 'FFFAF7F9',
  mutedText: 'FF6B5B66',
  sectionBg: 'FFF6EBF0',
  headerBg: 'FF3B2335',
  headerText: 'FFFFFFFF',
  zebraBg: 'FFFCF8FA',
  white: 'FFFFFFFF',
  totalBg: 'FFF3E8EE',
  profitBg: 'FFEAF7EE',
  profitText: 'FF166534',
  dangerText: 'FFC81E3A',
  accentBorder: 'FFD94682',
  cellBorder: 'FFE6DCE1',
  inkText: 'FF2B1D27',
} as const;

const GROUP_BY_LABELS: Record<ReportGroupBy, string> = {
  hour: 'Theo khung giờ',
  day: 'Theo ngày',
  week: 'Theo tuần',
  month: 'Theo tháng',
};

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: COLORS.cellBorder } },
  left: { style: 'thin', color: { argb: COLORS.cellBorder } },
  bottom: { style: 'thin', color: { argb: COLORS.cellBorder } },
  right: { style: 'thin', color: { argb: COLORS.cellBorder } },
};

const HEADER_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: COLORS.headerBg } },
  left: { style: 'thin', color: { argb: 'FF5A3951' } },
  bottom: { style: 'medium', color: { argb: COLORS.accentBorder } },
  right: { style: 'thin', color: { argb: 'FF5A3951' } },
};

const TOTAL_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'medium', color: { argb: COLORS.titleText } },
  left: { style: 'thin', color: { argb: COLORS.cellBorder } },
  bottom: { style: 'double', color: { argb: COLORS.titleText } },
  right: { style: 'thin', color: { argb: COLORS.cellBorder } },
};

export function parseCsvRows(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      currentRow.push(currentField);
      if (currentRow.some(cell => cell.length > 0)) rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    if (currentRow.some(cell => cell.length > 0)) rows.push(currentRow);
  }
  return rows;
}

function formatDisplayDate(iso: string): string {
  const parts = iso.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso;
}

function formatExportTimestamp(): string {
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date());
}

function columnLetter(oneBasedIndex: number): string {
  let n = oneBasedIndex;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

function formatMeasureText(value: string | number, isMoney: boolean, isInt: boolean): string {
  if (typeof value === 'number') {
    if (isMoney) return `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(value)} ₫`;
    if (isInt) return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(value);
    return String(value);
  }
  return String(value ?? '');
}

async function fetchCompactLogoBuffer(logoUrl?: string): Promise<ArrayBuffer | null> {
  if (!logoUrl || typeof fetch !== 'function' || typeof document === 'undefined') return null;
  try {
    const res = await fetch(logoUrl);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(blob);
      const size = 128;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(bitmap, 0, 0, size, size);
        bitmap.close();
        const compactBlob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
        if (compactBlob) return await compactBlob.arrayBuffer();
      } else {
        bitmap.close();
      }
    }
    return await blob.arrayBuffer();
  } catch {
    return null;
  }
}

function styleBannerRows(
  ws: ExcelJS.Worksheet,
  colCount: number,
  title: string,
  subtitle: string,
  filterNote?: string,
  logoImageId?: number | null,
): number {
  const lastCol = columnLetter(colCount);

  const titleRow = ws.addRow([title]);
  ws.mergeCells(`A1:${lastCol}1`);
  titleRow.height = 38;
  const titleCell = titleRow.getCell(1);
  titleCell.font = { name: 'Calibri', size: 15, bold: true, color: { argb: COLORS.titleText } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.titleBg } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  for (let c = 1; c <= colCount; c++) {
    titleRow.getCell(c).border = { bottom: { style: 'medium', color: { argb: COLORS.accentBorder } } };
  }

  const subRow = ws.addRow([subtitle]);
  ws.mergeCells(`A2:${lastCol}2`);
  subRow.height = 22;
  const subCell = subRow.getCell(1);
  subCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: COLORS.mutedText } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.subtitleBg } };
  subCell.alignment = { horizontal: 'center', vertical: 'middle' };

  if (logoImageId !== null && logoImageId !== undefined) {
    ws.addImage(logoImageId, {
      tl: { col: 0.2, row: 0.14 },
      ext: { width: 40, height: 40 },
    });
  }

  if (filterNote) {
    const filterRow = ws.addRow([filterNote]);
    ws.mergeCells(`A3:${lastCol}3`);
    filterRow.height = 20;
    const filterCell = filterRow.getCell(1);
    filterCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.titleText } };
    filterCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.subtitleBg } };
    filterCell.alignment = { horizontal: 'center', vertical: 'middle' };
  }

  const spacer = ws.addRow([]);
  spacer.height = 18;
  return spacer.number + 1;
}

function addDetailSheet(wb: ExcelJS.Workbook, options: {
  sheetName: string;
  title: string;
  subtitle: string;
  filterNote?: string;
  logoImageId?: number | null;
  headers: readonly string[];
  dataRows: ReadonlyArray<ReadonlyArray<string | number>>;
  emptyMessage: string;
  fixedWidths?: Record<number, number>;
  minWidths: readonly number[];
  centerCols: readonly number[];
  moneyCols: readonly number[];
  intCols: readonly number[];
  sumCols: readonly number[];
  highlightSignedCol?: number;
}) {
  const {
    sheetName, title, subtitle, filterNote, logoImageId, headers, dataRows, emptyMessage,
    fixedWidths = {}, minWidths, centerCols, moneyCols, intCols, sumCols, highlightSignedCol,
  } = options;

  const ws = wb.addWorksheet(sheetName, {
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  const colCount = headers.length;
  const headerRowNum = styleBannerRows(ws, colCount, title, subtitle, filterNote, logoImageId);

  const headerRow = ws.addRow([...headers]);
  headerRow.height = 28;
  headers.forEach((_, idx) => {
    const colNum = idx + 1;
    const cell = headerRow.getCell(colNum);
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: COLORS.headerText } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.headerBg } };
    cell.border = HEADER_BORDER;
    cell.alignment = {
      horizontal: centerCols.includes(idx) ? 'center' : 'left',
      vertical: 'middle',
      wrapText: true,
    };
  });

  if (dataRows.length === 0) {
    const emptyRow = ws.addRow([emptyMessage]);
    ws.mergeCells(`A${emptyRow.number}:${columnLetter(colCount)}${emptyRow.number}`);
    emptyRow.height = 28;
    const cell = emptyRow.getCell(1);
    cell.font = { name: 'Calibri', size: 11, italic: true, color: { argb: COLORS.mutedText } };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    for (let c = 1; c <= colCount; c++) {
      emptyRow.getCell(c).border = THIN_BORDER;
    }
  } else {
    const firstDataRowNum = headerRowNum + 1;
    dataRows.forEach((values, rowIdx) => {
      const row = ws.addRow([...values]);
      row.height = 21;
      const isAlt = rowIdx % 2 === 1;
      const bg = isAlt ? COLORS.zebraBg : COLORS.white;

      values.forEach((val, colIdx) => {
        const cell = row.getCell(colIdx + 1);
        const isMoney = moneyCols.includes(colIdx);
        const isInt = intCols.includes(colIdx);
        const isNegSigned = highlightSignedCol === colIdx && typeof val === 'number' && val < 0;
        const isPosSigned = highlightSignedCol === colIdx && typeof val === 'number' && val > 0;

        cell.font = {
          name: 'Calibri',
          size: 11,
          bold: highlightSignedCol === colIdx,
          color: {
            argb: isNegSigned ? COLORS.dangerText : isPosSigned ? COLORS.profitText : COLORS.inkText,
          },
        };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
        cell.border = THIN_BORDER;
        if (isMoney) {
          cell.numFmt = VND_FORMAT;
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
        } else if (isInt) {
          cell.numFmt = INT_FORMAT;
          cell.alignment = { horizontal: centerCols.includes(colIdx) ? 'center' : 'right', vertical: 'middle' };
        } else {
          cell.alignment = { horizontal: centerCols.includes(colIdx) ? 'center' : 'left', vertical: 'middle' };
        }
      });
    });

    const lastDataRowNum = firstDataRowNum + dataRows.length - 1;
    const totalValues: Array<string | number | { formula: string; result: number }> = headers.map((_, colIdx) => {
      if (colIdx === 1) return 'TỔNG CỘNG';
      if (!sumCols.includes(colIdx)) return '';
      const cached = dataRows.reduce((sum, row) => sum + (Number(row[colIdx]) || 0), 0);
      const col = columnLetter(colIdx + 1);
      return { formula: `SUM(${col}${firstDataRowNum}:${col}${lastDataRowNum})`, result: cached };
    });

    const totalRow = ws.addRow(totalValues);
    totalRow.height = 24;
    headers.forEach((_, colIdx) => {
      const cell = totalRow.getCell(colIdx + 1);
      const isMoney = moneyCols.includes(colIdx);
      const isInt = intCols.includes(colIdx);
      cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: COLORS.titleText } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.totalBg } };
      cell.border = TOTAL_BORDER;
      if (isMoney) {
        cell.numFmt = VND_FORMAT;
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      } else if (isInt) {
        cell.numFmt = INT_FORMAT;
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      } else {
        cell.alignment = { horizontal: colIdx === 1 ? 'left' : 'center', vertical: 'middle' };
      }
    });

    ws.autoFilter = `A${headerRowNum}:${columnLetter(colCount)}${lastDataRowNum}`;
  }

  // Fit widths strictly from table headers + data (ignoring merged title rows!)
  ws.columns = headers.map((header, colIdx) => {
    if (fixedWidths[colIdx] !== undefined) return { width: fixedWidths[colIdx] };
    const isMoney = moneyCols.includes(colIdx);
    const isInt = intCols.includes(colIdx);
    let maxLen = Math.max(minWidths[colIdx] ?? 10, header.length + 7);
    for (const row of dataRows) {
      const measured = formatMeasureText(row[colIdx] ?? '', isMoney, isInt);
      if (measured.length + 3 > maxLen) maxLen = measured.length + 3;
    }
    if (sumCols.includes(colIdx) && dataRows.length > 0) {
      const totalVal = dataRows.reduce((sum, r) => sum + (Number(r[colIdx]) || 0), 0);
      const measuredTotal = formatMeasureText(totalVal, isMoney, isInt);
      if (measuredTotal.length + 4 > maxLen) maxLen = measuredTotal.length + 4;
    }
    return { width: Math.min(40, maxLen) };
  });

  ws.views = [{ state: 'frozen', ySplit: headerRowNum, showGridLines: true }];
}

export interface FinancialWorkbookInput {
  from: string;
  to: string;
  groupBy: ReportGroupBy;
  paymentMethod?: string;
  overview: ReportOverview;
  posCsvText: string;
  commissionCsvText: string;
  buyoutCsvText: string;
  logoUrl?: string;
  logoBuffer?: ArrayBuffer;
}

export async function buildFinancialWorkbook(input: FinancialWorkbookInput): Promise<ExcelJS.Workbook> {
  const { from, to, groupBy, paymentMethod, overview, posCsvText, commissionCsvText, buyoutCsvText, logoUrl, logoBuffer } = input;
  const wb = new ExcelRuntime.Workbook();
  wb.creator = 'OCS Financial Reporting';
  wb.created = new Date();

  const resolvedLogoBuffer = logoBuffer ?? (await fetchCompactLogoBuffer(logoUrl));
  const logoImageId = resolvedLogoBuffer
    ? wb.addImage({ buffer: resolvedLogoBuffer as ExcelJS.Buffer, extension: 'png' })
    : null;

  const periodLabel = `Kỳ báo cáo: ${formatDisplayDate(from)} - ${formatDisplayDate(to)} | ${GROUP_BY_LABELS[groupBy]} | Xuất lúc ${formatExportTimestamp()}`;

  const cashTotal = overview.series.reduce((sum, s) => sum + s.posCashRevenue, 0);
  const vietQrTotal = overview.series.reduce((sum, s) => sum + s.posVietQrRevenue, 0);
  const otherPosTotal = overview.series.reduce((sum, s) => sum + s.posOtherRevenue, 0);
  const totalGrossProfit =
    (overview.completedCommission ?? 0) +
    (overview.buyoutResaleProfit ?? 0) +
    (overview.storeProfit ?? 0);

  // Sheet 1: Tổng hợp tài chính
  const summaryWs = wb.addWorksheet('Tổng hợp tài chính', {
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  styleBannerRows(summaryWs, 8, 'BÁO CÁO TÀI CHÍNH CỬA HÀNG KÝ GỬI OCS', periodLabel, undefined, logoImageId);

  const kpiHeader = summaryWs.addRow(['I. CHỈ TIÊU TÀI CHÍNH TRONG KỲ', 'Giá trị', 'Ghi chú']);
  kpiHeader.height = 25;
  summaryWs.mergeCells(`C${kpiHeader.number}:H${kpiHeader.number}`);
  for (let c = 1; c <= 8; c++) {
    const cell = kpiHeader.getCell(c);
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: COLORS.headerText } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.headerBg } };
    cell.border = HEADER_BORDER;
    cell.alignment = { horizontal: c === 2 ? 'right' : 'left', vertical: 'middle', indent: c === 1 ? 1 : 0 };
  }

  const kpiItems: Array<{ label: string; value: number; note: string; isInt?: boolean; highlight?: boolean; indent?: boolean }> = [
    { label: 'Tổng doanh thu POS', value: overview.posRevenue, note: `${overview.posInvoiceCount} hóa đơn đã thanh toán`, highlight: false },
    { label: 'Tiền mặt', value: cashTotal, note: 'Thu tại quầy', indent: true },
    { label: 'Chuyển khoản VietQR', value: vietQrTotal, note: 'Đối soát chuyển khoản', indent: true },
    { label: 'Phương thức khác', value: otherPosTotal, note: '', indent: true },
    { label: 'Giao dịch POS chờ xử lý', value: overview.pendingPosTransactionCount, note: 'Chưa hoàn tất thu tiền', isInt: true },
    { label: 'Hoàn tiền POS trong kỳ', value: overview.refundedPosAmount, note: 'Đã ghi nhận hoàn tiền' },
    { label: 'Hoa hồng ký gửi thực nhận', value: overview.completedCommission, note: `${overview.completedPayoutCount} lệnh chi đã tất toán` },
    { label: 'Vốn đã chi thu mua đứt', value: overview.buyoutPurchaseCost, note: `${overview.paidBuyoutCount} phiếu thu mua đã chi` },
    { label: 'Doanh thu bán lại hàng thu mua đứt', value: overview.buyoutResaleRevenue, note: `${overview.soldBuyoutProductCount} sản phẩm đã bán` },
    { label: 'Giá vốn hàng thu mua đứt đã bán', value: overview.buyoutResaleCost, note: '' },
    { label: 'Lãi gộp hàng thu mua đứt', value: overview.buyoutResaleProfit, note: 'Doanh thu bán lại - Giá vốn' },
    { label: 'Doanh thu hàng cửa hàng', value: overview.storeRevenue, note: `${overview.storeSoldCount} sản phẩm đã bán` },
    { label: 'Giá vốn hàng cửa hàng đã bán', value: overview.storeCost, note: '' },
    { label: 'Lãi gộp hàng cửa hàng', value: overview.storeProfit, note: 'Doanh thu - Giá vốn' },
    { label: 'TỔNG LỢI NHUẬN GỘP SHOP', value: totalGrossProfit, note: 'Hoa hồng ký gửi + Lãi mua đứt + Lãi hàng cửa hàng', highlight: true },
  ];

  kpiItems.forEach((item, idx) => {
    const row = summaryWs.addRow([item.label, item.value, item.note]);
    summaryWs.mergeCells(`C${row.number}:H${row.number}`);
    row.height = item.highlight ? 24 : 20;
    const bg = item.highlight ? COLORS.profitBg : idx % 2 === 1 ? COLORS.zebraBg : COLORS.white;
    const textColor = item.highlight ? COLORS.profitText : item.indent ? COLORS.mutedText : COLORS.inkText;

    for (let c = 1; c <= 8; c++) {
      const cell = row.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.border = item.highlight ? TOTAL_BORDER : THIN_BORDER;
      cell.font = {
        name: 'Calibri',
        size: 11,
        bold: Boolean(item.highlight || (idx === 0 && c <= 2)),
        color: { argb: c === 3 && !item.highlight ? COLORS.mutedText : textColor },
      };
      if (c === 2) {
        cell.numFmt = item.isInt ? INT_FORMAT : VND_FORMAT;
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      } else {
        cell.alignment = { horizontal: 'left', vertical: 'middle', indent: c === 1 && item.indent ? 2 : 0 };
      }
    }
  });

  const gapRow = summaryWs.addRow([]);
  gapRow.height = 18;

  const sectionRow = summaryWs.addRow(['II. DIỄN BIẾN THEO MỐC THỜI GIAN']);
  summaryWs.mergeCells(`A${sectionRow.number}:H${sectionRow.number}`);
  sectionRow.height = 24;
  sectionRow.getCell(1).font = { name: 'Calibri', size: 12, bold: true, color: { argb: COLORS.titleText } };
  sectionRow.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.sectionBg } };
  sectionRow.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };

  const seriesHeaders = ['Kỳ', 'Tiền mặt', 'VietQR', 'Khác', 'Tổng POS', 'Hoa hồng ký gửi', 'Vốn thu mua đứt', 'Lãi gộp mua đứt'];
  const seriesHeaderRow = summaryWs.addRow(seriesHeaders);
  seriesHeaderRow.height = 26;
  seriesHeaders.forEach((_, idx) => {
    const cell = seriesHeaderRow.getCell(idx + 1);
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: COLORS.headerText } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.headerBg } };
    cell.border = HEADER_BORDER;
    cell.alignment = { horizontal: idx === 0 ? 'center' : 'right', vertical: 'middle' };
  });

  if (overview.series.length > 0) {
    const seriesFirstRow = seriesHeaderRow.number + 1;
    overview.series.forEach((s, idx) => {
      const row = summaryWs.addRow([
        s.label,
        s.posCashRevenue,
        s.posVietQrRevenue,
        s.posOtherRevenue,
        s.posTotalRevenue,
        s.commissionAmount,
        s.buyoutPurchaseCost,
        s.buyoutResaleProfit,
      ]);
      row.height = 20;
      const bg = idx % 2 === 1 ? COLORS.zebraBg : COLORS.white;
      for (let c = 1; c <= 8; c++) {
        const cell = row.getCell(c);
        cell.font = { name: 'Calibri', size: 11, color: { argb: COLORS.inkText } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
        cell.border = THIN_BORDER;
        if (c === 1) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
        } else {
          cell.numFmt = VND_FORMAT;
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
        }
      }
    });
    const seriesLastRow = seriesFirstRow + overview.series.length - 1;
    const totalSeries = summaryWs.addRow([
      'TỔNG CỘNG',
      ...Array.from({ length: 7 }, (_, i) => {
        const col = columnLetter(i + 2);
        const cached = overview.series.reduce((sum, s) => {
          const vals = [s.posCashRevenue, s.posVietQrRevenue, s.posOtherRevenue, s.posTotalRevenue, s.commissionAmount, s.buyoutPurchaseCost, s.buyoutResaleProfit];
          return sum + (vals[i] ?? 0);
        }, 0);
        return { formula: `SUM(${col}${seriesFirstRow}:${col}${seriesLastRow})`, result: cached };
      }),
    ]);
    totalSeries.height = 23;
    for (let c = 1; c <= 8; c++) {
      const cell = totalSeries.getCell(c);
      cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: COLORS.titleText } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.totalBg } };
      cell.border = TOTAL_BORDER;
      if (c === 1) {
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      } else {
        cell.numFmt = VND_FORMAT;
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      }
    }
  }

  summaryWs.columns = [
    { width: 38 },
    { width: 19 },
    { width: 18 },
    { width: 16 },
    { width: 19 },
    { width: 21 },
    { width: 21 },
    { width: 21 },
  ];
  summaryWs.views = [{ state: 'frozen', ySplit: 2, showGridLines: true }];

  // Sheet 2: Doanh thu POS
  const posRawRows = parseCsvRows(posCsvText).slice(1);
  const posDataRows = posRawRows.map((cols, idx) => [
    idx + 1,
    cols[0] ?? '',
    cols[1] ?? '',
    formatPaymentMethodLabel(cols[2] ?? ''),
    Number(cols[4] ?? 0) || 0,
    Number(cols[3] ?? 0) || 0,
    cols[5] ?? '—',
  ]);
  addDetailSheet(wb, {
    sheetName: 'Doanh thu POS',
    title: 'CHI TIẾT DOANH THU POS',
    subtitle: periodLabel,
    filterNote: `Phương thức thanh toán: ${paymentMethod ? formatPaymentMethodLabel(paymentMethod) : 'Tất cả phương thức'}`,
    logoImageId,
    headers: ['STT', 'Mã hóa đơn', 'Thời gian (UTC+7)', 'Phương thức', 'SL sản phẩm', 'Số tiền (VND)', 'Thu ngân'],
    dataRows: posDataRows,
    emptyMessage: 'Không có giao dịch POS thành công nào trong kỳ báo cáo.',
    fixedWidths: { 0: 9 },
    minWidths: [9, 24, 21, 17, 15, 20, 22],
    centerCols: [0, 2, 3],
    moneyCols: [5],
    intCols: [0, 4],
    sumCols: [4, 5],
  });

  // Sheet 3: Hoa hồng ký gửi
  const commissionRawRows = parseCsvRows(commissionCsvText).slice(1);
  const commissionDataRows = commissionRawRows.map((cols, idx) => [
    idx + 1,
    cols[0] ?? '',
    cols[1] ?? '',
    cols[2] ?? '—',
    cols[3] ?? '',
    Number(cols[4] ?? 0) || 0,
    Number(cols[5] ?? 0) || 0,
    Number(cols[6] ?? 0) || 0,
    Number(cols[7] ?? 0) || 0,
  ]);
  addDetailSheet(wb, {
    sheetName: 'Hoa hồng ký gửi',
    title: 'CHI TIẾT HOA HỒNG KÝ GỬI',
    subtitle: periodLabel,
    logoImageId,
    headers: ['STT', 'Mã lệnh chi', 'Mã hợp đồng', 'Khách hàng', 'Hoàn tất lúc (UTC+7)', 'Doanh số bán (VND)', 'Hoa hồng (VND)', 'Phí dịch vụ (VND)', 'Thực chi khách (VND)'],
    dataRows: commissionDataRows,
    emptyMessage: 'Không có lệnh chi ký gửi hoàn tất nào trong kỳ báo cáo.',
    fixedWidths: { 0: 9 },
    minWidths: [9, 30, 18, 22, 24, 22, 20, 20, 22],
    centerCols: [0, 4],
    moneyCols: [5, 6, 7, 8],
    intCols: [0],
    sumCols: [5, 6, 7, 8],
  });

  // Sheet 4: Lợi nhuận thu mua đứt
  const buyoutRawRows = parseCsvRows(buyoutCsvText).slice(1);
  const buyoutDataRows = buyoutRawRows.map((cols, idx) => [
    idx + 1,
    cols[0] ?? '',
    cols[1] ?? '',
    cols[2] ?? '—',
    cols[3] ?? '',
    cols[4] ?? '',
    Number(cols[5] ?? 0) || 0,
    Number(cols[6] ?? 0) || 0,
    Number(cols[7] ?? 0) || 0,
  ]);
  addDetailSheet(wb, {
    sheetName: 'Lợi nhuận mua đứt',
    title: 'CHI TIẾT LỢI NHUẬN THU MUA ĐỨT',
    subtitle: periodLabel,
    logoImageId,
    headers: ['STT', 'Barcode', 'Sản phẩm', 'Mã phiếu thu mua', 'Mã hóa đơn bán', 'Bán lúc (UTC+7)', 'Giá thu mua (VND)', 'Giá bán lại (VND)', 'Lợi nhuận (VND)'],
    dataRows: buyoutDataRows,
    emptyMessage: 'Không có sản phẩm thu mua đứt nào được bán trong kỳ báo cáo.',
    fixedWidths: { 0: 9 },
    minWidths: [9, 16, 26, 22, 22, 22, 20, 20, 20],
    centerCols: [0, 5],
    moneyCols: [6, 7, 8],
    intCols: [0],
    sumCols: [6, 7, 8],
    highlightSignedCol: 8,
  });

  return wb;
}
