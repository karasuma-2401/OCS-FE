import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('../../src/hooks/useDocumentTitle.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } });

function setup() {
  const page = { title: 'OCS' };
  let close;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', 'document', outputText)(() => ({ useEffect: effect => { close = effect(); } }), module, module.exports, page);
  return { page, open: name => { module.exports.useDocumentTitle(name); return close; } };
}

test('page title follows the open document and returns to the website name', () => {
  const { page, open } = setup();
  assert.equal(open(null), undefined);
  assert.equal(page.title, 'OCS');
  const closeContract = open('Hợp đồng HD-01');
  const closeLabels = open('Tem nhãn - 2 sản phẩm');
  assert.equal(page.title, 'Tem nhãn - 2 sản phẩm');
  closeLabels();
  assert.equal(page.title, 'Hợp đồng HD-01');
  closeContract();
  assert.equal(page.title, 'OCS');
});

test('website name is restored even when the outer document closes first', () => {
  const { page, open } = setup();
  const closeContract = open('Hợp đồng HD-01');
  const closeLabels = open('Tem nhãn - 2 sản phẩm');
  closeContract();
  closeLabels();
  assert.equal(page.title, 'OCS');
});
