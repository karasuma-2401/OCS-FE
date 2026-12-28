import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const autoSearch = { useAutoSearch: () => {}, useSearchQuery: text => text.trim() };

function compile(path, deps = {}) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => deps[name] ?? (name === '@/hooks/useAutoSearch' ? autoSearch : require(name)), module, module.exports);
  return module.exports;
}

function isoDaysFromNow(days) {
  const d = new Date(Date.now() + days * 86_400_000);
  return d.toISOString();
}

function formatViDate(value) {
  return value ? new Date(value).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : 'Chưa có hạn nhận';
}

const sampleRows = [
  {
    id: 'exp-overdue',
    contractId: 'c-1',
    contractNumber: 'KG-2026-0902',
    customerName: 'Trần Thu Hà',
    customerPhone: '0999000902',
    endsAt: '2026-11-11T00:00:00+07:00',
    type: 'Return',
    status: 'Pending',
    collectionDeadline: isoDaysFromNow(-5),
    recipientOrganization: null,
    evidence: null,
    note: null,
    confirmedAt: null,
    unclaimedApprovedAt: null,
    unclaimedBasis: null,
    products: [
      { id: 'p-1', barcode: 'BC-1', name: 'Áo 1', status: 'Expired', listedPrice: 100000, handledByEmployeeId: null, handledAt: null, recipientOrganization: null, evidence: null, note: null },
      { id: 'p-2', barcode: 'BC-2', name: 'Áo 2', status: 'Expired', listedPrice: 200000, handledByEmployeeId: null, handledAt: null, recipientOrganization: null, evidence: null, note: null },
    ],
  },
  {
    id: 'exp-soon',
    contractId: 'c-2',
    contractNumber: 'KG-2026-0903',
    customerName: 'Lê Hoàng Phúc',
    customerPhone: '0999000903',
    endsAt: '2026-11-10T00:00:00+07:00',
    type: 'Return',
    status: 'Pending',
    collectionDeadline: isoDaysFromNow(2),
    recipientOrganization: null,
    evidence: null,
    note: null,
    confirmedAt: null,
    unclaimedApprovedAt: null,
    unclaimedBasis: null,
    products: [
      { id: 'p-3', barcode: 'BC-3', name: 'Áo 3', status: 'Returned', listedPrice: 150000, handledByEmployeeId: null, handledAt: null, recipientOrganization: null, evidence: null, note: null },
      { id: 'p-4', barcode: 'BC-4', name: 'Áo 4', status: 'Expired', listedPrice: 250000, handledByEmployeeId: null, handledAt: null, recipientOrganization: null, evidence: null, note: null },
    ],
  },
  {
    id: 'exp-far',
    contractId: 'c-3',
    contractNumber: 'KG-2026-0904',
    customerName: 'Phạm Bảo Ngọc',
    customerPhone: null,
    endsAt: '2026-11-15T00:00:00+07:00',
    type: 'Return',
    status: 'Pending',
    collectionDeadline: isoDaysFromNow(10),
    recipientOrganization: null,
    evidence: null,
    note: null,
    confirmedAt: null,
    unclaimedApprovedAt: null,
    unclaimedBasis: null,
    products: [
      { id: 'p-5', barcode: 'BC-5', name: 'Áo 5', status: 'Expired', listedPrice: 300000, handledByEmployeeId: null, handledAt: null, recipientOrganization: null, evidence: null, note: null },
    ],
  },
  {
    id: 'exp-donate',
    contractId: 'c-4',
    contractNumber: 'KG-2026-0906',
    customerName: 'Đỗ Hải Yến',
    customerPhone: '0999000906',
    endsAt: '2026-11-20T00:00:00+07:00',
    type: 'Donate',
    status: 'Pending',
    collectionDeadline: null,
    recipientOrganization: null,
    evidence: null,
    note: null,
    confirmedAt: null,
    unclaimedApprovedAt: null,
    unclaimedBasis: null,
    products: [
      { id: 'p-6', barcode: 'BC-6', name: 'Áo 6', status: 'Expired', listedPrice: 180000, handledByEmployeeId: null, handledAt: null, recipientOrganization: null, evidence: null, note: null },
    ],
  },
];

