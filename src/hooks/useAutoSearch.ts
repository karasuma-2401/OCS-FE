import { useEffect, useRef, useState } from 'react';

/** Độ trễ chung của mọi ô tìm kiếm trên trang có dữ liệu. */
export const SEARCH_DELAY_MS = 300;

/**
 * Tự tìm khi người dùng ngừng gõ. Xóa hết chữ thì áp dụng ngay.
 * `applied` là từ khóa đang dùng để lọc; `apply` nhận từ khóa mới đã bỏ khoảng trắng hai đầu.
 */
export function useAutoSearch(text: string, applied: string, apply: (query: string) => void) {
  const applyRef = useRef(apply);
  applyRef.current = apply;
  useEffect(() => {
    const next = text.trim();
    if (next === applied) return;
    if (!next) { applyRef.current(''); return; }
    const timer = setTimeout(() => applyRef.current(next), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, applied]);
}

/** Từ khóa đã qua độ trễ, dùng cho danh sách lọc ngay trên trình duyệt. */
export function useSearchQuery(text: string) {
  const [query, setQuery] = useState(() => text.trim());
  useAutoSearch(text, query, setQuery);
  return text.trim() ? query : '';
}
