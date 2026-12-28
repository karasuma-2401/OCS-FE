import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../../src/components/shop/reception/ReceptionPrintModal.tsx', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
const module = { exports: {} };
const icons = new Proxy({}, { get: () => () => React.createElement('svg') });
const sheetSource = readFileSync(new URL('../../src/components/shop/UnifiedContractSheet.tsx', import.meta.url), 'utf8');
const sheetCompiled = ts.transpileModule(sheetSource, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
const sheetModule = { exports: {} };
const termsSource = readFileSync(new URL('../../src/components/shop/ContractTermsRichText.tsx', import.meta.url), 'utf8');
const termsCompiled = ts.transpileModule(termsSource, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
const termsModule = { exports: {} };
const layoutSource = readFileSync(new URL('../../src/utils/contractLayout.ts', import.meta.url), 'utf8');
const layoutModule = { exports: {} };
new Function('module', 'exports', ts.transpileModule(layoutSource, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText)(layoutModule, layoutModule.exports);
new Function('require', 'module', 'exports', termsCompiled)(name => name === 'lucide-react' ? icons : require(name), termsModule, termsModule.exports);
const loadDocumentModule = (path, mocks) => {
  const loaded = { exports: {} };
  const code = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
  new Function('require', 'module', 'exports', code)(name => name.endsWith('.css') ? {} : mocks[name] ?? require(name), loaded, loaded.exports);
  return loaded.exports;
};
const contractDocument = loadDocumentModule('../../src/utils/contractDocument.ts', {});
const documentBody = loadDocumentModule('../../src/components/shop/contract-document/ContractDocumentBody.tsx', { '@/utils/contractDocument': contractDocument, '@/utils/contractLayout': layoutModule.exports });
let documentName;
new Function('require', 'module', 'exports', sheetCompiled)(name => name === '@/hooks/useDocumentTitle' ? { useDocumentTitle: value => { documentName = value; } } : name === '@/utils/contractDocument' ? contractDocument : name === '@/components/shop/contract-document/ContractDocumentBody' ? documentBody : name === 'lucide-react' ? icons : name === '@/components/shop/ContractTermsRichText' ? termsModule.exports : name === '@/utils/contractLayout' ? layoutModule.exports : require(name), sheetModule, sheetModule.exports);

new Function('require', 'module', 'exports', compiled)(name => {
  if (name === 'lucide-react') return icons;
  if (name === '@/components/shared') return {
    Modal: ({ open, title, description, children, footer }) => open ? React.createElement('section', { role: 'dialog' }, React.createElement('header', null, title, description), children, React.createElement('footer', null, footer)) : null,
    Button: ({ children, disabled, loading }) => React.createElement('button', { disabled: disabled || loading }, children),
    Card: ({ title, description, children }) => React.createElement('section', null, React.createElement('h2', null, title), description, children),
  };
  if (name === '@/context/ToastContext') return { dispatchGlobalToast: () => {} };
  if (name === '@/components/shop/printContractSheet') return { printContractSheet: async () => {} };
  if (name === '@/components/shop/UnifiedContractSheet' || name === '../UnifiedContractSheet') return sheetModule.exports;
  return require(name);
}, module, module.exports);
const { ReceptionPrintModal } = module.exports;
const { UnifiedContractSheet } = sheetModule.exports;
const { DEFAULT_CONTRACT_LAYOUT, layoutMeasureErrors, layoutStandardNotes } = layoutModule.exports;

const contract = {
  contractId: 'id', contractNumber: 'HD-01', signedAt: '2026-01-01T00:00:00Z', endsAt: '2026-02-01T00:00:00Z',
  customerName: 'Khách', customerPhone: '0901234567', expiryHandling: 'Return', totalReceivedItems: 1,
  totalApprovedItems: 1, totalRejectedItems: 0, totalEstimatedValue: 100000, totalCustomerPayout: 80000,
  createdProducts: [{ id: 'item', name: 'Áo', barcode: 'OCS-01', listedPrice: 100000, commissionRate: 20, customerPayout: 80000 }],
};
const items = [{ id: 'item', name: 'Áo', size: 'M', brand: 'Nhãn đã chốt', material: 'Linen', category: 'Áo', condition: '90%', listedPrice: 100000, customerPayout: 80000, images: ['https://example.test/ao.png'] }];

test('signed web contract retains product details, notes, photos and signature', () => {
  const html = renderToStaticMarkup(React.createElement(ReceptionPrintModal, { open: true, onClose() {}, contract, items, terms: 'Điều khoản đã ký', note: 'Ghi chú đã ký', signature: { contentType: 'image/png', data: 'AAAA' } }));
  for (const value of ['Nhãn đã chốt', 'Linen', '90%', 'Điều khoản đã ký', 'Ghi chú đã ký', 'https://example.test/ao.png', 'data:image/png;base64,AAAA']) assert.ok(html.includes(value), value);
  assert.doesNotMatch(html, /95% Like New/);
  assert.match(html, /<footer><button[^>]*>In \/ lưu PDF<\/button><\/footer>/);
});

test('printed contract file is named after the document, not the website', () => {
  const nameOf = (component, props) => { renderToStaticMarkup(React.createElement(component, props)); return documentName; };
  const print = { open: true, onClose() {}, contract, items };
  assert.equal(nameOf(ReceptionPrintModal, print), 'HỢP ĐỒNG DỊCH VỤ KÝ GỬI THỜI TRANG - HD-01');
  assert.equal(nameOf(ReceptionPrintModal, { ...print, template: { title: 'HỢP ĐỒNG KÝ GỬI ÁO DÀI' } }), 'HỢP ĐỒNG KÝ GỬI ÁO DÀI - HD-01');
  assert.equal(nameOf(ReceptionPrintModal, { ...print, contract: { ...contract, intakeType: 'Buyout', contractNumber: 'BO-01' } }), 'BIÊN BẢN THU MUA ĐỨT HÀNG HÓA - BO-01');
  assert.equal(nameOf(UnifiedContractSheet, { isDraftPreview: true }), 'HỢP ĐỒNG DỊCH VỤ KÝ GỬI THỜI TRANG - Bản xem trước');
});

test('incomplete historical contract is marked as reference and cannot be printed as signed', () => {
  const html = renderToStaticMarkup(React.createElement(ReceptionPrintModal, { open: true, onClose() {}, contract, items, referenceNotice: 'Thiếu chữ ký gốc' }));
  assert.match(html, /BẢN THAM KHẢO/);
  assert.match(html, /<button[^>]*disabled=""[^>]*>.*?In [/] lưu PDF/);
});

test('completed reception shows the signed contract on the page and can finish', () => {
  const html = renderToStaticMarkup(React.createElement(ReceptionPrintModal, { open: true, embedded: true, onClose() {}, contract, items, signature: { contentType: 'image/png', data: 'AAAA' } }));
  assert.match(html, /Hoàn tất tiếp nhận/);
  assert.match(html, /<button[^>]*>Hoàn tất<\/button>/);
  assert.match(html, /<button[^>]*>In \/ lưu PDF<\/button>/);
  assert.match(html, /data:image\/png;base64,AAAA/);
  assert.doesNotMatch(html, /role="dialog"/);
});

test('saved reception prints the same employee details and default organization as the signing preview', () => {
  const html = renderToStaticMarkup(React.createElement(ReceptionPrintModal, {
    open: true, onClose() {}, contract, items,
    employee: { name: 'QA Staff', title: 'Staff', phone: '0900000001' },
    template: { organizationName: '' },
  }));
  for (const value of ['QA Staff', 'Staff', '0900000001', 'CỬA HÀNG OLD CLOTHES STORE (OCS)']) {
    assert.ok(html.includes(value), value);
  }
  assert.doesNotMatch(html, /Nhân viên tiếp nhận/);
});

const order = (html, ...parts) => {
  const positions = parts.map(part => html.indexOf(part));
  positions.forEach((position, index) => assert.ok(position >= 0, parts[index]));
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
};
const sheet = layout => renderToStaticMarkup(React.createElement(UnifiedContractSheet, {
  title: 'HỢP ĐỒNG MẪU', organizationName: 'CỬA HÀNG A', headerText: 'Lời dẫn', footerText: 'Đoạn kết', contractNumber: 'HD-09', signedAt: '2026-03-05T05:00:00Z',
  employeeName: 'Người bán', customerName: 'Người gửi', terms: 'Điều khoản riêng', products: [{ name: 'Áo', listedPrice: 100000, agreedCommissionRate: 20 }], layout,
}));

test('a contract without a saved layout follows the legal document format', () => {
  const html = sheet(null);
  order(html, 'CỬA HÀNG A', 'Số: HD-09', 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', 'Độc lập - Tự do - Hạnh phúc', 'TP. Hồ Chí Minh, ngày 05 tháng 03 năm 2026', 'HỢP ĐỒNG MẪU',
    'Căn cứ Bộ luật Dân sự', 'BÊN A (BÊN NHẬN KÝ GỬI)', 'BÊN B (BÊN KÝ GỬI)', 'Lời dẫn', 'I. DANH MỤC HÀNG HÓA KÝ GỬI', 'II. THỜI HẠN VÀ XỬ LÝ KHI HẾT HẠN', 'III. ĐIỀU KHOẢN THỎA THUẬN', 'Điều khoản riêng', 'Đoạn kết', 'ĐẠI DIỆN BÊN A', 'ĐẠI DIỆN BÊN B');
  assert.match(html, /data-page-margin="20mm 15mm 20mm 30mm"/);
  assert.match(html, /font-size:13pt/);
  assert.match(html, /80\.000/);
  assert.deepEqual(layoutStandardNotes(DEFAULT_CONTRACT_LAYOUT), []);
});

test('the sheet places each part where the template says', () => {
  const html = sheet({ ...DEFAULT_CONTRACT_LAYOUT, fontFamily: 'Arial', fontSize: 14, marginLeft: 25, nationalHeader: 'center', numberPosition: 'title', datePosition: 'signature', productsPosition: 'afterTerms', signatureOrder: 'customerFirst', showPageNumbers: false, place: 'Cần Thơ' });
  order(html, 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', 'HỢP ĐỒNG MẪU', 'Số: HD-09', 'I. THỜI HẠN', 'II. ĐIỀU KHOẢN', 'III. DANH MỤC HÀNG HÓA', 'Cần Thơ, ngày 05 tháng 03 năm 2026', 'ĐẠI DIỆN BÊN B', 'ĐẠI DIỆN BÊN A');
  assert.match(html, /data-page-margin="20mm 15mm 20mm 25mm"/);
  assert.match(html, /font-family:Arial/);
  assert.doesNotMatch(html, /data-page-number/);
});

test('layout checks separate invalid values from values outside the legal format', () => {
  assert.deepEqual(Object.keys(layoutMeasureErrors({ ...DEFAULT_CONTRACT_LAYOUT, marginLeft: 90, firstLineIndent: NaN })), ['firstLineIndent', 'marginLeft']);
  assert.deepEqual(layoutMeasureErrors({ ...DEFAULT_CONTRACT_LAYOUT, marginLeft: 20 }), {});
  assert.deepEqual(layoutStandardNotes({ ...DEFAULT_CONTRACT_LAYOUT, marginLeft: 20, fontFamily: 'Arial' }), ['Phông chữ: Times New Roman', 'Lề trái: 30–35 mm']);
});

const field = (key, extra) => ({ type: 'field', attrs: { key, ...extra } });
const line = (label, node) => ({ type: 'paragraph', attrs: { hideEmpty: true }, content: [{ type: 'text', text: label }, node] });
const authored = {
  type: 'doc', content: [
    { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'HỢP ĐỒNG SOẠN TAY' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'Số ' }, field('contractNumber'), { type: 'text', text: ' ngày ' }, field('signDate'), { type: 'text', text: ' đến ' }, field('endDate')] },
    line('Bên A: ', field('store.name', { value: 'Cửa hàng đã chốt' })),
    line('Bên B: ', field('customerName')),
    line('Email: ', field('customerEmail')),
    line('Khi hết hạn: ', field('expiryHandling')),
    { type: 'productTable', attrs: { columns: ['name', 'price'] } },
    { type: 'termsSection', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Phí rút sớm ' }, field('feeRate'), { type: 'text', text: '% giá niêm yết.', marks: [{ type: 'bold' }] }] }] },
    { type: 'signatureBlock', attrs: { storeTitle: 'BÊN NHẬN', customerTitle: 'BÊN GỬI' } },
  ],
};
const authoredSheet = props => renderToStaticMarkup(React.createElement(UnifiedContractSheet, {
  content: authored, contractNumber: 'HD-10', signedAt: '2026-03-05T05:00:00Z', endsAt: '2026-04-04T05:00:00Z', expiryHandling: 'Return', feeRate: 12.5,
  customerName: 'Người gửi', products: [{ name: 'Áo len', listedPrice: 100000, agreedCommissionRate: 20 }], ...props,
}));

test('a contract written in the editor shows its own text with the saved values', () => {
  const html = authoredSheet();
  order(html, 'HỢP ĐỒNG SOẠN TAY', 'HD-10', '05/03/2026', '04/04/2026', 'Cửa hàng đã chốt', 'Người gửi', 'Áo len', 'Phí rút sớm', '12.5', 'BÊN NHẬN', 'BÊN GỬI');
  assert.doesNotMatch(html, /Email:/);
  assert.doesNotMatch(html, /CỘNG HÒA XÃ HỘI/);
});

test('the product code is never printed because it is assigned after signing', () => {
  // Mẫu lưu trước đây có thể đã chọn cột mã hàng.
  for (const columns of [['name', 'price'], ['name', 'barcode', 'price']]) {
    const content = { ...authored, content: authored.content.map(node => node.type === 'productTable' ? { ...node, attrs: { columns } } : node) };
    const html = authoredSheet({ content, products: [{ name: 'Áo len', barcode: 'OCS-01', listedPrice: 100000, agreedCommissionRate: 20 }] });
    assert.match(html, /Áo len/);
    assert.doesNotMatch(html, /OCS-01|Mã hàng|Mã:/);
  }
  const buyout = renderToStaticMarkup(React.createElement(ReceptionPrintModal, { open: true, onClose() {}, contract: { ...contract, intakeType: 'Buyout' }, items }));
  assert.match(buyout, /Nhãn đã chốt/);
  assert.doesNotMatch(buyout, /OCS-01|Mã:/);
});

test('the editor lists the parts still missing before a template can be applied', () => {
  assert.deepEqual(contractDocument.missingContractParts(authored), []);
  const without = type => ({ ...authored, content: authored.content.filter(node => node.type !== type) });
  assert.deepEqual(contractDocument.missingContractParts(without('signatureBlock')), ['phần chữ ký']);
  assert.deepEqual(contractDocument.missingContractParts(without('termsSection')), ['điều khoản phí rút hàng sớm có trường Tỷ lệ phí rút sớm']);
});

test('sample values come from the shared sample data', () => {
  const values = contractDocument.sampleFieldValues([{ key: 'customerName', sample: 'Lê Văn Khách' }, { key: 'contractNumber', sample: 'HD-MAU' }], 30, 'Return');
  assert.equal(values.customerName, 'Lê Văn Khách');
  assert.equal(values.contractNumber, 'HD-MAU');
  assert.equal(values.termDays, '30');
});

test('both signatures are shown and old contracts leave the employee side blank', () => {
  const both = { signatureDataUrl: 'data:image/png;base64,KHACH', employeeSignatureDataUrl: 'data:image/png;base64,NHANVIEN' };
  for (const render of [authoredSheet, props => renderToStaticMarkup(React.createElement(UnifiedContractSheet, { products: [], ...props }))]) {
    order(render(both), 'base64,NHANVIEN', 'base64,KHACH');
    const old = render({ ...both, employeeSignatureDataUrl: null });
    assert.match(old, /base64,KHACH/);
    assert.doesNotMatch(old, /Chữ ký nhân viên/);
  }
  const printed = renderToStaticMarkup(React.createElement(ReceptionPrintModal, { open: true, onClose() {}, contract, items, signature: { contentType: 'image/png', data: 'KHACH' }, employeeSignature: { contentType: 'image/png', data: 'NHANVIEN' } }));
  order(printed, 'base64,NHANVIEN', 'base64,KHACH');
});
