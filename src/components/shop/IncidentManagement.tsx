import { useCallback, useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Check, ClipboardList, Clock3, FileText, Maximize2, Plus, RefreshCw, Search, Send, ShieldCheck, Upload, X } from 'lucide-react';
import { incidentsApi, type IncidentProduct, type IncidentReport, type IncidentStatus, type IncidentType } from '@/api/incidents';
import { parseProblemDetails } from '@/api/auth';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { screenPaths } from '@/auth/permissions';
import { AlertBanner, Badge, Button, DataTableCard, Combobox, EmptyState, ErrorState, ImageLightboxModal, Input, ListCountSkeleton, Modal, PageHeaderCard, SkeletonLoading, Table, TableDetailButton, type BadgeVariant } from '@/components/shared';
import { DecimalMoneyInput, parseDecimalMoney, toDecimalMoneyInput } from '@/components/shop/ContractMoneyInput';
import { ShopSummaryStrip, type ShopSummaryCard } from '@/components/shop/ShopSummaryStrip';
import { ListFilterChips, type ListFilterChip } from '@/components/shop/ListFilterChips';
import type { PagedResponse } from '@/api/products';
import { Pagination } from '@/components/shared';
import { getActionPresentation, getActorTypeLabel, parseAuditChanges } from '@/components/shop/audit-logs/auditLogLabels';
import { useAutoSearch } from '@/hooks/useAutoSearch';
import { IncidentProductPicker, IncidentProductThumb } from '@/components/shop/incidents/IncidentProductPicker';

const money = (value: number) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(value) + ' ₫';
const dateTime = (value: string | null) => value ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(value)) : '—';
const statusText: Record<IncidentStatus, string> = {
  Pending: 'Chờ quản lý duyệt',
  NeedsRecheck: 'Chờ nhân viên bổ sung',
  Approved: 'Đã duyệt · chờ lập chi',
  Compensated: 'Đã duyệt chi',
};
const statusVariant: Record<IncidentStatus, BadgeVariant> = {
  Pending: 'warning', NeedsRecheck: 'warning', Approved: 'info', Compensated: 'info',
};
const resolveIncidentBadge = (item: IncidentReport): { label: string; variant: BadgeVariant } => {
  if (item.status === 'Approved' || item.status === 'Compensated') {
    if (item.payoutStatus === 'Completed') return { label: 'Đã bồi thường', variant: 'success' };
    if (item.payoutStatus === 'Transferred') return { label: 'Đã chuyển · chờ xác nhận', variant: 'payment' };
    if (item.payoutStatus === 'Approved') return { label: 'Đã duyệt chi · chờ chuyển khoản', variant: 'info' };
    if (item.payoutStatus === 'Pending') return { label: 'Đã duyệt · chờ duyệt chi', variant: 'info' };
    if (item.payoutStatus === 'Rejected') return { label: 'Lệnh chi bị từ chối', variant: 'danger' };
  }
  return { label: statusText[item.status], variant: statusVariant[item.status] };
};
const payoutStateText: Record<NonNullable<IncidentReport['payoutStatus']>, string> = {
  Pending: 'Chờ duyệt chi',
  Approved: 'Đã duyệt · chờ chuyển khoản',
  Transferred: 'Đã chuyển · chờ xác nhận',
  Completed: 'Đã hoàn tất',
  Rejected: 'Đã từ chối',
};
const typeText: Record<IncidentType, string> = { Damaged: 'Hư hỏng', Lost: 'Thất lạc', TagSwapped: 'Nhầm tem' };
const typeVariant: Record<IncidentType, BadgeVariant> = { Damaged: 'warning', Lost: 'danger', TagSwapped: 'info' };
type IncidentFilter = 'all' | IncidentStatus;
type IncidentCounts = Record<IncidentFilter, number>;
const incidentFilters: IncidentFilter[] = ['all', 'Pending', 'NeedsRecheck', 'Approved', 'Compensated'];
const incidentPageSize = 20;
const hiddenHistoryFields = new Set(['ProductId', 'CreatedByEmployeeId', 'ApprovedByEmployeeId', 'EvidenceUrls']);
const productStatusText: Record<string, string> = {
  PendingProcessing: 'Chờ xử lý',
  OnSale: 'Đang bán',
  Sold: 'Đã bán',
  IncidentPending: 'Đang xác minh sự cố',
  Expired: 'Hết hạn',
  Donated: 'Đã quyên góp',
  Returned: 'Đã trả lại',
  EarlyWithdrawn: 'Đã rút trước hạn',
  Compensated: 'Đã bồi thường',
  Cancelled: 'Đã hủy',
};
const textareaClass = 'mt-1.5 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-highlight';
const detailModalClass = '!w-[calc(100vw-2rem)] !max-w-3xl !overflow-hidden !rounded-card [&>header]:!rounded-t-card';
const maxEvidence = 10;
const errorText = (error: unknown) => {
  const problem = parseProblemDetails(error);
  const fieldError = Object.values(problem.errors ?? {}).flat().find(message => typeof message === 'string' && message.trim());
  return problem.detail || fieldError || problem.title || 'Không thể thực hiện thao tác. Vui lòng thử lại.';
};

