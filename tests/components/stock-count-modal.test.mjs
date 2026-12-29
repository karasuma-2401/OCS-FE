import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const h = React.createElement;

function compile(path, mocks = {}) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(name => {
    if (Object.hasOwn(mocks, name)) return mocks[name];
    if (name === 'lucide-react') return new Proxy({}, { get: () => () => null });
    return require(name);
  }, module, module.exports);
  return module.exports;
}

/** Hook tối giản: giữ state giữa các lần gọi component và chạy effect một lần. */
function hooks() {
  const slots = [];
  let index = 0;
  const slot = init => { const at = index++; if (!(at in slots)) slots[at] = init(); return at; };
  const useState = initial => {
    const at = slot(() => typeof initial === 'function' ? initial() : initial);
    return [slots[at], next => { slots[at] = typeof next === 'function' ? next(slots[at]) : next; }];
  };
  const react = {
    ...React, useState,
    useRef: initial => slots[slot(() => ({ current: initial }))],
    useMemo: factory => factory(),
    useCallback: callback => callback,
    useEffect: effect => { const at = index++; if (!(at in slots)) { slots[at] = true; effect(); } },
  };
  return { react: { __esModule: true, default: react, ...react }, render: (component, props) => { index = 0; return component(props); } };
}
function find(node, match) {
  if (!node || typeof node !== 'object') return undefined;
  if (Array.isArray(node)) { for (const child of node) { const hit = find(child, match); if (hit) return hit; } return undefined; }
  return match(node) ? node : find(node.props?.children, match) ?? find(node.props?.footer, match);
}

const store = new Map();
globalThis.sessionStorage = {
  getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key),
};
const stockCount = compile('../../src/components/shop/inventory/stockCount.ts');
const items = [
  { id: 'p1', barcode: 'KG-001', name: 'Áo ký gửi', location: 'K-01', sourceType: 'Consignment', status: 'OnSale' },
  { id: 'p2', barcode: 'SO-001', name: 'Váy cửa hàng', location: 'K-02', sourceType: 'StoreOwned', status: 'OnSale' },
  { id: 'p3', barcode: 'KG-002', name: 'Đầm chờ xử lý', location: null, sourceType: 'Consignment', status: 'PendingProcessing' },
];

const Button = ({ children, disabled, onClick: _onClick, 'aria-label': label }) => h('button', { disabled, 'aria-label': label }, children);
const Scanner = () => null;
const Incident = () => null;
async function openModal(props = {}) {
  const harness = hooks();
  let onScan;
  const downloads = [];
  const { StockCountModal } = compile('../../src/components/shop/inventory/StockCountModal.tsx', {
    react: harness.react,
    '@/api/inventory': { inventoryApi: { stockCount: async () => items } },
    '@/components/shared': {
      Badge: ({ children }) => h('b', null, children), Button, EmptyState: ({ title }) => h('p', null, title), ErrorState: () => null,
      Input: () => null, SkeletonLoading: () => null, Modal: ({ children, footer }) => h('div', null, children, footer),
    },
    '@/components/shop/pos/PosBarcodeScannerModal': { PosBarcodeScannerModal: Scanner },
    '@/components/shop/pos/posAudio': { posAudio: { playScanBeep: () => {} } },
    '@/components/shop/ShopSummaryStrip': { ShopSummaryStrip: ({ cards }) => h('p', null, cards.map(card => `${card.label}=${card.value}`).join(';')) },
    '@/context/AuthContext': { useAuth: () => ({ user: { id: 'staff' } }) },
    '@/context/ToastContext': { useToast: () => ({ success: () => {} }) },
    '@/hooks/useRemoteScannerSession': { useRemoteScannerSession: options => { onScan = options.onScan; return { status: 'idle' }; } },
    '@/utils/lazyWithRetry': { lazyWithRetry: () => Incident },
    './incidentReport': compile('../../src/components/shop/inventory/incidentReport.ts', { '@/auth/permissions': { screenPaths: {} } }),
    './inventoryHelpers': compile('../../src/components/shop/inventory/inventoryHelpers.ts'),
    './stockCount': stockCount,
    './storeWorkbook': { downloadCount: rows => downloads.push(rows) },
  });
  const render = () => harness.render(StockCountModal, { canReportIncident: true, onClose: () => {}, onIncidentCreated: () => {}, onOpenProduct: () => {}, ...props });
  render();
  // Điện thoại gửi mã khi danh sách chưa tải xong thì mã vẫn được tính.
  if (props.early) onScan(props.early);
  await new Promise(resolve => setImmediate(resolve));
  return {
    tree: render, downloads, scan: (...codes) => codes.forEach(code => onScan(code)),
    html: () => renderToStaticMarkup(render()),
    show: view => find(render(), node => node.props?.onSelectQuickFilter).props.onSelectQuickFilter(view),
    button: text => find(render(), node => node.type === Button && node.props.children === text),
  };
}

test('stock count keeps scans in order, ignores repeats and drops items sold after they were counted', () => {
  let draft = stockCount.newStockCount();
  for (const code of [' kg-001 ', 'LA-9', 'SO-001']) draft = stockCount.recordStockScan(items, draft, code).draft;
  assert.equal(stockCount.recordStockScan(items, draft, 'KG-001').result.kind, 'repeated');
  assert.equal(stockCount.recordStockScan(items, draft, '  '), null);
  const summary = stockCount.summarizeStockCount(items, draft);
  assert.deepEqual([summary.matched.map(x => x.id), summary.missing.map(x => x.id), summary.extra], [['p2', 'p1'], ['p3'], ['LA-9']]);
  assert.deepEqual(stockCount.summarizeStockCount(items.slice(1), draft).extra, ['LA-9']);
});

