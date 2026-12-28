import { createElement, type ReactNode } from 'react';

const RICH_TERMS_PREFIX = 'OCS_RICH_TEXT_V1:';

const isRich = (value: string) => value.startsWith(RICH_TERMS_PREFIX);

function safeNode(node: Node, key: number): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent;
  if (!(node instanceof HTMLElement)) return null;
  const tag = node.tagName.toLowerCase();
  const allowed = ['p', 'strong', 'em', 'u', 'ul', 'ol', 'li', 'br'];
  const children = Array.from(node.childNodes).map((child, index) => safeNode(child, index));
  return allowed.includes(tag) ? createElement(tag, { key }, ...children) : createElement('span', { key }, ...children);
}

/** Điều khoản trên tờ hợp đồng: khoảng cách đoạn và thụt dòng lấy từ UnifiedContractSheet. */
export function ContractTermsView({ value }: { value: string }) {
  const blocks = isRich(value)
    ? Array.from(new DOMParser().parseFromString(value.slice(RICH_TERMS_PREFIX.length), 'text/html').body.childNodes).map((node, index) => safeNode(node, index))
    : value.split(/\r?\n/).filter(line => line.trim()).map((line, index) => <p key={index}>{line.trim()}</p>);
  return <div className="space-y-[var(--sheet-gap)] break-words [&_li+li]:mt-[var(--sheet-gap)] [&_ol]:list-inside [&_ol]:list-decimal [&_ul]:list-inside [&_ul]:list-disc">{blocks}</div>;
}
