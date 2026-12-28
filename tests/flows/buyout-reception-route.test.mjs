import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
let query = '', route = '', reception, layout;
let permissions = [];
let appointmentFixture = null;
let stateIndex = 0;
function loadPage(path) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(name => {
    if (name === 'react') return { ...React, useState: initial => { if (!appointmentFixture) return React.useState(initial); const value = stateIndex++ === 0 ? appointmentFixture : stateIndex === 2 ? false : initial; return [value, () => {}]; }, useEffect: (...args) => { if (!appointmentFixture) return React.useEffect(...args); } };
    if (name === 'react-router-dom') return { useNavigate: () => path => { route = path; }, useSearchParams: () => [new URLSearchParams(query)], Navigate: ({ to }) => React.createElement('span', null, to) };
    if (name === '@/context/AuthContext') return { useAuth: () => ({ hasPermission: code => permissions.includes(code), hasRole: () => false }) };
    if (name === '@/components/shop/ContractPageLayout') return { ContractPageLayout: props => { layout = props; return React.createElement('div', null, props.children); } };
    if (name === '@/components/shared') return { SkeletonLoading: props => React.createElement('div', { role: 'status' }, props.label), Badge: props => React.createElement('span', null, props.children), Button: props => React.createElement('button', props, props.children) };
    if (name === '@/components/shop/buyout/BuyoutReception') return { BuyoutReception: props => { reception = props; return React.createElement('div', null, 'Buyout reception'); } };
    if (name === '@/components/shop/reception/ReceptionSwitchLink') return { ReceptionSwitchLink: () => null };
    if (name === '@/components/shop/reception') return { ConsignmentReceptionModal: props => { reception = props; return React.createElement('div', null, 'Consignment reception'); } };
    if (name === '@/utils/receptionOrigin') return loadPage('../../src/utils/receptionOrigin.ts');
    if (name === 'lucide-react') return { ShoppingBag: () => null };
    if (name.startsWith('@/api/')) return {};
    return require(name);
  }, mod, mod.exports);
  return mod.exports;
}
const { ReceptionPage } = loadPage('../../src/pages/ReceptionPage.tsx');
const { BuyoutReceptionPage } = loadPage('../../src/pages/BuyoutReceptionPage.tsx');
const render = component => renderToStaticMarkup(React.createElement(component));

test('appointment reception shows a page placeholder and keeps appointment in consignment', () => {
  query = 'appointmentId=appointment-1&type=buyout&direct=1';
  permissions = ['appointments.staff.reception', 'appointments.staff.read', 'customers.read'];
  assert.match(render(ReceptionPage), /Đang tải lịch hẹn tiếp nhận/);
  assert.equal(layout.backTo, '/shop/consignment');
});

test('loaded appointment is passed to consignment and opens a separate direct buyout', () => {
  query = 'appointmentId=appointment-1';
  permissions = ['appointments.staff.reception', 'appointments.staff.read', 'customers.read', 'products.read', 'products.create'];
  appointmentFixture = { id: 'appointment-1', customerName: 'Khách hẹn' }; stateIndex = 0;
  try {
    assert.match(render(ReceptionPage), /Consignment reception/);
    assert.equal(reception.initialAppointment.id, 'appointment-1');
    reception.switchAction.props.onClick();
    assert.equal(route, '/shop/reception/buyout/new?direct=1');
  } finally { appointmentFixture = null; }
});

test('legacy direct buyout links redirect to the new page and preserve origin', () => {
  query = 'direct=1&type=buyout&from=buyouts'; permissions = [];
  assert.match(render(ReceptionPage), /\/shop\/reception\/buyout\/new\?direct=1&amp;from=buyouts/);
});

test('buyout page links to direct consignment and returns to originating page', () => {
  query = 'direct=1&from=buyouts';
  permissions = ['products.read', 'products.create', 'appointments.staff.reception', 'customers.read'];
  assert.match(render(BuyoutReceptionPage), /Buyout reception/);
  assert.equal(reception.canInspect, true);
  assert.equal(layout.activeItem, 'buyout');
  assert.equal(layout.backTo, '/shop/buyouts');
  assert.equal(layout.headerActions, undefined);
  reception.switchAction.props.onClick();
  assert.equal(route, '/shop/reception/new?direct=1&from=buyouts');
});

test('reception opened from contracts returns there, also after switching type', () => {
  query = 'direct=1&from=contracts';
  permissions = ['products.read', 'products.create', 'appointments.staff.reception', 'customers.read'];
  render(ReceptionPage);
  assert.equal(layout.backTo, '/shop/contracts');
  assert.equal(layout.backLabel, 'Quản lý hợp đồng');
  assert.equal(layout.headerActions, undefined);
  reception.onClose(); assert.equal(route, '/shop/contracts');
  reception.onSuccess(); assert.equal(route, '/shop/contracts');
  reception.switchAction.props.onClick();
  assert.equal(route, '/shop/reception/buyout/new?direct=1&from=contracts');
  render(BuyoutReceptionPage);
  assert.equal(layout.backTo, '/shop/contracts');
  reception.switchAction.props.onClick();
  assert.equal(route, '/shop/reception/new?direct=1&from=contracts');
});

test('direct consignment page links to separate buyout page', () => {
  query = 'direct=1';
  permissions = ['products.read', 'products.create', 'appointments.staff.reception', 'customers.read'];
  assert.match(render(ReceptionPage), /Consignment reception/);
  reception.switchAction.props.onClick();
  assert.equal(route, '/shop/reception/buyout/new?direct=1');
  reception.onClose(); assert.equal(route, '/shop/consignment');
  reception.onSuccess(); assert.equal(route, '/shop/consignment');
});

test('buyout page enforces product permissions independently of inspection', () => {
  query = 'direct=1'; permissions = ['products.read'];
  assert.match(render(BuyoutReceptionPage), /unauthorized/);
  permissions.push('products.create');
  assert.match(render(BuyoutReceptionPage), /Buyout reception/);
  assert.equal(reception.canInspect, false);
  assert.equal(reception.switchAction, false);
});
