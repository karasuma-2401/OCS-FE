import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import type { Node as DocumentNode } from '@tiptap/pm/model';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';
import { DEFAULT_CONTRACT_LAYOUT, type ContractLayout } from '@/utils/contractLayout';

export const PX_PER_MM = 96 / 25.4;
const PX_PER_PT = 96 / 72;
const PAGE_HEIGHT = 297 * PX_PER_MM;
/** Khoảng hở giữa hai tờ giấy trên màn hình. */
const GAP = 20;
/** Đoạn văn cao dưới tỷ lệ này của trang thì nằm trọn trên một trang; giữ khớp với KeepShare trong ContractPdfDocument. */
const KEEP_SHARE = 0.4;

interface Unit { pos: number; tag: 'div' | 'li' | 'tr'; columns?: number; node: DocumentNode; room?: number }
interface Measured { unit: Unit; start: number; height: number; needed: number }
interface Break { pos: number; height: number; page: number; unit: Unit }
export interface PageStorage {
  layout: ContractLayout;
  /** Số trang và chiều cao phần nội dung để trang cuối đủ khổ A4. */
  onPages: (pages: number, height: number) => void;
  /** Chia lại trang sau khi đổi lề, phông hoặc số trang. */
  refresh: () => void;
}

const key = new PluginKey<DecorationSet>('pageBreaks');

function unitsOf(doc: DocumentNode, layout: ContractLayout): Unit[] {
  const units: Unit[] = [];
  const line = layout.fontSize * 1.15 * layout.lineSpacing * PX_PER_PT;
  const visit = (node: DocumentNode, pos: number, parent: DocumentNode, index: number) => {
    const inside = (handle: (child: DocumentNode, childPos: number, childIndex: number) => void) => node.forEach((child, offset, childIndex) => handle(child, pos + 1 + offset, childIndex));
    const next = parent.maybeChild(index + 1);
    if (node.type.name === 'termsSection') inside((child, childPos, childIndex) => visit(child, childPos, node, childIndex));
    else if (node.type.name === 'bulletList' || node.type.name === 'orderedList') inside((child, childPos) => units.push({ node: child, pos: childPos, tag: 'li' }));
    // Địa danh, ngày ký ngay trên chữ ký thì sang trang cùng phần chữ ký.
    else if (node.type.name === 'table' && next?.type.name !== 'signatureBlock') inside((child, childPos) => units.push({ node: child, pos: childPos, tag: 'tr', columns: child.childCount }));
    else units.push({ node, pos, tag: 'div', room: node.type.name === 'signatureBlock' || node.type.name === 'table' ? line * 5 + 80 * PX_PER_PT : undefined });
  };
  doc.forEach((node, offset, index) => visit(node, offset, doc, index));
  return units;
}

function measure(view: EditorView, layout: ContractLayout, current: DecorationSet) {
  const root = view.dom.getBoundingClientRect();
  const scale = root.width / ((210 - layout.marginLeft - layout.marginRight) * PX_PER_MM);
  const top = layout.marginTop * PX_PER_MM;
  const bottom = layout.marginBottom * PX_PER_MM;
  const limit = PAGE_HEIGHT - top - bottom;
  const line = layout.fontSize * 1.15 * layout.lineSpacing * PX_PER_PT;
  // Vị trí tự nhiên của từng phần là vị trí đang hiện trừ các khoảng ngắt trang đã chèn phía trên.
  const inserted = current.find().map(item => ({ pos: item.from, height: item.spec.height as number })).sort((a, b) => a.pos - b.pos);
  const units: Measured[] = [];
  let next = 0, shift = 0;
  for (const unit of unitsOf(view.state.doc, layout)) {
    while (next < inserted.length && inserted[next].pos <= unit.pos) shift += inserted[next++].height;
    const element = view.nodeDOM(unit.pos);
    if (!(element instanceof HTMLElement)) continue;
    const rect = element.getBoundingClientRect();
    units.push({ unit, start: (rect.top - root.top) / scale - shift, height: rect.height / scale, needed: 0 });
  }

  // Đề mục, dòng in đậm đứng riêng và dòng tiêu đề của bảng đi cùng phần ngay sau; giữ khớp với KeepWithNext trong ContractPdfDocument.
  let nextNeeded = 0, nextAlone = 0;
  for (let index = units.length - 1; index >= 0; index--) {
    const item = units[index];
    const { unit: { node, room }, height } = item;
    const type = node.type.name;
    const alone = type === 'pageBreak' ? 0 : room ? Math.max(room, type === 'table' ? height + room : height)
      : (type === 'paragraph' || type === 'listItem') && height > limit * KEEP_SHARE ? line * 2 : height;
    const total = (units[index + 1]?.start ?? item.start + height) - item.start;
    const together = type === 'heading' || (type === 'tableRow' && node.firstChild?.type.name === 'tableHeader') ? total + nextNeeded : type === 'paragraph' && allBold(node) ? total + nextAlone : alone;
    item.needed = together > limit ? alone : together;
    [nextNeeded, nextAlone] = [item.needed, alone];
  }

  const breaks: Break[] = [];
  let pageStart = 0, page = 1, forced = false;
  for (const { unit, start, height, needed } of units) {
    if (unit.node.type.name === 'pageBreak') { forced = start > pageStart + 1; continue; }
    if (forced || (start > pageStart + 1 && start + needed > pageStart + limit + 0.5)) {
      breaks.push({ pos: unit.pos, height: Math.max(0, pageStart + limit - start) + bottom + GAP + top, page: ++page, unit });
      pageStart = start;
      forced = false;
    }
    while (start + height > pageStart + limit + 0.5) { pageStart += limit; page++; }
  }
  return { breaks, page, height: pageStart + limit + breaks.reduce((sum, item) => sum + item.height, 0) };
}

