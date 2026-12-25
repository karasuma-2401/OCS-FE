import { Extension, Node, mergeAttributes, type Editor } from '@tiptap/core';
import { NodeSelection, Plugin, PluginKey, TextSelection, type EditorState } from '@tiptap/pm/state';
import type { Node as DocumentNode } from '@tiptap/pm/model';
import { Decoration, DecorationSet, type EditorView, type NodeView } from '@tiptap/pm/view';
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { TextStyle } from '@tiptap/extension-text-style';
import { ProductTable, SignatureBlock } from '@/components/shop/contract-document/ContractDocumentBody';
import { FIELD_BLANK, SAMPLE_PRODUCTS, columnShares, type ContractField } from '@/utils/contractDocument';
import { PageBreaks, type PageStorage } from './pageBreaks';

declare module '@tiptap/core' {
  interface Storage { field: { display: FieldDisplay }; pageBreaks: PageStorage }
}

// ---------- Trường điền dữ liệu ----------

export interface FieldDisplay {
  labels: Record<string, string>;
  /** Mã các trường cửa hàng tự nhập nội dung. */
  manual: string[];
  /** Có giá trị thì hiện dữ liệu mẫu thay cho tên trường. */
  samples: Record<string, string> | null;
}
const fieldKey = new PluginKey<DecorationSet>('contractFields');

/** Đổi tên trường hoặc chuyển giữa tên trường và dữ liệu mẫu. */
export const showFields = (editor: Editor, display: FieldDisplay) => {
  editor.storage.field.display = display;
  editor.view.dispatch(editor.state.tr.setMeta(fieldKey, true).setMeta('addToHistory', false));
};

const fieldText = (node: DocumentNode, first: boolean, { labels, samples }: FieldDisplay) => {
  const key = String(node.attrs.key);
  if (!samples) return labels[key] ? `[${labels[key]}]` : '[Trường đã xóa]';
  const value = samples[key]?.trim();
  if (!value) return FIELD_BLANK;
  return node.attrs.upper ? value.toLocaleUpperCase('vi-VN') : first ? value.charAt(0).toLocaleUpperCase('vi-VN') + value.slice(1) : value;
};

const Field = Node.create({
  name: 'field',
  group: 'inline',
  inline: true,
  atom: true,
  draggable: true,
  addStorage: () => ({ display: { labels: {}, manual: [], samples: null } as FieldDisplay }),
  addAttributes: () => ({
    key: { default: '', parseHTML: element => element.getAttribute('data-field-key'), renderHTML: attrs => ({ 'data-field-key': attrs.key }) },
    upper: { default: false, parseHTML: element => element.hasAttribute('data-upper'), renderHTML: attrs => attrs.upper ? { 'data-upper': '' } : {} },
  }),
  parseHTML: () => [{ tag: 'span[data-field-key]' }],
  renderHTML: ({ HTMLAttributes }) => ['span', mergeAttributes(HTMLAttributes, { class: 'doc-field' })],
  renderText({ node }) { return fieldText(node, false, { ...this.storage.display, samples: null }); },
  addProseMirrorPlugins() {
    const draw = (doc: DocumentNode) => {
      const display = this.storage.display as FieldDisplay;
      const marks: Decoration[] = [];
      doc.descendants((node, pos, _parent, index) => {
        if (node.type.name !== 'field') return;
        marks.push(Decoration.node(pos, pos + 1, {
          'data-text': fieldText(node, index === 0, display),
          ...(display.manual.includes(node.attrs.key) ? { 'data-manual': '' } : {}),
          title: display.labels[node.attrs.key] ?? 'Trường này đã bị xóa khỏi danh sách trường',
          ...(display.labels[node.attrs.key] || !Object.keys(display.labels).length ? {} : { 'data-missing': '' }),
        }));
      });
      return DecorationSet.create(doc, marks);
    };
    return [new Plugin<DecorationSet>({
      key: fieldKey,
      state: { init: (_, state) => draw(state.doc), apply: (tr, current) => tr.docChanged || tr.getMeta(fieldKey) ? draw(tr.doc) : current },
      props: { decorations: state => fieldKey.getState(state) },
    })];
  },
});

