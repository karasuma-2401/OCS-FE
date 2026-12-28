import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../../src/components/shop/reception/ReceptionTimeline.tsx', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
const mod = { exports: {} };
new Function('require', 'module', 'exports', compiled)(name => name === 'lucide-react' ? { Check: () => null } : require(name), mod, mod.exports);
const { ReceptionTimeline } = mod.exports;

test('timeline allows returning only to available earlier steps', () => {
  const calls = [];
  const props = { steps: ['Thông tin', 'Sản phẩm', 'Ký tên', 'Hoàn tất'], current: 1, onBack: step => calls.push(step) };
  const tree = ReceptionTimeline(props);
  const buttons = tree.props.children.props.children.map(item => item.props.children[1]);
  assert.deepEqual(buttons.map(button => button.props.disabled), [false, true, true, true]);
  for (const button of buttons) button.props.onClick();
  assert.deepEqual(calls, [0]);
  const html = renderToStaticMarkup(React.createElement(ReceptionTimeline, props));
  assert.match(html, /aria-current="step"/);
  assert.equal((html.match(/disabled=""/g) ?? []).length, 3);
});

test('timeline locks navigation while busy or when returning is disallowed', () => {
  for (const extra of [{ disabled: true }, { canReturn: () => false }]) {
    const tree = ReceptionTimeline({ steps: ['Một', 'Hai'], current: 1, onBack: () => assert.fail('unexpected navigation'), ...extra });
    const buttons = tree.props.children.props.children.map(item => item.props.children[1]);
    assert.ok(buttons.every(button => button.props.disabled));
    buttons.forEach(button => button.props.onClick());
  }
});
