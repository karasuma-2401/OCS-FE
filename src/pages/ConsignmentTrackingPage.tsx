import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, RotateCcw, Search } from 'lucide-react';
import { searchMyConsignments, type Consignment, type ConsignmentSearchResponse } from '@/api/consignments';
import { customerPayoutsApi } from '@/api/customerPayouts';
import type { CustomerPayoutDto } from '@/types/customerPayout';
import { payoutMoney } from '@/utils/customerPayouts';
import { ListFilterChips, type ListFilterChip } from '@/components/shop/ListFilterChips';
import { ConsignmentDetailsModal } from '@/components/customer/ConsignmentDetailsModal';
import { ConsignmentProductStatusSummary } from '@/components/customer/ConsignmentProductStatus';
import { Badge, Button, Combobox, DataTableCard, DatePicker, EmptyState, ErrorState, Input, PageHeaderCard, Pagination, Skeleton, Table, TableDetailButton, type BadgeVariant, type TableColumn } from '@/components/shared';
import { nextThirtyDays } from '@/utils/consignmentDateFilters';
import { useAutoSearch } from '@/hooks/useAutoSearch';

const CONTRACTS_PER_PAGE = 5;
const REFRESH_INTERVAL_MS = 30_000;
const emptyFilters = { query: '', status: 'all', signedFrom: '', signedTo: '', expiresFrom: '', expiresTo: '' };
type Filters = typeof emptyFilters;

const contractStatuses: Record<string, [string, BadgeVariant]> = {
  Active: ['Đang hiệu lực', 'success'], Completed: ['Đã hoàn tất', 'info'], Cancelled: ['Đã hủy', 'danger'],
};
function getContractPayoutSummary(contractPayouts: CustomerPayoutDto[]): {
  variant: BadgeVariant;
  label: string;
  /** Shown on hover; the contract details list every payout. */
  hint?: string;
} {
  const pending = contractPayouts.filter(p => p.status === 'Transferred' && p.disputeStatus !== 'Open');
  if (pending.length > 0) {
    const pendingSum = pending.reduce((sum, p) => sum + (p.totalAmount || 0), 0);
    return {
      variant: 'payment',
      label: 'Chờ xác nhận',
      hint: `${payoutMoney(pendingSum)} · ${pending.length} lệnh`,
    };
  }
  const disputed = contractPayouts.filter(p => p.disputeStatus === 'Open');
  if (disputed.length > 0) {
    return {
      variant: 'warning',
      label: 'Đang khiếu nại',
      hint: `${disputed.length} khiếu nại`,
    };
  }
  const completed = contractPayouts.filter(p => p.status === 'Completed');
  if (completed.length > 0) {
    return {
      variant: 'success',
      label: 'Đã giải ngân',
      hint: `${completed.length} đợt hoàn tất`,
    };
  }
  return {
    variant: 'neutral',
    label: 'Chưa giải ngân',
  };
}
const money = (value: number | null) => value == null ? 'Chưa có thông tin' : `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(value)} ₫`;
const date = (value: string) => {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' });
};
const displayFilterDate = (value: string) => value.split('-').reverse().join('/');
function ConsignmentPageSkeleton() {
  return <div role="status" aria-live="polite" aria-busy="true">
    <span className="sr-only">Đang tải các đợt ký gửi...</span>
    <div aria-hidden="true" className="mb-5 grid grid-cols-2 divide-y divide-border rounded-card border border-brand-lavender/60 bg-white px-4 py-2 shadow-[var(--shadow-card)] sm:grid-cols-4 sm:divide-x sm:divide-y-0 sm:px-2">
      {Array.from({ length: 4 }, (_, index) => <div key={index} className="space-y-3 px-3 py-3"><Skeleton className="h-3 w-20" /><Skeleton className={`h-6 ${index === 3 ? 'w-28' : 'w-16'}`} /></div>)}
    </div>
    <div aria-hidden="true" className="min-w-0 overflow-hidden rounded-card bg-white">
      <div className="space-y-4 border-b border-border px-4 py-5 sm:px-6">
        <Skeleton className="h-5 w-48" />
        <div className="flex flex-wrap items-end gap-3"><Skeleton className="h-11 min-w-52 flex-1 rounded-control" /><Skeleton className="h-11 w-full rounded-control sm:w-52" /></div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <div key={index} className="space-y-2"><Skeleton className="h-3 w-24" /><Skeleton className="h-11 w-full rounded-control" /></div>)}</div>
      </div>
      <div className="overflow-hidden"><div className="min-w-[920px]"><div className="grid grid-cols-8 gap-4 bg-surface-dashboard/70 px-4 py-4">{Array.from({ length: 8 }, (_, index) => <Skeleton key={index} className="h-3 w-4/5" />)}</div>{Array.from({ length: 4 }, (_, row) => <div key={row} className="grid grid-cols-8 items-center gap-4 border-t border-border px-4 py-4">{Array.from({ length: 8 }, (_, column) => <div key={column} className="space-y-2"><Skeleton className={`h-4 ${column === 0 ? 'w-4/5' : column === 7 ? 'w-16' : 'w-3/4'}`} />{column === 0 && <Skeleton className="h-3 w-1/2" />}</div>)}</div>)}</div></div>
    </div>
  </div>;
}

