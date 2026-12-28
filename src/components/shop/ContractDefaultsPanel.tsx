import { useEffect, useState, type FormEvent } from 'react';
import { AlertBanner, Button, Card, Combobox, ErrorState, Input, SkeletonLoading } from '@/components/shared';
import { getContractDefaults, saveContractDefaults, type ContractDefaults, type ExpiryHandling } from '@/api/contracts';
import { parseProblemDetails } from '@/api/auth';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

const EXPIRY_OPTIONS = [{ value: 'Return', label: 'Trả lại khách' }, { value: 'Donate', label: 'Quyên góp' }];
const MAX_DAYS = 365;

/** Giá trị điền sẵn khi lập hợp đồng ký gửi; dùng chung cho mọi mẫu hợp đồng. */
export function ContractDefaultsPanel() {
  const toast = useToast();
  // Thời hạn cũng là tham số hệ thống nên theo quyền sửa cấu hình hệ thống.
  const canEditDays = useAuth().hasPermission('settings.update');
  const [saved, setSaved] = useState<ContractDefaults | null>(null);
  const [days, setDays] = useState('');
  const [expiry, setExpiry] = useState<ExpiryHandling>('Return');
  const [attempt, setAttempt] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const show = (value: ContractDefaults) => { setSaved(value); setDays(String(value.consignmentDurationDays)); setExpiry(value.expiryHandling); };
  useEffect(() => {
    let active = true;
    setLoadError('');
    getContractDefaults().then(value => { if (active) show(value); })
      .catch(failure => { if (active) setLoadError(parseProblemDetails(failure).detail || 'Vui lòng thử lại.'); });
    return () => { active = false; };
  }, [attempt]);

  const validDays = /^\d+$/.test(days) && Number(days) >= 1 && Number(days) <= MAX_DAYS;
  const dirty = saved !== null && (days !== String(saved.consignmentDurationDays) || expiry !== saved.expiryHandling);
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!saved || !validDays) return;
    setSaving(true);
    setError('');
    try {
      show(await saveContractDefaults({ consignmentDurationDays: Number(days), expiryHandling: expiry, version: saved.version }));
      toast.success('Đã lưu dữ liệu mặc định.');
    } catch (failure) {
      const problem = parseProblemDetails(failure);
      setError(problem.status === 409 ? 'Có người vừa đổi dữ liệu này. Hãy tải lại trang rồi thử lại.' : problem.detail || problem.title || 'Không thể lưu. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  return <Card className="!rounded-tl-none !bg-surface-default">
    <div>
      <h3 className="text-base font-bold text-brand-ink">Dữ liệu mặc định khi ký gửi</h3>
      <p className="mt-0.5 text-sm text-muted">Điền sẵn khi lập hợp đồng ký gửi, dùng chung cho mọi mẫu. Hợp đồng đã tạo không thay đổi.</p>
    </div>
    {loadError ? <ErrorState title="Không tải được dữ liệu mặc định" description={loadError} onRetry={() => setAttempt(count => count + 1)} />
      : !saved ? <SkeletonLoading variant="detail" label="Đang tải dữ liệu mặc định…" />
      : <form className="space-y-4" onSubmit={event => void save(event)}>
        {error && <AlertBanner variant="error" description={error} onClose={() => setError('')} />}
        <div className="grid max-w-2xl items-start gap-4 sm:grid-cols-2">
          <Input variant="filter" label="Thời hạn ký gửi (ngày) *" type="number" min={1} max={MAX_DAYS} disabled={saving || !canEditDays} value={days} onChange={event => setDays(event.target.value)}
            error={validDays ? undefined : `Nhập số ngày từ 1 đến ${MAX_DAYS}.`} helperText={canEditDays ? undefined : 'Chỉ người có quyền sửa cấu hình hệ thống đổi được.'} />
          <Combobox label="Khi hết hạn *" value={expiry} disabled={saving} options={EXPIRY_OPTIONS} onChange={value => setExpiry(value as ExpiryHandling)} />
        </div>
        <Button type="submit" loading={saving} disabled={!dirty || !validDays}>Lưu thay đổi</Button>
      </form>}
  </Card>;
}
