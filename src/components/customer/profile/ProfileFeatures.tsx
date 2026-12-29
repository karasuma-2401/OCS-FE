import { useRef, useState } from 'react';
import { LockKeyhole, ShieldCheck, LogOut } from 'lucide-react';
import { profileApi, type ProfileSession, type ProfileSummary } from '@/api/profile';
import { useAuth } from '@/context/AuthContext';
import { AlertBanner, Badge, Button, Card, Form, Input } from '@/components/shared';

function errorMessage(error: unknown) {
  return (error as { response?: { data?: { title?: string } } }).response?.data?.title || 'Không thể hoàn tất thao tác. Vui lòng thử lại.';
}

export function ProfileInformation() {
  const { user, expiresAt, setAuthenticatedUser } = useAuth();
  // null means the field is untouched and follows the saved profile.
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [phoneDraft, setPhoneDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const guard = useRef(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const savedName = user?.fullName || '';
  const savedPhone = user?.phoneNumber || '';
  const name = nameDraft ?? savedName;
  const phone = phoneDraft ?? savedPhone;
  const changed = name.trim() !== savedName.trim() || phone.trim() !== savedPhone.trim();
  function edit(setDraft: (value: string) => void, value: string) {
    setDraft(value); setError(''); setSuccess(false);
  }
  function resetDrafts() { setNameDraft(null); setPhoneDraft(null); setError(''); }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!user || !expiresAt || !changed || guard.current) return;
    if (!name.trim() || name.trim().length > 150 || !/^0\d{9}$/.test(phone.trim())) {
      setError('Nhập họ tên và số điện thoại gồm 10 chữ số bắt đầu bằng 0.'); return;
    }
    guard.current = true; setBusy(true); setError('');
    try {
      const updated = await profileApi.update(name.trim(), phone.trim());
      setAuthenticatedUser({ ...user, ...updated }, expiresAt);
      resetDrafts(); setSuccess(true);
    } catch (e) { setError(errorMessage(e)); }
    finally { guard.current = false; setBusy(false); }
  }
  return <Card className="!bg-white" title="Thông tin cá nhân">
    <Form onSubmit={save} loading={busy} error={error}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Input label="Họ và tên" value={name} onChange={e => edit(setNameDraft, e.target.value)} required maxLength={150} autoComplete="name" className="min-h-12 font-medium" />
        <Input label="Số điện thoại" value={phone} onChange={e => edit(setPhoneDraft, e.target.value)} required type="tel" maxLength={10} autoComplete="tel" className="min-h-12 font-medium" />
        <Input label="Email" value={user?.email || ''} disabled endAdornment={<LockKeyhole size={16} aria-hidden="true" />} helperText="Email đăng nhập · Không thể chỉnh sửa" className="min-h-12 select-none disabled:!opacity-100 !bg-surface-dashboard !text-text-secondary" />
        {user?.username && <Input label="Tên đăng nhập" value={user.username} disabled endAdornment={<LockKeyhole size={16} aria-hidden="true" />} helperText="Không thể chỉnh sửa" className="min-h-12 select-none disabled:!opacity-100 !bg-surface-dashboard !text-text-secondary" />}
      </div>
      {changed && <div className="flex justify-end gap-2"><Button variant="outline" disabled={busy} onClick={resetDrafts}>Hủy</Button><Button type="submit" loading={busy}>Lưu thông tin</Button></div>}
      {success && <AlertBanner variant="success" message="Đã cập nhật thông tin cá nhân." />}
    </Form>
  </Card>;
}

export function ProfileSessions({ initialSessions }: { initialSessions: ProfileSession[] }) {
  const [sessions, setSessions] = useState(initialSessions);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const guard = useRef(false);
  async function revoke(id: string) {
    if (guard.current) return;
    guard.current = true; setBusy(id); setError('');
    try { await profileApi.revokeSession(id); setSessions(current => current.filter(s => s.id !== id)); }
    catch (e) { setError(errorMessage(e)); }
    finally { guard.current = false; setBusy(null); }
  }
  return <Card className="!bg-white" title="Phiên đăng nhập" description="Kết thúc những phiên bạn không còn sử dụng.">
    {error && <div className="mb-3"><AlertBanner variant="error" message={error} /></div>}
    <div className="max-h-96 space-y-3 overflow-y-auto">
      {sessions.map((session, index) => <div key={session.id} className={`rounded-xl border p-4 sm:p-5 ${session.isCurrent ? 'border-brand-lavender/40 bg-brand-pink-surface/50' : 'border-brand-border-soft bg-white'}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-highlight">
              <ShieldCheck size={20} aria-hidden="true" />
            </span>
            <p className="text-sm font-bold text-ink">{session.isCurrent ? 'Phiên hiện tại' : `Phiên đăng nhập ${index + 1}`}</p>
          </div>
          {session.isCurrent ? <Badge variant="success">Đang sử dụng</Badge> : <Button variant="outline" size="sm" startIcon={<LogOut size={14} aria-hidden="true" />} loading={busy === session.id} disabled={busy !== null} onClick={() => void revoke(session.id)}>Đăng xuất phiên</Button>}
        </div>
        <dl className="mt-4 grid gap-4 border-t border-border/60 pt-4 sm:grid-cols-2">
          {[{ label: 'Đăng nhập lúc', value: session.createdAt }, { label: 'Hết hạn lúc', value: session.expiresAt }].map(({ label, value }) => (
            <div key={label}>
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="mt-1.5 text-sm font-semibold tabular-nums text-ink">
                <time dateTime={value}>
                  {new Date(value).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })}
                  <span aria-hidden="true" className="mx-2 font-normal text-muted">·</span>
                  <span className="font-normal text-text-secondary">{new Date(value).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' })}</span>
                </time>
              </dd>
            </div>
          ))}
        </dl>
      </div>)}
      {sessions?.length === 0 && <p className="text-sm text-muted">Không có phiên đang hoạt động.</p>}
    </div>
  </Card>;
}

export function ProfileActivity({ summary }: { summary: ProfileSummary }) {
  return <Card className="!bg-white" title="Hoạt động ký gửi">
      <dl className="grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Sản phẩm đang bán', value: summary.onSale },
          { label: 'Lịch hẹn sắp tới', value: summary.upcomingAppointments },
          { label: 'Chờ chuyển tiền', value: `${summary.pendingPayout.toLocaleString('vi-VN')} ₫` },
        ].map(item => (
          <div key={item.label} className="rounded-xl border border-brand-lavender/40 bg-brand-pink-surface/50 p-4">
            <dt className="text-xs text-muted">{item.label}</dt>
            <dd className="mt-2 break-words text-xl font-bold text-brand-highlight">{item.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-muted">{summary.nextAppointment ? `Lịch gần nhất: ${summary.nextAppointment.appointmentDate.split('-').reverse().join('/')} · ${summary.nextAppointment.startTime.slice(0, 5)}` : 'Bạn chưa có lịch hẹn sắp tới.'}</p>
      <p className="mt-1 text-xs text-muted">Tiền chờ chuyển gồm các lệnh giải ngân chờ duyệt hoặc đã duyệt.</p>
  </Card>;
}
