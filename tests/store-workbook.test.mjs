import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as XLSX from 'xlsx';

const source = readFileSync(new URL('../src/components/shop/inventory/storeWorkbook.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const api = {};
let template;
new Function('require', 'exports', compiled)(() => ({ ...XLSX, writeFile: book => { template = book; } }), api);
const options = { brands: [{ name: 'Khác', id: 'brand' }], categories: [{ name: 'Áo', id: 'category' }] };
const locations = [{ id: 'location', code: 'A1' }];

function parse(...rows) {
  api.downloadTemplate(options, locations);
  XLSX.utils.sheet_add_aoa(template.Sheets[template.SheetNames[0]], rows, { origin: 'A2' });
  return api.parseWorkbook(XLSX.write(template, { type: 'array', bookType: 'xlsx' }), options, locations);
}

test('store template round-trips zero cost, quantities and location codes', () => {
  const [item] = parse(['Áo', 'M', 'Khác', 'Áo', 90, 0, 100000, 2, 'A1']);
  assert.equal(item.brandId, 'brand');
  assert.equal(item.locationId, 'location');
  assert.equal(item.quantity, 2);
  assert.equal(item.purchasePrice, 0);
});

test('store workbook rejects missing costs, unknown shelves, fractional quantities and oversized batches', () => {
  for (const fields of [['', 10, 1], [0, 10, 1, 'B1'], [0, 10, 1.5], [0, 10, 101]]) {
    assert.throws(() => parse(['Áo', 'M', 'Khác', 'Áo', 90, ...fields]));
  }
});

test('store workbook matches names ignoring case and reports every unknown brand and category once', () => {
  assert.equal(parse(['Áo', 'M', ' KHÁC ', 'áo', 90, 0, 100000, 1, 'A1'])[0].brandId, 'brand');
  assert.throws(() => parse(['Áo', 'M', 'Zara', 'Váy', 90, 0, 100000, 1, 'A1'], ['Áo', 'M', 'zara', 'Áo', 90, 0, 100000, 1, 'A1']), error => {
    assert.ok(error instanceof api.MissingCatalogError);
    assert.deepEqual([error.brands, error.categories], [['Zara'], ['Váy']]);
    return true;
  });
});
