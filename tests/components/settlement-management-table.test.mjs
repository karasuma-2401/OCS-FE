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

const sampleContracts = [
  {
    contractId: 'c-1',
    contractNumber: 'HD-20261201-001',
    customerName: 'Nguyễn Ái Mỹ',
    customerPhone: '0901234567',
    bankCode: 'VCB',
    bankAccountNumber: '0123456789',
    bankAccountHolder: 'NGUYEN AI MY',
    productCount: 4,
    soldProductCount: 2,
    activeProductCount: 2,
    contractStatus: 'Active',
    unsettledSalesNetAmount: 450000,
    unsettledCompensationAmount: 0,
    eligiblePayoutAmount: 0,
    blockReason: 'Chưa hết hạn hợp đồng',
    eligibilityKind: 'Blocked',
  },
  {
    contractId: 'c-2',
    contractNumber: 'HD-20261202-002',
    customerName: 'Trần Văn Bình',
    customerPhone: null,
    bankCode: null,
    bankAccountNumber: null,
    bankAccountHolder: null,
    productCount: 2,
    soldProductCount: 2,
    activeProductCount: 0,
    contractStatus: 'Active',
    unsettledSalesNetAmount: 620000,
    unsettledCompensationAmount: 0,
    eligiblePayoutAmount: 620000,
    blockReason: null,
    eligibilityKind: 'ReadyFinal',
  },
];

const samplePayouts = [
  {
    id: 'p-1',
    payoutNumber: 'PO-20261201-001',
    contractId: 'c-1',
    contractNumber: 'HD-20261201-001',
    customerName: 'Nguyễn Ái Mỹ',
    customerPhone: '0901234567',
    bankCode: 'VCB',
    bankAccountNumber: '0123456789',
    bankAccountHolder: 'NGUYEN AI MY',
    totalAmount: 450000,
    status: 'Pending',
    proofUrl: null,
    bankTransactionReference: null,
    createdAt: '2026-12-01T10:00:00Z',
    approvedAt: null,
    transferredAt: null,
    customerConfirmedAt: null,
    completedAt: null,
    lines: [{ type: 'SaleProceeds', description: 'Doanh thu bán', amount: 500000, productId: 'pr-1', incidentReportId: null }, { type: 'Commission', description: 'Hoa hồng', amount: -50000, productId: 'pr-1', incidentReportId: null }],
    createdByEmployeeId: null,
    approvedByEmployeeId: null,
    rejectedByEmployeeId: null,
    rejectedAt: null,
    rejectionReason: null,
    createdByName: null,
    approvedByName: null,
    rejectedByName: null,
  },
  {
    id: 'p-2',
    payoutNumber: 'PO-20261202-002',
    contractId: 'c-2',
    contractNumber: 'HD-20261202-002',
    customerName: 'Trần Văn Bình',
    customerPhone: null,
    bankCode: null,
    bankAccountNumber: null,
    bankAccountHolder: null,
    totalAmount: 620000,
    status: 'Transferred',
    proofUrl: null,
    bankTransactionReference: null,
    createdAt: '2026-12-02T10:00:00Z',
    approvedAt: '2026-12-02T10:30:00Z',
    transferredAt: '2026-12-02T11:00:00Z',
    customerConfirmedAt: null,
    completedAt: null,
    lines: [],
    createdByEmployeeId: null,
    approvedByEmployeeId: null,
    rejectedByEmployeeId: null,
    rejectedAt: null,
    rejectionReason: null,
    createdByName: null,
    approvedByName: null,
    rejectedByName: null,
  },
  {
    id: 'p-3',
    payoutNumber: 'PO-20261203-003',
    contractId: 'c-3',
    contractNumber: 'HD-20261203-003',
    customerName: 'Lê Thu Trang',
    customerPhone: '0911223344',
    bankCode: 'ACB',
    bankAccountNumber: '9876543210',
    bankAccountHolder: 'LE THU TRANG',
    totalAmount: 300000,
    status: 'Pending',
    proofUrl: null,
    bankTransactionReference: null,
    createdAt: '2026-12-03T10:00:00Z',
    approvedAt: null,
    transferredAt: null,
    customerConfirmedAt: null,
    completedAt: null,
    lines: [{ type: 'Compensation', description: 'Bồi thường', amount: 300000, productId: 'pr-2', incidentReportId: 'inc-1' }],
    createdByEmployeeId: null,
    approvedByEmployeeId: null,
    rejectedByEmployeeId: null,
    rejectedAt: null,
    rejectionReason: null,
    createdByName: null,
    approvedByName: null,
    rejectedByName: null,
  },
  {
    id: 'p-4',
    payoutNumber: 'PO-20261204-004',
    contractId: 'c-4',
    contractNumber: 'HD-20261204-004',
    customerName: 'Phạm Minh Tuấn',
    customerPhone: '0988776655',
    bankCode: 'TCB',
    bankAccountNumber: '1122334455',
    bankAccountHolder: 'PHAM MINH TUAN',
    totalAmount: 750000,
    status: 'Approved',
    proofUrl: null,
    bankTransactionReference: null,
    createdAt: '2026-12-04T10:00:00Z',
    approvedAt: '2026-12-04T11:00:00Z',
    transferredAt: null,
    customerConfirmedAt: null,
    completedAt: null,
    lines: [
      { type: 'SaleProceeds', description: 'Doanh thu bán', amount: 500000, productId: 'pr-3', incidentReportId: null },
      { type: 'Compensation', description: 'Bồi thường', amount: 250000, productId: 'pr-4', incidentReportId: 'inc-2' },
    ],
    createdByEmployeeId: null,
    approvedByEmployeeId: null,
    rejectedByEmployeeId: null,
    rejectedAt: null,
    rejectionReason: null,
    createdByName: null,
    approvedByName: null,
    rejectedByName: null,
  },
];

