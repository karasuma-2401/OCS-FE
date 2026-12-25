import type { ReactNode } from 'react';
import type { Editor } from '@tiptap/react';
import { AlertBanner, Combobox, Input } from '@/components/shared';
import { LAYOUT_MEASURES, layoutStandardNotes, standardLayout, type ContractLayout, type LayoutMeasure } from '@/utils/contractLayout';
import { useDocumentState } from './DocumentToolbar';

const STYLES = [{ value: 'text', label: 'Nội dung' }, { value: 'title', label: 'Tên hợp đồng' }, { value: 'section', label: 'Đề mục' }];
const RULES = [{ value: '', label: 'Không kẻ' }, { value: 'text', label: 'Dài bằng chữ' }, { value: 'short', label: 'Ngắn' }];
const SPACINGS = [0, 2, 4, 6, 8, 10, 12, 18];

/** Giữ lại giá trị đang dùng dù không nằm trong danh sách gợi ý. */
const measureOptions = (values: number[], current: number, unit: string) => [...new Set([...values, current])].sort((a, b) => a - b)
  .map(value => ({ value: String(value), label: `${value.toLocaleString('vi-VN')}${unit && ` ${unit}`}` }));

function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return <section className="space-y-3 border-t border-border pt-4 first:border-t-0 first:pt-0" aria-label={title}>
    <div>
      <h3 className="text-sm font-bold text-brand-ink">{title}</h3>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </div>
    <div className="grid grid-cols-2 items-end gap-3">{children}</div>
  </section>;
}

function Check({ label, checked, disabled, title, onChange }: { label: string; checked: boolean; disabled: boolean; title?: string; onChange: (checked: boolean) => void }) {
  return <label title={title} className="col-span-2 inline-flex cursor-pointer items-center gap-2 text-sm text-ink has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60">
    <input type="checkbox" className="size-4 accent-brand-highlight" checked={checked} disabled={disabled} onChange={event => onChange(event.target.checked)} />{label}
  </label>;
}

interface Props {
  editor: Editor;
  layout: ContractLayout;
  errors: Partial<Record<LayoutMeasure, string>>;
  disabled: boolean;
  onLayout: (patch: Partial<ContractLayout>) => void;
}

/** Định dạng ít dùng hơn thanh công cụ: đoạn đang chọn, chữ của cả hợp đồng và trang giấy. */
export function ContractFormatPanel({ editor, layout, errors, disabled, onLayout }: Props) {
  const state = useDocumentState(editor);
  const notes = layoutStandardNotes(layout);
  const noText = disabled || !state.text;
  const run = () => editor.chain().focus();
  const setBlock = (attrs: Record<string, unknown>) => run().updateAttributes('paragraph', attrs).updateAttributes('heading', attrs).run();

  const commonSpacing = state.inCell ? 0 : layout.paragraphSpacing;
  const spacing = state.spacing ?? commonSpacing;
  const setSpacing = (value: number) => {
    if (!state.whole) { setBlock({ spacing: state.single && value === commonSpacing ? null : value }); return; }
    // Chọn cả hợp đồng (Ctrl+A) thì đổi khoảng cách của mẫu; chữ trong bảng giữ nguyên.
    run().command(({ tr }) => {
      tr.doc.descendants((node, position) => {
        if (node.type.name === 'table') return false;
        if (node.isTextblock && node.attrs.spacing != null) tr.setNodeAttribute(position, 'spacing', null);
      });
      return true;
    }).run();
    onLayout({ paragraphSpacing: value });
  };
  const margin = (key: LayoutMeasure) => {
    const { label, unit, allowed } = LAYOUT_MEASURES[key];
    return <Input label={`${label} (${unit})`} type="number" step="any" min={allowed[0]} max={allowed[1]} disabled={disabled} value={Number.isFinite(layout[key]) ? layout[key] : ''}
      error={errors[key]} onChange={event => onLayout({ [key]: event.target.value === '' ? NaN : Number(event.target.value) })} />;
  };

  return <>
    {notes.length > 0 && <AlertBanner variant="warning" title="Khác thể thức Nghị định 30/2020/NĐ-CP" description={`Thể thức chuẩn: ${notes.join('; ')}.`}
      action={{ label: 'Đặt về thể thức chuẩn', onClick: () => onLayout(standardLayout()) }} />}
    <Group title="Đoạn văn" hint="Cho đoạn đang chọn. Bấm Ctrl+A để chọn cả hợp đồng.">
      <Combobox label="Kiểu đoạn" className="col-span-2" options={STYLES} value={state.style} disabled={noText}
        onChange={value => { if (value === 'text') run().setParagraph().run(); else run().setHeading({ level: value === 'title' ? 1 : 2 }).run(); }} />
      <Combobox label="Cách đoạn sau" value={String(spacing)} disabled={noText} options={measureOptions(SPACINGS, spacing, 'pt')} onChange={value => setSpacing(Number(value))} />
      <Combobox label="Kẻ dưới chữ" value={state.rule} disabled={noText || state.heading} options={RULES} onChange={value => setBlock({ rule: value || null })} />
      <Check label="Thụt đầu dòng" checked={state.indent} disabled={noText || state.heading} onChange={indent => setBlock({ indent })} />
      <Check label="Ẩn dòng khi trường trống" title={state.hasField ? undefined : 'Chỉ dùng cho dòng có trường'} checked={state.hideEmpty} disabled={noText || !state.hasField} onChange={hideEmpty => setBlock({ hideEmpty })} />
    </Group>
    <Group title="Chữ" hint="Cho cả hợp đồng.">
      <Combobox label="Giãn dòng" value={String(layout.lineSpacing)} disabled={disabled} options={measureOptions([1, 1.15, 1.2, 1.3, 1.5, 2], layout.lineSpacing, '')} onChange={value => onLayout({ lineSpacing: Number(value) })} />
      <Combobox label="Độ thụt đầu dòng" value={String(layout.firstLineIndent)} disabled={disabled} options={measureOptions([0, 5, 10, 12.7, 15], layout.firstLineIndent, 'mm')} onChange={value => onLayout({ firstLineIndent: Number(value) })} />
    </Group>
    <Group title="Trang giấy">
      {margin('marginTop')}{margin('marginBottom')}{margin('marginLeft')}{margin('marginRight')}
      <Combobox label="Số trang" className="col-span-2" value={layout.showPageNumbers ? 'yes' : 'no'} disabled={disabled} onChange={value => onLayout({ showPageNumbers: value === 'yes' })}
        options={[{ value: 'yes', label: 'In từ trang 2' }, { value: 'no', label: 'Không in' }]} />
    </Group>
  </>;
}
