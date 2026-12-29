import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const require = createRequire(import.meta.url);
const autoSearch = { useAutoSearch: () => {}, useSearchQuery: text => text.trim() };
function compile(path, mocks = {}) {
  const code = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => mocks[name] ?? (name === '@/hooks/useAutoSearch' ? autoSearch : require(name)), module, module.exports);
  return module.exports;
}

test('customer transport forwards filters, pagination and cancellation to store endpoints', async () => {
  const calls = [];
  const { customerWorkspaceApi } = compile('../../src/api/customerWorkspace.ts', { './client': { apiClient: { get: async (...args) => { calls.push(args); return { data: {} }; } } } });
  const signal = new AbortController().signal;
  await customerWorkspaceApi.list({ query: 'Nguyen', status: 'Active', page: 2 }, signal);
  await customerWorkspaceApi.overview('customer/id', signal);
  await customerWorkspaceApi.history('customer/id', 'payouts', 3, signal);
  assert.equal(calls[0][0], '/shop/customers');
  assert.deepEqual(calls[0][1], { params: { query: 'Nguyen', status: 'Active', page: 2, pageSize: 10 }, signal });
  assert.equal(calls[1][0], '/shop/customers/customer%2Fid');
  assert.deepEqual(calls[2], ['/shop/customers/customer%2Fid/history', { params: { kind: 'payouts', page: 3, pageSize: 10 }, signal }]);
});

test('customer screen needs both navigation and customer read permission', () => {
  const { canAccessScreen } = compile('../../src/auth/permissions.ts');
  assert.equal(canAccessScreen(['screens.customers'], 'customers'), false);
  assert.equal(canAccessScreen(['customers.read'], 'customers'), false);
  assert.equal(canAccessScreen(['screens.customers', 'customers.read'], 'customers'), true);
});

test('customer directory selects rows without opening details and only opens from the detail button', () => {
  const updates = [];
  let openDetails;
  let selectQuickFilter;
  let detailProps;
  const navigations = [];
  const data = { totalCustomers: 20, activeCustomers: 18, consigningCustomers: 4, customers: { totalCount: 1, pageSize: 10, items: [{ id: 'customer-1', fullName: 'Nguyen Test', phoneNumber: '0912345678', email: 'test@example.com', status: 'Active', createdAt: '2026-12-02T00:00:00Z', contractCount: 2, productCount: 5, onSaleCount: 3, paidOut: 100000 }] } };
  let cursor = 0;
  const slots = ['', { query: '', status: '', page: 1 }, 0, data, false, '', null, null];
  const { CustomerManagement } = compile('../../src/components/shop/CustomerManagement.tsx', {
    react: { ...React, useEffect() {}, useState: () => { const i = cursor++; return [slots[i], value => updates.push([i, value])]; } },
    'lucide-react': new Proxy({}, { get: () => () => null }),
    'react-router-dom': { useSearchParams: () => [new URLSearchParams()], useLocation: () => ({ pathname: '/shop/customers' }), useNavigate: () => (...args) => navigations.push(args) },
    '@/context/AuthContext': { useAuth: () => ({ hasPermission: () => true }) },
    '@/api/customerWorkspace': { customerWorkspaceApi: {} },
    './customers/CustomerDetails': { CustomerDetails: props => { detailProps = props; return null; } },
    './customers/customerNavigation': { positivePage: () => 1 },
    './customers/CustomerSkeletons': { CustomerPageSkeleton: () => null },
    './ListFilterChips': { ListFilterChips: () => null },
    './ShopSummaryStrip': { ShopSummaryStrip: ({ cards, loading, onSelectQuickFilter }) => { if (!loading) assert.deepEqual(cards.map(card => card.value), [20, 18, 4]); selectQuickFilter = onSelectQuickFilter; return null; } },
    './customers/customerPresentation': compile('../../src/components/shop/customers/customerPresentation.ts'),
    '@/components/shared': {
      Card: ({ children }) => React.createElement('section', null, children),
      DataTableCard: ({ children }) => React.createElement('section', null, children),
      PageHeaderCard: ({ title }) => React.createElement('h1', null, title),
      Button: ({ children }) => React.createElement('button', null, children),
      Input: () => null, Combobox: () => null, ListCountSkeleton: () => React.createElement('div', { role: 'status' }, 'Loading result count'), SkeletonLoading: () => React.createElement('div', { role: 'status' }, 'Loading table rows'), ErrorState: () => null, Pagination: () => null,
      Badge: ({ children }) => React.createElement('span', null, children),
      TableDetailButton: ({ onClick }) => { openDetails = onClick; return null; },
      Table: ({ data, columns, onRowClick, selectionAppearance, className }) => { assert.equal(selectionAppearance, 'accent'); assert.match(className, /!bg-white/); onRowClick(data[0]); return React.createElement('div', null, columns.flatMap(col => data.map(row => React.createElement('div', { key: `${col.key}-${row.id}` }, col.render?.(row))))); },
    },
  });
  const html = renderToStaticMarkup(React.createElement(CustomerManagement));
  assert.match(html, /Nguyen Test/); assert.match(html, /0912345678/); assert.match(html, /2 hợp đồng/); assert.match(html, />5</); assert.match(html, /100.000/);
  assert.doesNotMatch(html, /test@example\.com|hàng ký gửi đang bán|sản phẩm tiếp nhận/);
  assert.deepEqual(updates, [[6, 'customer-1']]);
  openDetails();
  assert.deepEqual(updates, [[6, 'customer-1'], [6, 'customer-1'], [7, 'customer-1']]);
  selectQuickFilter('consigning');
  assert.deepEqual(updates.at(-1), [1, { query: '', status: '', page: 1, activeContract: true }]);
  selectQuickFilter('active');
  assert.deepEqual(updates.at(-1), [1, { query: '', status: 'Active', page: 1, activeContract: false }]);
  selectQuickFilter('all');
  assert.deepEqual(updates.at(-1), [1, { query: '', status: '', page: 1, activeContract: false }]);
  slots[4] = true;
  cursor = 0;
  const loadingHtml = renderToStaticMarkup(React.createElement(CustomerManagement));
  // Khi tìm lại, danh sách cũ được giữ nguyên thay vì nháy sang khung chờ.
  assert.doesNotMatch(loadingHtml, /Loading table rows/);
  assert.match(loadingHtml, /Danh sách khách hàng/);
  assert.match(loadingHtml, /Nguyen Test/);
  slots[3] = null; cursor = 0;
  const initialLoadingHtml = renderToStaticMarkup(React.createElement(CustomerManagement));
  assert.match(initialLoadingHtml, /<h1>Khách hàng<\/h1>/);
  assert.match(initialLoadingHtml, /Loading result count/);
  assert.match(initialLoadingHtml, /Loading table rows/);
  slots[3] = data;
  slots[4] = false; slots[7] = 'customer-1'; cursor = 0;
  renderToStaticMarkup(React.createElement(CustomerManagement));
  const before = globalThis.window;
  globalThis.window = { location: { origin: 'https://ocs.example' } };
  try { detailProps.onOpenRecord('/shop/settlement?payout=payout-1', 'payouts', 3); }
  finally { globalThis.window = before; }
  const source = new URL(navigations[0][0], 'https://ocs.example');
  assert.equal(source.searchParams.get('customerId'), 'customer-1');
  assert.equal(source.searchParams.get('tab'), 'payouts'); assert.equal(source.searchParams.get('historyPage'), '3');
  assert.deepEqual(navigations[0][1], { replace: true });
  const destination = new URL(navigations[1][0], 'https://ocs.example');
  assert.equal(destination.searchParams.get('payout'), 'payout-1');
  assert.equal(destination.searchParams.get('customerReturn'), source.pathname + source.search);
});