/** Kéo trường từ bảng bên cạnh vào đúng chỗ trong câu. */
export const fieldDragHtml = (field: ContractField) => `<span data-field-key="${field.key}"></span>`;

// ---------- Đoạn văn ----------

const ALIGNS = ['left', 'center', 'right', 'justify'];
const BlockFormat = Extension.create({
  name: 'blockFormat',
  priority: 200,
  addGlobalAttributes: () => [{
    types: ['paragraph', 'heading'],
    attributes: {
      textAlign: { default: null, parseHTML: (element: HTMLElement) => ALIGNS.includes(element.style.textAlign) ? element.style.textAlign : null, renderHTML: (attrs: Record<string, unknown>) => attrs.textAlign ? { style: `text-align: ${attrs.textAlign}` } : {} },
      spacing: { default: null, parseHTML: (element: HTMLElement) => element.dataset.spacing ? Number(element.dataset.spacing) : null, renderHTML: (attrs: Record<string, unknown>) => attrs.spacing == null ? {} : { 'data-spacing': attrs.spacing, style: `margin-bottom: ${attrs.spacing}pt` } },
      hideEmpty: { default: false, keepOnSplit: false, parseHTML: (element: HTMLElement) => element.hasAttribute('data-hide-empty'), renderHTML: (attrs: Record<string, unknown>) => attrs.hideEmpty ? { 'data-hide-empty': '' } : {} },
    },
  }, {
    types: ['paragraph'],
    attributes: {
      indent: { default: false, parseHTML: (element: HTMLElement) => element.hasAttribute('data-indent') || parseFloat(element.style.textIndent) > 0, renderHTML: (attrs: Record<string, unknown>) => attrs.indent ? { 'data-indent': '' } : {} },
      rule: { default: null, keepOnSplit: false, parseHTML: (element: HTMLElement) => element.dataset.rule ?? null, renderHTML: (attrs: Record<string, unknown>) => attrs.rule ? { 'data-rule': attrs.rule } : {} },
    },
  }],
  addKeyboardShortcuts() {
    return {
      // Sau đề mục là đoạn văn thụt đầu dòng.
      Enter: () => {
        const { $from, empty } = this.editor.state.selection;
        if (!empty || $from.parent.type.name !== 'heading' || $from.parentOffset !== $from.parent.content.size) return false;
        return this.editor.chain().splitBlock().updateAttributes('paragraph', { indent: true, textAlign: null, spacing: null }).run();
      },
    };
  },
});

/** Chỉ nhận cỡ chữ đặt trong trang soạn; chữ dán từ nơi khác theo cỡ chữ của hợp đồng. */
const FontSize = TextStyle.extend({
  parseHTML: () => [{ tag: 'span[data-size]' }],
  addAttributes: () => ({
    fontSize: { default: null, parseHTML: element => element.dataset.size ? `${element.dataset.size}pt` : null, renderHTML: attrs => attrs.fontSize ? { 'data-size': parseFloat(attrs.fontSize), style: `font-size: ${attrs.fontSize}` } : {} },
  }),
});

// ---------- Bảng ----------

/** Bảng có tay kéo giữa các cột; độ rộng lưu theo tỷ lệ nên không phụ thuộc lề trang. */
class ContractTableView implements NodeView {
  dom = document.createElement('div');
  contentDOM = document.createElement('tbody');
  private table = document.createElement('table');
  private columns = document.createElement('colgroup');
  private handles: HTMLElement[] = [];

  constructor(private node: DocumentNode, private view: EditorView, private getPos: () => number | undefined) {
    this.dom.className = 'doc-table-frame';
    this.table.className = 'doc-table';
    this.table.append(this.columns, this.contentDOM);
    this.dom.append(this.table);
    this.draw();
  }

  private shares = () => columnShares(this.node.attrs.widths, this.node.firstChild?.childCount ?? 1);