export function ConsignmentTrackingPage() {
  const [data, setData] = useState<ConsignmentSearchResponse | null>(null);
  const [payouts, setPayouts] = useState<CustomerPayoutDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<number | null>(null);
  const [draft, setDraft] = useState<Filters>(emptyFilters);
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [dateKey, setDateKey] = useState(0);
  const [selectedContractId, setSelectedContractId] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const selectedItem = detailsOpen ? data?.items.find(item => item.contractId === selectedContractId) ?? null : null;
  const payoutsByContractId = useMemo(() => {
    const map = new Map<string, CustomerPayoutDto[]>();
    for (const payout of payouts) {
      const list = map.get(payout.contractId);
      if (list) list.push(payout);
      else map.set(payout.contractId, [payout]);
    }
    return map;
  }, [payouts]);
  const openContract = (contractId: string) => { setSelectedContractId(contractId); setDetailsOpen(true); };
  const applyFilters = (values: Partial<Filters>) => { setFilters(current => ({ ...current, ...values })); setPage(1); setDetailsOpen(false); setSelectedContractId(null); };
  const setFilter = (values: Partial<Filters>) => { setDraft(current => ({ ...current, ...values })); applyFilters(values); };
  useAutoSearch(draft.query, filters.query, query => applyFilters({ query }));
  const clearFilters = () => { setDraft(emptyFilters); setFilters({ ...emptyFilters }); setDateKey(key => key + 1); setPage(1); setDetailsOpen(false); setSelectedContractId(null); };
  const removeFilters = (fields: (keyof Filters)[]) => {
    const cleared = Object.fromEntries(fields.map(field => [field, emptyFilters[field]]));
    setDraft(current => ({ ...current, ...cleared })); setFilters(current => ({ ...current, ...cleared }));
    setDateKey(key => key + 1); setPage(1); setDetailsOpen(false); setSelectedContractId(null);
  };
  const dateChip = (field: 'signedFrom' | 'signedTo' | 'expiresFrom' | 'expiresTo', label: string): ListFilterChip[] => filters[field] ? [{ id: field, label: `${label}: ${displayFilterDate(filters[field])}`, onRemove: () => removeFilters([field]) }] : [];
  const filterChips: ListFilterChip[] = [
    ...(filters.query ? [{ id: 'query', label: `Tìm: ${filters.query}`, onRemove: () => removeFilters(['query']) }] : []),
    ...(filters.status !== 'all' ? [{ id: 'status', label: `Trạng thái: ${contractStatuses[filters.status]?.[0] ?? filters.status}`, onRemove: () => removeFilters(['status']) }] : []),
    ...dateChip('signedFrom', 'Ngày ký từ'), ...dateChip('signedTo', 'Ngày ký đến'),
    ...dateChip('expiresFrom', 'Hết hạn từ'), ...dateChip('expiresTo', 'Hết hạn đến'),
  ];
  const columns: TableColumn<Consignment>[] = [
    { key: 'contractNumber', header: 'Hợp đồng', render: item => <div><p className="font-bold text-brand-highlight">{item.contractNumber}</p><p className="mt-0.5 text-xs text-muted">Ký {date(item.signedAt)}</p></div> },
    { key: 'status', header: 'Trạng thái', render: item => <Badge variant={(contractStatuses[item.status] ?? ['', 'neutral'])[1]}>{(contractStatuses[item.status] ?? [item.status || 'Chưa có thông tin'])[0]}</Badge> },
    { key: 'products', header: 'Sản phẩm', render: item => <div><span className="font-semibold text-ink">{item.products.length} món</span><ConsignmentProductStatusSummary products={item.products} /></div> },
    { key: 'endsAt', header: 'Hết hạn', render: item => date(item.endsAt), cellClassName: 'whitespace-nowrap' },
    { key: 'estimatedPayout', header: 'Dự kiến nhận', render: item => <strong className="whitespace-nowrap text-brand-highlight">{money(item.estimatedPayout)}</strong> },
    { key: 'settledAmount', header: 'Đã quyết toán', render: item => <strong className={`whitespace-nowrap ${item.settledAmount > 0 ? 'text-state-success-strong' : 'text-muted'}`}>{money(item.settledAmount)}</strong> },
    {
      key: 'payoutStatus',
      header: 'Giải ngân',
      render: item => {
        const summary = getContractPayoutSummary(payoutsByContractId.get(item.contractId) ?? []);
        return (
          <Badge variant={summary.variant} title={summary.hint} className="whitespace-nowrap">{summary.label}</Badge>
        );
      },
    },
    { key: 'action', header: 'Thao tác', headerClassName: 'w-28 text-center whitespace-nowrap', cellClassName: 'text-center whitespace-nowrap', render: item => <TableDetailButton onClick={() => openContract(item.contractId)} /> },
  ];
  useEffect(() => {
    const controller = new AbortController();
    let inFlight = false;
    const load = async (background = false) => {
      if (inFlight || controller.signal.aborted) return;
      inFlight = true;
      if (!background) { setLoading(true); setError(null); }
      try {
        const [result, payoutList] = await Promise.all([
          searchMyConsignments({
            query: filters.query || undefined, status: filters.status === 'all' ? undefined : filters.status,
            signedFrom: filters.signedFrom || undefined, signedTo: filters.signedTo || undefined,
            expiresFrom: filters.expiresFrom || undefined, expiresTo: filters.expiresTo || undefined,
            page, pageSize: CONTRACTS_PER_PAGE,
          }, controller.signal),
          customerPayoutsApi.list(controller.signal).catch(() => null),
        ]);
        if (controller.signal.aborted) return;
        if (result.totalPages > 0 && page > result.totalPages) { setPage(result.totalPages); return; }
        setData(current => JSON.stringify(current) === JSON.stringify(result) ? current : result);
        if (payoutList) {
          setPayouts(current => JSON.stringify(current) === JSON.stringify(payoutList) ? current : payoutList);
        }
        setError(null);
      } catch (err: unknown) {
        if (!controller.signal.aborted && !background) setError((err as { response?: { status?: number } }).response?.status ?? 0);
      } finally {
        inFlight = false;
        if (!controller.signal.aborted && !background) setLoading(false);
      }
    };
    void load();
    const refreshVisible = () => { if (document.visibilityState === 'visible') void load(true); };
    const timer = window.setInterval(refreshVisible, REFRESH_INTERVAL_MS);
    window.addEventListener('focus', refreshVisible);
    document.addEventListener('visibilitychange', refreshVisible);
    return () => { controller.abort(); window.clearInterval(timer); window.removeEventListener('focus', refreshVisible); document.removeEventListener('visibilitychange', refreshVisible); };
  }, [filters, page, refreshKey]);
  return <div className="landing-container mx-auto w-[min(calc(100%_-_5rem),1320px)] py-8 max-[850px]:w-[min(calc(100%_-_2.5rem),1320px)] sm:py-12">
    <div className="mb-6 [&_h2]:!mt-0 [&_h2]:!text-lg [&_h2]:!leading-normal [&_h2]:!tracking-normal">
      <PageHeaderCard
        icon={<Package size={22} aria-hidden="true" />}
        title="Theo dõi ký gửi"
        description="Theo dõi hợp đồng và tình trạng sản phẩm ký gửi của bạn."
        actions={<Button variant="outline" onClick={() => setRefreshKey(key => key + 1)} disabled={loading} startIcon={<RotateCcw size={18} />}>Làm mới</Button>}
      />
    </div>
    {!data ? loading ? <ConsignmentPageSkeleton /> : <ErrorState className="rounded-card border border-brand-lavender/60 bg-white" title={error === 403 ? 'Bạn không có quyền truy cập' : 'Không thể tải các đợt ký gửi'} description={error === 403 ? 'Tài khoản hoặc hồ sơ khách hàng của bạn không đủ điều kiện truy cập.' : 'Vui lòng kiểm tra kết nối và thử lại.'} onRetry={error === 403 ? undefined : () => setRefreshKey(key => key + 1)} /> : data.overview.totalContracts === 0 && !loading && error === null ? <EmptyState title="Chưa có đợt ký gửi nào" description="Các hợp đồng ký gửi của bạn sẽ xuất hiện tại đây khi được tạo." action={<Link to="/consign" className="inline-flex rounded-xl bg-brand-pink px-4 py-2 text-sm font-semibold text-brand-ink">Tìm hiểu ký gửi</Link>} /> : <>
      <section aria-label="Tổng quan ký gửi" className="mb-5 grid grid-cols-2 divide-x-0 divide-y divide-border rounded-card border border-brand-lavender/60 bg-white px-4 py-2 shadow-[var(--shadow-card)] sm:grid-cols-4 sm:divide-x sm:divide-y-0 sm:px-2">
        <div className="px-3 py-3"><p className="text-xs font-semibold text-text-secondary">Đợt ký gửi</p><p className="mt-1 text-xl font-bold text-brand-ink">{data.overview.totalContracts} <span className="text-xs font-medium text-muted">· {data.overview.activeContracts} hiệu lực</span></p></div>
        <div className="px-3 py-3"><p className="text-xs font-semibold text-text-secondary">Đang bán</p><p className="mt-1 text-xl font-bold text-brand-ink">{data.overview.onSaleProducts} <span className="text-xs font-medium text-muted">sản phẩm</span></p></div>
        <div className="px-3 py-3"><p className="text-xs font-semibold text-text-secondary">Đã bán</p><p className="mt-1 text-xl font-bold text-state-success-strong">{data.overview.soldProducts} <span className="text-xs font-medium text-muted">sản phẩm</span></p></div>
        <div className="px-3 py-3"><p className="text-xs font-semibold text-text-secondary">Đã quyết toán</p><p className="mt-1 text-xl font-bold text-brand-highlight">{money(data.overview.settledAmount)}</p></div>
      </section>
      <DataTableCard aria-label="Danh sách đợt ký gửi" className="min-w-0 overflow-hidden !bg-white">
        <div className="border-b border-border px-4 py-5 sm:px-6">
          <h2 className="!mt-0 !text-base !font-bold !leading-normal !tracking-normal text-brand-ink">Danh sách đợt ký gửi</h2>
          <p className="mt-0.5 text-xs text-text-secondary">{data.totalCount.toLocaleString('vi-VN')} đợt ký gửi phù hợp</p>
          <form className="mt-4 space-y-4" onSubmit={event => { event.preventDefault(); applyFilters({ query: draft.query.trim() }); }}>
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-52 flex-1"><Input variant="filter" label="Tìm đợt ký gửi" placeholder="Mã hợp đồng, tên hoặc mã sản phẩm…" value={draft.query} onChange={event => { const query = event.target.value; setDraft(current => ({ ...current, query })); }} startAdornment={<Search size={17} aria-hidden="true" />} /></div>
              <div className="w-full sm:w-52"><Combobox label="Trạng thái hợp đồng" value={draft.status} onChange={status => setFilter({ status })} options={[{ value: 'all', label: 'Tất cả trạng thái' }, ...Object.entries(contractStatuses).map(([value, [label]]) => ({ value, label }))]} /></div>
              <Button variant="outline" onClick={() => { setFilter(nextThirtyDays()); setDateKey(key => key + 1); }}>Hết hạn trong 30 ngày</Button>
            </div>
            <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="min-w-0">
                <DatePicker key={`signed-from-${dateKey}`} label="Ngày ký từ" value={draft.signedFrom} onChange={signedFrom => setFilter({ signedFrom })} max={draft.signedTo || undefined} />
              </div>
              <div className="min-w-0">
                <DatePicker key={`signed-to-${dateKey}`} label="Ngày ký đến" value={draft.signedTo} onChange={signedTo => setFilter({ signedTo })} min={draft.signedFrom || undefined} />
              </div>
              <div className="min-w-0">
                <DatePicker key={`expires-from-${dateKey}`} label="Hết hạn từ" value={draft.expiresFrom} onChange={expiresFrom => setFilter({ expiresFrom })} max={draft.expiresTo || undefined} />
              </div>
              <div className="min-w-0">
                <DatePicker key={`expires-to-${dateKey}`} label="Hết hạn đến" value={draft.expiresTo} onChange={expiresTo => setFilter({ expiresTo })} min={draft.expiresFrom || undefined} />
              </div>
            </div>
          </form>
          <ListFilterChips filters={filterChips} onReset={clearFilters} />
          <p className="mt-3 text-right text-xs text-muted sm:hidden">Vuốt ngang để xem bảng</p>
        </div>
        {error !== null ? <ErrorState title={error === 403 ? 'Bạn không có quyền truy cập' : 'Không thể tải các đợt ký gửi'} description={error === 403 ? 'Tài khoản hoặc hồ sơ khách hàng của bạn không đủ điều kiện truy cập.' : 'Vui lòng kiểm tra kết nối và thử lại.'} onRetry={error === 403 ? undefined : () => setRefreshKey(key => key + 1)} /> : data.items.length === 0 ? <EmptyState title="Không tìm thấy đợt ký gửi" description="Thử thay đổi hoặc xóa bộ lọc." /> : <><Table className={`rounded-none border-0 !bg-white transition-opacity duration-150 ${loading ? 'pointer-events-none opacity-60' : 'opacity-100'}`} columns={columns} data={data.items} rowKey="contractId" selectedRowKey={selectedContractId} selectionAppearance="accent" onRowClick={item => setSelectedContractId(item.contractId)} onRowDoubleClick={item => openContract(item.contractId)} />{data.totalPages > 1 && <div className="border-t border-border px-4 py-4"><Pagination page={page} totalPages={data.totalPages} onPageChange={nextPage => { setPage(nextPage); setSelectedContractId(null); setDetailsOpen(false); }} aria-label="Phân trang đợt ký gửi" /></div>}</>}
      </DataTableCard>
    </>}
    {selectedItem && <ConsignmentDetailsModal key={selectedItem.contractId} item={selectedItem} onClose={() => setDetailsOpen(false)} onPayoutConfirmed={() => setRefreshKey(key => key + 1)} />}
  </div>;
}
