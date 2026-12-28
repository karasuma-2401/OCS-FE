import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const sharedDir = fileURLToPath(new URL('../src/components/shared/', import.meta.url));
const cache = new Map();
const icons = new Proxy({}, { get: () => props => React.createElement('svg', { 'aria-hidden': props['aria-hidden'] }) });

function loadComponent(name) {
  if (cache.has(name)) return cache.get(name).exports;
  const filename = path.join(sharedDir, `${name}.${name === 'joinClasses' ? 'ts' : 'tsx'}`);
  const source = readFileSync(filename, 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const module = { exports: {} };
  cache.set(name, module);
  const localRequire = dependency => {
    if (dependency === 'lucide-react') return icons;
    if (dependency === 'react-dom') return { createPortal: element => element };
    if (dependency.endsWith('.css')) return {};
    if (dependency.startsWith('./')) return loadComponent(dependency.slice(2));
    return require(dependency);
  };
  new Function('require', 'module', 'exports', compiled)(localRequire, module, module.exports);
  return module.exports;
}

test('shared input preserves labels, validation descriptions and loading state', () => {
  const { Input } = loadComponent('Input');
  const html = renderToStaticMarkup(React.createElement(Input, {
    id: 'email', label: 'Email', type: 'email', error: 'Email không hợp lệ',
    helperText: 'Nhập email', 'aria-describedby': 'extra-help', loading: true,
  }));
  assert.match(html, /<label for="email"/);
  assert.match(html, /aria-invalid="true"/);
  assert.match(html, /aria-describedby="extra-help email-error"/);
  assert.match(html, /disabled=""/);
  assert.match(html, /Email không hợp lệ/);
  assert.doesNotMatch(html, /Nhập email/);
});

test('filter input aligns its bold label and control with a combobox', () => {
  const { Input } = loadComponent('Input');
  const html = renderToStaticMarkup(React.createElement(Input, { id: 'search', label: 'Tìm kiếm', variant: 'filter' }));
  assert.match(html, /gap-1\.5/);
  assert.match(html, /font-semibold leading-4/);
  assert.match(html, /!py-2 !leading-5/);
  assert.doesNotMatch(html, /variant="filter"/);
});

test('modal honors wider layouts and keeps its content scrollable within the viewport', () => {
  const { Modal } = loadComponent('Modal');
  const originalDocument = globalThis.document;
  globalThis.document = { body: {} };
  try {
    const html = renderToStaticMarkup(React.createElement(Modal, { open: true, onClose() {}, title: 'Xem PDF', className: 'max-w-[96rem]', footer: 'Đóng' }, 'Nội dung dài'));
    assert.match(html, /max-w-\[96rem\]/);
    assert.doesNotMatch(html, /max-w-lg/);
    assert.match(html, /max-h-\[calc\(100dvh-1rem\)\]/);
    assert.match(html, /min-h-0 min-w-0 overflow-y-auto/);
    assert.match(html, /<footer/);
    assert.match(html, /<section[^>]*overflow-hidden rounded-2xl/);
  } finally { globalThis.document = originalDocument; }
});

test('image picker limits the selection and marks the first image as the cover', () => {
  const { ImagePicker } = loadComponent('ImagePicker');
  const render = value => renderToStaticMarkup(React.createElement(ImagePicker, { label: 'Ảnh sản phẩm', value, onChange() {}, maxFiles: 2 }));
  const files = ['a.png', 'b.png'].map(name => new File(['x'], name, { type: 'image/png' }));
  assert.match(render([]), /0\/2 ảnh/);
  assert.match(render([]), /accept="image\/jpeg,image\/png"/);
  const full = render(files);
  assert.match(full, /<button[^>]*disabled=""[^>]*>.*?Chọn ảnh/);
  assert.equal(full.match(/>Ảnh bìa</g).length, 1);
  assert.match(full, /aria-label="Đặt ảnh 2 làm ảnh bìa"/);
});

test('shared button preserves button type, loading and disabled behavior', () => {
  const { Button } = loadComponent('Button');
  const html = renderToStaticMarkup(React.createElement(Button, { loading: true, loadingText: 'Đang lưu' }, 'Lưu'));
  assert.match(html, /type="button"/);
  assert.match(html, /aria-busy="true"/);
  assert.match(html, /disabled=""/);
  assert.match(html, /ocs-button--primary/);
  assert.match(html, /Đang lưu/);
  const excelHtml = renderToStaticMarkup(React.createElement(Button, { variant: 'excel' }, 'Xuất Excel'));
  assert.match(excelHtml, /border-2/);
  assert.match(excelHtml, /border-excel/);
  assert.match(excelHtml, /text-excel/);
});

test('table renders rows and empty state; legacy ui exports the same components', () => {
  const { Table } = loadComponent('Table');
  const ui = loadComponent('ui');
  assert.equal(ui.Table, Table);
  assert.equal(ui.Input, loadComponent('Input').Input);
  const columns = [{ key: 'name', header: 'Tên', accessor: 'name' }];
  const table = renderToStaticMarkup(React.createElement(Table, { columns, data: [{ name: 'Áo khoác' }] }));
  const empty = renderToStaticMarkup(React.createElement(Table, { columns, data: [], emptyTitle: 'Không có sản phẩm' }));
  assert.match(table, /Áo khoác/);
  assert.match(table, /h-10 px-4 py-3/);
  assert.match(table, /scope="col"/);
  assert.match(empty, /Không có sản phẩm/);
  const flush = renderToStaticMarkup(React.createElement(Table, { columns, data: [{ name: 'Áo khoác' }], flush: true }));
  assert.doesNotMatch(flush, /rounded-xl|border-brand-lavender/);
});

test('empty and error table states are centered and errors do not masquerade as empty data', () => {
  const { Table } = loadComponent('Table');
  const columns = [{ key: 'name', header: 'Tên' }];
  const empty = renderToStaticMarkup(React.createElement(Table, { columns, data: [], flush: true, emptyTitle: 'Không có bản ghi' }));
  const error = renderToStaticMarkup(React.createElement(Table, { columns, data: [], flush: true, error: 'Lỗi kết nối', emptyTitle: 'Không có bản ghi' }));
  for (const html of [empty, error]) { assert.match(html, /items-center justify-center/); assert.match(html, /text-center/); assert.match(html, /bg-white/); assert.doesNotMatch(html, /border-dashed|rounded-2xl/); }
  assert.match(error, /role="alert"/);
  assert.match(error, /Lỗi kết nối/);
  assert.doesNotMatch(error, /Không có bản ghi/);
});

test('data table panel keeps the separator and table flush', () => {
  const { DataTableCard } = loadComponent('Card');
  const html = renderToStaticMarkup(React.createElement(DataTableCard, null, React.createElement('div', null, 'Bộ lọc'), React.createElement('div', null, 'Bảng')));
  assert.match(html, /!gap-0/);
  assert.match(html, /!p-0/);
});

test('shop detail layout keeps the list in the page and exposes a closable detail region', () => {
  const { DetailSplitLayout, DetailPanel } = loadComponent('DetailSplitLayout');
  const tree = React.createElement(DetailSplitLayout, { open: true },
    React.createElement('section', null, 'Danh sách lịch hẹn'),
    React.createElement(DetailPanel, { panelRef: { current: null }, title: 'Chi tiết lịch hẹn', description: 'Thông tin lịch hẹn', onClose() {} }, 'Lịch đã chọn'));
  const html = renderToStaticMarkup(tree);
  assert.match(html, /Danh sách lịch hẹn/);
  assert.match(html, /<aside[^>]*aria-label="Chi tiết lịch hẹn"/);
  assert.match(html, /aria-label="Đóng chi tiết lịch hẹn"/);
  assert.match(html, /Lịch đã chọn/);
  assert.doesNotMatch(html, /aria-modal|role="dialog"/);
});

test('AlertBanner and Toast support semantic variants, actions, and accessibility roles', () => {
  const { AlertBanner } = loadComponent('AlertBanner');
  const { Toast } = loadComponent('Toast');

  const errorBannerHtml = renderToStaticMarkup(
    React.createElement(AlertBanner, {
      variant: 'error',
      title: 'Lỗi kết nối',
      description: 'Vui lòng thử lại sau.',
      action: { label: 'Thử lại', onClick() {} },
    }),
  );
  assert.match(errorBannerHtml, /role="alert"/);
  assert.match(errorBannerHtml, /aria-live="assertive"/);
  assert.match(errorBannerHtml, /Lỗi kết nối/);
  assert.match(errorBannerHtml, /Thử lại/);

  const brandToastHtml = renderToStaticMarkup(
    React.createElement(Toast, {
      variant: 'brand',
      title: 'Thông báo mới',
      message: 'Cập nhật trạng thái ký gửi',
      showProgress: true,
      durationMs: 4000,
      action: { label: 'Xem ngay', onClick() {} },
    }),
  );
  assert.match(brandToastHtml, /role="status"/);
  assert.match(brandToastHtml, /aria-live="polite"/);
  assert.match(brandToastHtml, /Thông báo mới/);
  assert.match(brandToastHtml, /Xem ngay/);
  assert.match(brandToastHtml, /toast-progress 4000ms linear/);

  const dismissibleBanner = renderToStaticMarkup(
    React.createElement(AlertBanner, { variant: 'error', message: 'Lỗi tải dữ liệu', onClose() {} }),
  );
  const dismissibleToast = renderToStaticMarkup(
    React.createElement(Toast, { variant: 'error', message: 'Lỗi tải dữ liệu', onClose() {} }),
  );
  assert.match(dismissibleBanner, /-my-1\.5/);
  assert.match(dismissibleToast, /-my-1\.5/);
});

test('image lightbox modal renders close button, image and download link', () => {
  const { ImageLightboxModal } = loadComponent('ImageLightboxModal');
  const originalDocument = globalThis.document;
  globalThis.document = { body: {} };
  try {
    const html = renderToStaticMarkup(
      React.createElement(ImageLightboxModal, {
        open: true,
        src: 'blob:https://ocs.test/proof-1',
        alt: 'Chứng từ giải ngân',
        title: 'Chứng từ giải ngân',
        downloadName: 'chung-tu.png',
        onClose() {},
      }),
    );
    assert.match(html, /role="dialog"/);
    assert.match(html, /aria-label="Đóng xem ảnh"/);
    assert.match(html, /src="blob:https:\/\/ocs\.test\/proof-1"/);
    assert.match(html, /download="chung-tu\.png"/);
    assert.match(html, /Đóng/);
  } finally {
    globalThis.document = originalDocument;
  }
});

test('combobox stays a select-only button unless typing is enabled', () => {
  const { Combobox } = loadComponent('Combobox');
  const props = { label: 'Kích thước', value: 'M', onChange() {}, options: [{ value: 'M', label: 'M' }], name: 'size' };
  assert.match(renderToStaticMarkup(React.createElement(Combobox, props)), /<button[^>]*role="combobox"/);
  const html = renderToStaticMarkup(React.createElement(Combobox, { ...props, onCreate() {}, maxLength: 30 }));
  assert.match(html, /<input[^>]*role="combobox"[^>]*>/);
  assert.match(html, /aria-autocomplete="list"/);
  assert.match(html, /maxLength="30"/);
  assert.match(html, /<input[^>]*value="M"/);
});

test('folder tabs mark only the current tab as selected', () => {
  const { FolderTabs } = loadComponent('FolderTabs');
  const html = renderToStaticMarkup(React.createElement(FolderTabs, {
    ariaLabel: 'Loại danh mục', value: 'b', onChange() {}, tabs: [{ id: 'a', label: 'Danh mục' }, { id: 'b', label: 'Kích thước' }, { id: 'c', label: 'Chất liệu' }],
  }));
  assert.match(html, /role="tablist" aria-label="Loại danh mục"/);
  assert.equal(html.match(/role="tab"/g).length, 3);
  assert.equal(html.match(/aria-selected="true"/g).length, 1);
  assert.match(html, /aria-selected="true"(?:(?!<\/button>)[\s\S])*Kích thước/);
});
