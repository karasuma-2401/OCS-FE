import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);

function compile(path, mocks = {}) {
  const code = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(request => mocks[request] ?? require(request), module, module.exports);
  return module.exports;
}

const Wrap = ({ children }) => React.createElement('div', null, children);

function render(permissions, role, { draft = [], confirmSave = false, isBuiltIn = true } = {}) {
  const roles = [{ id: role, code: role, name: role, isProtected: role === 'Admin', isBuiltIn, accountCount: 0, permissionCodes: [] }];
  const slots = [permissions, roles, role, draft, '', false, false, null, confirmSave];
  let cursor = 0;
  const { FunctionPermissions } = compile('../../src/components/shop/FunctionPermissions.tsx', {
    react: { ...React, useEffect: () => {}, useState: initial => [cursor < slots.length ? slots[cursor++] : initial, () => {}] },
    'lucide-react': new Proxy({}, { get: () => () => null }),
    '@/api/auth': {}, '@/api/rolePermissions': {},
    '@/auth/permissions': compile('../../src/auth/permissions.ts'),
    '@/context/AuthContext': { useAuth: () => ({ user: null }) },
    '@/context/ToastContext': { useToast: () => ({ success: () => {} }) },
    '@/components/shared': new Proxy({}, { get: (_, key) => key === 'Modal' ? ({ open, children }) => open ? React.createElement('div', null, children) : null : Wrap }),
  });
  return renderToStaticMarkup(React.createElement(FunctionPermissions));
}

const permission = (code, isRequiredForAdmin = false) => ({ code, name: code, description: '', isRequiredForAdmin });

test('every role lists every permission, including a role added by the shop', () => {
  const permissions = [permission('permissions.manage', true), permission('appointments.create'), permission('settings.update'), permission('products.read')];
  for (const role of ['Admin', 'Manager', 'Staff', 'Customer', 'KeToan']) {
    const html = render(permissions, role);
    assert.equal(html.match(/type="checkbox"/g).length, permissions.length, role);
    // Chỉ quyền cốt lõi của Admin bị khóa.
    assert.equal((html.match(/disabled=""/g) ?? []).length, role === 'Admin' ? 1 : 0, role);
  }
});

test('granting shop permissions to customers warns before saving', () => {
  const permissions = [permission('appointments.create'), permission('products.read')];
  const warning = /Mọi khách hàng, kể cả người tự đăng ký/;
  assert.match(render(permissions, 'Customer', { draft: ['products.read'], confirmSave: true }), warning);
  assert.doesNotMatch(render(permissions, 'Customer', { draft: ['appointments.create'], confirmSave: true }), warning);
  assert.doesNotMatch(render(permissions, 'Staff', { draft: ['products.read'], confirmSave: true }), warning);
});

test('the save bar shows only with unsaved changes and only custom roles can be deleted', () => {
  const permissions = [permission('products.read')];
  const bar = /Có thay đổi chưa lưu/;
  assert.doesNotMatch(render(permissions, 'Staff'), bar);
  assert.match(render(permissions, 'Staff', { draft: ['products.read'] }), bar);
  assert.doesNotMatch(render(permissions, 'Staff'), /Xóa vai trò/);
  const custom = render(permissions, 'KeToan', { isBuiltIn: false });
  assert.match(custom, /Xóa vai trò/);
  assert.match(custom, /Sửa mô tả vai trò KeToan/);
});

test('permission groups never show the raw English prefix', () => {
  const groups = {
    accounts: 'Tài khoản', appointments: 'Lịch hẹn', audit_logs: 'Nhật ký quản trị', catalogs: 'Danh mục', contracts: 'Hợp đồng',
    customers: 'Khách hàng', expiry: 'Hàng hết hạn', incidents: 'Sự cố', permissions: 'Phân quyền', products: 'Kho hàng', reports: 'Báo cáo',
    screens: 'Màn hình được hiển thị', settings: 'Cấu hình tham số', settlements: 'Quyết toán', withdrawals: 'Rút hàng sớm', brand_new: 'Khác',
  };
  const html = render(Object.keys(groups).map(prefix => permission(`${prefix}.read`)), 'Admin');
  const headings = [...html.matchAll(/<h3[^>]*>([^<]*)<\/h3>/g)].map(match => match[1]);
  assert.deepEqual(headings.sort(), Object.values(groups).sort());
});