function renderExpiryPage({ loading = false } = {}) {
  let cursor = 0;
  const slots = [
    loading ? null : sampleRows,
    null,
    null,
    1,
    sampleRows.length,
    { q: '', customer: '', status: 'Pending', type: '', from: '', to: '' },
    { q: '', customer: '', status: 'Pending', type: '', from: '', to: '' },
    0,
    loading,
    '',
    0,
    [],
    false,
    '',
  ];

  let capturedTableProps = null;
  let capturedSkeletonProps = null;
  const Wrap = ({ children }) => React.createElement('div', null, children);

  const mod = compile('../../src/pages/ExpiryProcessingPage.tsx', {
    react: {
      ...React,
      useEffect() {},
      useState: initial => {
        const idx = cursor++;
        if (!(idx in slots)) slots[idx] = initial;
        return [slots[idx], () => {}];
      },
    },
    'lucide-react': new Proxy({}, { get: () => () => null }),
    'react-router-dom': { useSearchParams: () => [new URLSearchParams(), () => {}] },
    '@/components/shop/customers/useLinkedRecord': { useLinkedRecord: () => ({ record: null, error: '', retry() {} }) },
    '@/api/expiry': { expiryApi: {} },
    '@/components/shop/ShopSummaryStrip': { ShopSummaryStrip: () => null },
    '@/components/shop/ListFilterChips': { ListFilterChips: () => null },
    '@/components/shop/ExpiryDetailsModal': {
      ExpiryDetailsModal: () => null,
      ExpiryTypeBadge: ({ type }) => React.createElement('span', null, type === 'Return' ? 'Hoàn trả' : 'Quyên góp'),
      expiryDate: formatViDate,
      expiryLabel: item => (item.status === 'Completed' ? 'Hoàn tất' : item.type === 'Return' ? 'Chờ trả khách' : 'Chờ quyên góp'),
      expiryError: () => 'Lỗi',
    },
    '@/components/shared': {
      AlertBanner: () => null,
      Badge: ({ children }) => React.createElement('span', null, children),
      Button: ({ children }) => React.createElement('button', null, children),
      DataTableCard: Wrap,
      Combobox: () => null,
      DatePicker: () => null,
      EmptyState: () => null,
      ErrorState: () => null,
      Input: () => null,
      ListCountSkeleton: () => null,
      Modal: () => null,
      PageHeaderCard: () => null,
      Pagination: () => null,
      SkeletonLoading: props => {
        if (props.variant === 'table') capturedSkeletonProps = props;
        return React.createElement('div', { 'data-skeleton-cols': props.columns });
      },
      Table: props => {
        capturedTableProps = props;
        return React.createElement(
          'table',
          null,
          React.createElement(
            'thead',
            null,
            React.createElement('tr', null, props.columns.map(col => React.createElement('th', { key: col.key }, col.header))),
          ),
          React.createElement(
            'tbody',
            null,
            props.data.map(row =>
              React.createElement(
                'tr',
                { key: row.id, 'data-row-id': row.id },
                props.columns.map(col => React.createElement('td', { key: col.key, 'data-col': col.key }, col.render(row))),
              ),
            ),
          ),
        );
      },
      TableDetailButton: () => React.createElement('button', null, 'Chi tiết'),
    },
  });

  const html = renderToStaticMarkup(React.createElement(mod.ExpiryProcessingPage));
  return { html, capturedTableProps, capturedSkeletonProps, isUrgentCollectionDeadline: mod.isUrgentCollectionDeadline };
}

