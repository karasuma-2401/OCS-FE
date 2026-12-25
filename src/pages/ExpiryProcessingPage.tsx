import { useEffect, useState } from 'react';
import { CalendarClock, Search, RefreshCw, X, FileText, Clock3, Handshake, CheckCircle2 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useLinkedRecord } from '@/components/shop/customers/useLinkedRecord';
import { expiryApi, type ExpiryProcessing } from '@/api/expiry';
import { AlertBanner, Badge, Button, DataTableCard, Combobox, DatePicker, EmptyState, ErrorState, Input, ListCountSkeleton, Modal, PageHeaderCard, Pagination, SkeletonLoading, Table, TableDetailButton, type TableColumn } from '@/components/shared';
import { ShopSummaryStrip } from '@/components/shop/ShopSummaryStrip';
import { ListFilterChips, type ListFilterChip } from '@/components/shop/ListFilterChips';
import { useAutoSearch } from '@/hooks/useAutoSearch';
import { ExpiryDetailsModal, ExpiryTypeBadge, expiryDate, expiryLabel, expiryError } from '@/components/shop/ExpiryDetailsModal';

const initialFilters = { q: '', customer: '', status: 'Pending', type: '', from: '', to: '' };
const summaryCards = [
  { status: '', label: 'Tổng phiếu hết hạn', hint: 'Tất cả phiếu xử lý', icon: FileText, tone: 'bg-brand-pink-light text-brand-highlight' },
  { status: 'Pending', label: 'Phiếu chờ xử lý', hint: 'Cần trả khách / quyên góp', icon: Clock3, tone: 'bg-state-warning-soft text-state-warning' },
  { status: 'OverdueDonated', label: 'Chờ quyên góp', hint: 'Đã duyệt hàng không nhận', icon: Handshake, tone: 'bg-state-info-soft text-state-info' },
  { status: 'Completed', label: 'Phiếu hoàn tất', hint: 'Đã bàn giao đủ sản phẩm', icon: CheckCircle2, tone: 'bg-state-success-soft text-state-success' },
];
const PAGE_SIZE = 10;
const UPCOMING_DEADLINE_DAYS = 3;

function vietnamDayStamp(value: Date | string): number | null {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = Number(parts.find(part => part.type === 'year')?.value);
  const month = Number(parts.find(part => part.type === 'month')?.value);
  const day = Number(parts.find(part => part.type === 'day')?.value);
  if (!year || !month || !day) return null;
  return Date.UTC(year, month - 1, day);
}

/** Returns true when a pending Return case's pickup deadline is due, overdue, or within 3 days. */
export function isUrgentCollectionDeadline(
  row: Pick<ExpiryProcessing, 'type' | 'status' | 'collectionDeadline'>,
  now: Date = new Date(),
): boolean {
  if (row.type !== 'Return' || row.status === 'Completed' || !row.collectionDeadline) return false;
  const deadlineDay = vietnamDayStamp(row.collectionDeadline);
  const todayDay = vietnamDayStamp(now);
  if (deadlineDay === null || todayDay === null) return false;
  const diffDays = Math.round((deadlineDay - todayDay) / 86_400_000);
  return diffDays <= UPCOMING_DEADLINE_DAYS;
}