function renderSettlement({ view = 'contracts', loading = false, preview = null, selected = null, permissions = null, error = '' } = {}) {
  let cursor = 0;
  const slots = [
    sampleContracts,
    samplePayouts,
    preview,
    selected,
    null,
    null,
    [],
    view,
    '',
    'all',
    1,
    '',
    'all',
    1,
    'details',
    loading,
    true,
    '',
    false,
    error,
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
  ];

  let capturedTableProps = null;
  let capturedSkeletonProps = null;

  const Wrap = ({ children }) => React.createElement('div', null, children);
  const { SettlementManagement } = compile('../../src/components/shop/SettlementManagement.tsx', {
    react: {
      ...React,
      useEffect() {},
      useCallback: fn => fn,
      useMemo: fn => fn(),
      useState: () => {
        const idx = cursor++;
        return [slots[idx], () => {}];
      },
    },
    'react-router-dom': {
      useSearchParams: () => [new URLSearchParams(), () => {}],
    },
    'lucide-react': new Proxy({}, { get: () => () => null }),
    '@/api/settlements': { settlementsApi: {} },
    '@/api/auth': { parseProblemDetails: () => ({}) },
    '@/context/AuthContext': { useAuth: () => ({ hasPermission: code => !permissions || permissions.includes(code) }) },
    '@/context/ToastContext': { useToast: () => ({ success() {}, error() {} }) },
    '@/components/shop/ContractMoneyInput': {
      DecimalMoneyInput: ({ label }) => React.createElement('label', null, label),
      parseDecimalMoney: () => null,
      toDecimalMoneyInput: value => String(value ?? ''),
    },
    '@/components/shop/ListFilterChips': { ListFilterChips: () => null },
    '@/components/shop/ShopSummaryStrip': { ShopSummaryStrip: () => null },
    '@/components/shared': {
      AlertBanner: ({ message }) => React.createElement('div', null, message),
      Badge: ({ variant, className, children }) => React.createElement('span', { 'data-badge': variant, className }, children),
      Button: ({ children }) => React.createElement('button', null, children),
      Card: Wrap,
      Combobox: () => null,
      ErrorState: () => null,
      Input: () => null,
      Modal: ({ open, error: modalError, children, footer }) => open ? React.createElement('div', null, modalError, children, footer) : null,
      FolderTabs: () => null,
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
                { key: row[props.rowKey] },
                props.columns.map(col => React.createElement('td', { key: col.key }, col.render ? col.render(row) : row[col.accessor])),
              ),
            ),
          ),
        );
      },
      TableDetailButton: () => React.createElement('button', null, 'Chi tiết'),
    },
  });

  const html = renderToStaticMarkup(React.createElement(SettlementManagement));
  return { html, capturedTableProps, capturedSkeletonProps };
}

test('contracts table adds dedicated SĐT column and removes "Chờ cuối đợt:" label in cell', () => {
  const { html, capturedTableProps } = renderSettlement({ view: 'contracts' });

  assert.deepEqual(
    capturedTableProps.columns.map(col => col.header),
    ['Khách hàng', 'SĐT', 'Tình trạng tài khoản', 'Đã bán', 'Đang bán', 'Tiến độ', 'Khoản chờ tất toán', 'Trạng thái', 'Thao tác'],
  );

  assert.match(html, /0901234567/);
  assert.match(html, /450\.000/);
  assert.match(html, /Có thể chi: 620\.000/);
  assert.doesNotMatch(html, /Chờ cuối đợt:/);
});