  private draw(shares = this.shares()) {
    this.table.dataset.border = String(this.node.attrs.border !== false);
    this.columns.replaceChildren(...shares.map(share => {
      const column = document.createElement('col');
      column.style.width = `${share}%`;
      return column;
    }));
    while (this.handles.length > shares.length - 1) this.handles.pop()!.remove();
    while (this.handles.length < shares.length - 1) {
      const handle = document.createElement('div');
      const index = this.handles.length;
      handle.className = 'doc-column-handle';
      handle.contentEditable = 'false';
      handle.addEventListener('pointerdown', event => this.resize(event, index));
      this.handles.push(handle);
      this.dom.append(handle);
    }
    let left = 0;
    this.handles.forEach((handle, index) => { left += shares[index]; handle.style.left = `${left}%`; });
  }

  private resize(event: PointerEvent, index: number) {
    if (!this.view.editable) return;
    event.preventDefault();
    const handle = event.currentTarget as HTMLElement;
    const start = this.shares();
    const width = this.table.getBoundingClientRect().width;
    const pair = start[index] + start[index + 1];
    let next = start;
    handle.setPointerCapture(event.pointerId);
    const move = (moved: PointerEvent) => {
      const first = Math.min(pair - 5, Math.max(5, start[index] + ((moved.clientX - event.clientX) / width) * 100));
      next = start.map((share, column) => column === index ? first : column === index + 1 ? pair - first : share);
      this.draw(next);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('lostpointercapture', () => {
      handle.removeEventListener('pointermove', move);
      const pos = this.getPos();
      if (pos !== undefined && next !== start) this.view.dispatch(this.view.state.tr.setNodeAttribute(pos, 'widths', next.map(share => Math.round(share * 10) / 10)));
    }, { once: true });
  }

  update(node: DocumentNode) {
    if (node.type !== this.node.type) return false;
    this.node = node;
    this.draw();
    return true;
  }
  stopEvent = (event: Event) => (event.target as HTMLElement).classList?.contains('doc-column-handle') ?? false;
  ignoreMutation = (mutation: { type: string; target: globalThis.Node }) => mutation.type !== 'selection' && !this.contentDOM.contains(mutation.target);
}

const ContractTable = Table.extend({
  group: 'flow',
  addAttributes: () => ({
    border: { default: true, parseHTML: element => element.dataset.border !== 'false', renderHTML: attrs => ({ 'data-border': String(attrs.border !== false) }) },
    widths: { default: null, parseHTML: element => element.dataset.widths?.split(',').map(Number) ?? null, renderHTML: attrs => attrs.widths ? { 'data-widths': attrs.widths.join(',') } : {} },
  }),
  renderHTML: ({ HTMLAttributes }) => ['table', HTMLAttributes, ['tbody', 0]],
  addNodeView: () => ({ node, view, getPos }) => new ContractTableView(node, view, getPos),
});
// Ô gộp không in được trên PDF nên bảng dán từ nơi khác được tách ô.
const cellAttributes = () => ({
  colspan: { default: 1, parseHTML: () => 1, rendered: false },
  rowspan: { default: 1, parseHTML: () => 1, rendered: false },
  colwidth: { default: null, parseHTML: () => null, rendered: false },
});

/** Thêm hoặc xóa cột mà giữ tỷ lệ của các cột còn lại. */
export function changeColumn(editor: Editor, action: 'add' | 'delete') {
  const table = activeBlock(editor.state);
  if (table?.node.type.name !== 'table') return;
  const { $from } = editor.state.selection;
  const cellDepth = [...Array($from.depth + 1).keys()].reverse().find(depth => ['tableCell', 'tableHeader'].includes($from.node(depth).type.name));
  const column = cellDepth ? $from.index(cellDepth - 1) : 0;
  const shares = columnShares(table.node.attrs.widths, table.node.firstChild!.childCount);
  const widths = action === 'delete' ? shares.filter((_, index) => index !== column) : shares.flatMap((share, index) => index === column ? [share / 2, share / 2] : [share]);
  const chain = editor.chain().focus();
  (action === 'add' ? chain.addColumnAfter() : chain.deleteColumn()).command(({ tr }) => {
    if (tr.doc.nodeAt(table.pos)?.type.name === 'table' && widths.length) tr.setNodeAttribute(table.pos, 'widths', widths.map(share => Math.round(share * 10) / 10));
    return true;
  }).run();
}

// ---------- Khối của hợp đồng ----------

const frameClass = (selected: boolean) => `doc-block${selected ? ' is-selected' : ''}`;
const ProductTableNode = Node.create({
  name: 'productTable',
  group: 'contractBlock',
  atom: true,
  draggable: true,
  addAttributes: () => ({ columns: { default: null, parseHTML: element => element.dataset.columns?.split(',') ?? null, renderHTML: attrs => attrs.columns ? { 'data-columns': attrs.columns.join(',') } : {} } }),
  parseHTML: () => [{ tag: 'div[data-block="products"]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-block': 'products' })],
  addNodeView: () => ReactNodeViewRenderer(({ node, selected }: NodeViewProps) => <NodeViewWrapper className={frameClass(selected)} data-drag-handle="">
    <ProductTable columns={node.attrs.columns} products={SAMPLE_PRODUCTS} />
  </NodeViewWrapper>),
});

