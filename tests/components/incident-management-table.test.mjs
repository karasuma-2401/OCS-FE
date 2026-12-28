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

const sampleReports = [
  {
    id: 'inc-1',
    productId: 'prod-1',
    productBarcode: 'OCS-261204-0002',
    productName: 'Áo blazer Uniqlo be',
    contractNumber: 'HD-20261204-001',
    customerName: 'Nguyen Ai My',
    type: 'Damaged',
    status: 'Compensated',
    description: 'Rách nhẹ ở vai',
    evidenceUrls: [],
    agreedPrice: 800000,
    compensationAmount: 800000,
    createdByEmployeeId: 'emp-1',
    approvedByEmployeeId: 'mgr-1',
    approvedByName: 'Quản lý A',
    createdAt: '2026-12-09T06:34:00Z',
    approvedAt: '2026-12-09T06:34:00Z',
    reviewNote: null,
    payoutId: 'po-1',
    payoutNumber: 'PO-20261209063442-ba',
    payoutStatus: 'Completed',
  },
  {
    id: 'inc-2',
    productId: 'prod-2',
    productBarcode: 'BC-0001',
    productName: 'Áo Blazer Zara Dạ Nâu',
    contractNumber: null,
    customerName: null,
    type: 'Lost',
    status: 'Pending',
    description: 'Không tìm thấy trên sào',
    evidenceUrls: [],
    agreedPrice: 650000,
    compensationAmount: 0,
    createdByEmployeeId: 'emp-1',
    approvedByEmployeeId: null,
    approvedByName: null,
    createdAt: '2026-11-24T08:13:00Z',
    approvedAt: null,
    reviewNote: null,
    payoutId: null,
    payoutNumber: null,
    payoutStatus: null,
  },
  {
    id: 'inc-3',
    productId: 'prod-3',
    productBarcode: 'BC-0003',
    productName: 'Áo Khoác Denim Routine Phom Rộng',
    contractNumber: 'HD-2026-0001',
    customerName: 'Trần Văn B',
    type: 'TagSwapped',
    status: 'Approved',
    description: 'Nhầm mã tem sản phẩm',
    evidenceUrls: [],
    agreedPrice: 490000,
    compensationAmount: 490000,
    createdByEmployeeId: 'emp-1',
    approvedByEmployeeId: 'mgr-1',
    approvedByName: 'Quản lý A',
    createdAt: '2026-11-24T07:10:00Z',
    approvedAt: '2026-11-24T07:15:00Z',
    reviewNote: null,
    payoutId: null,
    payoutNumber: null,
    payoutStatus: 'Pending',
  },
];

