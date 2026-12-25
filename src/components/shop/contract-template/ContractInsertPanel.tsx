import { useMemo, useState } from 'react';
import { useEditorState, type Editor } from '@tiptap/react';
import { FileSignature, ListChecks, PencilLine, ScrollText, Search, SeparatorHorizontal, Settings2, Table2, Zap } from 'lucide-react';
import { Button, Input } from '@/components/shared';
import type { ContractField } from '@/utils/contractDocument';
import { fieldDragHtml, insertBlock, insertField, type InsertableBlock } from './documentExtensions';

const BLOCKS: { type: InsertableBlock; label: string; icon: typeof Table2; single: boolean }[] = [
  { type: 'productTable', label: 'Sản phẩm', icon: ListChecks, single: true },
  { type: 'termsSection', label: 'Điều khoản', icon: ScrollText, single: true },
  { type: 'signatureBlock', label: 'Chữ ký', icon: FileSignature, single: true },
  { type: 'table', label: 'Bảng', icon: Table2, single: false },
  { type: 'pageBreak', label: 'Ngắt trang', icon: SeparatorHorizontal, single: false },
];
const fold = (text: string) => text.toLocaleLowerCase('vi-VN').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

export function ContractInsertPanel({ editor, fields, disabled, onManageFields }: { editor: Editor; fields: ContractField[]; disabled: boolean; onManageFields: () => void }) {
  const [query, setQuery] = useState('');
  const present = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      const types: string[] = [];
      current.state.doc.forEach(node => types.push(node.type.name));
      return BLOCKS.filter(block => block.single && types.includes(block.type)).map(block => block.type);
    },
  });
  const shown = useMemo(() => fields.filter(field => fold(field.label).includes(fold(query.trim()))), [fields, query]);
  const manual = shown.filter(field => field.id);
  const automatic = shown.filter(field => !field.id);
  const chips = (list: ContractField[]) => <div className="flex flex-wrap gap-1.5">
    {list.map(field => {
      const empty = Boolean(field.id) && !field.value?.trim();
      return <button key={field.key} type="button" disabled={disabled} draggable={!disabled} title={empty ? 'Chưa nhập nội dung' : field.value || undefined}
        onMouseDown={event => { if (event.detail > 1) event.preventDefault(); }} onClick={() => insertField(editor, field.key)}
        onDragStart={event => { event.dataTransfer.setData('text/html', fieldDragHtml(field)); event.dataTransfer.effectAllowed = 'copy'; }}
        className={`cursor-pointer rounded-control border px-2 py-1.5 text-left text-xs text-brand-ink transition-colors focus-visible:outline-2 focus-visible:outline-brand-highlight disabled:cursor-not-allowed disabled:opacity-60 ${field.id
          ? 'border-state-warning-border bg-state-warning-soft enabled:hover:bg-state-warning-muted' : 'border-brand-lavender/60 bg-brand-pink-light enabled:hover:border-brand-pink-focus enabled:hover:bg-brand-pink-hover-soft'}`}>
        {field.label}{empty && <span className="text-state-warning"> · chưa nhập</span>}
      </button>;
    })}
  </div>;

  return <>
    <section className="space-y-3" aria-label="Khối">
      <h3 className="text-sm font-bold text-brand-ink">Khối</h3>
      <div className="grid grid-cols-2 gap-2">
        {BLOCKS.map(({ type, label, icon: Icon }) => <Button key={type} variant="outline" size="sm" className="!justify-start !px-2.5" disabled={disabled || present.includes(type)}
          title={present.includes(type) ? 'Mẫu đã có khối này' : undefined} onMouseDown={event => event.preventDefault()} onClick={() => insertBlock(editor, type)}
          startIcon={<Icon size={14} className="shrink-0" aria-hidden="true" />}>{label}</Button>)}
      </div>
    </section>

    <section className="space-y-3 border-t border-border pt-4" aria-label="Trường">
      <h3 className="text-sm font-bold text-brand-ink">Trường</h3>
      <p className="text-xs text-muted">Bấm để chèn tại con trỏ, hoặc kéo vào hợp đồng.</p>
      <Button variant="outline" size="sm" className="w-full" disabled={disabled} onClick={onManageFields} startIcon={<Settings2 size={14} aria-hidden="true" />}>Quản lý trường, dữ liệu mẫu</Button>
      <Input variant="filter" aria-label="Tìm trường" placeholder="Tìm trường" value={query} onChange={event => setQuery(event.target.value)} startAdornment={<Search size={16} aria-hidden="true" />} />
    </section>
    {manual.length > 0 && <section className="space-y-2 border-t border-border pt-4" aria-label="Trường cần nhập liệu">
      <h3 className="flex items-center gap-1.5 text-sm font-bold text-brand-ink"><PencilLine size={15} className="text-state-warning" aria-hidden="true" />Cần nhập liệu</h3>
      <p className="text-xs text-muted">Cửa hàng nhập sẵn một lần, mọi hợp đồng dùng chung.</p>
      {chips(manual)}
    </section>}
    {automatic.length > 0 && <section className="space-y-2 border-t border-border pt-4" aria-label="Trường tự động">
      <h3 className="flex items-center gap-1.5 text-sm font-bold text-brand-ink"><Zap size={15} className="text-brand-highlight" aria-hidden="true" />Tự động</h3>
      <p className="text-xs text-muted">Hệ thống điền theo từng hợp đồng.</p>
      {[...new Set(automatic.map(field => field.group))].map(group => <div key={group} className="space-y-1.5">
        <h4 className="text-xs font-semibold text-muted">{group}</h4>
        {chips(automatic.filter(field => field.group === group))}
      </div>)}
    </section>}
    {!shown.length && <p className="text-sm text-muted">Không có trường nào khớp.</p>}
  </>;
}
