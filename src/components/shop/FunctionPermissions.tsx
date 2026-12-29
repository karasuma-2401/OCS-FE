import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, RotateCcw, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { AlertBanner, Badge, Button, Card, EmptyState, ErrorState, Input, PageHeaderCard, SkeletonLoading, Modal } from '@/components/shared';
import { rolePermissionsApi, type FunctionPermission, type RolePermissions } from '@/api/rolePermissions';
import { parseProblemDetails } from '@/api/auth';
import { hasShopAccess, isCustomerPermission } from '@/auth/permissions';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

const groupNames: Record<string, string> = {
  accounts: 'Tài khoản',
  appointments: 'Lịch hẹn',
  customers: 'Khách hàng',
  contracts: 'Hợp đồng',
  products: 'Kho hàng',
  catalogs: 'Danh mục',
  sales: 'Bán hàng',
  expiry: 'Hàng hết hạn',
  withdrawals: 'Rút hàng sớm',
  incidents: 'Sự cố',
  settlements: 'Quyết toán',
  reports: 'Báo cáo',
  settings: 'Cấu hình tham số',
  audit_logs: 'Nhật ký quản trị',
  screens: 'Màn hình được hiển thị',
  permissions: 'Phân quyền',
};

function groupName(code: string) {
  return groupNames[code.split('.')[0]] ?? 'Khác';
}

