import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { AlertBanner, Button, FolderTabs, Modal } from '@/components/shared';
import { deleteContractField, saveContractField, saveContractSampleValues } from '@/api/contracts';
import { parseProblemDetails } from '@/api/auth';
import { useToast } from '@/context/ToastContext';
import type { ContractField } from '@/utils/contractDocument';

type Tab = 'own' | 'samples';
/** Một dòng đang sửa; `saved` trống khi trường chưa được lưu. */
interface Row { id: number; saved?: ContractField; label: string; value: string; error?: string }
const tabs = [{ id: 'own', label: 'Cần nhập liệu' }, { id: 'samples', label: 'Dữ liệu mẫu' }] as const;

const changed = ({ saved, label, value }: Row) => saved ? label.trim() !== saved.label || value.trim() !== (saved.value ?? '') : Boolean(label.trim() || value.trim());

/** Ô nhập phủ kín ô bảng, chỉ hiện viền khi đang sửa. */
function Cell({ label, value, placeholder, maxLength, disabled, autoFocus, invalid, onChange }: {
  label: string; value: string; placeholder?: string; maxLength: number; disabled: boolean; autoFocus?: boolean; invalid?: boolean; onChange: (value: string) => void;
}) {
  return <input type="text" aria-label={label} aria-invalid={invalid || undefined} value={value} placeholder={placeholder} maxLength={maxLength} disabled={disabled} autoFocus={autoFocus} onChange={event => onChange(event.target.value)}
    className="h-11 w-full min-w-0 bg-transparent px-3 text-sm text-ink outline-none transition-colors placeholder:text-muted hover:bg-brand-pink-surface/60 focus:bg-white focus:ring-2 focus:ring-inset focus:ring-brand-pink-focus disabled:cursor-not-allowed disabled:opacity-60" />;
}

function KeyValueTable({ label, valueHeader, children }: { label: string; valueHeader: string; children: ReactNode }) {
  return <table className="w-full table-fixed border-collapse text-left" aria-label={label}>
    <thead><tr className="border-b border-border text-xs font-semibold text-muted">
      <th scope="col" className="w-[38%] border-r border-border px-3 py-2.5">Tên trường</th>
      <th scope="col" className="px-3 py-2.5">{valueHeader}</th>
      <th scope="col" className="w-12"><span className="sr-only">Thao tác</span></th>
    </tr></thead>
    {children}
  </table>;
}