test('expiry processing table adds SĐT and Ngày hết hạn columns and removes old sub-lines', () => {
  const { html, capturedTableProps } = renderExpiryPage();

  assert.deepEqual(
    capturedTableProps.columns.map(col => col.header),
    ['Hợp đồng', 'Khách hàng', 'SĐT', 'Ngày hết hạn', 'Hạn nhận hàng', 'Hình thức', 'Trạng thái', 'Sản phẩm', 'Thao tác'],
  );

  // Dedicated SĐT and Ngày hết hạn values render
  assert.match(html, /0999000902/);
  assert.match(html, /0999000903/);
  assert.match(html, /0999000906/);
  assert.match(html, /11\/11\/2026/);
  assert.match(html, /10\/11\/2026/);
  assert.match(html, /0\/2 đã xử lý/);
  assert.match(html, /1\/2 đã xử lý/);

  // Removed sub-lines do not appear
  assert.doesNotMatch(html, /Đã đến hạn nhận/);
  assert.doesNotMatch(html, /món còn chờ/);
  assert.doesNotMatch(html, /Hết hạn 11\/11\/2026/);
  assert.doesNotMatch(html, /Chưa có số điện thoại/);

  // Urgent/overdue pickup deadlines are styled in red, distant/non-applicable ones are not
  const overdueDeadlineCell = html.match(/data-row-id="exp-overdue".*?<td data-col="deadline"[^>]*>(.*?)<\/td>/)?.[1] ?? '';
  const soonDeadlineCell = html.match(/data-row-id="exp-soon".*?<td data-col="deadline"[^>]*>(.*?)<\/td>/)?.[1] ?? '';
  const farDeadlineCell = html.match(/data-row-id="exp-far".*?<td data-col="deadline"[^>]*>(.*?)<\/td>/)?.[1] ?? '';
  const donateDeadlineCell = html.match(/data-row-id="exp-donate".*?<td data-col="deadline"[^>]*>(.*?)<\/td>/)?.[1] ?? '';

  assert.match(overdueDeadlineCell, /text-state-danger/);
  assert.match(soonDeadlineCell, /text-state-danger/);
  assert.doesNotMatch(farDeadlineCell, /text-state-danger/);
  assert.doesNotMatch(donateDeadlineCell, /text-state-danger/);
});

test('isUrgentCollectionDeadline checks Vietnam calendar day threshold (<= 3 days) and excludes Completed / Donate', () => {
  const { isUrgentCollectionDeadline } = renderExpiryPage();
  const now = new Date('2026-12-25T10:55:00+07:00');

  assert.equal(isUrgentCollectionDeadline({ type: 'Return', status: 'Pending', collectionDeadline: '2026-12-20T00:00:00+07:00' }, now), true);
  assert.equal(isUrgentCollectionDeadline({ type: 'Return', status: 'Pending', collectionDeadline: '2026-12-25T23:59:59+07:00' }, now), true);
  assert.equal(isUrgentCollectionDeadline({ type: 'Return', status: 'Pending', collectionDeadline: '2026-12-28T16:59:59Z' }, now), true);
  assert.equal(isUrgentCollectionDeadline({ type: 'Return', status: 'Pending', collectionDeadline: '2026-12-28T17:00:00Z' }, now), false);
  assert.equal(isUrgentCollectionDeadline({ type: 'Return', status: 'Pending', collectionDeadline: '2026-12-29T00:00:00+07:00' }, now), false);
  assert.equal(isUrgentCollectionDeadline({ type: 'Return', status: 'Completed', collectionDeadline: '2026-12-25T00:00:00+07:00' }, now), false);
  assert.equal(isUrgentCollectionDeadline({ type: 'Donate', status: 'Pending', collectionDeadline: '2026-12-25T00:00:00+07:00' }, now), false);
  assert.equal(isUrgentCollectionDeadline({ type: 'Return', status: 'Pending', collectionDeadline: null }, now), false);
});

test('expiry processing skeleton matches the 9 table columns', () => {
  const { capturedSkeletonProps } = renderExpiryPage({ loading: true });
  assert.equal(capturedSkeletonProps.columns, 9);
});
