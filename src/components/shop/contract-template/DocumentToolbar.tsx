import type { ReactNode } from 'react';
import { AllSelection } from '@tiptap/pm/state';
import { useEditorState, type Editor } from '@tiptap/react';
import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, ArrowDown, ArrowUp, Bold, Italic, List, ListOrdered, Redo2, Trash2, Underline, Undo2,
} from 'lucide-react';
import { Combobox } from '@/components/shared';
import { PRODUCT_COLUMNS, REQUIRED_COLUMNS, productColumns, signatureTitle } from '@/utils/contractDocument';
import { LAYOUT_MEASURES, type ContractLayout } from '@/utils/contractLayout';
import { activeBlock, changeColumn, deleteBlock, moveBlock } from './documentExtensions';

const SIZES = [9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 24];
const ALIGNS = [
  { value: 'left', label: 'Canh trái', icon: AlignLeft }, { value: 'center', label: 'Canh giữa', icon: AlignCenter },
  { value: 'right', label: 'Canh phải', icon: AlignRight }, { value: 'justify', label: 'Canh đều hai lề', icon: AlignJustify },
] as const;

function Tool({ label, active, disabled, onClick, children }: { label: string; active?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  // Giữ vùng chọn trong tài liệu khi bấm nút.
  return <button type="button" title={label} aria-label={label} aria-pressed={active} disabled={disabled} onMouseDown={event => event.preventDefault()} onClick={onClick}
    className={`inline-flex h-9 min-w-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-control px-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-highlight disabled:cursor-not-allowed disabled:opacity-40 ${active
      ? 'bg-brand-pink-light text-brand-highlight' : 'text-brand-ink enabled:hover:bg-brand-pink-surface'}`}>{children}</button>;
}
const Divider = () => <span aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-border" />;

/** Định dạng tại vùng đang chọn trong tài liệu. */
export function useDocumentState(editor: Editor) {
  return useEditorState({
    editor,
    selector: ({ editor: current }) => {
      const { selection } = current.state;
      const attrs = current.getAttributes(current.isActive('heading') ? 'heading' : 'paragraph');
      const block = activeBlock(current.state);
      const parent = block && current.state.doc.resolve(block.pos);
      const field = current.isActive('field') ? current.getAttributes('field') : null;
      let hasField = false;
      let inCell = false;
      for (let depth = selection.$from.depth; depth > 0; depth--) inCell ||= selection.$from.node(depth).type.name === 'table';
      const whole = selection instanceof AllSelection;
      selection.$from.parent.forEach(child => { hasField ||= child.type.name === 'field'; });
      return {
        style: current.isActive('heading', { level: 1 }) ? 'title' : current.isActive('heading') ? 'section' : 'text',
        size: String(parseFloat(current.getAttributes('textStyle').fontSize ?? '') || ''),
        bold: current.isActive('bold'), italic: current.isActive('italic'), underline: current.isActive('underline'),
        align: attrs.textAlign as string | null, indent: Boolean(attrs.indent), spacing: attrs.spacing as number | null | undefined,
        hideEmpty: Boolean(attrs.hideEmpty), rule: String(attrs.rule ?? ''),
        bullet: current.isActive('bulletList'), ordered: current.isActive('orderedList'), heading: current.isActive('heading'),
        text: selection.$from.parent.isTextblock || whole, hasField, inCell, whole,
        single: !whole && selection.$from.sameParent(selection.$to), field: field && { upper: Boolean(field.upper) },
        canUndo: current.can().undo(), canRedo: current.can().redo(),
        block: block?.node.type.name ?? null, blockAttrs: block?.node.attrs ?? {},
        canMoveUp: Boolean(parent && parent.index() > 0), canMoveDown: Boolean(parent && parent.index() < parent.parent.childCount - 1),
        headerRow: block?.node.type.name === 'table' && block.node.firstChild?.firstChild?.type.name === 'tableHeader',
      };
    },
  });
}

/** Các thao tác hay dùng khi soạn; phần còn lại nằm ở tab Định dạng. */
export function DocumentToolbar({ editor, layout, disabled, onLayout }: { editor: Editor; layout: ContractLayout; disabled: boolean; onLayout: (patch: Partial<ContractLayout>) => void }) {
  const state = useDocumentState(editor);
  const run = () => editor.chain().focus();
  // Tên hợp đồng luôn lớn hơn chữ của mẫu 1 pt.
  const commonSize = state.style === 'title' ? layout.fontSize + 1 : layout.fontSize;
  const size = Number(state.size) || commonSize;
  const align = state.align ?? (state.style === 'title' ? 'center' : state.style === 'section' || state.inCell ? 'left' : layout.textAlign);
  const setSize = (value: number) => {
    const [min, max] = LAYOUT_MEASURES.fontSize.allowed;
    // Chọn cả hợp đồng (Ctrl+A) thì đổi cỡ chữ của mẫu, để chữ thêm sau này cũng theo.
    const common = state.whole && value >= min && value <= max;
    if (common || state.single && value === commonSize) run().unsetMark('textStyle').run();
    else run().setMark('textStyle', { fontSize: `${value}pt` }).run();
    if (common) onLayout({ fontSize: value });
  };
  const setAlign = (value: string) => {
    const attrs = { textAlign: value, ...(value === 'center' || value === 'right' ? { indent: false } : {}) };
    run().updateAttributes('paragraph', attrs).updateAttributes('heading', attrs).run();
  };

  return <div className="flex flex-wrap items-center gap-0.5 px-3 py-2" role="toolbar" aria-label="Định dạng hợp đồng">
    <Tool label="Hoàn tác (Ctrl+Z)" disabled={disabled || !state.canUndo} onClick={() => run().undo().run()}><Undo2 size={16} aria-hidden="true" /></Tool>
    <Tool label="Làm lại (Ctrl+Y)" disabled={disabled || !state.canRedo} onClick={() => run().redo().run()}><Redo2 size={16} aria-hidden="true" /></Tool>
    <Divider />
    <Combobox size="sm" className="w-38" ariaLabel="Phông chữ của hợp đồng" value={layout.fontFamily} disabled={disabled} onChange={value => onLayout({ fontFamily: value as ContractLayout['fontFamily'] })}
      options={[{ value: 'Times New Roman', label: 'Times New Roman' }, { value: 'Arial', label: 'Arial' }]} />
    <Combobox size="sm" className="ml-1 w-22" ariaLabel="Cỡ chữ" value={String(size)} disabled={disabled || !state.text} onChange={value => setSize(Number(value))}
      options={[...new Set([...SIZES, size])].sort((a, b) => a - b).map(value => ({ value: String(value), label: `${value.toLocaleString('vi-VN')} pt` }))} />
    <Divider />
    <Tool label="In đậm (Ctrl+B)" active={state.bold} disabled={disabled || !state.text} onClick={() => run().toggleBold().run()}><Bold size={16} aria-hidden="true" /></Tool>
    <Tool label="In nghiêng (Ctrl+I)" active={state.italic} disabled={disabled || !state.text} onClick={() => run().toggleItalic().run()}><Italic size={16} aria-hidden="true" /></Tool>
    <Tool label="Gạch chân (Ctrl+U)" active={state.underline} disabled={disabled || !state.text} onClick={() => run().toggleUnderline().run()}><Underline size={16} aria-hidden="true" /></Tool>
    <Divider />
    {ALIGNS.map(({ value, label, icon: Icon }) => <Tool key={value} label={label} active={state.text && align === value} disabled={disabled || !state.text}
      onClick={() => setAlign(value)}><Icon size={16} aria-hidden="true" /></Tool>)}
    <Divider />
    <Tool label="Danh sách gạch đầu dòng" active={state.bullet} disabled={disabled || !state.text} onClick={() => run().toggleBulletList().run()}><List size={16} aria-hidden="true" /></Tool>
    <Tool label="Danh sách đánh số" active={state.ordered} disabled={disabled || !state.text} onClick={() => run().toggleOrderedList().run()}><ListOrdered size={16} aria-hidden="true" /></Tool>
  </div>;
}

/** Lựa chọn của khối đang chọn, nổi ở cuối khung soạn. */
export function BlockToolbar({ editor, disabled }: { editor: Editor; disabled: boolean }) {
  const state = useDocumentState(editor);
  if (!state.field && !state.block) return null;
  const run = () => editor.chain().focus();
  const setNode = (attrs: Record<string, unknown>) => {
    const block = activeBlock(editor.state);
    if (!block) return;
    // Đổi từng thuộc tính để khối vẫn đang được chọn.
    const tr = editor.state.tr;
    for (const [name, value] of Object.entries(attrs)) tr.setNodeAttribute(block.pos, name, value);
    editor.view.dispatch(tr);
  };
  const withBlock = (action: (block: NonNullable<ReturnType<typeof activeBlock>>) => void) => () => { const block = activeBlock(editor.state); if (block) action(block); };
  const columns: string[] = productColumns(state.blockAttrs.columns).map(column => column.key);

  const blockTools = (name: string) => <>
    <Divider />
    <Tool label={`Chuyển ${name} lên`} disabled={disabled || !state.canMoveUp} onClick={withBlock(block => moveBlock(editor, block, -1))}><ArrowUp size={16} aria-hidden="true" /></Tool>
    <Tool label={`Chuyển ${name} xuống`} disabled={disabled || !state.canMoveDown} onClick={withBlock(block => moveBlock(editor, block, 1))}><ArrowDown size={16} aria-hidden="true" /></Tool>
    <Tool label={`Xóa ${name}`} disabled={disabled} onClick={withBlock(block => deleteBlock(editor, block))}><Trash2 size={16} aria-hidden="true" /></Tool>
  </>;

  return <div role="toolbar" aria-label="Khối đang chọn" className="absolute bottom-[calc(100%+0.75rem)] left-1/2 flex w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2 flex-wrap items-center gap-x-1 rounded-control border border-border bg-white px-3 py-1.5 text-xs text-ink shadow-card">
      {state.field ? <>
        <strong className="mr-1">Trường</strong>
        <Tool label="In hoa nội dung của trường" active={state.field.upper} disabled={disabled} onClick={() => run().updateAttributes('field', { upper: !state.field?.upper }).run()}>IN HOA</Tool>
        <Tool label="Gỡ trường khỏi tài liệu" disabled={disabled} onClick={() => run().deleteSelection().run()}><Trash2 size={16} aria-hidden="true" /></Tool>
      </> : state.block === 'productTable' ? <>
        <strong className="mr-1">Cột in ra</strong>
        {PRODUCT_COLUMNS.map(column => <label key={column.key} className="inline-flex h-9 cursor-pointer items-center gap-1.5 px-1.5 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60">
          <input type="checkbox" className="size-4 accent-brand-highlight" checked={columns.includes(column.key)} disabled={disabled || REQUIRED_COLUMNS.includes(column.key)}
            onChange={event => setNode({ columns: PRODUCT_COLUMNS.map(item => item.key).filter(item => item === column.key ? event.target.checked : columns.includes(item)) })} />
          {column.label}
        </label>)}
        {blockTools('bảng sản phẩm')}
      </> : state.block === 'signatureBlock' ? <>
        <strong className="mr-1">Chữ ký</strong>
        {(['store', 'customer'] as const).map(side => <input key={`${side}-${signatureTitle(state.blockAttrs, side)}`} type="text" maxLength={60} disabled={disabled} aria-label={side === 'store' ? 'Tên bên cửa hàng' : 'Tên bên khách hàng'}
          className="h-9 w-36 rounded-control border border-border bg-paper px-2.5 outline-none focus:border-brand-pink-focus focus:ring-2 focus:ring-brand-pink/25"
          defaultValue={signatureTitle(state.blockAttrs, side)} onBlur={event => { if (event.target.value.trim() !== signatureTitle(state.blockAttrs, side)) setNode({ [`${side}Title`]: event.target.value.trim() || null }); }} />)}
        <Combobox size="sm" className="w-40" ariaLabel="Thứ tự chữ ký" disabled={disabled} value={String(state.blockAttrs.order)} onChange={value => setNode({ order: value })}
          options={[{ value: 'storeFirst', label: 'Cửa hàng bên trái' }, { value: 'customerFirst', label: 'Khách bên trái' }]} />
        {blockTools('phần chữ ký')}
      </> : state.block === 'pageBreak' ? <><strong>Ngắt trang</strong>{blockTools('ngắt trang')}</>
      : <>
        {state.block === 'table' && <>
          <strong className="mr-1">Bảng</strong>
          <Tool label="Thêm dòng bên dưới" disabled={disabled} onClick={() => run().addRowAfter().run()}>+ Dòng</Tool>
          <Tool label="Xóa dòng đang chọn" disabled={disabled} onClick={() => run().deleteRow().run()}>− Dòng</Tool>
          <Tool label="Thêm cột bên phải" disabled={disabled} onClick={() => changeColumn(editor, 'add')}>+ Cột</Tool>
          <Tool label="Xóa cột đang chọn" disabled={disabled} onClick={() => changeColumn(editor, 'delete')}>− Cột</Tool>
          <Tool label="Kẻ khung bảng" active={state.blockAttrs.border !== false} disabled={disabled} onClick={() => setNode({ border: state.blockAttrs.border === false })}>Kẻ khung</Tool>
          <Tool label="Lặp dòng đầu bảng ở mỗi trang" active={state.headerRow} disabled={disabled} onClick={() => run().toggleHeaderRow().run()}>Dòng tiêu đề</Tool>
          {blockTools('bảng')}
        </>}
        {state.block === 'termsSection' && <><strong>Phần điều khoản</strong>{blockTools('phần điều khoản')}</>}
      </>}
    </div>;
}