const SignatureNode = Node.create({
  name: 'signatureBlock',
  group: 'contractBlock',
  atom: true,
  draggable: true,
  addAttributes: () => ({
    order: { default: 'storeFirst', parseHTML: element => element.dataset.order ?? 'storeFirst', renderHTML: attrs => ({ 'data-order': attrs.order }) },
    storeTitle: { default: null, parseHTML: element => element.dataset.storeTitle ?? null, renderHTML: attrs => attrs.storeTitle ? { 'data-store-title': attrs.storeTitle } : {} },
    customerTitle: { default: null, parseHTML: element => element.dataset.customerTitle ?? null, renderHTML: attrs => attrs.customerTitle ? { 'data-customer-title': attrs.customerTitle } : {} },
  }),
  parseHTML: () => [{ tag: 'div[data-block="signature"]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-block': 'signature' })],
  addNodeView: () => ReactNodeViewRenderer(({ node, selected }: NodeViewProps) => <NodeViewWrapper className={frameClass(selected)} data-drag-handle="">
    <SignatureBlock attrs={node.attrs} employeeName="[Họ tên nhân viên]" customerName="[Họ tên khách hàng]" employeeSignature={<span className="doc-hint">Nhân viên ký tại đây</span>} customerSignature={<span className="doc-hint">Khách ký tại đây</span>} />
  </NodeViewWrapper>),
});

const TermsSection = Node.create({
  name: 'termsSection',
  group: 'contractBlock',
  content: '(block|flow)+',
  isolating: true,
  parseHTML: () => [{ tag: 'section[data-block="terms"]' }],
  renderHTML: () => ['section', { 'data-block': 'terms', class: 'doc-terms' }, 0],
});

const PageBreak = Node.create({
  name: 'pageBreak',
  group: 'flow',
  atom: true,
  parseHTML: () => [{ tag: 'div[data-block="page-break"]' }],
  renderHTML: () => ['div', { 'data-block': 'page-break', class: 'doc-break-mark' }],
});

export const contractExtensions = [
  Node.create({ name: 'doc', topNode: true, content: '(block|flow|contractBlock)+' }),
  StarterKit.configure({
    document: false, blockquote: false, code: false, codeBlock: false, horizontalRule: false, strike: false, link: false, trailingNode: false,
    heading: { levels: [1, 2] }, dropcursor: { color: 'var(--color-brand-highlight)', width: 2 },
  }),
  BlockFormat, FontSize, Field,
  ContractTable, TableRow, TableHeader.extend({ addAttributes: cellAttributes }), TableCell.extend({ addAttributes: cellAttributes }),
  ProductTableNode, SignatureNode, TermsSection, PageBreak, PageBreaks,
];

// ---------- Lệnh trên khối ----------

export interface ActiveBlock { node: DocumentNode; pos: number }

