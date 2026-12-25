import { useEffect, useId, useRef, useState, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { ArrowLeft, Printer } from 'lucide-react';
import { AlertBanner, Badge, Button, Card, Combobox, FolderTabs, Input, Modal } from '@/components/shared';
import { createContractTemplate, updateContractTemplate, type ContractTemplate } from '@/api/contracts';
import { parseProblemDetails } from '@/api/auth';
import { ContractTermsRichText, FEE_RATE_TOKEN } from '@/components/shop/ContractTermsRichText';
import { printContractSheet } from '@/components/shop/printContractSheet';
import { actionColors } from '@/components/shop/CatalogManagement';
import { useToast } from '@/context/ToastContext';
import {
  DEFAULT_CONTRACT_LAYOUT, LAYOUT_MEASURES, layoutMeasureErrors, layoutStandardNotes, resolveContractLayout,
  type ContractLayout, type LayoutMeasure,
} from '@/utils/contractLayout';
import { ContractTemplatePreview, TEMPLATE_PREVIEW_ID } from './ContractTemplatePreview';

const MAX_TERMS = 5800;
type Tab = 'content' | 'layout';
type Errors = Partial<Record<'name' | 'title' | 'organizationName' | 'defaultTermDays' | 'defaultTerms' | LayoutMeasure, string>>;
const tabs = [{ id: 'content', label: 'Nội dung' }, { id: 'layout', label: 'Trình bày' }] as const;

/** Phần thể thức; thông tin cửa hàng và căn cứ pháp lý thuộc nội dung nên không bị đặt lại. */
const FORMAT_KEYS = ['fontFamily', 'fontSize', 'lineSpacing', 'paragraphSpacing', 'firstLineIndent', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight',
  'textAlign', 'nationalHeader', 'numberPosition', 'datePosition', 'productsPosition', 'signatureOrder', 'showPageNumbers'] as const satisfies readonly (keyof ContractLayout)[];
const standardFormat = Object.fromEntries(FORMAT_KEYS.map(key => [key, DEFAULT_CONTRACT_LAYOUT[key]])) as Pick<ContractLayout, typeof FORMAT_KEYS[number]>;

const numberOptions = (values: number[], unit = '') => values.map(value => ({ value: String(value), label: `${value.toLocaleString('vi-VN')}${unit}` }));
/** Giữ lại giá trị đã lưu dù không nằm trong danh sách gợi ý. */
const withCurrent = (values: number[], current: number) => values.includes(current) || !Number.isFinite(current) ? values : [...values, current].sort((a, b) => a - b);

function TextArea({ label, helperText, ...props }: { label: string; helperText?: ReactNode } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return <div className="flex flex-col gap-2">
    <label htmlFor={id} className="text-xs font-medium leading-normal text-ink">{label}</label>
    <textarea id={id} {...props} className="w-full rounded-control border border-border bg-paper px-3.5 py-2.5 text-sm leading-normal text-ink outline-none transition-colors hover:border-brand-lavender focus:border-brand-pink-focus focus:ring-2 focus:ring-brand-pink/25 disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-70" />
    {helperText && <p className="text-xs leading-normal text-muted">{helperText}</p>}
  </div>;
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return <fieldset className="min-w-0 space-y-4 border-t border-border pt-4 first:border-t-0 first:pt-0">
    <legend className="float-left mb-3 w-full text-sm font-bold text-brand-ink">{title}</legend>
    <div className="clear-both space-y-4">{children}</div>
  </fieldset>;
}

interface Props {
  /** Mẫu đang sửa, hoặc nội dung khởi đầu khi isNew. */
  source: ContractTemplate;
  isNew: boolean;
  isActive: boolean;
  onBack: () => void;
  onSaved: (saved: ContractTemplate) => void;
  onApply: (template: ContractTemplate) => void;
  onDelete: (template: ContractTemplate) => void;
  /** Lấy bản mới nhất từ máy chủ, bỏ phần đang sửa. */
  onReload: () => void;
}

export function ContractTemplateEditor({ source, isNew, isActive, onBack, onSaved, onApply, onDelete, onReload }: Props) {
  const toast = useToast();
  const [initial] = useState<ContractTemplate>(() => ({ ...source, layout: resolveContractLayout(source.layout) }));
  const [saved, setSaved] = useState(initial);
  const [form, setForm] = useState(initial);
  const [tab, setTab] = useState<Tab>('content');
  const [errors, setErrors] = useState<Errors>({});
  const [saveError, setSaveError] = useState('');
  const [conflict, setConflict] = useState(false);
  const [saving, setSaving] = useState<'' | 'save' | 'copy'>('');
  const [leaving, setLeaving] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [invalidCount, setInvalidCount] = useState(0);

  const layout = resolveContractLayout(form.layout);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const notes = layoutStandardNotes(layout);
  const disabled = Boolean(saving);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  useEffect(() => {
    if (invalidCount) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [invalidCount]);

  const set = <K extends keyof ContractTemplate>(key: K, value: ContractTemplate[K]) => {
    setForm(current => ({ ...current, [key]: value }));
    setErrors(current => ({ ...current, [key]: undefined }));
  };
  const setLayout = (patch: Partial<ContractLayout>) => {
    setForm(current => ({ ...current, layout: { ...resolveContractLayout(current.layout), ...patch } }));
    setErrors(current => ({ ...current, ...Object.fromEntries(Object.keys(patch).map(key => [key, undefined])) }));
  };

  const validate = (): Errors => {
    const next: Errors = { ...layoutMeasureErrors(layout) };
    if (!form.name.trim()) next.name = 'Nhập tên mẫu.';
    if (!form.title.trim()) next.title = 'Nhập tên hợp đồng.';
    if (!form.organizationName.trim()) next.organizationName = 'Nhập tên cửa hàng.';
    const days = Number(form.defaultTermDays);
    if (!Number.isInteger(days) || days < 1 || days > 60) next.defaultTermDays = 'Nhập từ 1 đến 60 ngày.';
    if (!form.defaultTerms.trim()) next.defaultTerms = 'Nhập điều khoản.';
    else if (form.defaultTerms.length > MAX_TERMS) next.defaultTerms = `Điều khoản dài quá ${MAX_TERMS.toLocaleString('vi-VN')} ký tự.`;
    return next;
  };

  const save = async (mode: 'save' | 'copy') => {
    const next = validate();
    setErrors(next);
    const failed = Object.keys(next);
    if (failed.length) {
      setTab(failed.some(key => key in LAYOUT_MEASURES) && failed.every(key => key in LAYOUT_MEASURES) ? 'layout' : 'content');
      setSaveError('Kiểm tra lại các ô được đánh dấu.');
      setInvalidCount(count => count + 1);
      return;
    }
    setSaving(mode);
    setSaveError('');
    setConflict(false);
    const asNew = isNew || mode === 'copy';
    const name = form.name.trim();
    try {
      const result = asNew
        ? await createContractTemplate({ ...form, name: !isNew && name === saved.name ? `${name.slice(0, 90)} (bản sao)` : name })
        : await updateContractTemplate({ ...form, name });
      const current = { ...result, layout: resolveContractLayout(result.layout) };
      setSaved(current);
      setForm(current);
      toast.success(asNew ? `Đã lưu mẫu "${result.name}".` : `Đã lưu thay đổi của mẫu "${result.name}".`);
      onSaved(result);
    } catch (error) {
      const problem = parseProblemDetails(error);
      setConflict(problem.code === 'CONTRACT_TEMPLATE.CHANGED');
      setSaveError(problem.code === 'CONTRACT_TEMPLATE.CHANGED'
        ? 'Có người vừa sửa mẫu này. Lưu thành mẫu mới để giữ phần bạn đang sửa, hoặc tải bản mới nhất.'
        : problem.detail || problem.title || 'Không thể lưu mẫu hợp đồng. Vui lòng thử lại.');
    } finally {
      setSaving('');
    }
  };

  const measure = (key: LayoutMeasure) => {
    const { label, unit } = LAYOUT_MEASURES[key];
    return <Input label={`${label} (${unit})`} type="number" step="any" min={LAYOUT_MEASURES[key].allowed[0]} max={LAYOUT_MEASURES[key].allowed[1]} disabled={disabled}
      value={Number.isFinite(layout[key]) ? layout[key] : ''} error={errors[key]} onChange={event => setLayout({ [key]: event.target.value === '' ? NaN : Number(event.target.value) })} />;
  };
  const choice = <K extends 'fontFamily' | 'textAlign' | 'nationalHeader' | 'numberPosition' | 'datePosition' | 'productsPosition' | 'signatureOrder'>(
    key: K, label: string, options: { value: ContractLayout[K]; label: string }[]) =>
    <Combobox label={label} value={layout[key]} options={options} disabled={disabled} onChange={value => setLayout({ [key]: value })} />;

  return <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
    <form ref={formRef} noValidate onSubmit={event => { event.preventDefault(); void save('save'); }}>
      <FolderTabs tabs={tabs} value={tab} onChange={setTab} ariaLabel="Phần của mẫu hợp đồng" />
      <Card className="!rounded-tl-none !bg-surface-default !pb-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="outline" size="sm" disabled={disabled} onClick={() => dirty ? setLeaving(true) : onBack()} startIcon={<ArrowLeft size={14} aria-hidden="true" />}>Danh sách mẫu</Button>
          <Badge variant={isActive ? 'success' : 'neutral'}>{isActive ? 'Đang áp dụng' : isNew ? 'Mẫu mới' : 'Chưa áp dụng'}</Badge>
        </div>

        {tab === 'content' ? <>
          <Group title="Mẫu">
            <Input label="Tên mẫu *" maxLength={100} disabled={disabled} value={form.name} error={errors.name} onChange={event => set('name', event.target.value)} helperText="Chỉ để phân biệt các mẫu, không in trên hợp đồng." />
            <Input label="Tên hợp đồng *" maxLength={200} disabled={disabled} value={form.title} error={errors.title} onChange={event => set('title', event.target.value)} />
          </Group>
          <Group title="Bên A">
            <Input label="Tên cửa hàng *" maxLength={200} disabled={disabled} value={form.organizationName} error={errors.organizationName} onChange={event => set('organizationName', event.target.value)} />
            <Input label="Địa chỉ" maxLength={300} disabled={disabled} value={layout.organizationAddress} onChange={event => setLayout({ organizationAddress: event.target.value })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Điện thoại" maxLength={50} disabled={disabled} value={layout.organizationPhone} onChange={event => setLayout({ organizationPhone: event.target.value })} />
              <Input label="Mã số thuế" maxLength={20} disabled={disabled} value={layout.organizationTaxCode} onChange={event => setLayout({ organizationTaxCode: event.target.value })} />
            </div>
            <Input label="Địa danh ký" maxLength={100} disabled={disabled} value={layout.place} onChange={event => setLayout({ place: event.target.value })} helperText="In trước ngày tháng ký hợp đồng." />
          </Group>
          <Group title="Nội dung">
            <TextArea label="Căn cứ pháp lý" rows={3} maxLength={1000} disabled={disabled} value={layout.legalBasis} onChange={event => setLayout({ legalBasis: event.target.value })} helperText="Mỗi căn cứ một dòng." />
            <TextArea label="Lời dẫn sau thông tin hai bên" rows={2} maxLength={1000} disabled={disabled} value={form.headerText} onChange={event => set('headerText', event.target.value)} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Thời hạn mặc định (ngày) *" type="number" min={1} max={60} disabled={disabled} value={form.defaultTermDays || ''} error={errors.defaultTermDays} onChange={event => set('defaultTermDays', Number(event.target.value))} />
              <Combobox label="Khi hết hạn" disabled={disabled} value={form.defaultExpiryHandling || 'Return'} onChange={value => set('defaultExpiryHandling', value as 'Return' | 'Donate')}
                options={[{ value: 'Return', label: 'Trả lại khách hàng' }, { value: 'Donate', label: 'Quyên góp từ thiện' }]} />
            </div>
            <div>
              <p className="text-xs font-medium text-ink">Điều khoản *</p>
              <ContractTermsRichText value={form.defaultTerms} onChange={value => set('defaultTerms', value)} disabled={disabled} />
              {errors.defaultTerms ? <p role="alert" data-invalid="true" className="mt-1.5 text-xs text-state-danger">{errors.defaultTerms}</p>
                : <p className="mt-1.5 text-xs text-muted">{form.defaultTerms.length.toLocaleString('vi-VN')} / {MAX_TERMS.toLocaleString('vi-VN')} ký tự. {FEE_RATE_TOKEN} được thay bằng tỷ lệ của từng hợp đồng.</p>}
            </div>
            <TextArea label="Đoạn kết trước chữ ký" rows={2} maxLength={1000} disabled={disabled} value={form.footerText} onChange={event => set('footerText', event.target.value)} />
          </Group>
        </> : <>
          <AlertBanner variant={notes.length ? 'warning' : 'success'}
            title={notes.length ? 'Khác thể thức Nghị định 30/2020/NĐ-CP' : 'Đúng thể thức Nghị định 30/2020/NĐ-CP'}
            description={notes.length ? `Thể thức chuẩn: ${notes.join('; ')}.` : 'Phông chữ, lề trang và vị trí các phần đều trong khoảng quy định.'}
            action={notes.length ? { label: 'Đặt về thể thức chuẩn', onClick: () => setLayout(standardFormat) } : undefined} />
          <Group title="Chữ">
            <div className="grid gap-4 sm:grid-cols-2">
              {choice('fontFamily', 'Phông chữ', [{ value: 'Times New Roman', label: 'Times New Roman' }, { value: 'Arial', label: 'Arial' }])}
              <Combobox label="Cỡ chữ" value={String(layout.fontSize)} disabled={disabled} options={numberOptions(withCurrent([11, 12, 13, 14, 15], layout.fontSize), ' pt')} onChange={value => setLayout({ fontSize: Number(value) })} />
              <Combobox label="Giãn dòng" value={String(layout.lineSpacing)} disabled={disabled} options={numberOptions(withCurrent([1, 1.15, 1.2, 1.3, 1.5, 2], layout.lineSpacing))} onChange={value => setLayout({ lineSpacing: Number(value) })} />
              {choice('textAlign', 'Canh chữ', [{ value: 'justify', label: 'Đều hai lề' }, { value: 'left', label: 'Lề trái' }])}
              {measure('paragraphSpacing')}
              {measure('firstLineIndent')}
            </div>
          </Group>
          <Group title="Lề trang A4">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">{measure('marginTop')}{measure('marginBottom')}{measure('marginLeft')}{measure('marginRight')}</div>
          </Group>
          <Group title="Vị trí">
            <div className="grid gap-4 sm:grid-cols-2">
              {choice('nationalHeader', 'Quốc hiệu, Tiêu ngữ', [{ value: 'right', label: 'Bên phải' }, { value: 'center', label: 'Ở giữa trang' }])}
              {choice('numberPosition', 'Số hợp đồng', [{ value: 'header', label: 'Dưới tên cửa hàng' }, { value: 'title', label: 'Dưới tên hợp đồng' }])}
              {choice('datePosition', 'Địa danh, ngày tháng', [{ value: 'header', label: 'Dưới Quốc hiệu' }, { value: 'signature', label: 'Trên phần chữ ký' }])}
              {choice('productsPosition', 'Danh mục hàng hóa', [{ value: 'beforeTerms', label: 'Trước điều khoản' }, { value: 'afterTerms', label: 'Sau điều khoản' }])}
              {choice('signatureOrder', 'Chữ ký', [{ value: 'storeFirst', label: 'Bên A bên trái' }, { value: 'customerFirst', label: 'Bên B bên trái' }])}
              <Combobox label="Số trang" value={layout.showPageNumbers ? 'yes' : 'no'} disabled={disabled} onChange={value => setLayout({ showPageNumbers: value === 'yes' })}
                options={[{ value: 'yes', label: 'In từ trang 2' }, { value: 'no', label: 'Không in' }]} />
            </div>
          </Group>
        </>}

        <div className="z-10 -mx-4 space-y-3 sm:sticky sm:bottom-0 rounded-b-card border-t border-border bg-surface-default px-4 py-4 sm:-mx-6 sm:px-6">
          {saveError && <AlertBanner variant="error" description={saveError} onClose={() => { setSaveError(''); setConflict(false); }}
            action={conflict ? { label: 'Tải bản mới nhất', onClick: onReload } : undefined} />}
          {isActive && dirty && !saveError && <p className="text-xs text-muted">Mẫu đang áp dụng: thay đổi có hiệu lực với hợp đồng tạo sau khi lưu.</p>}
          <div className="flex flex-wrap justify-end gap-2">
            {!isNew && !isActive && <Button variant="outline" className={`mr-auto ${actionColors.stop}`} disabled={disabled} onClick={() => onDelete(saved)}>Xóa mẫu</Button>}
            {!isNew && dirty && <Button variant="outline" disabled={disabled} loading={saving === 'copy'} onClick={() => void save('copy')}>Lưu thành mẫu mới</Button>}
            {!isNew && !isActive && !dirty && <Button variant="outline" onClick={() => onApply(saved)}>Áp dụng</Button>}
            <Button type="submit" loading={saving === 'save'} disabled={disabled || (!isNew && !dirty)}>Lưu mẫu</Button>
          </div>
        </div>
      </Card>
    </form>

    <Card className="min-w-0 !bg-white xl:sticky xl:top-5" title="Xem trước" description="Dữ liệu minh họa, đổi theo nội dung đang nhập."
      actions={<Button variant="outline" size="sm" onClick={() => void printContractSheet(TEMPLATE_PREVIEW_ID, 'mẫu')} startIcon={<Printer size={14} aria-hidden="true" />}>In thử</Button>}>
      <div className="xl:max-h-[calc(100vh-10rem)] xl:overflow-y-auto"><ContractTemplatePreview template={form} /></div>
    </Card>

    {leaving && <Modal open title="Bỏ các thay đổi chưa lưu?" onClose={() => setLeaving(false)} className="max-w-lg"
      footer={<><Button variant="outline" onClick={() => setLeaving(false)}>Tiếp tục sửa</Button><Button variant="danger" onClick={onBack}>Bỏ thay đổi</Button></>}>
      <p className="text-sm text-ink">Nội dung bạn vừa sửa trong mẫu <strong>{form.name || 'mới'}</strong> sẽ mất.</p>
    </Modal>}
  </div>;
}
