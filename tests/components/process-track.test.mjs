import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);

function loadModule(path, mocks = {}) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(name => {
    if (Object.hasOwn(mocks, name)) return mocks[name];
    if (name === 'lucide-react') return new Proxy({}, { get: () => () => null });
    if (name.endsWith('.css')) return {};
    return require(name);
  }, mod, mod.exports);
  return mod.exports;
}

const { consignmentSteps } = loadModule('../../src/data/consignmentSteps.ts');
const { ConsignmentProcessTrack } = loadModule('../../src/components/customer/ConsignmentProcessTrack.tsx');
const { LandingProcess } = loadModule('../../src/components/customer/LandingProcess.tsx', {
  'react-router-dom': { Link: ({ children, to, ...props }) => React.createElement('a', { href: to, ...props }, children) },
  '@/data/consignmentSteps': { consignmentSteps },
  '@/components/customer/ConsignmentProcessTrack': { ConsignmentProcessTrack },
});

test('ConsignmentProcessTrack renders OCS consignment steps inside scoped u087 track with progressbar semantics', () => {
  const html = renderToStaticMarkup(
    React.createElement(ConsignmentProcessTrack, { steps: consignmentSteps, active: false }),
  );
  assert.match(html, /class="u087"/);
  assert.match(html, /role="progressbar"/);
  assert.match(html, /aria-label="Quy trình ký gửi"/);
  assert.match(html, /aria-valuemin="1"/);
  assert.match(html, /aria-valuemax="4"/);
  assert.match(html, /Chọn và chuẩn bị/);
  assert.match(html, /Mang đồ đến OCS/);
  assert.match(html, /Kiểm tra và thỏa thuận/);
  assert.match(html, /Theo dõi hành trình/);
  assert.equal((html.match(/aria-hidden="true" class="u087-step"/g) ?? []).length, 4);
  assert.doesNotMatch(html, /Next step|Watch again|Order LM-0428/);
});

test('LandingProcess keeps section heading and integrates ConsignmentProcessTrack', () => {
  const html = renderToStaticMarkup(React.createElement(LandingProcess));
  assert.match(html, /id="ky-gui"/);
  assert.match(html, /Quy trình ký gửi/);
  assert.match(html, /Ký gửi gọn gàng\./);
  assert.doesNotMatch(html, /Tìm hiểu cách ký gửi/);
  assert.match(html, /class="u087"/);
});

