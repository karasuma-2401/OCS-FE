import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('../../src/components/shop/catalog/catalogHelpers.ts', import.meta.url), 'utf8');
const helpers = {};
new Function('exports', ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(helpers);

test('sizes are grouped into letters then numbers, each from small to large', () => {
  const options = helpers.textOptions('sizes', ['31', 'XL', '9', 'Khác', 'S', '30', 'XS', '27.5', 'L'], '');
  assert.deepEqual(options.map(option => option.value), ['XS', 'S', 'L', 'XL', 'Khác', '9', '27.5', '30', '31']);
  assert.deepEqual([...new Set(options.map(option => option.group))], ['Cỡ chữ', 'Cỡ số']);
});

test('the current value of an existing product stays selectable when it is not in the catalog', () => {
  assert.ok(helpers.textOptions('materials', ['Denim'], 'Lụa tơ tằm').some(option => option.value === 'Lụa tơ tằm'));
  assert.equal(helpers.textOptions('materials', ['Denim'], 'Denim').length, 1);
});