function EvidenceImage({ url }: { url: string }) {
  const [src, setSrc] = useState('');
  const [failed, setFailed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  useEffect(() => {
    let current = '';
    let active = true;
    setSrc('');
    setFailed(false);
    setLightboxOpen(false);
    void incidentsApi.readEvidence(url).then(blob => {
      if (!active) return;
      current = URL.createObjectURL(blob);
      setSrc(current);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; if (current) URL.revokeObjectURL(current); };
  }, [url]);
  return src ? (
    <>
      <button
        type="button"
        onClick={() => setLightboxOpen(true)}
        aria-label="Phóng to ảnh chứng cứ sự cố"
        className="group relative block h-24 w-24 overflow-hidden rounded-card border border-border bg-white focus-visible:outline-2 focus-visible:outline-brand-highlight"
      >
        <img src={src} alt="Ảnh chứng cứ sự cố" className="h-full w-full object-cover" />
        <span className="absolute inset-0 flex items-center justify-center bg-ink/40 text-white opacity-0 transition-opacity group-hover:opacity-100">
          <Maximize2 size={16} aria-hidden="true" />
        </span>
      </button>
      <ImageLightboxModal
        open={lightboxOpen}
        src={src}
        alt="Ảnh chứng cứ sự cố"
        title="Ảnh chứng cứ sự cố"
        downloadName="anh-chung-cu-su-co.png"
        onClose={() => setLightboxOpen(false)}
      />
    </>
  ) : (
    <span className="grid h-24 w-24 place-items-center rounded-card bg-surface-dashboard px-2 text-center text-xs text-muted">{failed ? 'Không tải được ảnh chứng cứ' : 'Đang tải ảnh…'}</span>
  );
}

function EvidenceStrip({ urls, onRemove }: { urls: string[]; onRemove?: (index: number) => void }) {
  return <div className="flex flex-wrap gap-3">{urls.map((url, index) =>
    <div className="relative" key={url + index}>
      <EvidenceImage url={url} />
      {onRemove && <button type="button" onClick={() => onRemove(index)} className="absolute -right-2 -top-2 rounded-full border border-border bg-white p-1 text-state-danger shadow-sm" aria-label="Bỏ ảnh"><X size={14} /></button>}
    </div>
  )}</div>;
}

function EvidenceUpload({ label, busy, onUpload }: { label: string; busy: boolean; onUpload: (event: ChangeEvent<HTMLInputElement>) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  return <div>
    <span className="block text-xs font-bold uppercase tracking-wide text-ink">{label}</span>
    <div className="mt-1.5 flex items-center gap-3 rounded-control border border-border bg-white px-3 py-2">
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} onChange={onUpload} className="sr-only" aria-label={label} tabIndex={-1} />
      <Button variant="outline" size="sm" disabled={busy} onClick={() => inputRef.current?.click()} startIcon={<Upload size={15} />}>Chọn ảnh</Button>
      <span className="text-xs text-muted">JPEG, PNG hoặc WebP</span>
    </div>
  </div>;
}

/** Ảnh lỗi được báo riêng, ảnh tải được vẫn giữ lại. */
async function uploadEvidenceFiles(files: File[], usedCount: number, onError: (message: string) => void): Promise<string[]> {
  if (usedCount + files.length > maxEvidence) {
    onError(`Tối đa ${maxEvidence} ảnh cho mỗi biên bản, bao gồm cả ảnh đã gửi.`);
    return [];
  }
  const results = await Promise.allSettled(files.map(file => incidentsApi.upload(file)));
  const failed = results.find(result => result.status === 'rejected');
  if (failed) onError(errorText(failed.reason));
  return results.flatMap(result => result.status === 'fulfilled' ? [result.value.url] : []);
}

export function IncidentCreateModal({ initialBarcode, onClose, onCreated }: { initialBarcode: string; onClose: () => void; onCreated: (report: IncidentReport) => void }) {
  const toast = useToast();
  const formId = useId();
  const [product, setProduct] = useState<IncidentProduct | null>(null);
  const [type, setType] = useState<IncidentType>('Damaged');
  const [description, setDescription] = useState('');
  const [evidence, setEvidence] = useState<string[]>([]);
  const [busy, setBusy] = useState<'lookup' | 'upload' | 'create' | null>(null);
  const [error, setError] = useState('');
  const canReport = Boolean(product?.canReport);

  const lookup = useCallback(async (code: string) => {
    setBusy('lookup'); setError(''); setProduct(null);
    try { setProduct(await incidentsApi.findProduct(code)); }
    catch (cause) { setError(errorText(cause)); }
    finally { setBusy(null); }
  }, []);
  useEffect(() => {
    if (initialBarcode) void lookup(initialBarcode);
  }, [initialBarcode, lookup]);

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []); event.target.value = '';
    if (!files.length || busy) return;
    setBusy('upload'); setError('');
    const uploaded = await uploadEvidenceFiles(files, evidence.length, message => toast.error(message));
    setEvidence(current => [...current, ...uploaded]);
    setBusy(null);
  };
  const create = async (event: FormEvent) => {
    event.preventDefault(); if (!product || !canReport || busy) return;
    setBusy('create'); setError('');
    try {
      onCreated(await incidentsApi.create({ productId: product.id, type, description, evidenceUrls: evidence }));
    } catch (cause) {
      setError(errorText(cause));
      if (parseProblemDetails(cause).status === 409) {
        try { setProduct(await incidentsApi.findProduct(product.barcode)); }
        catch { setProduct(null); }
      }
      setBusy(null);
    }
  };

  return <Modal
    open
    title="Lập biên bản sự cố"
    description={product ? 'Ghi nhận tình trạng và ảnh chứng cứ.' : 'Chọn sản phẩm ký gửi đang bán để bắt đầu.'}
    onClose={onClose}
    disabled={Boolean(busy)}
    closeOnBackdrop={!product}
    error={error || undefined}
    className={detailModalClass}
    contentClassName="!bg-white space-y-4"
    footer={<>
      <Button variant="outline" onClick={onClose}>Hủy</Button>
      <Button type="submit" form={formId} loading={busy === 'create'} disabled={Boolean(busy) || !canReport || !description.trim() || !evidence.length} startIcon={<Send size={15} />}>Gửi biên bản</Button>
    </>}
  >
    {busy === 'lookup' ? <SkeletonLoading variant="list" count={1} label="Đang tải sản phẩm..." />
      : !product && <IncidentProductPicker initialQuery={initialBarcode} onSelect={next => { setError(''); setProduct(next); }} />}
    {product && <form id={formId} onSubmit={create} className="space-y-4">
      <div className="flex items-start gap-3 rounded-card border border-border bg-surface-dashboard p-3">
        <IncidentProductThumb product={product} className="size-16" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><p className="break-words font-bold text-brand-ink">{product.name}</p><Badge variant={canReport ? 'success' : 'warning'}>{productStatusText[product.status] ?? product.status}</Badge></div>
          <p className="mt-0.5 break-words text-xs text-muted"><span className="font-mono font-semibold text-brand-ink">{product.barcode}</span>{product.sourceType === 'Consignment' && <> · Hợp đồng {product.contractNumber ?? '—'} · {product.customerName ?? 'Khách ký gửi'}</>}</p>
          <p className="mt-1 text-sm text-ink">{product.sourceType === 'Consignment' ? 'Giá thỏa thuận' : 'Giá bán'}: <strong className="tabular-nums">{money(product.listedPrice)}</strong></p>
        </div>
        <Button variant="outline" size="sm" disabled={Boolean(busy)} onClick={() => { setProduct(null); setEvidence([]); setDescription(''); setError(''); }}>Đổi</Button>
      </div>
      {!canReport ? <AlertBanner variant="warning" message={`Chỉ lập biên bản được cho hàng ký gửi đang bán. ${product.blockReason ?? ''}`.trim()} /> : <>
        <div className="grid gap-3 sm:grid-cols-2">
          <Combobox
            label="Loại sự cố"
            value={type}
            onChange={value => setType(value as IncidentType)}
            options={[
              { value: 'Damaged', label: 'Hư hỏng' },
              { value: 'Lost', label: 'Thất lạc' },
              { value: 'TagSwapped', label: 'Nhầm tem' },
            ]}
          />
          <EvidenceUpload label={`Ảnh chứng cứ (tối đa ${maxEvidence} ảnh)`} busy={Boolean(busy)} onUpload={upload} />
        </div>
        <label className="block text-xs font-bold uppercase tracking-wide text-ink">Mô tả<textarea value={description} onChange={event => setDescription(event.target.value)} maxLength={2000} rows={3} className={textareaClass} placeholder="Mô tả tình trạng và thời điểm phát hiện" /></label>
        {evidence.length > 0 && <EvidenceStrip urls={evidence} onRemove={index => setEvidence(current => current.filter((_, i) => i !== index))} />}
      </>}
    </form>}
  </Modal>;
}

