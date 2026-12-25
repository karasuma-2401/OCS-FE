import { useEffect, useRef, useState, type RefObject } from 'react';
import { ExternalLink, FileText } from 'lucide-react';
import { useBlocker } from 'react-router-dom';
import { EditorContent, useEditor } from '@tiptap/react';
import { AlertBanner, Badge, Button, Card, DataTableCard, ErrorState, FolderTabs, Input, Modal } from '@/components/shared';
import { createContractTemplate, getContractDefaults, listContractFields, previewManagedTemplate, updateContractTemplate, type ContractTemplate } from '@/api/contracts';
import { parseProblemDetails } from '@/api/auth';
import { actionColors } from '@/components/shop/CatalogManagement';
import { documentStyle } from '@/components/shop/contract-document/ContractDocumentBody';
import { useToast } from '@/context/ToastContext';
import { contractNodes, missingContractParts, sampleFieldValues, type ContractField, type ContractNode } from '@/utils/contractDocument';
import { DEFAULT_CONTRACT_LAYOUT, layoutMeasureErrors, resolveContractLayout, type ContractLayout, type LayoutMeasure } from '@/utils/contractLayout';
import { ContractFieldsModal } from './ContractFieldsModal';
import { ContractFormatPanel } from './ContractFormatPanel';
import { ContractInsertPanel } from './ContractInsertPanel';
import { BlockToolbar, DocumentToolbar } from './DocumentToolbar';
import { contractExtensions, showFields } from './documentExtensions';
import { PX_PER_MM } from './pageBreaks';
import './documentEditor.css';

const A4_WIDTH = 210 * PX_PER_MM;
/** Chừa chỗ cho thanh công cụ và thanh trạng thái đang ghim khi cuộn tới con trỏ. */
const CARET_ROOM = { top: 140, right: 0, bottom: 90, left: 0 };
const SIDE_GAP = 12;
/** Gắn vào điều hướng đã xong việc (vừa lưu, vừa xóa) để không hỏi lại về thay đổi chưa lưu. */
export const LEAVE_WITHOUT_ASKING = { leaveWithoutAsking: true };
type Tab = 'insert' | 'format';
type Errors = Partial<Record<'name' | LayoutMeasure, string>>;
const tabs = [{ id: 'insert', label: 'Chèn' }, { id: 'format', label: 'Định dạng' }] as const;

/** Cột bên đi theo khi cuộn trang. Cột cao hơn màn hình thì cuộn hết cột rồi mới đứng yên, nên không cần thanh cuộn riêng. */
function useFollowScroll(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const panel = ref.current;
    if (!panel) return;
    let last = window.scrollY;
    let top = SIDE_GAP;
    const follow = () => {
      const lowest = Math.min(SIDE_GAP, window.innerHeight - panel.offsetHeight - SIDE_GAP);
      top = Math.min(SIDE_GAP, Math.max(lowest, top - (window.scrollY - last)));
      last = window.scrollY;
      panel.style.top = `${top}px`;
    };
    follow();
    const observer = new ResizeObserver(follow);
    observer.observe(panel);
    window.addEventListener('scroll', follow, { passive: true });
    window.addEventListener('resize', follow);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', follow);
      window.removeEventListener('resize', follow);
    };
  }, [ref]);
}

interface Props {
  /** Mẫu đang sửa, hoặc nội dung khởi đầu khi isNew. */
  source: ContractTemplate;
  isNew: boolean;
  isActive: boolean;
  /** `leaving`: người dùng đang rời trang soạn, không mở lại mẫu vừa lưu. */
  onSaved: (saved: ContractTemplate, leaving: boolean) => void;
  onApply: (template: ContractTemplate) => void;
  onDelete: (template: ContractTemplate) => void;
  onDuplicate: (template: ContractTemplate) => void;
  /** Lấy bản mới nhất từ máy chủ, bỏ phần đang sửa. */
  onReload: () => void;
}