export function ExpiryProcessingPage() {
  const [params, setParams] = useSearchParams();
  const linkedId = params.get('expiryId');
  const linked = useLinkedRecord(linkedId, expiryApi.detail);
  const closeLinked = () => setParams(current => { const next = new URLSearchParams(current); next.delete('expiryId'); return next; }, { replace: true });
  const [rows, setRows] = useState<ExpiryProcessing[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ExpiryProcessing | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [draft, setDraft] = useState(initialFilters);
  const [filters, setFilters] = useState(initialFilters);
  const [dateKey, setDateKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [summary, setSummary] = useState<number[]>([]);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState('');
  const updateDraft = (key: keyof typeof draft, value: string) => setDraft(current => ({ ...current, [key]: value }));
  const applyField = (key: keyof typeof filters, value: string) => {
    setDraft(current => ({ ...current, [key]: value }));
    setFilters(current => ({ ...current, [key]: value }));
    setPage(1); setSelectedId(null); setDetail(null);
  };
  const applySearch = (values: Partial<typeof filters>) => { setFilters(current => ({ ...current, ...values })); setPage(1); setSelectedId(null); setDetail(null); };
  useAutoSearch(draft.q, filters.q, q => applySearch({ q }));
  useAutoSearch(draft.customer, filters.customer, customer => applySearch({ customer }));
  const resetFilters = (status = '') => {
    const empty = { ...initialFilters, status };
    setDraft(empty); setFilters(empty); setDateKey(x => x + 1); setPage(1); setSelectedId(null); setDetail(null);
  };
  const chips: ListFilterChip[] = Object.entries(filters).filter(([, value]) => value).map(([key, value]) => ({
    id: key, label: key === 'q' ? `Từ khóa: “${value}”` : key === 'customer' ? `Khách hàng: “${value}”`
      : key === 'status' ? `Trạng thái: ${summaryCards.find(card => card.status === value)?.label ?? value}`
      : key === 'type' ? `Hướng xử lý: ${value === 'Return' ? 'Hoàn trả' : 'Quyên góp'}`
      : `${key === 'from' ? 'Hạn nhận từ' : 'Hạn nhận đến'}: ${expiryDate(value)}`,
    onRemove: () => { applyField(key as keyof typeof filters, ''); if (key === 'from' || key === 'to') setDateKey(x => x + 1); },
  }));
  // Trang mở lên đã lọc sẵn "Chờ xử lý" nên phải dựa vào tổng số phiếu để biết là chưa có gì hay không khớp bộ lọc.
  const nothingYet = summary[0] === 0;
  const activeQuickFilter = filters.q || filters.customer || filters.type || filters.from || filters.to ? null : filters.status || 'all';
  useEffect(() => {
    let active = true;
    setSummaryLoading(true); setSummaryError('');
    Promise.all(summaryCards.map(card => expiryApi.list({ page: 1, pageSize: 1, status: card.status || undefined })))
      .then(results => { if (active) setSummary(results.map(result => result.totalCount)); })
      .catch(err => { if (active) { setSummary([]); setSummaryError(expiryError(err)); } })
      .finally(() => { if (active) setSummaryLoading(false); });
    return () => { active = false; };
  }, [refresh]);
  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    expiryApi.list({ page, pageSize: PAGE_SIZE, q: filters.q.trim() || undefined, customerQuery: filters.customer.trim() || undefined,
      status: filters.status || undefined, type: filters.type || undefined,
      deadlineFrom: filters.from ? `${filters.from}T00:00:00+07:00` : undefined,
      deadlineTo: filters.to ? `${filters.to}T23:59:59.999+07:00` : undefined })
      .then(result => { if (active) { setRows(result.items); setTotal(result.totalCount); if (page > 1 && !result.items.length) setPage(Math.max(1, Math.ceil(result.totalCount / PAGE_SIZE))); } })
      .catch(err => { if (active) { setRows([]); setError(expiryError(err)); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, filters, refresh]);
  const columns: TableColumn<ExpiryProcessing>[] = [
    {
      key: 'contract',
      header: 'Hợp đồng',
      headerClassName: 'whitespace-nowrap',
      cellClassName: 'whitespace-nowrap',
      render: row => <span className="font-bold text-brand-highlight">{row.contractNumber}</span>,
    },
    {
      key: 'customer',
      header: 'Khách hàng',
      headerClassName: 'whitespace-nowrap',
      render: row => <span className="font-semibold text-ink">{row.customerName || 'Khách ký gửi'}</span>,
    },
    {
      key: 'phone',
      header: 'SĐT',
      headerClassName: 'whitespace-nowrap',
      cellClassName: 'whitespace-nowrap tabular-nums',
      render: row => (
        <span className={row.customerPhone ? 'text-ink' : 'text-muted'}>
          {row.customerPhone || '—'}
        </span>
      ),
    },
    {
      key: 'endsAt',
      header: 'Ngày hết hạn',
      headerClassName: 'whitespace-nowrap',
      cellClassName: 'whitespace-nowrap tabular-nums',
      render: row => (
        <span className={row.endsAt ? 'text-ink' : 'text-muted'}>
          {row.endsAt ? expiryDate(row.endsAt) : '—'}
        </span>
      ),
    },
    {
      key: 'deadline',
      header: 'Hạn nhận hàng',
      headerClassName: 'whitespace-nowrap',
      cellClassName: 'whitespace-nowrap tabular-nums',
      render: row => {
        if (row.type !== 'Return') return <span className="text-muted">Không áp dụng</span>;
        if (!row.collectionDeadline) return <span className="text-muted">{expiryDate(null)}</span>;
        const urgent = isUrgentCollectionDeadline(row);
        return (
          <span className={urgent ? 'font-semibold text-state-danger' : 'text-ink'}>
            {expiryDate(row.collectionDeadline)}
          </span>
        );
      },
    },
    {
      key: 'type',
      header: 'Hình thức',
      headerClassName: 'whitespace-nowrap',
      cellClassName: 'whitespace-nowrap',
      render: row => <ExpiryTypeBadge type={row.type} />,
    },
    {
      key: 'status',
      header: 'Trạng thái',
      headerClassName: 'whitespace-nowrap',
      cellClassName: 'whitespace-nowrap',
      render: row => <Badge variant={row.status === 'Completed' ? 'success' : 'warning'}>{expiryLabel(row)}</Badge>,
    },
    {
      key: 'progress',
      header: 'Sản phẩm',
      headerClassName: 'whitespace-nowrap',
      cellClassName: 'whitespace-nowrap tabular-nums',
      render: row => (
        <span className="font-semibold text-ink">
          {row.products.filter(p => p.status !== 'Expired').length}/{row.products.length} đã xử lý
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Thao tác',
      headerClassName: 'w-28 text-center whitespace-nowrap',
      cellClassName: 'text-center whitespace-nowrap',
      render: row => <TableDetailButton onClick={() => { if (linkedId) closeLinked(); setSelectedId(row.id); setDetail(row); }} />,
    },
  ];
  return <section className="space-y-5 text-ink">
    <PageHeaderCard icon={<CalendarClock size={24} aria-hidden="true" />} title="Xử lý hàng ký gửi hết hạn" description="Theo dõi hàng cần trả khách hoặc bàn giao quyên góp." />
    <ShopSummaryStrip cards={summaryCards.map((card, index) => ({ ...card, id: card.status || 'all', value: summary[index] }))} loading={summaryLoading} activeQuickFilter={activeQuickFilter} onSelectQuickFilter={id => resetFilters(id === 'all' ? '' : id)} gridClassName="grid-cols-2 sm:grid-cols-4" ariaLabel="Thống kê nhanh hàng hết hạn" loadingLabel="Đang tải thống kê hàng hết hạn…" />
    {summaryError && <AlertBanner variant="error" title="Không thể tải thống kê" message={summaryError} action={{ label: 'Thử lại', onClick: () => setRefresh(x => x + 1) }} />}
    <DataTableCard aria-label="Danh sách hàng hết hạn" className="min-w-0 !bg-white !p-0">
      <div className="border-b border-border px-4 py-5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-base font-bold text-brand-ink">Danh sách hàng hết hạn</h2>{loading && !rows ? <ListCountSkeleton /> : !error && rows && <p className="mt-0.5 text-xs text-text-secondary">Hiển thị <span className="font-semibold tabular-nums text-brand-ink">{rows.length}</span> / <span className="font-semibold tabular-nums text-brand-ink">{total.toLocaleString('vi-VN')}</span> phiếu{chips.length ? ' phù hợp bộ lọc' : ''}</p>}</div>
          <Button variant="outline" size="sm" aria-label="Làm mới danh sách hàng hết hạn" disabled={loading} onClick={() => setRefresh(x => x + 1)} startIcon={<RefreshCw size={14} aria-hidden="true" className={loading ? 'animate-spin motion-reduce:animate-none' : ''} />}>Làm mới</Button>
        </div>
        <form className="mt-4 flex flex-wrap gap-2" onSubmit={event => { event.preventDefault(); applySearch({ q: draft.q.trim(), customer: draft.customer.trim() }); }}>
          <div className="min-w-[220px] flex-1">
            <Input aria-label="Tìm hợp đồng hoặc sản phẩm" placeholder="Mã hợp đồng, tên hoặc barcode sản phẩm…" autoComplete="off" value={draft.q} onChange={e => updateDraft('q', e.target.value)} startAdornment={<Search size={18} aria-hidden="true" />} endAdornment={draft.q ? <button type="button" aria-label="Xóa từ khóa tìm kiếm" onClick={() => applyField('q', '')} className="rounded-md p-1 text-muted hover:bg-surface-dashboard hover:text-brand-ink"><X size={15} aria-hidden="true" /></button> : undefined} />
          </div>
          <div className="min-w-[220px] flex-1">
            <Input aria-label="Tìm khách hàng" placeholder="Tên hoặc số điện thoại khách hàng…" autoComplete="off" maxLength={200} value={draft.customer} onChange={e => updateDraft('customer', e.target.value)} startAdornment={<Search size={18} aria-hidden="true" />} endAdornment={draft.customer ? <button type="button" aria-label="Xóa từ khóa khách hàng" onClick={() => applyField('customer', '')} className="rounded-md p-1 text-muted hover:bg-surface-dashboard hover:text-brand-ink"><X size={15} aria-hidden="true" /></button> : undefined} />
          </div>
        </form>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Combobox label="Trạng thái" value={filters.status} onChange={value => applyField('status', value)} options={[{ value: '', label: 'Tất cả trạng thái' }, { value: 'Pending', label: 'Chờ xử lý' }, { value: 'OverdueDonated', label: 'Đã duyệt quyên góp' }, { value: 'Completed', label: 'Hoàn tất' }]} />
          <Combobox label="Hướng xử lý" value={filters.type} onChange={value => applyField('type', value)} options={[{ value: '', label: 'Tất cả hình thức' }, { value: 'Return', label: 'Hoàn trả' }, { value: 'Donate', label: 'Quyên góp' }]} />
          <DatePicker key={`from-${dateKey}`} label="Hạn nhận từ" value={filters.from} max={filters.to || undefined} onChange={value => applyField('from', value)} />
          <DatePicker key={`to-${dateKey}`} label="Hạn nhận đến" value={filters.to} min={filters.from || undefined} onChange={value => applyField('to', value)} />
        </div>
        <ListFilterChips filters={chips} onReset={() => resetFilters()} />
        <p className="mt-3 text-right text-xs text-muted sm:hidden">Vuốt ngang để xem bảng</p>
      </div>
      {loading && !rows ? <SkeletonLoading variant="table" columns={9} count={5} label="Đang tải danh sách hàng hết hạn..." /> : error ? <ErrorState title="Không thể tải danh sách" description={error} onRetry={() => setRefresh(x => x + 1)} /> : !rows?.length ? <EmptyState icon={<CalendarClock size={22} aria-hidden="true" />}
        title={nothingYet ? 'Chưa có hàng hết hạn' : 'Không có phiếu phù hợp'}
        description={nothingYet ? 'Khi hợp đồng ký gửi hết hạn mà còn hàng chưa bán, phiếu xử lý sẽ xuất hiện tại đây.' : 'Thử thay đổi hoặc xóa bộ lọc để xem các phiếu khác.'}
        action={!nothingYet && chips.length ? <Button variant="outline" size="sm" onClick={() => resetFilters()}>Xóa bộ lọc</Button> : undefined} /> : <><Table className={`!rounded-t-none ${total > PAGE_SIZE ? '!rounded-b-none' : '!rounded-b-card'} !border-0 !bg-white transition-opacity duration-150 ${loading ? 'pointer-events-none opacity-60' : 'opacity-100'}`} columns={columns} data={rows} rowKey="id" selectedRowKey={selectedId} selectionAppearance="accent" onRowClick={row => setSelectedId(row.id)} onRowDoubleClick={row => { if (linkedId) closeLinked(); setSelectedId(row.id); setDetail(row); }} />{total > PAGE_SIZE && <div className="border-t border-border p-4"><Pagination page={page} totalPages={Math.ceil(total / PAGE_SIZE)} onPageChange={next => { setPage(next); setSelectedId(null); }} /></div>}</>}
    </DataTableCard>
    {detail && <ExpiryDetailsModal key={detail.id} item={detail} onClose={() => setDetail(null)} onUpdated={() => setRefresh(x => x + 1)} />}
    {linkedId && (linked.record ? <ExpiryDetailsModal key={linkedId} item={linked.record} onClose={closeLinked} onUpdated={() => setRefresh(x => x + 1)} /> : <Modal open title="Chi tiết hàng hết hạn" onClose={closeLinked}>{linked.error ? <ErrorState title="Không thể mở phiếu" description={linked.error} onRetry={linked.retry} /> : <SkeletonLoading variant="cards" count={2} />}</Modal>)}
  </section>;
}