export function IncidentManagement() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const createOpen = location.pathname === `${screenPaths.incidents}/new`;
  // Mở từ trang sản phẩm thì khi hủy sẽ quay lại đúng sản phẩm đó.
  const returnTo = (location.state as { returnTo?: string } | null)?.returnTo ?? screenPaths.incidents;
  const linkedBarcode = searchParams.get('barcode')?.trim() ?? '';
  const selectedId = createOpen ? null : searchParams.get('report');
  const canCreate = hasPermission('incidents.create');
  const canReview = hasPermission('incidents.review');
  const canViewSettlement = hasPermission('settlements.read');
  const [data, setData] = useState<PagedResponse<IncidentReport> | null>(null);
  const [counts, setCounts] = useState<IncidentCounts | null>(null);
  const [countsLoading, setCountsLoading] = useState(true);
  const [selected, setSelected] = useState<IncidentReport | null>(null);
  const [selectedRowId, setSelectedRowId] = useState<string | null>(selectedId);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [detailRefresh, setDetailRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [listError, setListError] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<IncidentFilter>('all');
  const [page, setPage] = useState(1);
  const listRequest = useRef(0);
  const countsRequest = useRef(0);
  const [newEvidence, setNewEvidence] = useState<string[]>([]);
  const [compensation, setCompensation] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [recheckReason, setRecheckReason] = useState('');
  const [resubmissionDescription, setResubmissionDescription] = useState('');

  const applyQuery = (next: string) => { setQuery(next); setPage(1); setSelectedRowId(null); };
  useAutoSearch(search, query, applyQuery);

  const load = useCallback(async () => {
    const request = ++listRequest.current;
    setLoading(true); setListError('');
    try {
      const result = await incidentsApi.list({ page, pageSize: incidentPageSize, q: query || undefined, status: status === 'all' ? undefined : status });
      if (request === listRequest.current) setData(result);
    } catch (cause) { if (request === listRequest.current) setListError(errorText(cause)); }
    finally { if (request === listRequest.current) setLoading(false); }
  }, [page, query, status]);
  const loadCounts = useCallback(async () => {
    const request = ++countsRequest.current;
    setCountsLoading(true);
    try {
      const totals = await Promise.all(incidentFilters.map(async filter => {
        const result = await incidentsApi.list({ page: 1, pageSize: 1, status: filter === 'all' ? undefined : filter });
        return [filter, result.totalCount] as const;
      }));
      if (request === countsRequest.current) setCounts(Object.fromEntries(totals) as IncidentCounts);
    } catch { /* The main list shows the actionable error; keep the last known counters. */ }
    finally { if (request === countsRequest.current) setCountsLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { void loadCounts(); }, [loadCounts]);

  const summaryCards: ShopSummaryCard<IncidentFilter>[] = [
    { id: 'all', label: 'Tổng biên bản', value: counts?.all, hint: 'Tất cả sự cố', icon: FileText, tone: 'bg-brand-pink-light text-brand-highlight' },
    { id: 'Pending', label: 'Chờ quản lý duyệt', value: counts?.Pending, hint: 'Cần xem chứng cứ', icon: Clock3, tone: 'bg-state-warning-soft text-state-warning' },
    { id: 'NeedsRecheck', label: 'Chờ bổ sung', value: counts?.NeedsRecheck, hint: 'Nhân viên cần cập nhật', icon: RefreshCw, tone: 'bg-state-info-soft text-state-info' },
    { id: 'Approved', label: 'Đã duyệt bồi thường', value: counts?.Approved, hint: 'Chờ xử lý lệnh chi', icon: ShieldCheck, tone: 'bg-state-success-soft text-state-success' },
    { id: 'Compensated', label: 'Đã duyệt chi', value: counts?.Compensated, hint: 'Theo dõi tại Quyết toán', icon: Check, tone: 'bg-brand-lavender/40 text-brand-ink' },
  ];
  const selectStatus = (next: IncidentFilter) => { setStatus(next); setPage(1); setSelectedRowId(null); };
  const clearSearch = () => { setSearch(''); setQuery(''); setPage(1); setSelectedRowId(null); };
  const resetFilters = () => { clearSearch(); setStatus('all'); };
  const filterChips: ListFilterChip[] = [
    ...(query ? [{ id: 'query', label: `Tìm: ${query}`, onRemove: clearSearch }] : []),
    ...(status !== 'all' ? [{ id: 'status', label: `Trạng thái: ${summaryCards.find(card => card.id === status)?.label ?? status}`, onRemove: () => selectStatus('all') }] : []),
  ];

  useEffect(() => {
    if (!selectedId) { setSelected(null); return; }
    let active = true;
    setSelected(null);
    setDetailError('');
    setDetailLoading(true);
    void incidentsApi.detail(selectedId)
      .then(report => {
        if (!active) return;
        setSelected(report);
        setReviewNote('');
        setRecheckReason('');
        setCompensation(toDecimalMoneyInput(report.agreedPrice));
        setResubmissionDescription(report.description);
        setNewEvidence([]);
      })
      .catch(cause => { if (active) setDetailError(errorText(cause)); })
      .finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; };
  }, [selectedId, detailRefresh]);

  const openDetail = (id: string) => {
    setSelectedRowId(id);
    setError('');
    setSearchParams(current => {
      const next = new URLSearchParams(current);
      next.set('report', id);
      return next;
    });
  };
  const closeDetail = () => {
    setError('');
    setSearchParams(current => {
      const next = new URLSearchParams(current);
      next.delete('report');
      return next;
    });
  };
  const refreshSelected = async (updated: IncidentReport, message: string) => {
    setSelected(updated);
    toast.success(message);
    setDetailRefresh(current => current + 1);
    await Promise.all([load(), loadCounts()]);
  };
  const uploadEvidence = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []); event.target.value = '';
    if (!files.length || busy) return;
    setBusy(true); setError('');
    const uploaded = await uploadEvidenceFiles(files, (selected?.evidenceUrls.length ?? 0) + newEvidence.length, message => toast.error(message));
    setNewEvidence(current => [...current, ...uploaded]);
    setBusy(false);
  };
  const onCreated = (created: IncidentReport) => {
    toast.success('Đã gửi biên bản. Sản phẩm được tạm giữ cho tới khi quản lý xử lý.');
    navigate(`${screenPaths.incidents}?report=${encodeURIComponent(created.id)}`, { replace: true });
    void load(); void loadCounts();
  };
  const resubmit = async (event: FormEvent) => {
    event.preventDefault(); if (!selected || busy) return;
    setBusy(true); setError('');
    try {
      const updated = await incidentsApi.resubmit(selected.id, { description: resubmissionDescription, evidenceUrls: newEvidence });
      setNewEvidence([]);
      await refreshSelected(updated, 'Đã gửi thông tin bổ sung cho quản lý.');
    }
    catch (cause) { setError(errorText(cause)); }
    finally { setBusy(false); }
  };
  const approve = async (event: FormEvent) => {
    event.preventDefault(); if (!selected || busy) return;
    const amount = parseDecimalMoney(compensation);
    if (amount === null || amount <= 0 || amount > selected.agreedPrice) {
      setError(`Số tiền bồi thường phải lớn hơn 0 và tối đa ${money(selected.agreedPrice)}.`);
      return;
    }
    if (amount < selected.agreedPrice && !reviewNote.trim()) {
      setError('Cần ghi lý do khi bồi thường thấp hơn giá đã thỏa thuận.');
      return;
    }
    setBusy(true); setError('');
    try {
      const updated = await incidentsApi.approve(selected.id, amount, reviewNote);
      setReviewNote('');
      await refreshSelected(
        updated,
        updated.payoutNumber
          ? `Đã duyệt mức bồi thường và lập lệnh chi ${updated.payoutNumber} (${payoutStateText[updated.payoutStatus ?? 'Pending']}).`
          : 'Đã duyệt biên bản. Khoản bồi thường sẽ xuất hiện trong quyết toán.',
      );
    }
    catch (cause) { setError(errorText(cause)); }
    finally { setBusy(false); }
  };
  const requestRecheck = async (event: FormEvent) => {
    event.preventDefault(); if (!selected || busy) return;
    setBusy(true); setError('');
    try {
      const updated = await incidentsApi.requestRecheck(selected.id, recheckReason);
      setRecheckReason('');
      await refreshSelected(updated, 'Đã yêu cầu nhân viên kiểm tra và bổ sung. Sản phẩm vẫn được tạm giữ.');
    }
    catch (cause) { setError(errorText(cause)); }
    finally { setBusy(false); }
  };

  if (createOpen && !canCreate) return <Navigate to="/unauthorized" replace />;

  return <section className="space-y-5" aria-labelledby="incidents-heading">
    <PageHeaderCard
      icon={<AlertTriangle size={24} />}
      title="Danh sách biên bản sự cố"
      titleId="incidents-heading"
      description="Tra cứu biên bản, xem chứng cứ và xử lý bồi thường."
      actions={canCreate ? <Button onClick={() => navigate(`${screenPaths.incidents}/new`)} startIcon={<Plus size={16} />}>Tạo biên bản</Button> : undefined}
    />
    <ShopSummaryStrip cards={summaryCards} loading={countsLoading} activeQuickFilter={status} onSelectQuickFilter={selectStatus} ariaLabel="Thống kê nhanh sự cố" loadingLabel="Đang tải thống kê sự cố…" />

    <DataTableCard className="min-w-0 !bg-white !p-0">
      <div className="border-b border-border px-4 py-5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-brand-ink">Danh sách biên bản</h2>
            {loading && !data ? <ListCountSkeleton /> : !listError && data && <p className="mt-0.5 text-xs text-text-secondary">Hiển thị <span className="font-semibold tabular-nums text-brand-ink">{data.items.length}</span> / <span className="font-semibold tabular-nums text-brand-ink">{data.totalCount.toLocaleString('vi-VN')}</span> biên bản{query || status !== 'all' ? ' phù hợp bộ lọc' : ''}</p>}
          </div>
          <Button variant="outline" size="sm" disabled={loading} onClick={() => { void load(); void loadCounts(); }} startIcon={<RefreshCw size={14} className={loading ? 'animate-spin motion-reduce:animate-none' : ''} />}>Làm mới</Button>
        </div>
        <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={event => { event.preventDefault(); applyQuery(search.trim()); }}>
          <div className="min-w-52 flex-1"><Input variant="filter" id="incident-search" label="Tìm biên bản sự cố" value={search} onChange={event => setSearch(event.target.value)} startAdornment={<Search size={17} aria-hidden="true" />} endAdornment={search ? <button type="button" aria-label="Xóa từ khóa tìm kiếm" onClick={clearSearch} className="rounded-md p-1 text-muted hover:bg-surface-dashboard hover:text-brand-ink"><X size={15} aria-hidden="true" /></button> : undefined} placeholder="Barcode, sản phẩm, hợp đồng, khách hàng…" /></div>
        <div className="w-full sm:w-52"><Combobox
          label="Trạng thái biên bản"
          value={status}
          onChange={value => selectStatus(value as IncidentFilter)}
          options={[
            { value: 'all', label: 'Tất cả trạng thái' },
            { value: 'Pending', label: 'Chờ duyệt' },
            { value: 'NeedsRecheck', label: 'Chờ bổ sung' },
            { value: 'Approved', label: 'Đã duyệt bồi thường' },
            { value: 'Compensated', label: 'Đã duyệt chi' },
          ]}
        /></div>
      </form>
      <ListFilterChips filters={filterChips} onReset={resetFilters} />
    </div>
      {loading && !data ? <SkeletonLoading variant="table" columns={5} count={4} label="Đang tải biên bản..." /> : listError ? <ErrorState title="Không thể tải biên bản" description={listError} onRetry={() => void load()} /> : (
        <Table
          className={`!rounded-t-none !rounded-b-card !border-0 !bg-white transition-opacity duration-150 ${loading ? 'pointer-events-none opacity-60' : 'opacity-100'}`}
          rowKey="id"
          data={data?.items ?? []}
          selectedRowKey={selectedRowId}
          selectionAppearance="accent"
          onRowClick={item => setSelectedRowId(item.id)}
          onRowDoubleClick={item => openDetail(item.id)}
          emptyTitle="Chưa có biên bản phù hợp"
          emptyMessage="Thử thay đổi bộ lọc hoặc tạo biên bản mới."
          columns={[
            {
              key: 'product',
              header: 'Sản phẩm',
              render: item => (
                <div className="min-w-48">
                  <p className="font-bold text-brand-ink">{item.productName}</p>
                </div>
              ),
            },
            {
              key: 'type',
              header: 'Tình trạng',
              cellClassName: 'whitespace-nowrap',
              render: item => (
                <Badge variant={typeVariant[item.type] ?? 'neutral'}>
                  {typeText[item.type] ?? item.type}
                </Badge>
              ),
            },
            {
              key: 'compensation',
              header: 'Bồi thường',
              headerClassName: 'text-right',
              cellClassName: 'text-right whitespace-nowrap',
              render: item => (
                <strong className="tabular-nums text-brand-ink">
                  {item.compensationAmount > 0 ? money(item.compensationAmount) : 'Chưa duyệt'}
                </strong>
              ),
            },
            {
              key: 'status',
              header: 'Trạng thái',
              render: item => {
                const badge = resolveIncidentBadge(item);
                return <Badge variant={badge.variant}>{badge.label}</Badge>;
              },
            },
            {
              key: 'action',
              header: 'Thao tác',
              headerClassName: 'w-28 text-center whitespace-nowrap',
              cellClassName: 'text-center whitespace-nowrap',
              render: item => <TableDetailButton onClick={() => openDetail(item.id)} />,
            },
          ]}
        />
      )}
      {data && data.totalPages > 1 && <div className="border-t border-border px-4 py-4 sm:px-6">
        <Pagination page={page} totalPages={data.totalPages} onPageChange={setPage} loading={loading} />
      </div>}
    </DataTableCard>
    <Modal
      open={Boolean(selectedId)}
      title="Chi tiết biên bản"
      description={selected?.id === selectedId ? `${selected.productBarcode} · ${resolveIncidentBadge(selected).label}` : 'Chứng cứ và lịch sử xử lý'}
      onClose={closeDetail}
      disabled={busy}
      error={error || undefined}
      className={detailModalClass}
      contentClassName="!bg-white"
    >
        {detailLoading || (!detailError && selected?.id !== selectedId) ? <SkeletonLoading variant="list" count={3} label="Đang tải biên bản..." />
          : detailError ? <ErrorState title="Không thể tải biên bản" description={detailError} onRetry={() => setDetailRefresh(current => current + 1)} />
          : selected?.id === selectedId ? <IncidentDetail report={selected} busy={busy} canCreate={canCreate} canReview={canReview} canViewSettlement={canViewSettlement} onOpenPayout={payoutId => navigate(`${screenPaths.settlement}?payout=${encodeURIComponent(payoutId)}`)} compensation={compensation} reviewNote={reviewNote} recheckReason={recheckReason} resubmissionDescription={resubmissionDescription} onResubmissionDescription={setResubmissionDescription} onCompensation={setCompensation} onReviewNote={setReviewNote} onRecheckReason={setRecheckReason} onApprove={approve} onRequestRecheck={requestRecheck} onResubmit={resubmit} onUpload={uploadEvidence} evidence={newEvidence} onRemoveEvidence={index => setNewEvidence(current => current.filter((_, i) => i !== index))} />
          : <EmptyState title="Không tìm thấy biên bản" description="Chọn biên bản khác trong danh sách." icon={<ClipboardList size={22} />} />}
    </Modal>
    {createOpen && <IncidentCreateModal key={linkedBarcode} initialBarcode={linkedBarcode} onClose={() => navigate(returnTo, { replace: true })} onCreated={onCreated} />}
  </section>;
}