test('stock count progress survives reopening for the same account and expires after 12 hours', () => {
  const draft = stockCount.recordStockScan(items, stockCount.newStockCount(), 'KG-001').draft;
  stockCount.saveStockCount('a', draft);
  assert.deepEqual(stockCount.loadStockCount('a'), draft);
  assert.equal(stockCount.loadStockCount('b').scans.length, 0);
  assert.equal(stockCount.loadStockCount('a', new Date(Date.now() + 13 * 3600_000)).scans.length, 0);
  store.set('ocs:stock-count:a', '{oops');
  assert.equal(stockCount.loadStockCount('a').scans.length, 0);
});

test('stock count offers an incident report only for consigned goods on sale and only with permission', async () => {
  store.clear();
  const modal = await openModal();
  assert.match(modal.html(), /Chưa quét=3;Đã khớp=0;Ngoài danh sách=0/);
  assert.match(modal.html(), /aria-label="Báo sự cố Áo ký gửi"/);
  assert.doesNotMatch(modal.html(), /Xem sản phẩm/);
  assert.equal(modal.html().match(/>Báo sự cố</g).length, 1);
  assert.doesNotMatch((await openModal({ canReportIncident: false })).html(), /Báo sự cố/);
});

test('one button scans by camera or records the typed code, and scanned items move up with a check', async () => {
  store.clear();
  const modal = await openModal();
  const input = () => find(modal.tree(), node => node.props?.label === 'Quét hoặc nhập barcode');
  assert.ok(modal.button('Quét mã'));
  assert.equal(modal.button('Ghi nhận'), undefined);
  modal.button('Quét mã').props.onClick();
  assert.equal(find(modal.tree(), node => node.type === Scanner).props.open, true);

  input().props.onChange({ target: { value: 'kg-002' } });
  assert.equal(modal.button('Ghi nhận').props.type, 'submit');
  assert.equal(modal.button('Quét mã'), undefined);
  find(modal.tree(), node => node.type === 'form').props.onSubmit({ preventDefault: () => {} });
  assert.equal(input().props.value, '');
  assert.ok(modal.button('Quét mã'));

  const rows = find(modal.tree(), node => node.type === 'ul').props.children;
  assert.deepEqual(rows.map(row => [row.props.title, row.props.scanned]), [['Đầm chờ xử lý', true], ['Áo ký gửi', false], ['Váy cửa hàng', false]]);
  assert.match(modal.html(), /Đã quét/);
});

test('phone scans are all counted, unknown codes can be looked up and the report marks the product', async () => {
  store.clear();
  let looked = '';
  let refreshed = 0;
  const modal = await openModal({ early: 'SO-001', onOpenProduct: code => { looked = code; }, onIncidentCreated: () => { refreshed++; } });
  modal.scan('LA-9', 'KG-002');
  assert.match(modal.html(), /Chưa quét=1;Đã khớp=2;Ngoài danh sách=1/);
  modal.show('extra');
  assert.match(modal.html(), /Tra cứu mã LA-9/);
  const unknown = find(modal.tree(), node => node.props?.detail?.startsWith?.("Có thể đã bán"));
  find(unknown.props.action, node => node.props?.children === "Tra cứu").props.onClick();
  assert.equal(looked, "LA-9");

  modal.show('missing');
  assert.equal(find(modal.tree(), node => node.type === Incident), undefined);
  const row = find(modal.tree(), node => node.props?.title === 'Áo ký gửi');
  row.props.action.props.onClick();
  const incident = find(modal.tree(), node => node.type === Incident);
  assert.equal(incident.props.initialBarcode, 'KG-001');
  incident.props.onCreated({ productId: 'p1' });
  assert.equal(refreshed, 1);
  assert.match(modal.html(), /Đang có biên bản sự cố/);
  assert.doesNotMatch(modal.html(), />Báo sự cố</);

  modal.button('Xuất kết quả Excel').props.onClick();
  assert.deepEqual(modal.downloads[0].map(cells => [cells[0], cells.at(-1)]), [
    ['KG-001', 'Chưa quét (đang có biên bản sự cố)'], ['KG-002', 'Đã khớp'], ['SO-001', 'Đã khớp'], ['LA-9', 'Ngoài danh sách'],
  ]);
  assert.match((await openModal()).html(), /Chưa quét=1;Đã khớp=2;Ngoài danh sách=1/);
});

test('scanner stays open only in continuous mode', () => {
  for (const continuous of [undefined, { doneLabel: 'Xong', hint: '' }]) {
    const harness = hooks();
    const scanned = [];
    let closed = 0;
    const { PosBarcodeScannerModal } = compile('../../src/components/shop/pos/PosBarcodeScannerModal.tsx', {
      react: harness.react,
      '@/components/shared': { Button, Modal: 'section' },
      '@/hooks/useRemoteScannerSession': { useRemoteScannerSession: () => ({ status: 'idle', startSession: () => {} }) },
      '@/utils/barcodeReader': { createScanLatch: () => ({}), renderQrCodeSvgMarkup: () => '' },
      '@/utils/liveBarcodeScanner': {},
      './posAudio': { posAudio: { playScanBeep: () => {} } },
    });
    const render = () => harness.render(PosBarcodeScannerModal, { open: true, onClose: () => { closed++; }, onScanSuccess: code => scanned.push(code), continuous });
    find(render(), node => node.type === 'input').props.onChange({ target: { value: 'KG-001' } });
    find(render(), node => node.type === 'form').props.onSubmit({ preventDefault: () => {} });
    assert.deepEqual(scanned, ['KG-001']);
    assert.equal(closed, continuous ? 0 : 1);
  }
});
