import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../../src/components/shop/ShopSummaryStrip.tsx', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
const module = { exports: {} };
new Function('require', 'module', 'exports', compiled)(name => name === '@/components/shared' ? {
  Card: ({ children }) => React.createElement('div', null, children),
  Skeleton: ({ className }) => React.createElement('div', { 'data-skeleton': true, className }),
} : require(name), module, module.exports);
const { ShopSummaryStrip } = module.exports;

test('summary cards keep their selected state and show matching placeholders for a single bottom line', () => {
  const cards = ['ready', 'waiting', 'active', 'completed'].map(id => ({ id, label: id, value: undefined, hint: 'Count', detail: 'Details', icon: () => null, tone: '' }));
  const html = renderToStaticMarkup(React.createElement(ShopSummaryStrip, { cards, loading: true, activeQuickFilter: 'waiting', onSelectQuickFilter: () => {}, ariaLabel: 'Thống kê', loadingLabel: 'Đang tải thống kê' }));
  assert.equal((html.match(/<button/g) ?? []).length, 4);
  assert.equal((html.match(/aria-pressed="true"/g) ?? []).length, 1);
  assert.equal((html.match(/data-skeleton="true"/g) ?? []).length, 16);
  assert.match(html, /Đang tải thống kê/);
});