const allBold = (node: DocumentNode) => {
  let bold = false, plain = false;
  node.forEach(child => {
    if (child.type.name === 'hardBreak' || (child.isText && !child.text?.trim())) return;
    if (child.marks.some(mark => mark.type.name === 'bold')) bold = true; else plain = true;
  });
  return bold && !plain;
};

function drawBreak({ height, page, unit }: Break, layout: ContractLayout) {
  const element = document.createElement(unit.tag);
  element.className = 'doc-page-gap';
  element.contentEditable = 'false';
  element.setAttribute('aria-hidden', 'true');
  let host: HTMLElement = element;
  if (unit.tag === 'tr') {
    host = document.createElement('td');
    (host as HTMLTableCellElement).colSpan = unit.columns ?? 1;
    element.append(host);
  }
  host.style.height = `${height}px`;
  const band = document.createElement('div');
  band.className = 'doc-page-band';
  band.style.cssText = `bottom:${layout.marginTop}mm;height:${GAP}px;left:calc(${-layout.marginLeft}mm - 2px)`;
  host.append(band);
  if (layout.showPageNumbers) {
    const number = document.createElement('div');
    number.className = 'doc-page-number';
    number.style.bottom = `calc(${layout.marginTop / 2}mm - ${layout.fontSize / 2}pt)`;
    number.textContent = String(page);
    host.append(number);
  }
  return element;
}

/** Chia nội dung đang soạn thành các tờ A4 bằng khoảng trống chèn giữa các đoạn; không ghi gì vào tài liệu. */
export const PageBreaks = Extension.create<object, PageStorage>({
  name: 'pageBreaks',
  addStorage: () => ({ layout: DEFAULT_CONTRACT_LAYOUT, onPages: () => {}, refresh: () => {} }),
  addProseMirrorPlugins() {
    const { storage } = this;
    return [new Plugin<DecorationSet>({
      key,
      state: { init: () => DecorationSet.empty, apply: (tr, set) => tr.getMeta(key) ?? set.map(tr.mapping, tr.doc) },
      props: { decorations: state => key.getState(state) },
      view: view => {
        let frame = 0, rounds = 0, reported = '', measured: ContractLayout | null = null;
        const run = () => {
          frame = 0;
          if (view.isDestroyed || !view.dom.isConnected || !view.dom.offsetWidth) return;
          const { layout } = storage;
          if (layout !== measured) { measured = layout; rounds = 0; }
          const current = key.getState(view.state) ?? DecorationSet.empty;
          const { breaks, page, height } = measure(view, layout, current);
          const report = `${page}:${Math.round(height)}`;
          if (report !== reported) { reported = report; storage.onPages(page, height); }
          const signature = (items: { pos: number; height: number }[]) => items.map(item => `${item.pos}:${Math.round(item.height)}`).sort().join();
          const same = signature(breaks) === signature(current.find().map(item => ({ pos: item.from, height: item.spec.height as number })));
          // Giới hạn số lần đo lại để hai cách ngắt sát nhau không đổi qua đổi lại mãi.
          if (same) rounds = 0;
          if (same || rounds++ > 4) return;
          view.dispatch(view.state.tr.setMeta('addToHistory', false).setMeta(key, DecorationSet.create(view.state.doc, breaks.map(item =>
            Decoration.widget(item.pos, () => drawBreak(item, layout), { side: -1, key: `${item.page}:${Math.round(item.height)}:${layout.marginTop}:${layout.marginLeft}:${layout.showPageNumbers}`, height: item.height, ignoreSelection: true })))));
        };
        const schedule = () => { frame ||= requestAnimationFrame(run); };
        storage.refresh = schedule;
        const observer = new ResizeObserver(schedule);
        observer.observe(view.dom);
        schedule();
        return {
          update: (_view, previous) => { if (!previous.doc.eq(view.state.doc)) rounds = 0; schedule(); },
          destroy: () => { observer.disconnect(); cancelAnimationFrame(frame); },
        };
      },
    })];
  },
});
