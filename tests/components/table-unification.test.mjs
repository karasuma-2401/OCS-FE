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

const interactiveTableFiles = [
  '../../src/components/shop/AppointmentManagement.tsx',
  '../../src/components/shop/CustomerManagement.tsx',
  '../../src/components/shop/customers/CustomerDetails.tsx',
  '../../src/components/shop/ReportsDashboard.tsx',
  '../../src/components/shop/audit-logs/AuditLogsPanel.tsx',
  '../../src/components/shop/AccountManagement.tsx',
  '../../src/components/shop/BuyoutManagement.tsx',
  '../../src/components/shop/IncidentManagement.tsx',
  '../../src/components/shop/SettlementManagement.tsx',
  '../../src/components/shop/ExpiryDetailsModal.tsx',
  '../../src/components/withdrawals/WithdrawalRequestsTable.tsx',
  '../../src/pages/ExpiryProcessingPage.tsx',
  '../../src/pages/ContractDocumentsPage.tsx',
  '../../src/pages/AppointmentSlotsPage.tsx',
  '../../src/pages/ConsignmentTrackingPage.tsx',
  '../../src/components/customer/ConsignmentDetailsModal.tsx',
];

test('all interactive Table usages include Thao tác header with TableDetailButton, accent selection, and onRowDoubleClick', () => {
  for (const file of interactiveTableFiles) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8');
    assert.match(source, /header:\s*['"]Thao tác['"]/, `${file} should have visible Thao tác column header`);
    assert.match(source, /<TableDetailButton\b/, `${file} should render TableDetailButton in Thao tác column`);
    assert.match(source, /selectionAppearance="accent"/, `${file} should use selectionAppearance="accent"`);
    assert.match(source, /onRowDoubleClick=/, `${file} should support double-click on rows to open detail`);
  }
});

test('AppointmentManagement renders Thao tác + Chi tiết button, accent selection, and opens details on button click and double-click', () => {
  const row = {
    id: 'appt-1',
    trackingNumber: 'LH-001',
    customerName: 'Nguyễn Thị B',
    customerPhone: '0901112233',
    appointmentDate: '2026-12-26',
    startTime: '09:00:00',
    endTime: '10:00:00',
    timeSlotDisplay: '09:00 - 10:00',
    estimatedItemCount: 3,
    status: 'Scheduled',
    note: null,
  };

  let cursor = 0;
  const slots = ['upcoming', '2026-12-26', '', '', '', [row], null, false, '', '', 0, null, '', false];
  let capturedTable = null;
  let capturedDetailButton = null;
  let capturedDetailPanel = null;
  const Wrap = ({ children }) => React.createElement('div', null, children);

  const { AppointmentManagement } = compile('../../src/components/shop/AppointmentManagement.tsx', {
    react: {
      ...React,
      useEffect() {},
      useMemo: fn => fn(),
      useRef: init => ({ current: init }),
      useState: () => {
        const idx = cursor++;
        return [
          slots[idx],
          value => {
            slots[idx] = typeof value === 'function' ? value(slots[idx]) : value;
          },
        ];
      },
    },
    'lucide-react': new Proxy({}, { get: () => () => null }),
    'react-router-dom': {
      useNavigate: () => () => {},
      useSearchParams: () => [new URLSearchParams(), () => {}],
    },
    './customers/useLinkedRecord': { useLinkedRecord: () => ({ record: null, error: '', retry() {} }) },
    './ListFilterChips': { ListFilterChips: () => null },
    '@/api/appointmentApi': { appointmentApi: {} },
    '@/context/AuthContext': { useAuth: () => ({ hasPermission: () => true, hasRole: () => true }) },
    '@/components/shared': {
      AlertBanner: () => null,
      Badge: Wrap,
      Button: ({ children }) => React.createElement('button', null, children),
      DataTableCard: Wrap,
      Combobox: () => null,
      DatePicker: () => null,
      ErrorState: () => null,
      DetailPanel: props => {
        capturedDetailPanel = props;
        return React.createElement('aside', null, props.title);
      },
      DetailSplitLayout: Wrap,
      Input: () => null,
      Modal: () => null,
      PageHeaderCard: () => null,
      Toast: () => null,
      TableDetailButton: props => {
        capturedDetailButton = props;
        return React.createElement('button', null, 'Chi tiết');
      },
      Table: props => {
        capturedTable = props;
        return React.createElement(
          'table',
          null,
          React.createElement('tbody', null, props.data.map(r => React.createElement('tr', { key: r.id }, props.columns.map(c => React.createElement('td', { key: c.key }, c.render ? c.render(r) : r[c.accessor]))))),
        );
      },
    },
  });

  const render = () => {
    cursor = 0;
    capturedDetailPanel = null;
    return renderToStaticMarkup(React.createElement(AppointmentManagement));
  };

  const originalWindow = globalThis.window;
  globalThis.window = { matchMedia: () => ({ matches: false }) };
  try {
    const html = render();
    assert.match(html, /Chi tiết/);
    assert.equal(capturedTable.selectionAppearance, 'accent');
    assert.equal(capturedTable.columns.at(-1).header, 'Thao tác');

    capturedTable.onRowDoubleClick(row);
    render();
    assert.ok(capturedDetailPanel);

    slots[6] = null;
    render();
    assert.equal(capturedDetailPanel, null);

    capturedDetailButton.onClick();
    render();
    assert.ok(capturedDetailPanel);
  } finally {
    globalThis.window = originalWindow;
  }
});

test('AppointmentSlotsPage uses TableDetailButton, accent selection, and opens editor on double-click', () => {
  const slot = { id: 'slot-1', startTime: '09:00:00', endTime: '10:00:00', maxCustomers: 5, isActive: true, hasAppointments: false, updatedAt: '2026-12-01T00:00:00Z' };
  let cursor = 0;
  const slots = [[slot], false, '', '', 0, false, null, null, { startTime: '', endTime: '', maxCustomers: '5', isActive: true }, false, ''];
  let capturedTable = null;
  let capturedDetailButton = null;
  let capturedModal = null;
  const Wrap = ({ children }) => React.createElement('div', null, children);

  const { AppointmentSlotsPage } = compile('../../src/pages/AppointmentSlotsPage.tsx', {
    react: {
      ...React,
      useEffect() {},
      useState: () => {
        const idx = cursor++;
        return [
          slots[idx],
          value => {
            slots[idx] = typeof value === 'function' ? value(slots[idx]) : value;
          },
        ];
      },
    },
    'lucide-react': new Proxy({}, { get: () => () => null }),
    '@/api/appointmentApi': { appointmentApi: {} },
    '@/api/auth': { parseProblemDetails: () => ({}) },
    '@/components/shop/ContractPageLayout': { ContractPageLayout: Wrap },
    '@/components/shared': {
      AlertBanner: () => null,
      Badge: Wrap,
      Button: ({ children }) => React.createElement('button', null, children),
      DataTableCard: Wrap,
      Combobox: () => null,
      ErrorState: () => null,
      Input: () => null,
      ListCountSkeleton: () => null,
      Modal: props => {
        capturedModal = props;
        return null;
      },
      SkeletonLoading: () => null,
      TableDetailButton: props => {
        capturedDetailButton = props;
        return React.createElement('button', null, 'Chi tiết');
      },
      Table: props => {
        capturedTable = props;
        return React.createElement(
          'table',
          null,
          React.createElement('tbody', null, props.data.map(r => React.createElement('tr', { key: r.id }, props.columns.map(c => React.createElement('td', { key: c.key }, c.render ? c.render(r) : r[c.accessor]))))),
        );
      },
    },
  });

  const render = () => {
    cursor = 0;
    return renderToStaticMarkup(React.createElement(AppointmentSlotsPage));
  };

  render();
  assert.equal(capturedTable.selectionAppearance, 'accent');
  assert.equal(capturedTable.columns.at(-1).header, 'Thao tác');
  assert.equal(capturedModal.open, false);

  capturedTable.onRowDoubleClick(slot);
  render();
  assert.equal(capturedModal.open, true);
  assert.equal(capturedTable.selectedRowKey, slot.id);

  slots[5] = false;
  slots[6] = null;
  render();
  assert.equal(capturedModal.open, false);

  capturedDetailButton.onClick();
  render();
  assert.equal(capturedModal.open, true);
});
