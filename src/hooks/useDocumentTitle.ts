import { useEffect } from 'react';

let siteTitle = '';
const openDocuments: { name: string }[] = [];

/**
 * Đặt tiêu đề trang theo văn bản đang mở, trả lại tên trang web khi đóng.
 * Trình duyệt lấy tiêu đề của trang ngoài cùng làm tên tệp PDF, kể cả khi in từ iframe.
 */
export function useDocumentTitle(name?: string | null) {
  useEffect(() => {
    if (!name) return;
    if (!openDocuments.length) siteTitle = document.title;
    const entry = { name };
    openDocuments.push(entry);
    document.title = name;
    return () => {
      openDocuments.splice(openDocuments.indexOf(entry), 1);
      document.title = openDocuments.at(-1)?.name ?? siteTitle;
    };
  }, [name]);
}
