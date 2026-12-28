import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

// Tiêu đề hiện lúc đang tải phải trùng với tiêu đề thật, nếu không chữ sẽ đổi khi trang tải xong.
test('loading headers match the header of each shop page', () => {
  const sources = {
    pos: 'components/shop/pos/PosPage.tsx',
    inventory: 'components/shop/InventoryManagement.tsx',
    catalogs: 'components/shop/CatalogManagement.tsx',
    expiry: 'pages/ExpiryProcessingPage.tsx',
    withdrawals: 'pages/EarlyWithdrawalsPage.tsx',
    buyout: 'components/shop/BuyoutManagement.tsx',
    consignment: 'components/shop/AppointmentManagement.tsx',
    customers: 'components/shop/CustomerManagement.tsx',
    incidents: 'components/shop/IncidentManagement.tsx',
    settlement: 'components/shop/SettlementManagement.tsx',
    reports: 'components/shop/ReportsDashboard.tsx',
    accounts: 'components/shop/AccountManagement.tsx',
    contracts: 'pages/ContractDocumentsPage.tsx',
  };
  const skeleton = read('components/shop/ShopPageSkeleton.tsx');
  for (const [page, path] of Object.entries(sources)) {
    const entry = skeleton.match(new RegExp(`^  ${page}: \\{ title: '([^']+)', description: '([^']+)' \\}`, 'm'));
    assert.ok(entry, `${page} has a loading header`);
    const source = read(path).replaceAll('&nbsp;', ' ');
    assert.ok(source.includes(entry[1]), `${page} title`);
    assert.ok(source.includes(entry[2]), `${page} description`);
  }
});
