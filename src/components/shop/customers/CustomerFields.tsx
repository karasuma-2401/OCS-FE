import { Fragment, useRef, useState } from 'react';
import { LockKeyhole } from 'lucide-react';
import { parseProblemDetails } from '@/api/auth';
import type { GuestCustomer } from '@/api/contracts';
import { AlertBanner, Button, InlineError, Input } from '@/components/shared';
import { validateEmail } from '@/utils/validation';
import { date } from './customerPresentation';

export type CustomerField = keyof GuestCustomer;
export type CustomerValues = { [Field in CustomerField]?: string | null };

const fields: { name: CustomerField; label: string; maxLength: number; type?: string; required?: boolean }[] = [
  { name: 'fullName', label: 'Họ và tên', maxLength: 200, required: true },
  { name: 'phoneNumber', label: 'Số điện thoại', maxLength: 10, type: 'tel', required: true },
  { name: 'email', label: 'Email', maxLength: 254, type: 'email' },
  { name: 'identityNumber', label: 'Giấy tờ định danh', maxLength: 20 },
  { name: 'address', label: 'Địa chỉ', maxLength: 500 },
  { name: 'bankCode', label: 'Ngân hàng', maxLength: 50 },
  { name: 'bankAccountNumber', label: 'Số tài khoản', maxLength: 50 },
  { name: 'bankAccountHolderName', label: 'Chủ tài khoản', maxLength: 200 },
];
const text = (values: CustomerValues, field: CustomerField) => (values[field] || '').trim();

export function customerChanged(value: CustomerValues | null, saved: CustomerValues | null) {
  return Boolean(value && saved && fields.some(({ name }) => text(value, name) !== text(saved, name)));
}

function findProblem(value: CustomerValues, isNew: boolean) {
  if (isNew && (!text(value, 'fullName') || !/^0\d{9}$/.test(text(value, 'phoneNumber')))) return 'Vui lòng nhập họ tên và số điện thoại hợp lệ.';
  const emailProblem = text(value, 'email') && validateEmail(text(value, 'email'));
  if (emailProblem) return emailProblem;
  const bank = [text(value, 'bankCode'), text(value, 'bankAccountNumber'), text(value, 'bankAccountHolderName')];
  return bank.some(Boolean) && !bank.every(Boolean) ? 'Vui lòng nhập đầy đủ ngân hàng, số tài khoản và chủ tài khoản.' : '';
}

/**
 * The one customer form used wherever the store looks a customer up.
 * Phone and email identify the customer, so both are locked on an existing profile; a missing email can be added once.
 */
export function CustomerFields({ title, value, saved, canEdit, createdAt, errors = {}, disabled = false, onChange, onCancel, onSave }: {
  title?: string;
  value: CustomerValues;
  /** The stored profile, or null while entering a new customer. */
  saved: CustomerValues | null;
  canEdit: boolean;
  createdAt?: string;
  errors?: Partial<Record<CustomerField, string>>;
  disabled?: boolean;
  onChange: (field: CustomerField, value: string) => void;
  onCancel?: () => void;
  /** Rejects when saving fails; the message is shown under the fields. */
  onSave?: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const guard = useRef(false);
  const isNew = !saved;
  const changed = customerChanged(value, saved);
  const isLocked = (field: CustomerField) => Boolean(saved) && (!canEdit || field === 'fullName' || field === 'phoneNumber' || (field === 'email' && Boolean(saved?.email)));

  async function save() {
    if (!onSave || guard.current) return;
    const problem = findProblem(value, isNew);
    if (problem) { setError(problem); return; }
    guard.current = true; setBusy(true); setError(''); setSuccess('');
    try {
      await onSave();
      setSuccess(isNew ? 'Đã thêm hồ sơ khách hàng.' : 'Đã cập nhật hồ sơ khách hàng.');
    } catch (e) {
      const details = parseProblemDetails(e);
      setError(details.detail || details.title || 'Không thể lưu hồ sơ khách hàng. Vui lòng thử lại.');
    } finally { guard.current = false; setBusy(false); }
  }

  const locked = (label: string, content: string, fieldError?: string) => <Input variant="filter" label={label} value={content || 'Chưa cập nhật'} disabled error={fieldError} endAdornment={<LockKeyhole size={16} aria-hidden="true" />} className="disabled:!opacity-100 !text-text-secondary" />;
  return <div className="space-y-4">
    {title && <h3 className="text-sm font-bold text-ink">{title}</h3>}
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {fields.map(({ name, label, maxLength, type = 'text', required }) => <Fragment key={name}><div className={name === 'address' && !createdAt ? 'lg:col-span-2' : undefined}>
        {isLocked(name) ? locked(label, value[name] || '', errors[name]) : <Input variant="filter" label={isNew && required ? `${label} *` : label} type={type} value={value[name] || ''} maxLength={maxLength} required={isNew && required}
          placeholder={isNew ? undefined : 'Chưa cập nhật'} autoComplete="off" error={errors[name]} disabled={disabled || busy}
          helperText={name === 'email' && changed && text(value, 'email') ? 'Khách cần kích hoạt tài khoản bằng email này. Lưu xong sẽ không đổi được.' : undefined}
          onChange={event => { setError(''); setSuccess(''); onChange(name, event.target.value); }} />}
      </div>{name === 'address' && createdAt && locked('Ngày tạo hồ sơ', date(createdAt))}</Fragment>)}
    </div>
    {error && <InlineError>{error}</InlineError>}
    {changed && (onSave || onCancel) && <div className="flex justify-end gap-2">
      {onCancel && <Button variant="outline" disabled={disabled || busy} onClick={() => { setError(''); onCancel(); }}>Hủy</Button>}
      {onSave && <Button loading={busy} disabled={disabled} onClick={() => void save()}>Cập nhật hồ sơ</Button>}
    </div>}
    {isNew && onSave && <div className="flex flex-wrap items-center justify-end gap-3">
      <p className="text-xs text-muted">Kiểm tra kỹ họ tên, số điện thoại và email, lưu xong sẽ không đổi được.</p>
      <Button loading={busy} disabled={disabled} onClick={() => void save()}>Thêm khách hàng</Button>
    </div>}
    {success && <AlertBanner variant="success" message={success} />}
  </div>;
}