export function FunctionPermissions() {
  const { user, revalidateSession } = useAuth();
  const toast = useToast();
  const [permissions, setPermissions] = useState<FunctionPermission[]>([]);
  const [roles, setRoles] = useState<RolePermissions[]>([]);
  const [activeRoleId, setActiveRoleId] = useState<string | null>(null);
  const [draft, setDraft] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmSave, setConfirmSave] = useState(false);
  const [pendingRoleId, setPendingRoleId] = useState<string | null>(null);
  /** Không có id là đang thêm vai trò; có id là đang sửa mô tả của vai trò đó. */
  const [roleForm, setRoleForm] = useState<{ id?: string; name: string; description: string } | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [roleBusy, setRoleBusy] = useState(false);
  const [roleError, setRoleError] = useState('');

  const activeRole = roles.find(role => role.id === activeRoleId);
  const selectedCodes = useMemo(() => new Set(draft), [draft]);
  const protectedCodes = useMemo(() => new Set(activeRole?.isProtected
    ? permissions.filter(permission => permission.isRequiredForAdmin).map(permission => permission.code)
    : []), [activeRole, permissions]);
  const changed = activeRole ? (
    draft.length !== activeRole.permissionCodes.length ||
    draft.some(code => !activeRole.permissionCodes.includes(code))
  ) : false;

  const groups = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('vi');
    const filtered = permissions.filter(permission =>
      !query || `${permission.name} ${permission.code} ${permission.description ?? ''}`.toLocaleLowerCase('vi').includes(query)
    );
    const grouped = new Map<string, FunctionPermission[]>();
    filtered.forEach(permission => {
      const name = groupName(permission.code);
      grouped.set(name, [...(grouped.get(name) ?? []), permission]);
    });
    return [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b, 'vi'));
  }, [permissions, search]);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [availablePermissions, availableRoles] = await Promise.all([
        rolePermissionsApi.getPermissions(),
        rolePermissionsApi.getRoles(),
      ]);
      setPermissions(availablePermissions);
      setRoles(availableRoles);
      const role = availableRoles.find(item => item.id === activeRoleId) ?? availableRoles[0];
      setActiveRoleId(role?.id ?? null);
      setDraft(role?.permissionCodes ?? []);
    } catch {
      setError('Không thể tải danh sách vai trò và quyền. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  function selectRole(roleId: string) {
    if (roleId === activeRoleId) return;
    if (changed) {
      setPendingRoleId(roleId);
      return;
    }
    showRole(roles.find(item => item.id === roleId));
  }

  function showRole(role: RolePermissions | undefined) {
    setActiveRoleId(role?.id ?? null);
    setDraft(role?.permissionCodes ?? []);
    setSearch('');
  }

  function openRoleForm(role?: RolePermissions) {
    setRoleForm({ id: role?.id, name: role?.name ?? '', description: role?.description ?? '' });
    setRoleError('');
  }

  async function submitRoleForm(event: FormEvent) {
    event.preventDefault();
    if (!roleForm || roleBusy || !roleForm.name.trim()) return;
    const description = roleForm.description.trim() || null;
    setRoleBusy(true);
    setRoleError('');
    try {
      if (roleForm.id) {
        await rolePermissionsApi.updateDescription(roleForm.id, description);
        setRoles(current => current.map(role => role.id === roleForm.id ? { ...role, description } : role));
        toast.success('Đã lưu mô tả.');
      } else {
        const created = await rolePermissionsApi.create({ name: roleForm.name.trim(), description });
        setRoles(current => [...current, created]);
        // Đang sửa dở vai trò khác thì hỏi trước khi chuyển, như khi bấm chọn vai trò.
        if (changed) setPendingRoleId(created.id); else showRole(created);
        toast.success(`Đã thêm vai trò ${created.name}. Hãy chọn quyền rồi lưu.`);
      }
      setRoleForm(null);
    } catch (cause) {
      const problem = parseProblemDetails(cause);
      setRoleError(problem.detail || problem.title || 'Không thể lưu vai trò. Vui lòng thử lại.');
    } finally {
      setRoleBusy(false);
    }
  }

  async function removeRole() {
    if (!activeRole || roleBusy) return;
    setRoleBusy(true);
    setRoleError('');
    try {
      await rolePermissionsApi.remove(activeRole.id);
      const remaining = roles.filter(role => role.id !== activeRole.id);
      setRoles(remaining);
      showRole(remaining[0]);
      setDeleteOpen(false);
      toast.success(`Đã xóa vai trò ${activeRole.name}.`);
    } catch (cause) {
      const problem = parseProblemDetails(cause);
      setRoleError(problem.detail || problem.title || 'Không thể xóa vai trò. Vui lòng thử lại.');
    } finally {
      setRoleBusy(false);
    }
  }

  function togglePermission(code: string) {
    if (protectedCodes.has(code)) return;
    setDraft(current => current.includes(code) ? current.filter(item => item !== code) : [...current, code]);
  }

  function toggleGroup(items: FunctionPermission[]) {
    const codes = items.filter(item => !protectedCodes.has(item.code)).map(item => item.code);
    if (codes.length === 0) return;
    const allSelected = codes.every(code => selectedCodes.has(code));
    setDraft(current => allSelected
      ? current.filter(code => !codes.includes(code))
      : [...new Set([...current, ...codes])]);
  }

  async function save() {
    if (!activeRole || !changed) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await rolePermissionsApi.update(activeRole.id, draft, activeRole.permissionCodes);
      setRoles(current => current.map(role => role.id === updated.id ? updated : role));
      setDraft(updated.permissionCodes);
      setConfirmSave(false);
      toast.success(`Đã lưu quyền cho vai trò ${updated.name}.`);
      if (user?.roles.some(role => role === updated.code)) await revalidateSession();
    } catch (cause) {
      setConfirmSave(false);
      setError(parseProblemDetails(cause).title ?? 'Không thể lưu phân quyền. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  }

  const header = (
    <PageHeaderCard
      icon={<ShieldCheck size={24} aria-hidden="true" />}
      title="Phân quyền theo chức năng"
      description="Chọn vai trò rồi đánh dấu quyền cho vai trò đó."
    />
  );
  if (loading) return <div className="space-y-5">{header}<SkeletonLoading variant="permissions" label="Đang tải phân quyền..." /></div>;
  if (error && roles.length === 0) return <Card className="!bg-surface-default"><ErrorState title="Không thể tải phân quyền" description={error} onRetry={() => void load()} /></Card>;

  return (
    <div className="space-y-5">
      {header}

      {error && (
        <AlertBanner
          variant="error"
          message={error}
          onClose={() => setError(null)}
          action={{ label: 'Tải lại', onClick: () => void load() }}
        />
      )}

      {roles.length === 0 ? <Card className="!bg-surface-default"><EmptyState title="Chưa có vai trò" description="Chưa có vai trò nào để thiết lập quyền." /></Card> : (
        <div className="grid items-start gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
          <Card title="Vai trò" className="!bg-surface-default lg:sticky lg:top-5">
            <div className="space-y-2" aria-label="Danh sách vai trò">
              {roles.map(role => (
                <button
                  key={role.id}
                  type="button"
                  aria-pressed={role.id === activeRoleId}
                  onClick={() => selectRole(role.id)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition focus-visible:outline-2 focus-visible:outline-brand-pink-focus ${role.id === activeRoleId ? 'border-brand-pink bg-brand-pink-surface text-brand-ink' : 'border-border bg-surface-default text-ink hover:border-brand-lavender hover:bg-brand-pink-surface/40'}`}
                >
                  <span><strong className="block text-sm">{role.name}</strong><span className="text-xs text-muted">{role.code}</span></span>
                  <Badge variant="info">{role.permissionCodes.length} quyền</Badge>
                </button>
              ))}
            </div>
            <Button variant="outline" className="w-full border-dashed bg-white" startIcon={<Plus size={16} aria-hidden="true" />} onClick={() => openRoleForm()}>Thêm vai trò</Button>
          </Card>

          {activeRole && <Card className="min-w-0 !bg-surface-default">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-bold text-ink">{activeRole.name}</h2>
                <p className="mt-1 text-sm text-muted">
                  {activeRole.description || 'Chưa có mô tả'}
                  <button type="button" aria-label={`Sửa mô tả vai trò ${activeRole.name}`} title="Sửa mô tả" onClick={() => openRoleForm(activeRole)} className="ml-1.5 inline-flex rounded-md p-1 align-middle text-brand-highlight transition hover:bg-brand-pink-surface focus-visible:outline-2 focus-visible:outline-brand-pink-focus"><Pencil size={14} aria-hidden="true" /></button>
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Badge variant="info">{draft.length}/{permissions.length} quyền</Badge>
                {!activeRole.isBuiltIn && <Button variant="outline" size="sm" className="bg-white !text-state-danger" startIcon={<Trash2 size={14} aria-hidden="true" />} onClick={() => { setRoleError(''); setDeleteOpen(true); }}>Xóa vai trò</Button>}
              </div>
            </div>
            {activeRole.isProtected && <p className="mt-4 rounded-xl border border-brand-lavender/40 bg-brand-pink-surface p-3 text-sm text-brand-ink">Quyền “Bắt buộc” luôn bật để Admin không bị khóa khỏi phần quản trị.</p>}

            <div className="mt-5 max-w-md">
              <Input variant="filter" label="Tìm chức năng" placeholder="Tên chức năng hoặc mã quyền" value={search} onChange={event => setSearch(event.target.value)} startAdornment={<Search size={17} />} />
            </div>

            <div className="mt-5 space-y-4">
              {groups.length === 0 ? <EmptyState title="Không tìm thấy chức năng" description="Thử từ khóa khác." /> : groups.map(([name, items]) => {
                const selectedCount = items.filter(item => selectedCodes.has(item.code)).length;
                return <section key={name} className="overflow-hidden rounded-xl border border-border">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-paper px-4 py-3">
                    <div><h3 className="font-semibold text-ink">{name}</h3><p className="text-xs text-muted">Đã chọn {selectedCount}/{items.length} chức năng</p></div>
                    {items.some(item => !protectedCodes.has(item.code)) && <Button size="sm" variant="ghost" onClick={() => toggleGroup(items)}>{selectedCount === items.length ? 'Bỏ chọn nhóm' : 'Chọn cả nhóm'}</Button>}
                  </div>
                  <div className="divide-y divide-border">
                    {items.map(permission => <label key={permission.code} className="flex cursor-pointer items-start gap-3 px-4 py-3 transition hover:bg-brand-pink-surface/30">
                      <input type="checkbox" checked={selectedCodes.has(permission.code)} disabled={protectedCodes.has(permission.code)} onChange={() => togglePermission(permission.code)} className="mt-1 size-4 accent-brand-highlight" />
                      <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-ink">{permission.name}{protectedCodes.has(permission.code) && <span className="ml-2 text-xs font-medium text-brand-ink">Bắt buộc</span>}</span>{permission.description && <span className="mt-0.5 block text-xs text-muted">{permission.description}</span>}{activeRole.code !== 'Customer' && isCustomerPermission(permission.code) && <span className="mt-0.5 block text-xs text-muted">Chỉ có tác dụng với tài khoản có hồ sơ khách hàng.</span>}<span className="mt-1 block font-mono text-xs text-muted">{permission.code}</span></span>
                      {selectedCodes.has(permission.code) && <Check size={16} className="mt-1 shrink-0 text-state-success-strong" aria-hidden="true" />}
                    </label>)}
                  </div>
                </section>;
              })}
            </div>
          </Card>}
        </div>
      )}

      {activeRole && changed && (
        <div
          role="region"
          aria-label="Lưu thay đổi phân quyền"
          className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-card border border-brand-pink bg-white/95 px-5 py-3.5 shadow-[var(--shadow-panel)] backdrop-blur-md"
        >
          <p role="status" className="text-xs font-medium text-brand-highlight">Có thay đổi chưa lưu cho vai trò {activeRole.name}.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setDraft(activeRole.permissionCodes)} startIcon={<RotateCcw size={16} />}>Hoàn tác</Button>
            <Button onClick={() => setConfirmSave(true)}>Lưu phân quyền</Button>
          </div>
        </div>
      )}

      <Modal open={confirmSave} onClose={() => setConfirmSave(false)} title="Xác nhận phân quyền" description={activeRole?.name} loading={saving} footer={<><Button variant="outline" disabled={saving} onClick={() => setConfirmSave(false)}>Quay lại</Button><Button loading={saving} onClick={() => void save()}>Xác nhận lưu</Button></>}>
        <p className="text-sm text-ink">Quyền của vai trò này sẽ được cập nhật cho mọi tài khoản đang có vai trò đó.</p>
        {activeRole?.code === 'Customer' && hasShopAccess(draft) && <p role="alert" className="mt-3 rounded-lg bg-state-warning-soft p-3 text-sm text-state-warning-strong">Bạn đang cấp quyền của cửa hàng cho vai trò Khách hàng. Mọi khách hàng, kể cả người tự đăng ký, sẽ vào được khu vực cửa hàng với các quyền này.</p>}
      </Modal>
      <Modal open={!!roleForm} onClose={() => setRoleForm(null)} title={roleForm?.id ? 'Sửa mô tả vai trò' : 'Thêm vai trò'} description={roleForm?.id ? roleForm.name : 'Vai trò mới chưa có quyền nào.'} loading={roleBusy} error={roleError || undefined} footer={<><Button variant="outline" disabled={roleBusy} onClick={() => setRoleForm(null)}>Hủy</Button><Button type="submit" form="role-form" loading={roleBusy} disabled={!roleForm?.name.trim()}>{roleForm?.id ? 'Lưu mô tả' : 'Thêm vai trò'}</Button></>}>
        {roleForm && <form id="role-form" className="space-y-4" onSubmit={event => void submitRoleForm(event)}>
          {!roleForm.id && <Input label="Tên vai trò" required maxLength={100} placeholder="Ví dụ: Kế toán" value={roleForm.name} onChange={event => setRoleForm({ ...roleForm, name: event.target.value })} />}
          <Input label="Mô tả" maxLength={500} value={roleForm.description} onChange={event => setRoleForm({ ...roleForm, description: event.target.value })} />
        </form>}
      </Modal>
      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Xóa vai trò" description={activeRole?.name} loading={roleBusy} error={roleError || undefined} footer={activeRole?.accountCount ? <Button variant="outline" onClick={() => setDeleteOpen(false)}>Đóng</Button> : <><Button variant="outline" disabled={roleBusy} onClick={() => setDeleteOpen(false)}>Hủy</Button><Button variant="danger" loading={roleBusy} onClick={() => void removeRole()}>Xóa vai trò</Button></>}>
        <p className="text-sm text-ink">{activeRole?.accountCount
          ? `Còn ${activeRole.accountCount} tài khoản đang giữ vai trò này nên chưa xóa được. Hãy đổi vai trò của các tài khoản đó ở Quản lý tài khoản trước.`
          : 'Chưa có tài khoản nào giữ vai trò này. Xóa rồi thì không khôi phục được.'}</p>
      </Modal>
      <Modal open={!!pendingRoleId} onClose={() => setPendingRoleId(null)} title="Thay đổi chưa lưu" footer={<><Button variant="outline" onClick={() => setPendingRoleId(null)}>Tiếp tục chỉnh sửa</Button><Button onClick={() => { showRole(roles.find(item => item.id === pendingRoleId)); setPendingRoleId(null); }}>Bỏ thay đổi</Button></>}>
        <p className="text-sm text-ink">Bạn đang chỉnh quyền của {activeRole?.name}. Chuyển vai trò sẽ bỏ các thay đổi chưa lưu.</p>
      </Modal>
    </div>
  );
}
