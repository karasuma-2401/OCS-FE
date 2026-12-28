import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const CODE = 'contracts.default-duration.update';

function render(path, name, slots, mocks) {
  const code = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const module = { exports: {} };
  let cursor = 0;
  const all = {
    react: { ...React, useEffect: () => {}, useState: initial => [cursor < slots.length ? slots[cursor++] : initial, () => {}] },
    'lucide-react': new Proxy({}, { get: () => () => null }),
    '@/api/auth': {}, '@/api/contracts': {}, '@/api/rolePermissions': {},
    '@/context/ToastContext': { useToast: () => ({}) },
    ...mocks,
  };
  new Function('require', 'module', 'exports', code)(request => all[request] ?? require(request), module, module.exports);
  return renderToStaticMarkup(React.createElement(module.exports[name]));
}

const Wrap = ({ children }) => React.createElement('div', null, children);

test('default consignment duration is editable only with its own permission', () => {
  const durationField = permissions => {
    let field;
    render('../../src/components/shop/ContractDefaultsPanel.tsx', 'ContractDefaultsPanel',
      [{ consignmentDurationDays: 30, expiryHandling: 'Return', version: 'v1' }, '30', 'Return', 0, '', '', false], {
        '@/context/AuthContext': { useAuth: () => ({ hasPermission: code => permissions.includes(code) }) },
        '@/components/shared': new Proxy({}, { get: (_, key) => key === 'Input' ? props => { field = props; return null; } : Wrap }),
      });
    return field;
  };

  assert.equal(durationField([CODE]).disabled, false);
  assert.equal(durationField([CODE]).helperText, undefined);
  assert.equal(durationField(['settings.update']).disabled, true);
  assert.match(durationField([]).helperText, /Sửa thời hạn ký gửi mặc định/);
});

test('permission table lists the duration permission for managers under contracts, not for staff', () => {
  const permissions = [{ code: CODE, name: 'Sửa thời hạn ký gửi mặc định', description: '', allowedRoleCodes: ['Admin', 'Manager'], isRequiredForAdmin: true }];
  const roles = ['Manager', 'Staff'].map(code => ({ id: code, code, name: code, isProtected: false, permissionCodes: [] }));
  const table = role => render('../../src/components/shop/FunctionPermissions.tsx', 'FunctionPermissions', [permissions, roles, role, [], '', false], {
    '@/context/AuthContext': { useAuth: () => ({ user: null }) },
    '@/components/shared': new Proxy({}, { get: () => Wrap }),
  });

  assert.match(table('Manager'), /Hợp đồng/);
  assert.match(table('Manager'), /Sửa thời hạn ký gửi mặc định/);
  assert.doesNotMatch(table('Staff'), /Sửa thời hạn ký gửi mặc định/);
});

test('permission groups never show the raw English prefix', () => {
  const groups = {
    accounts: 'Tài khoản', appointments: 'Lịch hẹn', audit_logs: 'Nhật ký quản trị', catalogs: 'Danh mục', contracts: 'Hợp đồng',
    customers: 'Khách hàng', expiry: 'Hàng hết hạn', incidents: 'Sự cố', permissions: 'Phân quyền', products: 'Kho hàng', reports: 'Báo cáo',
    screens: 'Màn hình được hiển thị', settings: 'Cấu hình', settlements: 'Quyết toán', withdrawals: 'Rút hàng sớm', brand_new: 'Khác',
  };
  const permissions = Object.keys(groups).map(prefix => ({ code: `${prefix}.read`, name: 'Xem', description: '', allowedRoleCodes: ['Admin'] }));
  const html = render('../../src/components/shop/FunctionPermissions.tsx', 'FunctionPermissions',
    [permissions, [{ id: 'Admin', code: 'Admin', name: 'Admin', isProtected: false, permissionCodes: [] }], 'Admin', [], '', false], {
      '@/context/AuthContext': { useAuth: () => ({ user: null }) },
      '@/components/shared': new Proxy({}, { get: () => Wrap }),
    });
  const headings = [...html.matchAll(/<h3[^>]*>([^<]*)<\/h3>/g)].map(match => match[1]);
  assert.deepEqual(headings.sort(), Object.values(groups).sort());
});