test('record destinations enforce permissions and use the exact identifier for every history kind', () => {
  const permissions = compile('../../src/auth/permissions.ts');
  const { customerRecordTarget, customerReturnUrl, positivePage } = compile('../../src/components/shop/customers/customerNavigation.ts', { '@/auth/permissions': permissions });
  const available = ['appointments.staff.reception', 'appointments.staff.read', 'screens.consignment', 'screens.inventory', 'products.read', 'settlements.read', 'withdrawals.read', 'expiry.read', 'incidents.read'];
  const expected = { contracts: 'contractId', products: 'productId', payouts: 'payout', buyouts: 'buyoutId', appointments: 'appointmentId', withdrawals: 'requestId', expiry: 'expiryId', incidents: 'report' };
  for (const [kind, key] of Object.entries(expected)) {
    const row = { id: 'record-1', reference: 'BAR-123' };
    const url = new URL(customerRecordTarget(kind, row, available, ['Manager']), 'https://ocs.example');
    assert.equal(url.searchParams.get(key), row.id);
    assert.equal(customerRecordTarget(kind, row, [], ['Staff']), null);
  }
  assert.equal(customerReturnUrl('?customerReturn=https://evil.example'), null);
  assert.equal(customerReturnUrl('?customerReturn=//evil.example'), null);
  assert.equal(customerReturnUrl('?customerReturn=%2Fshop%2Fcustomers%3FcustomerId%3D1'), '/shop/customers?customerId=1');
  assert.equal(positivePage('-1'), 1); assert.equal(positivePage('3'), 3);
});

