import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const source = readFileSync(new URL('../../src/hooks/useAutoSearch.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;

function setup() {
  let cleanup;
  const react = { useRef: value => ({ current: value }), useEffect: effect => { cleanup?.(); cleanup = effect(); }, useState: () => [] };
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(() => react, module, module.exports);
  return module.exports;
}

test('auto search waits until typing stops and applies the trimmed text once', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { useAutoSearch, SEARCH_DELAY_MS } = setup();
  const applied = [];
  useAutoSearch('áo', '', query => applied.push(query));
  t.mock.timers.tick(SEARCH_DELAY_MS - 1);
  useAutoSearch(' áo khoác ', '', query => applied.push(query));
  t.mock.timers.tick(SEARCH_DELAY_MS - 1);
  assert.deepEqual(applied, []);
  t.mock.timers.tick(1);
  assert.deepEqual(applied, ['áo khoác']);
});

test('auto search clears immediately and ignores text that is already applied', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { useAutoSearch, SEARCH_DELAY_MS } = setup();
  const applied = [];
  useAutoSearch('áo ', 'áo', query => applied.push(query));
  t.mock.timers.tick(SEARCH_DELAY_MS);
  assert.deepEqual(applied, []);
  useAutoSearch('', 'áo', query => applied.push(query));
  assert.deepEqual(applied, ['']);
});