/** Khối đang chọn: bảng sản phẩm, chữ ký, bảng chứa con trỏ hoặc phần điều khoản. */
export function activeBlock(state: EditorState): ActiveBlock | null {
  const { selection } = state;
  if (selection instanceof NodeSelection && !selection.node.isInline) return { node: selection.node, pos: selection.from };
  const { $from } = selection;
  for (const name of ['table', 'termsSection'])
    for (let depth = $from.depth; depth > 0; depth--)
      if ($from.node(depth).type.name === name) return { node: $from.node(depth), pos: $from.before(depth) };
  return null;
}

export function moveBlock(editor: Editor, block: ActiveBlock, direction: -1 | 1) {
  const $pos = editor.state.doc.resolve(block.pos);
  const index = $pos.index();
  const neighbour = $pos.parent.maybeChild(index + direction);
  if (!neighbour) return;
  const target = direction < 0 ? block.pos - neighbour.nodeSize : block.pos + neighbour.nodeSize;
  const offset = editor.state.selection.from - block.pos;
  const tr = editor.state.tr.delete(block.pos, block.pos + block.node.nodeSize).insert(target, block.node);
  tr.setSelection(block.node.isAtom ? NodeSelection.create(tr.doc, target) : TextSelection.near(tr.doc.resolve(target + offset)));
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
}

export function deleteBlock(editor: Editor, block: ActiveBlock) {
  editor.chain().focus().command(({ tr }) => { tr.delete(block.pos, block.pos + block.node.nodeSize); return true; }).run();
}

/** Chèn trường tại con trỏ, giữ định dạng của chữ đang gõ. */
export function insertField(editor: Editor, key: string) {
  const { selection, schema, tr } = editor.state;
  const node = schema.nodes.field.create({ key });
  const block = activeBlock(editor.state);
  if (selection instanceof NodeSelection && !selection.node.isInline && block) {
    const at = block.pos + block.node.nodeSize;
    tr.insert(at, schema.nodes.paragraph.create({ indent: true }, node)).setSelection(TextSelection.create(tr.doc, at + 2));
  } else tr.replaceSelectionWith(node, true);
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
}

export type InsertableBlock = 'productTable' | 'termsSection' | 'signatureBlock' | 'table' | 'pageBreak';

/** Chèn khối sau đoạn đang soạn; đoạn trống thì được thay bằng khối. */
export function insertBlock(editor: Editor, type: InsertableBlock) {
  const { selection, schema, doc, tr } = editor.state;
  const { paragraph, tableRow, tableCell, tableHeader } = schema.nodes;
  const empty = () => paragraph.create({ indent: type === 'termsSection' });
  const node = type === 'table'
    ? schema.nodes.table.create(null, [0, 1, 2].map(row => tableRow.create(null, [0, 1, 2].map(() => (row === 0 ? tableHeader : tableCell).create(null, empty())))))
    : schema.nodes[type].create(null, type === 'termsSection' ? empty() : undefined);
  const { $from, $to } = selection;
  // Bảng và ngắt trang đặt được trong phần điều khoản; các khối của hợp đồng nằm ngoài.
  const depth = $from.depth === 0 ? 0 : (type === 'table' || type === 'pageBreak') && $from.node(1).type.name === 'termsSection' && $from.depth > 1 ? 2 : 1;
  const current = depth ? $from.node(depth) : null;
  const replace = current?.type === paragraph && current.content.size === 0 && $from.node(depth - 1).childCount > 1;
  const at = replace ? $from.before(depth) : depth ? $to.after(Math.min(depth, $to.depth)) : selection.to;
  if (replace) tr.delete(at, at + current!.nodeSize);
  tr.insert(at, node);
  tr.setSelection(node.isAtom ? NodeSelection.create(tr.doc, at) : TextSelection.near(tr.doc.resolve(at + 1)));
  // Sau khối cuối tài liệu cần một đoạn để gõ tiếp.
  if (type !== 'signatureBlock' && at + node.nodeSize >= doc.content.size + (replace ? node.nodeSize - current!.nodeSize : node.nodeSize)) tr.insert(tr.doc.content.size, paragraph.create({ indent: true }));
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
}
