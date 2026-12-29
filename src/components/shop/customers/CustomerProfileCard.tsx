import { useRef, useState, type FormEvent } from 'react';
import { LockKeyhole } from 'lucide-react';
import { parseProblemDetails } from '@/api/auth';
import { updateContractCustomer, type ContractCustomer } from '@/api/contracts';
import type { CustomerOverview } from '@/api/customerWorkspace';
import { AlertBanner, Button, Card, Form, Input } from '@/components/shared';
import { date } from './customerPresentation';

type EditableField = 'email' | 'identityNumber' | 'address' | 'bankCode' | 'bankAccountNumber' | 'bankAccountHolderName';
const bankFields: EditableField[] = ['bankCode', 'bankAccountNumber', 'bankAccountHolderName'];

export function CustomerProfileCard({ overview, profile, onSaved }: { overview: CustomerOverview; profile: ContractCustomer | null; onSaved: (updated: ContractCustomer) => void }) {
  // Only fields the user typed in are kept here; the rest follow the saved profile.
  const [drafts, setDrafts] = useState<Partial<Record<EditableField, string>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const guard = useRef(false);
  const saved = (field: EditableField) => (profile ?? overview)[field] || '';
  const value = (field: EditableField) => drafts[field] ?? saved(field);
  const isChanged = (field: EditableField) => value(field).trim() !== saved(field).trim();
  const changed = (Object.keys(drafts) as EditableField[]).some(isChanged);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!profile || !changed || guard.current) return;
    const filledBankFields = bankFields.filter(field => value(field).trim()).length;
    if (filledBankFields > 0 && filledBankFields < bankFields.length) { setError('Vui lòng nhập đầy đủ ngân hàng, số tài khoản và chủ tài khoản.'); return; }
    guard.current = true; setBusy(true); setError('');
    try {
      const updated = await updateContractCustomer({ ...profile, ...drafts });
      setDrafts({}); setSuccess(true); onSaved(updated);
    } catch (e) { setError(parseProblemDetails(e).title || 'Không thể cập nhật hồ sơ khách hàng. Vui lòng thử lại.'); }
    finally { guard.current = false; setBusy(false); }
  }

  const locked = (label: string, text: string | null) => <Input key={label} label={label} value={text || 'Chưa cập nhật'} disabled endAdornment={<LockKeyhole size={16} aria-hidden="true" />} className="disabled:!opacity-100 !text-text-secondary" />;
  const field = (name: EditableField, label: string, maxLength: number, type = 'text') => profile
    ? <Input key={name} label={label} type={type} value={value(name)} maxLength={maxLength} placeholder="Chưa cập nhật" autoComplete="off"
      helperText={name === 'email' && isChanged('email') ? 'Khách phải kích hoạt lại tài khoản sau khi đổi email.' : undefined}
      onChange={event => { const text = event.target.value; setDrafts(current => ({ ...current, [name]: text })); setError(''); setSuccess(false); }} />
    : locked(label, saved(name));

  return <Card title="Thông tin hồ sơ" className="!bg-white !shadow-none">
    <Form onSubmit={save} loading={busy} error={error}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {locked('Họ và tên', overview.fullName)}
        {locked('Số điện thoại', overview.phoneNumber)}
        {field('email', 'Email', 254, 'email')}
        {field('identityNumber', 'Giấy tờ định danh', 20)}
        {field('address', 'Địa chỉ', 500)}
        {locked('Ngày tạo hồ sơ', date(overview.createdAt))}
        {field('bankCode', 'Ngân hàng', 50)}
        {field('bankAccountNumber', 'Số tài khoản', 50)}
        {field('bankAccountHolderName', 'Chủ tài khoản', 200)}
      </div>
      {changed && <div className="flex justify-end gap-2"><Button variant="outline" disabled={busy} onClick={() => { setDrafts({}); setError(''); }}>Hủy</Button><Button type="submit" loading={busy}>Lưu thông tin</Button></div>}
      {success && <AlertBanner variant="success" message="Đã cập nhật hồ sơ khách hàng." />}
    </Form>
  </Card>;
}
