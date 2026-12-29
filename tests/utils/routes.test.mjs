import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);

function loadTypeScript(path, dependencies = {}) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(name => dependencies[name] ?? require(name), module, module.exports);
  return module.exports;
}

const permissions = loadTypeScript('../../src/auth/permissions.ts');

test('shop navigation resolves English paths to the right screens and keeps permission requirements', () => {
  for (const [screen, path] of Object.entries(permissions.screenPaths)) {
    assert.match(path, /^\/(shop|admin)\/[a-z-]+$/);
    assert.equal(permissions.screenByPath[path], screen);
  }
  // Vào khu vực cửa hàng theo quyền, không theo tên vai trò.
  assert.equal(permissions.getPostLoginPath(['screens.pos']), '/shop/dashboard');
  assert.equal(permissions.getPostLoginPath(['appointments.create', 'appointments.own.read', 'appointments.own.cancel']), '/');
  assert.equal(permissions.getPostLoginPath([]), '/');
  for (const code of ['permissions.manage', 'settings.read', 'audit_logs.read']) assert.equal(permissions.canAccessScreen(['screens.settings', code], 'settings'), true);
  assert.equal(permissions.canAccessScreen(['screens.settings'], 'settings'), false);
  assert.equal(permissions.contractsPath(['contracts.read', 'contracts.template.manage']), '/shop/contracts');
  assert.equal(permissions.contractsPath(['contracts.template.manage']), '/shop/contracts/template');
  assert.equal(permissions.contractsPath(['products.read']), null);
  assert.equal(permissions.screenByPath['/admin/products'], 'inventory');
  assert.equal(permissions.screenByPath['/shop/buyouts'], 'buyout');
  assert.equal(permissions.screenByPath['/shop/inventory/expiry'], 'expiry');
  assert.equal(permissions.screenPaths.expiry, '/shop/expiry');
  assert.equal(permissions.canAccessScreen(['expiry.read'], 'expiry'), true);
  assert.equal(permissions.canAccessScreen(['screens.inventory'], 'expiry'), false);
  assert.equal(permissions.canAccessScreen(['screens.inventory'], 'buyout'), false);
  assert.equal(permissions.canAccessScreen(['products.read'], 'buyout'), true);
  assert.equal(permissions.canAccessScreen(['screens.inventory', 'products.read'], 'buyout'), true);
});

test('post-login destination falls back when the previous route belongs to another role', () => {
  // Admin logging in after customer logged out on /appointments -> goes to /shop/dashboard, not 403
  assert.equal(
    permissions.resolvePostLoginDestination('/appointments', ['Admin'], ['screens.reports', 'reports.read']),
    '/shop/dashboard',
  );
  assert.equal(
    permissions.resolvePostLoginDestination('/my-consignments?tab=active', ['Manager'], ['screens.inventory']),
    '/shop/dashboard',
  );
  assert.equal(
    permissions.resolvePostLoginDestination('/my-withdrawals', ['Staff'], ['screens.pos']),
    '/shop/dashboard',
  );

  // Customer logging in with /appointments returns there if permitted
  assert.equal(
    permissions.resolvePostLoginDestination('/appointments', ['Customer'], ['appointments.create']),
    '/appointments',
  );
  assert.equal(
    permissions.resolvePostLoginDestination('/appointments', ['Customer'], []),
    '/',
  );

  // Customer logging in after internal route falls back to /
  assert.equal(
    permissions.resolvePostLoginDestination('/shop/inventory', ['Customer'], ['appointments.create']),
    '/',
  );

  // Staff cannot be sent to manager-only or unpermitted screens
  assert.equal(
    permissions.resolvePostLoginDestination('/shop/accounts', ['Staff'], ['screens.pos']),
    '/shop/dashboard',
  );
  assert.equal(
    permissions.resolvePostLoginDestination('/shop/pos', ['Staff'], ['screens.pos']),
    '/shop/pos',
  );

  // Vai trò tự tạo mở được đúng trang có quyền
  assert.equal(permissions.resolvePostLoginDestination('/shop/appointment-slots', ['KeToan'], ['appointments.slots.manage']), '/shop/appointment-slots');
  assert.equal(permissions.resolvePostLoginDestination('/shop/contracts', ['KeToan'], ['appointments.slots.manage']), '/shop/dashboard');

  // Auth, error, and unsafe external targets always fall back
  assert.equal(
    permissions.resolvePostLoginDestination('/unauthorized', ['Admin'], ['permissions.manage']),
    '/shop/dashboard',
  );
  assert.equal(
    permissions.resolvePostLoginDestination('//evil.example/steal', ['Customer'], []),
    '/',
  );
});

