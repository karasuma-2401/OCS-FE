import type { StockCountItem } from '@/api/inventory';

/** `known`: lúc quét mã có trong danh sách, để món bán ngay trong lúc kiểm kê không bị tính là mã lạ. */
export interface StockScan { code: string; known: boolean }
export interface StockCountDraft { startedAt: string; scans: StockScan[] }
export interface StockScanResult { kind: 'matched' | 'repeated' | 'extra'; code: string; item?: StockCountItem }

const draftLifetime = 12 * 60 * 60 * 1000;
const draftKey = (accountId: string) => `ocs:stock-count:${accountId}`;
const normalizeCode = (code: string) => code.trim().toUpperCase();

export const newStockCount = (now = new Date()): StockCountDraft => ({ startedAt: now.toISOString(), scans: [] });

/** Tiến độ nằm trong tab hiện tại, để tải lại trang hoặc mở sản phẩm giữa chừng không phải quét lại. */
export function loadStockCount(accountId: string, now = new Date()): StockCountDraft {
  try {
    const draft = JSON.parse(sessionStorage.getItem(draftKey(accountId)) ?? 'null') as StockCountDraft | null;
    const age = now.getTime() - Date.parse(draft?.startedAt ?? '');
    if (draft && Array.isArray(draft.scans) && age >= 0 && age < draftLifetime) return draft;
  } catch { /* Bản lưu hỏng thì bắt đầu lại. */ }
  return newStockCount(now);
}

export function saveStockCount(accountId: string, draft: StockCountDraft) {
  try {
    if (draft.scans.length) sessionStorage.setItem(draftKey(accountId), JSON.stringify(draft));
    else sessionStorage.removeItem(draftKey(accountId));
  } catch { /* Không lưu được thì vẫn kiểm kê tiếp trong cửa sổ này. */ }
}

export function recordStockScan(items: StockCountItem[], draft: StockCountDraft, raw: string): { draft: StockCountDraft; result: StockScanResult } | null {
  const code = normalizeCode(raw);
  if (!code) return null;
  const item = items.find(current => normalizeCode(current.barcode) === code);
  if (draft.scans.some(scan => scan.code === code)) return { draft, result: { kind: 'repeated', code, item } };
  return {
    draft: { ...draft, scans: [{ code, known: Boolean(item) }, ...draft.scans] },
    result: { kind: item ? 'matched' : 'extra', code, item },
  };
}

/** Món và mã quét gần nhất đứng trước. */
export function summarizeStockCount(items: StockCountItem[], draft: StockCountDraft) {
  const byCode = new Map(items.map(item => [normalizeCode(item.barcode), item]));
  const matched: StockCountItem[] = [];
  const extra: string[] = [];
  for (const scan of draft.scans) {
    const item = byCode.get(scan.code);
    if (item) { matched.push(item); byCode.delete(scan.code); }
    else if (!scan.known) extra.push(scan.code);
  }
  return { matched, missing: [...byCode.values()], extra };
}