/** Soạn hợp đồng trực tiếp trên tờ A4: chữ gõ thẳng vào trang, dữ liệu thay đổi được chèn bằng trường. */
export function ContractTemplateEditor(props: Props) {
  if (!props.source.content) return <Card className="!bg-white">
    <ErrorState title="Chưa mở được trang soạn" description="Máy chủ đang chạy phiên bản cũ, chưa có trang soạn hợp đồng. Hãy cập nhật máy chủ rồi thử lại." onRetry={props.onReload} />
  </Card>;
  return <DocumentEditor {...props} content={props.source.content} />;
}

function DocumentEditor({ source, content: initialContent, isNew, isActive, onSaved, onApply, onDelete, onDuplicate, onReload }: Props & { content: ContractNode }) {
  const toast = useToast();
  const [initial] = useState<ContractTemplate>(() => ({ ...source, layout: resolveContractLayout(source.layout) }));
  const [saved, setSaved] = useState(initial);
  const [form, setForm] = useState(initial);
  const [content, setContent] = useState(initialContent);
  const [contentDirty, setContentDirty] = useState(false);
  const [fields, setFields] = useState<ContractField[]>([]);
  const [defaults, setDefaults] = useState({ consignmentDurationDays: 30, expiryHandling: 'Return' });
  const [fieldError, setFieldError] = useState('');
  const [fieldLoad, setFieldLoad] = useState(0);
  const [managing, setManaging] = useState(false);
  const [tab, setTab] = useState<Tab>('insert');
  const [sample, setSample] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [saveError, setSaveError] = useState('');
  const [conflict, setConflict] = useState(false);
  const [saving, setSaving] = useState<'' | 'save' | 'copy' | 'pdf'>('');
  const [pdfUrl, setPdfUrl] = useState('');
  const [pages, setPages] = useState({ count: 1, height: 0 });
  const [zoom, setZoom] = useState(1);
  const canvas = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLDivElement>(null);
  const side = useRef<HTMLDivElement>(null);
  useFollowScroll(side);

  const layout = resolveContractLayout(form.layout);
  const dirty = contentDirty || JSON.stringify(form) !== JSON.stringify(saved);
  const disabled = Boolean(saving);
  const missing = missingContractParts(content);

  // Số đang gõ dở hoặc ngoài khoảng cho phép thì tạm hiện theo giá trị chuẩn.
  const shownLayout = { ...layout };
  for (const key of Object.keys(layoutMeasureErrors(layout)) as LayoutMeasure[]) shownLayout[key] = DEFAULT_CONTRACT_LAYOUT[key];
  const layoutKey = JSON.stringify(shownLayout);

  const editor = useEditor({
    extensions: contractExtensions,
    content: initialContent,
    editorProps: { scrollThreshold: CARET_ROOM, scrollMargin: CARET_ROOM, attributes: { class: 'contract-doc contract-doc-editor', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Nội dung hợp đồng', spellcheck: 'false' } },
    onUpdate: ({ editor: current }) => { setContent(current.getJSON()); setContentDirty(!current.state.doc.eq(savedDoc.current!)); },
  });
  const savedDoc = useRef(editor.state.doc);

  useEffect(() => {
    editor.storage.pageBreaks.onPages = (count, height) => setPages({ count, height });
    editor.storage.pageBreaks.refresh();
  }, [editor]);
  useEffect(() => {
    editor.storage.pageBreaks.layout = JSON.parse(layoutKey) as ContractLayout;
    editor.storage.pageBreaks.refresh();
  }, [editor, layoutKey]);
  useEffect(() => { editor.setEditable(!disabled, false); }, [editor, disabled]);

  useEffect(() => {
    let active = true;
    setFieldError('');
    listContractFields().then(list => { if (active) setFields(list); })
      .catch(error => { if (active) setFieldError(parseProblemDetails(error).detail || 'Không tải được danh sách trường.'); });
    // Chỉ dùng cho ngày kết thúc và cách xử lý trong dữ liệu mẫu, nên thiếu cũng không chặn việc soạn.
    getContractDefaults().then(value => { if (active) setDefaults(value); }).catch(() => undefined);
    return () => { active = false; };
  }, [fieldLoad]);
  useEffect(() => {
    const own = Object.fromEntries(fields.filter(field => field.id).map(field => [field.key, field.value ?? '']));
    showFields(editor, {
      labels: Object.fromEntries(fields.map(field => [field.key, field.label])),
      manual: fields.filter(field => field.id).map(field => field.key),
      samples: sample ? { ...sampleFieldValues(fields, defaults.consignmentDurationDays, defaults.expiryHandling), ...own } : null,
    });
  }, [editor, fields, sample, defaults]);

  useEffect(() => {
    if (!canvas.current) return;
    const observer = new ResizeObserver(([entry]) => setZoom(Math.min(1, entry.contentRect.width / (A4_WIDTH + 2))));
    observer.observe(canvas.current);
    return () => observer.disconnect();
  }, []);
  // Về danh sách hoặc sang trang khác khi chưa lưu thì hỏi trước; lưu xong tự đi tiếp.
  const blocker = useBlocker(({ currentLocation, nextLocation, historyAction }) => dirty
    && (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search)
    && (historyAction === 'POP' || !nextLocation.state?.leaveWithoutAsking));
  useEffect(() => { if (blocker.state === 'blocked' && !dirty) blocker.proceed(); }, [blocker, dirty]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  useEffect(() => () => { if (pdfUrl) URL.revokeObjectURL(pdfUrl); }, [pdfUrl]);

  const patch = (values: Partial<ContractTemplate>) => {
    setForm(current => ({ ...current, ...values }));
    setErrors(current => ({ ...current, ...Object.fromEntries(Object.keys(values).map(key => [key, undefined])) }));
  };
  const setLayout = (values: Partial<ContractLayout>) => {
    setForm(current => ({ ...current, layout: { ...resolveContractLayout(current.layout), ...values } }));
    setErrors(current => ({ ...current, ...Object.fromEntries(Object.keys(values).map(key => [key, undefined])) }));
  };

  // Lỗi hiện ở đầu trang, trong khi nút lưu có thể được bấm ở cuối hợp đồng.
  const fail = (message: string) => {
    setSaveError(message);
    heading.current?.scrollIntoView({ block: 'center' });
  };

  const validate = (needsName: boolean) => {
    const next: Errors = { ...layoutMeasureErrors(layout) };
    if (Object.keys(next).length) setTab('format');
    if (needsName && !form.name.trim()) next.name = 'Nhập tên mẫu.';
    setErrors(next);
    if (!Object.keys(next).length) return true;
    fail('Kiểm tra lại các ô được đánh dấu.');
    return false;
  };

  const save = async (mode: 'save' | 'copy', leaving = false) => {
    setSaveError('');
    setConflict(false);
    if (!validate(true)) return false;
    const asNew = isNew || mode === 'copy';
    if (isActive && !asNew && missing.length) {
      fail(`Mẫu đang áp dụng phải có đủ các phần. Còn thiếu: ${missing.join(', ')}.`);
      return false;
    }
    setSaving(mode);
    const name = form.name.trim();
    const { doc } = editor.state;
    const body = { ...form, content: editor.getJSON() };
    try {
      const result = asNew
        ? await createContractTemplate({ ...body, name: !isNew && name === saved.name ? `${name.slice(0, 90)} (bản sao)` : name })
        : await updateContractTemplate({ ...body, name });
      const current = { ...result, layout: resolveContractLayout(result.layout) };
      savedDoc.current = doc;
      setContentDirty(!editor.state.doc.eq(doc));
      setSaved(current);
      setForm(current);
      toast.success(asNew ? `Đã lưu mẫu "${result.name}".` : `Đã lưu thay đổi của mẫu "${result.name}".`);
      onSaved(result, leaving);
      return true;
    } catch (error) {
      const problem = parseProblemDetails(error);
      setConflict(problem.code === 'CONTRACT_TEMPLATE.CHANGED');
      fail(problem.code === 'CONTRACT_TEMPLATE.CHANGED'
        ? 'Có người vừa sửa mẫu này. Lưu thành mẫu mới để giữ phần bạn đang sửa, hoặc tải bản mới nhất.'
        : problem.detail || problem.title || 'Không thể lưu mẫu hợp đồng. Vui lòng thử lại.');
      return false;
    } finally {
      setSaving('');
    }
  };

  const showPdf = async () => {
    setSaveError('');
    if (!validate(false)) return;
    setSaving('pdf');
    try {
      setPdfUrl(URL.createObjectURL(await previewManagedTemplate({ ...form, name: form.name.trim() || 'Mẫu mới', content: editor.getJSON() })));
    } catch (error) {
      fail(parseProblemDetails(error).detail || 'Không tạo được bản PDF. Vui lòng thử lại.');
    } finally {
      setSaving('');
    }
  };

  const usedKeys = new Set([...contractNodes(content)].filter(node => node.type === 'field').map(node => String(node.attrs?.key)));

  return <div className="space-y-4">
    <Card className="!gap-3 !bg-white">
      <div ref={heading} className="flex flex-wrap items-center gap-3">
        <div className="min-w-52 flex-1"><Input aria-label="Tên mẫu" placeholder="Tên mẫu, không in trên hợp đồng" maxLength={100} disabled={disabled} value={form.name} error={errors.name} onChange={event => patch({ name: event.target.value })} /></div>
        <Badge variant={isActive ? 'success' : 'neutral'}>{isActive ? 'Đang áp dụng' : isNew ? 'Mẫu mới' : 'Chưa áp dụng'}</Badge>
        <div className="flex flex-wrap gap-2">
          {!isNew && !isActive && <Button variant="outline" size="sm" className={actionColors.stop} disabled={disabled} onClick={() => onDelete(saved)}>Xóa mẫu</Button>}
          <Button variant="outline" size="sm" disabled={disabled} loading={saving === 'pdf'} onClick={() => void showPdf()} startIcon={<FileText size={14} aria-hidden="true" />}>Xem bản PDF</Button>
          {!isNew && (dirty
            ? <Button variant="outline" size="sm" disabled={disabled} loading={saving === 'copy'} onClick={() => void save('copy')}>Lưu thành mẫu mới</Button>
            : <Button variant="outline" size="sm" disabled={disabled} onClick={() => onDuplicate(saved)}>Nhân bản</Button>)}
          {!isNew && !isActive && <Button variant="outline" size="sm" className={actionColors.reuse} disabled={disabled || dirty || missing.length > 0} title={dirty ? 'Lưu mẫu trước khi áp dụng' : missing.length ? 'Mẫu còn thiếu phần bắt buộc' : undefined} onClick={() => onApply(saved)}>Áp dụng</Button>}
          <Button size="sm" loading={saving === 'save'} disabled={disabled || (!isNew && !dirty)} onClick={() => void save('save')}>Lưu mẫu</Button>
        </div>
      </div>
      {saveError && <AlertBanner variant="error" description={saveError} onClose={() => { setSaveError(''); setConflict(false); }} action={conflict ? { label: 'Tải bản mới nhất', onClick: onReload } : undefined} />}
    </Card>

    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <DataTableCard className="min-w-0 overflow-clip !bg-white">
        <div className="z-20 border-b border-border bg-white md:sticky md:top-0">
          <DocumentToolbar editor={editor} layout={shownLayout} disabled={disabled} onLayout={setLayout} />
        </div>
        <div className="bg-surface-subtle p-3 sm:p-6">
          <div ref={canvas}>
            <div style={{ zoom }}>
              <div className="relative mx-auto box-content w-[210mm] border border-border bg-white shadow-card" style={documentStyle(shownLayout)}>
                <div style={{ padding: `${shownLayout.marginTop}mm ${shownLayout.marginRight}mm ${shownLayout.marginBottom}mm ${shownLayout.marginLeft}mm`, minHeight: `calc(${pages.height}px + ${shownLayout.marginTop + shownLayout.marginBottom}mm)` }}>
                  <EditorContent editor={editor} />
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="sticky bottom-0 z-20 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border bg-white px-4 py-2 text-xs text-muted">
          <BlockToolbar editor={editor} disabled={disabled} />
          <span className="mr-auto">{pages.count.toLocaleString('vi-VN')} trang A4{isActive && ' · Chỉ áp dụng cho hợp đồng mới'}</span>
          <div role="radiogroup" aria-label="Cách hiện trường trên hợp đồng" className="flex items-center gap-1">
            <span className="mr-1">Trường hiện bằng</span>
            {[{ value: false, label: 'Tên trường' }, { value: true, label: 'Dữ liệu mẫu' }].map(({ value, label }) => <button key={label} type="button" role="radio" aria-checked={sample === value} onClick={() => setSample(value)}
              className={`min-h-8 cursor-pointer rounded-control px-3 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-highlight ${sample === value ? 'bg-brand-pink-light text-brand-highlight' : 'text-ink hover:bg-brand-pink-surface'}`}>{label}</button>)}
          </div>
          {(isNew || dirty) && <Button size="sm" loading={saving === 'save'} disabled={disabled} onClick={() => void save('save')}>Lưu mẫu</Button>}
        </div>
      </DataTableCard>

      <div ref={side} className="min-w-0 xl:sticky">
        <FolderTabs tabs={tabs} value={tab} onChange={setTab} ariaLabel="Công cụ soạn hợp đồng" />
        <Card className="!rounded-tl-none !bg-surface-default">
          {tab === 'insert' && missing.length > 0 && <AlertBanner variant="warning" title="Chưa áp dụng được" description={`Còn thiếu: ${missing.join(', ')}.`} />}
          {tab === 'insert' && fieldError && <AlertBanner variant="error" description={fieldError} action={{ label: 'Thử lại', onClick: () => setFieldLoad(count => count + 1) }} />}
          {tab === 'insert' ? <ContractInsertPanel editor={editor} fields={fields} disabled={disabled} onManageFields={() => setManaging(true)} />
            : <ContractFormatPanel editor={editor} layout={layout} errors={errors} disabled={disabled} onLayout={setLayout} />}
        </Card>
      </div>
    </div>

    {blocker.state === 'blocked' && dirty && <Modal open title="Lưu thay đổi trước khi rời trang?" onClose={() => blocker.reset()} disabled={disabled} className="max-w-lg"
      footer={<><Button variant="outline" disabled={disabled} onClick={() => blocker.proceed()}>Không lưu</Button>
        <Button loading={saving === 'save'} disabled={disabled} onClick={() => void save('save', true).then(done => { if (!done) blocker.reset(); })}>Lưu</Button></>}>
      <p className="text-sm text-ink"><strong>{form.name.trim() || 'Mẫu mới'}</strong> có thay đổi chưa lưu.{isActive && ' Sau khi lưu, hợp đồng mới sẽ dùng nội dung này.'}</p>
    </Modal>}
    {managing && <ContractFieldsModal fields={fields} usedKeys={usedKeys} onChange={setFields} onClose={() => setManaging(false)} />}
    {pdfUrl && <Modal open title="Bản PDF với dữ liệu mẫu" onClose={() => setPdfUrl('')} className="!max-w-5xl" bodyClassName="overflow-hidden" contentClassName="!p-0"
      footer={<Button startIcon={<ExternalLink size={16} aria-hidden="true" />} onClick={() => window.open(pdfUrl, '_blank')}>Mở trong tab mới</Button>}>
      <iframe src={`${pdfUrl}#navpanes=0&view=FitH`} title="Bản PDF của mẫu hợp đồng" className="block h-[calc(100dvh-12rem)] w-full" />
    </Modal>}
  </div>;
}