/** Nội dung các trường cửa hàng tự nhập, và dữ liệu mẫu của các trường hệ thống tự điền. */
export function ContractFieldsModal({ fields, usedKeys, onChange, onClose }: { fields: ContractField[]; usedKeys: ReadonlySet<string>; onChange: (fields: ContractField[]) => void; onClose: () => void }) {
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('own');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [leaving, setLeaving] = useState(false);
  const nextId = useRef(0);
  const [added, setAdded] = useState(-1);
  const [rows, setRows] = useState<Row[]>(() => fields.filter(field => field.id).map(field => ({ id: nextId.current++, saved: field, label: field.label, value: field.value ?? '' })));
  const [removed, setRemoved] = useState<Row[]>([]);
  const automatic = fields.filter(field => field.sample != null);
  const [samples, setSamples] = useState<Record<string, string>>(() => Object.fromEntries(automatic.map(field => [field.key, field.sample!])));

  const samplesChanged = automatic.filter(field => (samples[field.key] ?? '').trim() !== field.sample).length;
  const changes = rows.filter(changed).length + removed.length + samplesChanged;

  const patch = (id: number, values: Partial<Row>) => setRows(current => current.map(row => row.id === id ? { ...row, error: undefined, ...values } : row));
  const add = () => {
    const id = nextId.current++;
    setAdded(id);
    setRows(current => [...current, { id, label: '', value: '' }]);
  };
  const remove = (row: Row) => {
    if (row.saved && usedKeys.has(row.saved.key)) { patch(row.id, { error: 'Trường đang có trong mẫu này. Hãy gỡ khỏi hợp đồng trước khi xóa.' }); return; }
    setRows(current => current.filter(item => item.id !== row.id));
    if (row.saved) setRemoved(current => [...current, row]);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setLeaving(false);
    const unnamed = rows.filter(row => changed(row) && !row.label.trim());
    if (unnamed.length) { setTab('own'); unnamed.forEach(row => patch(row.id, { error: 'Nhập tên trường.' })); return; }

    setBusy(true);
    let list = fields;
    let failed = 0;
    const problemOf = (failure: unknown) => { const problem = parseProblemDetails(failure); return problem.detail || problem.title || 'Không lưu được. Vui lòng thử lại.'; };
    // Lưu từng dòng: dòng lỗi được giữ lại kèm lý do, các dòng khác vẫn lưu.
    for (const row of removed) {
      try {
        await deleteContractField(row.saved!.id!);
        list = list.filter(field => field.id !== row.saved!.id);
      } catch (failure) {
        failed++;
        setRows(current => [...current, { ...row, error: problemOf(failure) }].sort((a, b) => a.id - b.id));
      }
    }
    setRemoved([]);
    for (const row of rows.filter(changed)) {
      try {
        const saved = await saveContractField({ ...(row.saved ?? { key: '', group: '' }), label: row.label.trim(), value: row.value.trim() });
        list = row.saved ? list.map(field => field.id === saved.id ? saved : field) : [...list, saved];
        patch(row.id, { saved, label: saved.label, value: saved.value ?? '' });
      } catch (failure) {
        failed++;
        patch(row.id, { error: problemOf(failure) });
      }
    }
    if (samplesChanged) {
      try {
        list = await saveContractSampleValues(samples);
        setSamples(Object.fromEntries(list.filter(field => field.sample != null).map(field => [field.key, field.sample!])));
      } catch (failure) {
        failed++;
        setError(problemOf(failure));
      }
    }
    onChange(list);
    // Dòng trống chưa nhập gì thì bỏ.
    setRows(current => current.filter(row => row.saved || row.label.trim() || row.value.trim()));
    setBusy(false);
    if (failed) setTab(samplesChanged && failed === 1 && !rows.some(changed) && !removed.length ? 'samples' : 'own');
    else toast.success('Đã lưu các trường.');
  };

  return <Modal open title="Quản lý trường, dữ liệu mẫu" description="Dùng chung cho mọi mẫu. Hợp đồng đã tạo không thay đổi." onClose={() => { if (changes) setLeaving(true); else onClose(); }} disabled={busy} className="!max-w-3xl"
    footer={<div className="flex w-full flex-wrap items-center justify-between gap-3">
      <span className="text-xs text-muted" role="status">{leaving ? <>Còn {changes} thay đổi chưa lưu. <button type="button" onClick={onClose} className="cursor-pointer font-semibold text-state-danger underline">Bỏ và đóng</button></>
        : changes ? `${changes} thay đổi chưa lưu` : 'Chưa có thay đổi'}</span>
      <Button type="submit" form="contract-fields" loading={busy} disabled={!changes}>Lưu thay đổi</Button>
    </div>}>
    <form id="contract-fields" onSubmit={event => void save(event)}>
      {error && <div className="mb-4"><AlertBanner variant="error" description={error} onClose={() => setError('')} /></div>}
      <FolderTabs tabs={tabs} value={tab} onChange={setTab} ariaLabel="Loại trường" />
      <div className="overflow-hidden rounded-2xl rounded-tl-none border border-brand-lavender/40 bg-surface-default">
        <p className="border-b border-border px-3 py-3 text-xs text-muted">{tab === 'own' ? 'Nội dung nhập ở đây được in thẳng lên hợp đồng.' : 'Chỉ để xem thử mẫu. Khi lập hợp đồng, hệ thống điền dữ liệu thật; ngày, thời hạn, phí và tổng tiền được tính sẵn.'}</p>
        {tab === 'own' ? <>
          <KeyValueTable label="Trường cần nhập liệu" valueHeader="Nội dung in trên hợp đồng">
            <tbody className="divide-y divide-border">
              {rows.map(row => <tr key={row.id} className="group align-top">
                <td className="border-r border-border"><Cell label="Tên trường" placeholder="Tên trường" maxLength={60} disabled={busy} autoFocus={row.id === added} invalid={Boolean(row.error)} value={row.label} onChange={label => patch(row.id, { label })} />
                  {row.error && <p role="alert" className="px-3 pb-2 text-xs text-state-danger">{row.error}</p>}</td>
                <td><Cell label={`Nội dung ${row.label}`} placeholder="Chưa nhập" maxLength={500} disabled={busy} value={row.value} onChange={value => patch(row.id, { value })} /></td>
                <td className="p-1 text-center"><button type="button" disabled={busy} title={`Xóa ${row.label || 'dòng này'}`} aria-label={`Xóa ${row.label || 'dòng này'}`} onClick={() => remove(row)}
                  className="inline-flex size-9 cursor-pointer items-center justify-center rounded-control text-muted transition-colors hover:bg-state-danger-soft hover:text-state-danger focus-visible:outline-2 focus-visible:outline-brand-highlight disabled:cursor-not-allowed disabled:opacity-50"><Trash2 size={16} aria-hidden="true" /></button></td>
              </tr>)}
            </tbody>
          </KeyValueTable>
          <button type="button" disabled={busy} onClick={add} className="flex h-11 w-full cursor-pointer items-center gap-2 border-t border-border px-3 text-sm font-medium text-brand-highlight transition-colors hover:bg-brand-pink-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-highlight disabled:cursor-not-allowed disabled:opacity-50">
            <Plus size={16} aria-hidden="true" />Thêm trường</button>
        </> : <KeyValueTable label="Dữ liệu mẫu của trường tự động" valueHeader="Dữ liệu mẫu">
          {[...new Set(automatic.map(field => field.group))].map(group => <tbody key={group} className="divide-y divide-border border-b border-border last:border-b-0">
            <tr><th scope="rowgroup" colSpan={3} className="bg-surface-dashboard px-3 py-2 text-xs font-semibold text-ink">{group}</th></tr>
            {automatic.filter(field => field.group === group).map(field => <tr key={field.key}>
              <th scope="row" className="border-r border-border px-3 text-sm font-normal text-ink">{field.label}</th>
              <td colSpan={2}><Cell label={`Dữ liệu mẫu ${field.label}`} placeholder="Để trống" maxLength={500} disabled={busy} value={samples[field.key] ?? ''} onChange={value => setSamples(current => ({ ...current, [field.key]: value }))} /></td>
            </tr>)}
          </tbody>)}
        </KeyValueTable>}
      </div>
    </form>
  </Modal>;
}
