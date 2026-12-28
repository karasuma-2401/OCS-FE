import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as XLSX from 'xlsx';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const formattersSource = readFileSync(
  new URL('../../src/components/shop/reports/reportFormatters.ts', import.meta.url),
  'utf8',
);
const formattersCompiled = ts.transpileModule(formattersSource, {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;
const formattersMod = { exports: {} };
new Function('require', 'module', 'exports', formattersCompiled)(require, formattersMod, formattersMod.exports);

const workbookSource = readFileSync(
  new URL('../../src/components/shop/reports/reportWorkbook.ts', import.meta.url),
  'utf8',
);
const compiled = ts.transpileModule(workbookSource, {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;
const mod = { exports: {} };
new Function('require', 'module', 'exports', compiled)(
  name => (name === './reportFormatters' ? formattersMod.exports : require(name)),
  mod,
  mod.exports,
);
const { buildFinancialWorkbook, formatPaymentMethodLabel, parseCsvRows } = mod.exports;

const ONE_PIXEL_PNG = Uint8Array.from(
  Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64'),
);

test('buildFinancialWorkbook builds 4 styled financial sheets with centered title, logo, VND formatting, narrow STT, autofilter, and SUM totals', async () => {
  const wb = await buildFinancialWorkbook({
    from: '2026-12-01',
    to: '2026-12-28',
    groupBy: 'day',
    paymentMethod: 'Cash',
    logoBuffer: ONE_PIXEL_PNG.buffer,
    overview: {
      from: '2026-12-01',
      to: '2026-12-28',
      groupBy: 'day',
      activeOnSaleCount: 35,
      posRevenue: 300000,
      posInvoiceCount: 2,
      pendingPosTransactionCount: 1,
      refundedPosAmount: 0,
      completedCommission: 60000,
      completedPayoutCount: 1,
      buyoutPurchaseCost: 100000,
      paidBuyoutCount: 1,
      buyoutResaleRevenue: 180000,
      buyoutResaleCost: 100000,
      buyoutResaleProfit: 80000,
      soldBuyoutProductCount: 1,
      storeSoldCount: 1,
      storeRevenue: 120000,
      storeCost: 70000,
      storeProfit: 50000,
      series: [
        {
          bucketKey: '2026-12-28',
          label: '28/12',
          posCashRevenue: 200000,
          posVietQrRevenue: 100000,
          posOtherRevenue: 0,
          posTotalRevenue: 300000,
          commissionAmount: 60000,
          buyoutPurchaseCost: 100000,
          buyoutResaleProfit: 80000,
        },
      ],
    },
    posCsvText: '\uFEFFMa hoa don,Thoi gian,Phuong thuc,So tien,So san pham,Thu ngan\nINV-001,28/12/2026 10:00,Cash,200000,2,An',
    commissionCsvText: 'Ma lenh chi,Ma hop dong,Khach hang,Hoan tat,Doanh so,Hoa hong,Phi,Thuc chi\nPO-001,HD-001,Minh,28/12/2026 11:00,250000,60000,10000,180000',
    buyoutCsvText: 'Barcode,San pham,Phieu,Hoa don,Ban luc,Gia mua,Gia ban,Loi nhuan\n',
  });

  assert.deepEqual(
    wb.worksheets.map(s => s.name),
    ['Tổng hợp tài chính', 'Doanh thu POS', 'Hoa hồng ký gửi', 'Lợi nhuận mua đứt'],
  );

  // Verify ExcelJS styling, centered title banner, logo embedding, narrow STT width (7), and freeze panes
  assert.equal(wb.media.length, 1);
  const posWs = wb.getWorksheet('Doanh thu POS');
  assert.equal(posWs.getRow(1).getCell(1).alignment?.horizontal, 'center');
  assert.equal(posWs.getColumn(1).width, 9);
  assert.equal(posWs.getRow(5).getCell(1).font?.bold, true);
  assert.equal(posWs.getRow(5).getCell(1).fill?.fgColor?.argb, 'FF3B2335');
  assert.deepEqual(posWs.views[0], { state: 'frozen', ySplit: 5, showGridLines: true });

  // Serialize to binary xlsx and read back with SheetJS (with cellNF: true) to verify interoperability
  const buffer = await wb.xlsx.writeBuffer();
  const parsed = XLSX.read(buffer, { type: 'buffer', cellNF: true });
  assert.deepEqual(parsed.SheetNames, [
    'Tổng hợp tài chính',
    'Doanh thu POS',
    'Hoa hồng ký gửi',
    'Lợi nhuận mua đứt',
  ]);

  const summary = parsed.Sheets['Tổng hợp tài chính'];
  assert.equal(summary['B5'].v, 300000);
  assert.equal(summary['B5'].z, '#,##0 "₫"');
  // Tổng lợi nhuận gộp = 60,000 + 80,000 + 50,000 = 190,000
  assert.equal(summary['B19'].v, 190000);
  assert.equal(summary['B19'].z, '#,##0 "₫"');
  assert.equal(summary['!autofilter'], undefined);

  const posSheet = parsed.Sheets['Doanh thu POS'];
  assert.equal(posSheet['D6'].v, 'Tiền mặt');
  assert.equal(posSheet['F6'].v, 200000);
  assert.equal(posSheet['F6'].z, '#,##0 "₫"');
  assert.match(posSheet['F7'].f, /^SUM\(F6:F6\)$/);
  assert.equal(posSheet['F7'].v, 200000);
  assert.ok(posSheet['!autofilter']);

  const commSheet = parsed.Sheets['Hoa hồng ký gửi'];
  assert.equal(commSheet['G5'].v, 60000);
  assert.equal(commSheet['G5'].z, '#,##0 "₫"');
  assert.match(commSheet['G6'].f, /^SUM\(G5:G5\)$/);

  const buyoutSheet = parsed.Sheets['Lợi nhuận mua đứt'];
  assert.equal(buyoutSheet['A5'].v, 'Không có sản phẩm thu mua đứt nào được bán trong kỳ báo cáo.');
  assert.equal(buyoutSheet['!autofilter'], undefined);
});

test('parseCsvRows and formatPaymentMethodLabel handle BOM, quoted commas, and methods', () => {
  const rows = parseCsvRows('\uFEFF"A, B",100\r\n"C ""D""",200\n');
  assert.deepEqual(rows, [
    ['A, B', '100'],
    ['C "D"', '200'],
  ]);
  assert.equal(formatPaymentMethodLabel('Cash'), 'Tiền mặt');
  assert.equal(formatPaymentMethodLabel('VietQr'), 'VietQR');
});