function IncidentDetail(props: {
  report: IncidentReport; busy: boolean; canCreate: boolean; canReview: boolean; canViewSettlement: boolean; onOpenPayout: (payoutId: string) => void;
  compensation: string; reviewNote: string; recheckReason: string; resubmissionDescription: string;
  evidence: string[]; onCompensation: (value: string) => void; onReviewNote: (value: string) => void;
  onResubmissionDescription: (value: string) => void; onRecheckReason: (value: string) => void;
  onApprove: (event: FormEvent) => void; onRequestRecheck: (event: FormEvent) => void; onResubmit: (event: FormEvent) => void;
  onUpload: (event: ChangeEvent<HTMLInputElement>) => void; onRemoveEvidence: (index: number) => void;
}) {
  const { report, busy } = props;
  const recheck = report.status === 'NeedsRecheck' && props.canCreate;
  const pending = report.status === 'Pending' && props.canReview;
  const badge = resolveIncidentBadge(report);
  return <div className="space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div><h3 className="text-lg font-bold text-brand-ink">{report.productName}</h3><p className="text-xs text-muted">{report.productBarcode} · Hợp đồng {report.contractNumber ?? '—'} · {report.customerName ?? 'Khách ký gửi'} · {typeText[report.type]}</p></div>
      <Badge variant={badge.variant}>{badge.label}</Badge>
    </div>
    <div className="space-y-1 rounded-card border border-border bg-surface-dashboard p-4 text-sm text-ink">
      <p><strong>Biên bản:</strong> {report.description}</p>
      <p><strong>Giá thỏa thuận:</strong> {money(report.agreedPrice)}</p>
      {report.compensationAmount > 0 && <p><strong>Mức bồi thường:</strong> {money(report.compensationAmount)}</p>}
      {report.approvedByEmployeeId && <p><strong>Người duyệt:</strong> {report.approvedByName || report.approvedByEmployeeId} {report.approvedAt ? `· ${dateTime(report.approvedAt)}` : ''}</p>}
      {report.reviewNote && <p><strong>Ghi chú:</strong> {report.reviewNote}</p>}
    </div>
    {report.payoutNumber && report.payoutStatus && (
      <AlertBanner
        variant="info"
        message={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Đã gắn với lệnh chi <strong>{report.payoutNumber}</strong> ({payoutStateText[report.payoutStatus]}).
            </span>
            {props.canViewSettlement && report.payoutId && (
              <Button size="sm" variant="outline" onClick={() => props.onOpenPayout(report.payoutId!)}>
                Xem lệnh chi tại Quyết toán →
              </Button>
            )}
          </div>
        }
      />
    )}
    <div><h4 className="mb-2 text-sm font-bold text-ink">Ảnh chứng cứ</h4><EvidenceStrip urls={report.evidenceUrls} /></div>
    {recheck && <form onSubmit={props.onResubmit} className="space-y-3 rounded-card border border-border bg-surface-dashboard p-4">
      <h4 className="font-bold text-brand-ink">Bổ sung theo yêu cầu quản lý</h4>
      <label className="block text-xs font-bold uppercase tracking-wide text-ink">Mô tả cập nhật<textarea value={props.resubmissionDescription} onChange={event => props.onResubmissionDescription(event.target.value)} maxLength={2000} rows={2} className={textareaClass} /></label>
      <EvidenceUpload label={`Thêm ảnh chứng cứ (đã chọn ${report.evidenceUrls.length + props.evidence.length}/10)`} busy={busy} onUpload={props.onUpload} />
      {props.evidence.length > 0 && <EvidenceStrip urls={props.evidence} onRemove={props.onRemoveEvidence} />}
      <Button type="submit" disabled={busy || !props.resubmissionDescription.trim()} startIcon={<Send size={15} />}>Gửi bổ sung</Button>
    </form>}
    {pending && <div className="space-y-4 border-t border-border pt-4">
      <form onSubmit={props.onApprove} className="space-y-3">
        <h4 className="flex items-center gap-2 font-bold text-brand-ink"><ShieldCheck size={17} /> Duyệt bồi thường</h4>
        <DecimalMoneyInput
          label={'Số tiền (tối đa ' + money(report.agreedPrice) + ')'}
          value={props.compensation}
          onChange={props.onCompensation}
          placeholder="Nhập mức bồi thường"
          helperText="Tự động thêm dấu chấm ngăn cách; có thể xóa hết để nhập lại."
          error={(() => {
            const parsed = parseDecimalMoney(props.compensation);
            if (!props.compensation) return undefined;
            if (parsed === null || parsed <= 0 || parsed > report.agreedPrice) {
              return `Số tiền phải lớn hơn 0 và tối đa ${money(report.agreedPrice)}.`;
            }
            return undefined;
          })()}
        />
        <Input label="Lý do nếu bồi thường thấp hơn giá thỏa thuận" value={props.reviewNote} onChange={event => props.onReviewNote(event.target.value)} maxLength={1000} />
        <Button type="submit" disabled={busy || !props.compensation} startIcon={<Check size={15} />}>Duyệt mức bồi thường</Button>
      </form>
      <form onSubmit={props.onRequestRecheck} className="space-y-3 border-t border-border pt-4">
        <label className="block text-xs font-bold uppercase tracking-wide text-ink">Yêu cầu kiểm tra lại<textarea value={props.recheckReason} onChange={event => props.onRecheckReason(event.target.value)} maxLength={1000} rows={2} className={textareaClass} placeholder="Nêu thông tin hoặc ảnh cần nhân viên bổ sung" /></label>
        <Button type="submit" variant="outline" disabled={busy || !props.recheckReason.trim()} startIcon={<RefreshCw size={15} />}>Yêu cầu kiểm tra lại</Button>
      </form>
    </div>}
    {report.history && <div className="border-t border-border pt-4">
      <h4 className="mb-2 text-sm font-bold text-ink">Lịch sử thao tác</h4>
      <ol className="space-y-2">{report.history.map(event => {
        const changes = parseAuditChanges(event.changes).filter(change => !hiddenHistoryFields.has(change.field));
        return <li key={event.id} className="rounded-card border border-border bg-surface-dashboard p-3 text-xs">
        <p className="font-semibold text-ink">{getActionPresentation(event.action, 'IncidentReport').label} · {dateTime(event.occurredAt)}</p>
        <p className="mt-0.5 text-muted">{event.reason || getActorTypeLabel(event.actorType)}</p>
        {changes.length > 0 && <details className="mt-2">
          <summary className="cursor-pointer font-semibold text-brand-ink">Xem chi tiết thay đổi</summary>
          <dl className="mt-2 space-y-1 border-t border-border pt-2">
            {changes.map(change => <div key={change.field} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-2"><dt className="text-muted">{change.label}</dt><dd className="break-words text-ink">{change.field === 'Type' ? typeText[change.newValue.text as IncidentType] ?? change.newValue.text : change.newValue.text}</dd></div>)}
          </dl>
        </details>}
      </li>})}</ol>
    </div>}
  </div>;
}
