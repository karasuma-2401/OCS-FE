import type { GuestCustomer } from '@/api/contracts';
import { Button, Input } from '@/components/shared';

const fields = [
  ['fullName', 'Họ và tên'], ['phoneNumber', 'Số điện thoại'], ['email', 'Email'],
  ['identityNumber', 'CCCD'], ['address', 'Địa chỉ'], ['bankCode', 'Ngân hàng'],
  ['bankAccountNumber', 'Số tài khoản'], ['bankAccountHolderName', 'Chủ tài khoản'],
] as const;
export function ReceptionCustomerFields({ value, onChange, canEdit, isNew, errors = {}, onSave, saving = false, dirty = false }: {
  value: GuestCustomer; onChange: (field: keyof GuestCustomer, value: string) => void;
  canEdit: boolean; isNew: boolean; errors?: Record<string, string>; onSave?: () => void; saving?: boolean; dirty?: boolean;
}) {
  return <div className="space-y-4">
    <h3 className="text-sm font-bold text-ink">Thông tin hồ sơ</h3>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {fields.map(([field, label]) => <Input variant="filter" key={field} label={label} type={field === 'email' ? 'email' : field === 'phoneNumber' ? 'tel' : 'text'} value={value[field] || ''} error={errors[field === 'fullName' ? 'customerName' : field === 'phoneNumber' ? 'customerPhone' : field === 'email' ? 'customerEmail' : field]} disabled={saving || (!isNew && (field === 'fullName' || field === 'phoneNumber' || !canEdit))} onChange={event => onChange(field, event.target.value)} />)}
    </div>
    {onSave && (isNew || canEdit) && <div><Button variant="outline" disabled={!isNew && !dirty} loading={saving} onClick={onSave}>{isNew ? 'Thêm khách hàng' : 'Cập nhật hồ sơ khách hàng'}</Button>{!isNew && <p className="mt-2 text-xs text-muted">Thay đổi email đăng nhập có thể yêu cầu khách kích hoạt lại tài khoản.</p>}</div>}
  </div>;
}
