import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const permissions = { screenPaths: {
  dashboard: '/shop/dashboard',
  pos: '/shop/pos', inventory: '/shop/inventory', expiry: '/shop/expiry', consignment: '/shop/consignment',
  customers: '/shop/customers', settlement: '/shop/settlement', reports: '/shop/reports',
  settings: '/shop/settings', accounts: '/admin/accounts',
} };
const source = readFileSync(new URL('../../src/components/layout/shop/ShopNavBar.tsx', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
const module = { exports: {} };
const localRequire = name => {
  if (name === '@/assets/images/mascot-logo.png') return '/logo.png';
  if (name === '@/auth/permissions') return permissions;
  if (name === 'lucide-react') return new Proxy({}, { get: () => () => null });
  if (name.endsWith('.css')) return {};
  return require(name);
};
new Function('require', 'module', 'exports', compiled)(localRequire, module, module.exports);
const ShopNavBar = module.exports.default;

test('overview is a separate selected sidebar destination without exposing other screens', () => {
  const html = renderToStaticMarkup(React.createElement(ShopNavBar, {
    activeItem: 'dashboard', allowedItems: ['dashboard'],
  }));
  assert.match(html, /href="\/shop\/dashboard"[^>]*aria-current="page"/);
  assert.match(html, /Tổng Quan/);
  assert.doesNotMatch(html, /href="\/shop\/reports"|href="\/shop\/inventory"|href="\/shop\/pos"/);
});

test('shop navigation shows only allowed screens and marks the current page', () => {
  const html = renderToStaticMarkup(React.createElement(ShopNavBar, {
    activeItem: 'inventory', showAccounts: true, allowedItems: ['inventory', 'accounts'], profileName: 'Manager',
  }));
  assert.match(html, /href="\/shop\/inventory"[^>]*aria-current="page"/);
  assert.match(html, /href="\/admin\/accounts"/);
  assert.doesNotMatch(html, /href="\/shop\/pos"|Tiếp Nhận Ký Gửi/);
  assert.doesNotMatch(html, /OCS Vintage|mascot-logo/);
});

test('disabled shop navigation is not an actionable link', () => {
  const html = renderToStaticMarkup(React.createElement(ShopNavBar, { allowedItems: ['inventory'], disabledItems: ['inventory'] }));
  assert.match(html, /aria-disabled="true"/);
  assert.doesNotMatch(html, /href="\/shop\/inventory"/);
});

test('expiry has its own sidebar link and selected state', () => {
  const html = renderToStaticMarkup(React.createElement(ShopNavBar, {
    activeItem: 'expiry', allowedItems: ['inventory', 'expiry'],
  }));
  assert.match(html, /href="\/shop\/expiry"[^>]*aria-current="page"/);
  assert.match(html, /Xử Lý Hàng Hết Hạn/);
  assert.match(html, /href="\/shop\/inventory"/);
});

test('collapsed navigation persists when switching between staff pages', () => {
  const originalWindow = globalThis.window;
  globalThis.window = { sessionStorage: { getItem: key => key === 'ocs:shop-nav-collapsed' ? 'true' : null } };
  try {
    const html = renderToStaticMarkup(React.createElement(ShopNavBar, { allowedItems: ['inventory'] }));
    assert.match(html, /aria-label="Mở rộng thanh điều hướng"/);
    assert.match(html, /lg:w-16/);
    assert.match(html, /<nav aria-label="Điều hướng cửa hàng" class="w-full/);
  } finally { globalThis.window = originalWindow; }
});

test('collapsed rail CSS removes label flex growth and gaps so icons stay centered in the active pill', () => {
  const css = readFileSync(new URL('../../src/components/layout/shop/ShopNavBar.css', import.meta.url), 'utf8');
  assert.match(css, /\.u417\.is-rail\s+\.u417-hd\s*\{[^}]*padding-left:\s*0;[^}]*gap:\s*0;/);
  assert.match(css, /\.u417\.is-rail\s+\.u417-lb\s*\{[^}]*flex:\s*0 0 0px;/);
  assert.match(css, /\.u417\.is-rail\s+\.u417-it\s*\{[^}]*justify-content:\s*center;[^}]*gap:\s*0;/);
});

test('sidebar groups screens by work area and keeps contracts next to consignment intake', () => {
  const html = renderToStaticMarkup(React.createElement(ShopNavBar, { showAccounts: true, showContractManagement: true, contractsActive: true, activeItem: 'consignment' }));
  const headings = [...html.matchAll(/class="u417-gh"><span>([^<]+)</g)].map(match => match[1]);
  assert.deepEqual(headings, ['Bán hàng', 'Ký gửi', 'Kho hàng', 'Tài chính', 'Hệ thống']);
  const labels = [...html.matchAll(/class="u417-lb">([^<]+)<\/span>/g)].map(match => match[1]);
  assert.deepEqual(labels, [
    'Tổng Quan', 'POS Bán Hàng', 'Khách Hàng',
    'Tiếp Nhận Ký Gửi', 'Hợp Đồng', 'Rút Hàng Sớm', 'Xử Lý Hàng Hết Hạn', 'Sự Cố Và Bồi Thường',
    'Quản Lý Kho', 'Quản Lý Danh Mục', 'Thu Mua Đứt',
    'Quyết Toán', 'Báo Cáo', 'Tài Khoản', 'Cấu Hình',
  ]);
  assert.equal(html.match(/aria-current="page"/g).length, 1);
  assert.match(html, /href="\/shop\/contracts"[^>]*aria-current="page"/);
});

test('sidebar hides a group heading when none of its screens are allowed', () => {
  const html = renderToStaticMarkup(React.createElement(ShopNavBar, { allowedItems: ['inventory'] }));
  assert.match(html, /Kho hàng/);
  assert.doesNotMatch(html, /Bán hàng<|Ký gửi<|Tài chính<|Hệ thống<|Hợp Đồng/);
});