function renderIncidentList({ loading = false, pathname = '/shop/incidents' } = {}) {
  let cursor = 0;
  const slots = [
    loading ? null : { items: sampleReports, totalCount: 3, page: 1, pageSize: 20, totalPages: 1 },
    { all: 3, Pending: 1, NeedsRecheck: 0, Approved: 1, Compensated: 1 },
    false,
    null,
    null,
    loading,
    false,
    '',
    0,
    false,
    '',
    '',
    '',
    '',
    'all',
    1,
    [],
    '',
    '',
    '',
    '',
  ];

  let capturedTableProps = null;
  let capturedSkeletonProps = null;

  const Wrap = ({ children }) => React.createElement('div', null, children);
  const { IncidentManagement } = compile('../../src/components/shop/IncidentManagement.tsx', {
    react: {
      ...React,
      useEffect() {},
      useCallback: fn => fn,
      useRef: initial => ({ current: initial }),
      useState: initial => {
        const idx = cursor++;
        return [idx < slots.length ? slots[idx] : initial, () => {}];
      },
    },
    'react-router-dom': {
      Navigate: () => null,
      useLocation: () => ({ pathname }),
      useNavigate: () => () => {},
      useSearchParams: () => [new URLSearchParams(), () => {}],
    },
    'lucide-react': new Proxy({}, { get: () => () => null }),
    '@/api/incidents': { incidentsApi: {} },
    '@/api/auth': { parseProblemDetails: () => ({}) },
    '@/context/AuthContext': { useAuth: () => ({ hasPermission: () => true }) },
    '@/context/ToastContext': { useToast: () => ({ success() {}, error() {} }) },
    '@/auth/permissions': { screenPaths: { incidents: '/shop/incidents', settlement: '/shop/settlement' } },
    '@/components/shop/ContractMoneyInput': {
      DecimalMoneyInput: () => null,
      parseDecimalMoney: () => null,
      toDecimalMoneyInput: value => String(value ?? ''),
    },
    '@/components/shop/ShopSummaryStrip': { ShopSummaryStrip: () => null },
    '@/components/shop/incidents/IncidentProductPicker': { IncidentProductPicker: () => null, IncidentProductThumb: () => null },
    '@/components/shop/ListFilterChips': { ListFilterChips: () => null },
    '@/components/shop/audit-logs/auditLogLabels': {
      getActionPresentation: () => ({ label: '' }),
      getActorTypeLabel: () => '',
      parseAuditChanges: () => [],
    },
    '@/components/shared': {
      AlertBanner: () => null,
      Badge: ({ variant, children }) => React.createElement('span', { 'data-badge': variant }, children),
      Button: ({ children }) => React.createElement('button', null, children),
      Card: Wrap,
      DataTableCard: Wrap,
      Combobox: () => null,
      EmptyState: () => null,
      ErrorState: () => null,
      Input: () => null,
      ListCountSkeleton: () => null,
      Modal: ({ open, title }) => open ? React.createElement('div', { role: 'dialog' }, title) : null,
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
                { key: row.id },
                props.columns.map(col => React.createElement('td', { key: col.key }, col.render(row))),
              ),
            ),
          ),
        );
      },
      TableDetailButton: () => React.createElement('button', null, 'Chi tiết'),
    },
  });

  const html = renderToStaticMarkup(React.createElement(IncidentManagement));
  return { html, capturedTableProps, capturedSkeletonProps };
}

test('incident list table displays the 5 requested columns and removes product sub-lines', () => {
  const { html, capturedTableProps } = renderIncidentList();

  assert.deepEqual(
    capturedTableProps.columns.map(col => col.header),
    ['Sản phẩm', 'Tình trạng', 'Bồi thường', 'Trạng thái', 'Thao tác'],
  );

  // Product name, condition column, compensation, status, and action appear
  assert.match(html, /Áo blazer Uniqlo be/);
  assert.match(html, /Hư hỏng/);
  assert.match(html, /Thất lạc/);
  assert.match(html, /Nhầm tem/);
  assert.match(html, /800\.000/);
  assert.match(html, /Đã bồi thường/);
  assert.match(html, /Chi tiết/);

  // Removed sub-lines (barcode, contract number, customer name, timestamps, agreed price, payout number) do not appear in the table
  assert.doesNotMatch(html, /OCS-261204-0002|BC-0001|BC-0003/);
  assert.doesNotMatch(html, /HD-20261204-001|HD-2026-0001|Chưa có số hợp đồng/);
  assert.doesNotMatch(html, /Nguyen Ai My|Trần Văn B|Khách ký gửi/);
  assert.doesNotMatch(html, /13:34|9\/12\/26|24\/11\/26/);
  assert.doesNotMatch(html, /Giá thỏa thuận:|PO-20261209063442-ba/);
});

test('incident list skeleton matches the 5 table columns', () => {
  const { capturedSkeletonProps } = renderIncidentList({ loading: true });
  assert.equal(capturedSkeletonProps.columns, 5);
});

test('creating a report opens a popup over the list instead of a separate page', () => {
  const closed = renderIncidentList();
  assert.doesNotMatch(closed.html, /role="dialog"/);

  const open = renderIncidentList({ pathname: '/shop/incidents/new' });
  assert.match(open.html, /role="dialog"[^>]*>Lập biên bản sự cố</);
  assert.equal(open.capturedTableProps.data.length, 3);
});