// Renders the shared customer form with stored hook state, so a test can type, save and look again.
function customerForm(props) {
  const slots = [false, '', ''];
  const guard = { current: false };
  let cursor = 0;
  const Input = () => null, Button = () => null, AlertBanner = () => null, InlineError = () => null;
  const { CustomerFields, customerChanged } = compile('../../src/components/shop/customers/CustomerFields.tsx', {
    react: { ...React, useRef: () => guard, useState: () => { const i = cursor++; return [slots[i], value => { slots[i] = value; }]; } },
    'lucide-react': { LockKeyhole: () => null },
    '@/api/auth': { parseProblemDetails: error => ({ title: error.message }) },
    '@/utils/validation': compile('../../src/utils/validation.ts'),
    './customerPresentation': { date: value => value },
    '@/components/shared': { AlertBanner, Button, InlineError, Input },
  });
  const collect = (node, type) => [node].flat(Infinity).flatMap(item => item?.props ? [...(item.type === type ? [item.props] : []), ...collect(item.props.children, type)] : []);
  return () => {
    cursor = 0;
    const tree = CustomerFields(props);
    const inputs = Object.fromEntries(collect(tree, Input).map(input => [input.label, input]));
    const buttons = collect(tree, Button);
    return {
      inputs, buttons: buttons.map(button => button.children), changed: customerChanged(props.value, props.saved),
      locked: Object.keys(inputs).filter(label => inputs[label].disabled),
      click: async label => { buttons.find(button => button.children === label).onClick(); await new Promise(setImmediate); },
      error: collect(tree, InlineError)[0]?.children, success: collect(tree, AlertBanner)[0]?.message,
    };
  };
}
const customer = { fullName: 'Ngoc', phoneNumber: '0901234567', email: 'ngoc@example.com', identityNumber: null, address: 'Quận 3', bankCode: 'VCB', bankAccountNumber: '123456', bankAccountHolderName: 'NGOC' };

test('an existing customer keeps phone and email locked and offers saving only after a change', async () => {
  let failure = null, saves = 0;
  const props = { value: { ...customer }, saved: customer, canEdit: true, createdAt: '2026-09-21T03:00:00Z', onChange: (field, value) => { props.value = { ...props.value, [field]: value }; }, onCancel: () => { props.value = customer; }, onSave: async () => { saves++; if (failure) throw failure; props.saved = props.value; } };
  const view = customerForm(props);
  const type = (label, value) => view().inputs[label].onChange({ target: { value } });

  assert.deepEqual(view().locked, ['Họ và tên', 'Số điện thoại', 'Email', 'Ngày tạo hồ sơ']);
  assert.deepEqual(view().buttons, []);
  type('Địa chỉ', 'Quận 1');
  assert.deepEqual(view().buttons, ['Hủy', 'Cập nhật hồ sơ']);
  type('Địa chỉ', ' Quận 3 ');
  assert.equal(view().changed, false);
  assert.deepEqual(view().buttons, []);

  type('Số tài khoản', '');
  await view().click('Cập nhật hồ sơ');
  assert.equal(saves, 0);
  assert.match(view().error, /đầy đủ ngân hàng/);
  await view().click('Hủy');
  assert.equal(view().inputs['Số tài khoản'].value, '123456');
  assert.equal(view().error, undefined);

  type('Giấy tờ định danh', '079000000001');
  failure = new Error('Email hoặc giấy tờ đã được sử dụng.');
  await view().click('Cập nhật hồ sơ');
  assert.equal(view().error, failure.message);
  assert.equal(view().inputs['Giấy tờ định danh'].value, '079000000001');
  failure = null;
  const current = view();
  await Promise.all([current.click('Cập nhật hồ sơ'), current.click('Cập nhật hồ sơ')]);
  assert.equal(saves, 2);
  assert.deepEqual(view().buttons, []);
  assert.match(view().success, /Đã cập nhật/);

  props.canEdit = false;
  assert.equal(view().locked.length, 9);
});

test('a missing email can be added once and a new customer starts with every field open', async () => {
  const saved = { ...customer, email: null };
  const existing = { value: { ...saved, email: 'sai-email' }, saved, canEdit: true, onChange() {}, onSave: async () => assert.fail('invalid email must not be saved') };
  const existingView = customerForm(existing);
  assert.deepEqual(existingView().locked, ['Họ và tên', 'Số điện thoại']);
  assert.match(existingView().inputs.Email.helperText, /không đổi được/);
  await existingView().click('Cập nhật hồ sơ');
  assert.match(existingView().error, /email/);

  let created = 0;
  const added = { value: { fullName: 'Lan', phoneNumber: '123' }, saved: null, canEdit: false, onChange() {}, onSave: async () => { created++; } };
  const newView = customerForm(added);
  assert.deepEqual(newView().locked, []);
  assert.deepEqual(newView().buttons, ['Thêm khách hàng']);
  await newView().click('Thêm khách hàng');
  assert.equal(created, 0);
  assert.match(newView().error, /số điện thoại hợp lệ/);
  added.value = { fullName: 'Lan', phoneNumber: '0987654321' };
  await newView().click('Thêm khách hàng');
  assert.equal(created, 1);
  assert.match(newView().success, /Đã thêm/);
});

test('every screen that looks a customer up uses the shared customer form', () => {
  for (const file of ['shop/customers/CustomerProfileCard', 'shop/reception/ConsignmentReceptionModal', 'shop/buyout/BuyoutCreateForm']) {
    assert.match(readFileSync(new URL(`../../src/components/${file}.tsx`, import.meta.url), 'utf8'), /<CustomerFields\b/, file);
  }
  const intake = readFileSync(new URL('../../src/pages/ContractIntakePage.tsx', import.meta.url), 'utf8');
  assert.match(intake, /<CustomerFields\b/);
  assert.match(intake, /<ReceptionCustomerLookup\b/);
});
