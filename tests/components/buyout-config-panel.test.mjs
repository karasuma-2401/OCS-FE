import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../../src/components/shop/SystemSettingsWorkspace.tsx', import.meta.url), 'utf8');
const code = ts.transpileModule(source + '\nexport { SystemParametersPanel };', { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
const config = { consignmentDurationDays: 90, consignmentExpiryHandling: 'Return', appointmentSlotMaxCustomers: 5, earlyWithdrawalFeeRate: 15, payoutAutoConfirmHours: 24, commissionTierRates: { noBrand: 10, localBrand: 15, commercial: 20, luxury: 25 }, version: 'system-v1' };
const draft = { ...config, consignmentDurationDays: '90', appointmentSlotMaxCustomers: '5', earlyWithdrawalFeeRate: '15', payoutAutoConfirmHours: '24', commissionTierRates: { noBrand: '10', localBrand: '15', commercial: '20', luxury: '25' } };
const approval = { enabled: false, threshold: 1000000, version: 'approval-v1' };

function setup({ systemChanged = true, approvalChanged = true, canUpdate = true, slotCustomers = '5', threshold = '2000000', approvalFailure = false } = {}) {
  const slots = [config, { ...draft, consignmentDurationDays: systemChanged ? '120' : '90', appointmentSlotMaxCustomers: slotCustomers }, false, false, '', false,
    approval, { enabled: approvalChanged, threshold: approvalChanged ? threshold : '1000000' }, false, '', false];
  let cursor = 0;
  let buttons = [];
  let panel;
  let fail = approvalFailure;
  const calls = [];
  const toasts = [];
  const Wrap = ({ children }) => React.createElement('div', null, children);
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => {
    if (name === 'react') return { ...React, useEffect() {}, useCallback: fn => fn, useState: () => {
      const index = cursor++;
      return [slots[index], value => { slots[index] = typeof value === 'function' ? value(slots[index]) : value; }];
    } };
    if (name === '@/context/AuthContext') return { useAuth: () => ({}) };
    if (name === '@/context/ToastContext') return { useToast: () => ({ success: msg => toasts.push(msg), error: () => {}, warning: () => {}, info: () => {}, brand: () => {}, show: () => {}, dismiss: () => {}, clear: () => {} }) };
    if (name === '@/api/systemConfig') return { systemConfigApi: { update: async value => { calls.push(['system', value]); return { ...value, version: 'system-v2' }; } } };
    if (name === '@/api/buyouts') return { buyoutsApi: { updateApprovalConfig: async value => {
      calls.push(['approval', value]);
      if (fail) { fail = false; throw { response: { status: 503, data: { title: 'Tạm thời không thể lưu' } }, isAxiosError: true }; }
      return { ...approval, enabled: value.enabled, threshold: value.threshold, version: 'approval-v2' };
    } } };
    if (name === '@/api/auth') return { parseProblemDetails: error => ({ status: error.response?.status ?? 0 }) };
    if (name === '@/api/auditLogs') return {};
    if (name === './FunctionPermissions') return {};
    if (name === './audit-logs/AuditLogsPanel') return { AuditLogsPanel: () => null };
    if (name === './buyout/BuyoutApprovalConfigPanel') return { BuyoutApprovalConfigPanel: props => { panel = props; return null; } };
    if (name === 'lucide-react') return new Proxy({}, { get: () => () => null });
    if (name === '@/components/shared') return new Proxy({}, { get: (_, key) => {
      if (key === 'PageHeaderCard') return ({ actions }) => React.createElement(Wrap, null, actions);
      if (key === 'Button') return props => { buttons.push(props); return React.createElement('button', { disabled: props.disabled }, props.children); };
      if (key === 'Modal') return ({ open, footer }) => open ? React.createElement(Wrap, null, footer) : null;
      if (key === 'Input') return () => null;
      return Wrap;
    } });
    return require(name);
  }, module, module.exports);
  const render = () => { cursor = 0; buttons = []; renderToStaticMarkup(React.createElement(module.exports.SystemParametersPanel, { canUpdate })); };
  const button = label => buttons.find(item => item.children === label);
  const save = async () => {
    button('Lưu cấu hình').onClick(); render();
    button('Xác nhận lưu').onClick();
    await new Promise(setImmediate);
    render();
  };
  render();
  return { calls, slots, toasts, render, button, save, panel: () => panel };
}

test('one save updates both parameter groups with their own versions', async () => {
  const view = setup();
  await view.save();
  assert.equal(view.calls.length, 2);
  assert.equal(view.calls[0][1].version, 'system-v1');
  assert.deepEqual(view.calls[1], ['approval', { enabled: true, threshold: 2000000, expectedVersion: 'approval-v1', reason: null }]);
  assert.equal(view.button('Lưu cấu hình').disabled, true);
  assert.deepEqual(view.toasts, ['Đã lưu cấu hình hệ thống và ghi nhận vào nhật ký quản trị.']);
});

test('changing only automatic approval enables the common save and skips unchanged parameters', async () => {
  const view = setup({ systemChanged: false });
  assert.equal(view.button('Lưu cấu hình').disabled, false);
  await view.save();
  assert.deepEqual(view.calls.map(([group]) => group), ['approval']);
});

test('approval validation runs before any parameter group is saved', async () => {
  const view = setup({ threshold: '0' });
  await view.save();
  assert.deepEqual(view.calls, []);
  assert.match(view.slots[4], /Ngưỡng tự duyệt/);
});

test('viewing parameters without the update permission changes nothing', () => {
  const view = setup({ canUpdate: false });
  assert.equal(view.panel().canUpdate, false);
  assert.equal(view.button('Lưu cấu hình'), undefined);
});

test('default customers per time slot is validated and saved with the parameters', async () => {
  const invalid = setup({ approvalChanged: false, slotCustomers: '201' });
  await invalid.save();
  assert.deepEqual(invalid.calls, []);
  assert.match(invalid.slots[4], /Số khách tối đa mỗi khung giờ/);
  const valid = setup({ approvalChanged: false, slotCustomers: '8' });
  await valid.save();
  assert.equal(valid.calls[0][1].appointmentSlotMaxCustomers, 8);
  assert.equal(valid.calls[0][1].consignmentExpiryHandling, 'Return');
});

test('partial failure retains unsaved approval changes and retries only that group', async () => {
  const view = setup({ approvalFailure: true });
  await view.save();
  assert.match(view.slots[4], /Đã lưu một phần cấu hình/);
  assert.equal(view.slots[0].version, 'system-v2');
  assert.equal(view.slots[6].version, 'approval-v1');
  assert.equal(view.slots[7].enabled, true);
  await view.save();
  assert.deepEqual(view.calls.map(([group]) => group), ['system', 'approval', 'approval']);
  assert.equal(view.button('Lưu cấu hình').disabled, true);
  assert.deepEqual(view.toasts, ['Đã lưu cấu hình hệ thống và ghi nhận vào nhật ký quản trị.']);
});

test('cancel resets changes in both parameter groups', () => {
  const view = setup();
  view.button('Hủy thay đổi').onClick();
  view.render();
  assert.equal(view.panel().draft.enabled, false);
  assert.equal(view.panel().draft.threshold, '1000000');
  assert.equal(view.button('Lưu cấu hình').disabled, true);
});