test('payouts table adds dedicated SĐT column and renders account status badges', () => {
  const { html, capturedTableProps } = renderSettlement({ view: 'payouts' });

  assert.deepEqual(
    capturedTableProps.columns.map(col => col.header),
    ['Phân loại', 'Khách hàng', 'SĐT', 'Tài khoản nhận', 'Cấu phần bảng kê', 'Tổng thực chi', 'Trạng thái', 'Thao tác'],
  );
  assert.match(html, /0901234567/);
  assert.match(html, /Đã có/);
  assert.match(html, /Chưa có tài khoản/);
  assert.match(html, /<span data-badge="payment" class="whitespace-nowrap">Chờ xác nhận<\/span>/);
  assert.doesNotMatch(html, /Đã chuyển · chờ xác nhận/);
  assert.doesNotMatch(html, /VCB|0123456789|NGUYEN AI MY/);
});

test('payouts table widens Phân loại column without wrapping and uses distinct colors per scope', () => {
  const { html, capturedTableProps } = renderSettlement({ view: 'payouts' });
  const scopeColumn = capturedTableProps.columns.find(col => col.key === 'scope');

  assert.match(scopeColumn.headerClassName, /whitespace-nowrap/);
  assert.match(scopeColumn.headerClassName, /xl:w-\[20%\]/);
  assert.match(scopeColumn.cellClassName, /whitespace-nowrap/);

  assert.match(html, /<span data-badge="info" class="whitespace-nowrap">Quyết toán cuối đợt<\/span>/);
  assert.match(html, /<span data-badge="neutral" class="whitespace-nowrap">Khoản gộp chưa tách chi tiết<\/span>/);
  assert.match(html, /<span data-badge="warning" class="whitespace-nowrap">Bồi thường sự cố<\/span>/);
  assert.match(html, /<span data-badge="brand" class="whitespace-nowrap">Tổng hợp đợt &amp; sự cố<\/span>/);
});

test('skeleton column counts match contracts and payouts tables', () => {
  const contractsSkeleton = renderSettlement({ view: 'contracts', loading: true }).capturedSkeletonProps;
  const payoutsSkeleton = renderSettlement({ view: 'payouts', loading: true }).capturedSkeletonProps;
  assert.equal(contractsSkeleton.columns, 9);
  assert.equal(payoutsSkeleton.columns, 8);
});

const staff = ['settlements.read', 'settlements.create'];
const manager = [...staff, 'settlements.manage'];
const createButton = /<button>Lập lệnh chi<\/button>/;
const finishedPreview = {
  contractId: 'c-2', contractNumber: 'HD-20261202-002', customerName: 'Trần Văn Bình', totalAmount: 620000,
  blockReason: null, isMidTerm: false, isCompensationOnly: false, eligibilityKind: 'ReadyFinal', eligibilityFactors: [],
  lines: [{ type: 'SaleProceeds', description: 'Doanh thu bán', amount: 620000, productId: 'pr-1', incidentReportId: null }],
};
const midTermPreview = {
  ...finishedPreview, isMidTerm: true, isCompensationOnly: true, eligibilityKind: 'ReadyInterim',
  lines: [{ type: 'Compensation', description: 'Bồi thường', amount: 300000, productId: null, incidentReportId: 'inc-1' }],
};

test('staff creates payouts for finished contracts only and cannot enter a service fee', () => {
  const finished = renderSettlement({ preview: finishedPreview, permissions: staff }).html;
  assert.match(finished, createButton);
  assert.doesNotMatch(finished, /Phí dịch vụ do quản lý nhập/);

  const midTerm = renderSettlement({ preview: midTermPreview, permissions: staff }).html;
  assert.doesNotMatch(midTerm, createButton);
  assert.match(midTerm, /do quản lý lập lệnh chi/);

  assert.doesNotMatch(renderSettlement({ preview: finishedPreview, permissions: ['settlements.read'] }).html, createButton);

  for (const preview of [finishedPreview, midTermPreview]) {
    const html = renderSettlement({ preview, permissions: manager }).html;
    assert.match(html, createButton);
    assert.match(html, /Phí dịch vụ do quản lý nhập/);
  }
});

test('payout creation errors show once, between the total and the create button', () => {
  const html = renderSettlement({ preview: finishedPreview, permissions: staff, error: 'Bạn không có quyền thực hiện thao tác này.' }).html;
  assert.equal(html.split('Bạn không có quyền').length, 2);
  assert.match(html, /Thực trả dự kiến.*Bạn không có quyền.*Lập lệnh chi<\/button>/s);
});

test('only managers see approve, reject and disbursement actions', () => {
  const [pending, , , approved] = samplePayouts;
  const actions = /Duyệt lệnh chi|Từ chối<|Sửa phí dịch vụ|Sửa tài khoản nhận|Ghi nhận giải ngân/;
  for (const selected of [pending, approved]) {
    assert.doesNotMatch(renderSettlement({ view: 'payouts', selected, permissions: staff }).html, actions);
  }
  assert.match(renderSettlement({ view: 'payouts', selected: pending, permissions: manager }).html, /Duyệt lệnh chi/);
  assert.match(renderSettlement({ view: 'payouts', selected: approved, permissions: manager }).html, /Ghi nhận giải ngân/);
});
