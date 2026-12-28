import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { isAxiosError } from 'axios';
import {
  BarChart3,
  Download,
  Percent,
  PiggyBank,
  Receipt,
  RefreshCw,
  ShoppingBag,
} from 'lucide-react';
import {
  reportsApi,
  type BuyoutProfitDetail,
  type BuyoutProfitReport,
  type ConsignmentCommissionDetail,
  type ConsignmentCommissionReport,
  type PosRevenueDetail,
  type PosRevenueReport,
  type ReportGroupBy,
  type ReportOverview,
} from '@/api/reports';
import {
  Badge,
  Button,
  Combobox,
  DataTableCard,
  DatePicker,
  FolderTabs,
  ErrorState,
  Modal,
  PageHeaderCard,
  Pagination,
  SkeletonLoading,
  Table,
  TableDetailButton,
  Toast,
  type ComboboxOption,
  type FolderTab,
  type TableColumn,
} from '@/components/shared';
import { ShopSummaryStrip, type ShopSummaryCard } from './ShopSummaryStrip';
import {
  BuyoutProfitChart,
  CommissionSeriesChart,
  PaymentDonutCard,
  PosRevenueChart,
} from './reports/ReportCharts';
import { formatPaymentMethodLabel } from './reports/reportFormatters';

type DatePreset = 'today' | '7days' | 'month' | 'custom';
type ReportTab = 'pos' | 'commission' | 'buyout';
type ReportSummaryId = ReportTab | 'profit';

type ActiveDetailModal =
  | { kind: 'pos'; row: PosRevenueDetail }
  | { kind: 'commission'; row: ConsignmentCommissionDetail }
  | { kind: 'buyout'; row: BuyoutProfitDetail }
  | null;

const REPORT_TABS: readonly FolderTab<ReportTab>[] = [
  { id: 'pos', label: 'Doanh thu POS' },
  { id: 'commission', label: 'Hoa hồng ký gửi' },
  { id: 'buyout', label: 'Lợi nhuận thu mua đứt' },
];

const PAYMENT_METHOD_OPTIONS: ComboboxOption[] = [
  { value: '', label: 'Tất cả phương thức' },
  { value: 'Cash', label: 'Tiền mặt' },
  { value: 'VietQr', label: 'VietQR' },
];

function vnTodayIso(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find(p => p.type === 'year')?.value ?? '2026';
  const m = parts.find(p => p.type === 'month')?.value ?? '01';
  const d = parts.find(p => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

function shiftIsoDate(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function monthStartIso(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

function dayDiffIso(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86_400_000);
}

function money(value: number): string {
  return `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(value)} ₫`;
}

function dateTime(value: string | null | undefined): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(value));
}

function getApiErrorMessage(err: unknown): string {
  if (isAxiosError(err) && err.response?.status === 403) {
    return 'Bạn không có quyền xem dữ liệu báo cáo tài chính.';
  }
  if (isAxiosError(err)) {
    const status = err.response?.status;
    const data = err.response?.data as { title?: string; detail?: string; message?: string } | undefined;
    const detail = data?.detail || data?.title || data?.message || err.message;
    return `Không thể tải dữ liệu báo cáo tài chính${status ? ` (HTTP ${status})` : ''}: ${detail}`;
  }
  return 'Không thể tải dữ liệu báo cáo tài chính. Vui lòng bấm Thử lại.';
}

export const ReportsDashboard: React.FC = () => {
  const navigate = useNavigate();
  const today = useMemo(() => vnTodayIso(), []);
  const [preset, setPreset] = useState<DatePreset>('today');
  const [from, setFrom] = useState<string>(today);
  const [to, setTo] = useState<string>(today);
  const [groupBy, setGroupBy] = useState<ReportGroupBy>('hour');
  const [activeTab, setActiveTab] = useState<ReportTab>('pos');

  const [paymentMethod, setPaymentMethod] = useState<string>('');
  const [posPage, setPosPage] = useState<number>(1);
  const [commissionPage, setCommissionPage] = useState<number>(1);
  const [buyoutPage, setBuyoutPage] = useState<number>(1);
  const pageSize = 10;

  const [overview, setOverview] = useState<ReportOverview | null>(null);
  const [posReport, setPosReport] = useState<PosRevenueReport | null>(null);
  const [commissionReport, setCommissionReport] = useState<ConsignmentCommissionReport | null>(null);
  const [buyoutReport, setBuyoutReport] = useState<BuyoutProfitReport | null>(null);

  const [overviewLoading, setOverviewLoading] = useState<boolean>(true);
  const [tabLoading, setTabLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [exporting, setExporting] = useState<boolean>(false);
  const [toast, setToast] = useState<{ variant: 'success' | 'error'; message: string } | null>(null);

  const selectedRowKeyState = useState<string | null>(null);
  const [selectedRowKey, setSelectedRowKey] = selectedRowKeyState;
  const [detailModal, setDetailModal] = useState<ActiveDetailModal>(null);

  const tabsSectionRef = useRef<HTMLDivElement>(null);
  const overviewSeqRef = useRef(0);
  const tabSeqRef = useRef(0);

  const rangeError = useMemo(() => {
    if (!from || !to) return 'Vui lòng chọn đầy đủ ngày bắt đầu và ngày kết thúc.';
    if (from > to) return 'Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.';
    if (dayDiffIso(from, to) > 366) return 'Khoảng thời gian báo cáo tối đa là 366 ngày.';
    return '';
  }, [from, to]);

  const effectiveGroupBy: ReportGroupBy = groupBy === 'hour' && from !== to ? 'day' : groupBy;

  const groupByOptions = useMemo<ComboboxOption[]>(() => {
    const options: ComboboxOption[] = [];
    if (from === to) {
      options.push({ value: 'hour', label: 'Khung giờ' });
    }
    options.push(
      { value: 'day', label: 'Theo ngày' },
      { value: 'week', label: 'Theo tuần' },
      { value: 'month', label: 'Theo tháng' },
    );
    return options;
  }, [from, to]);

  const applyPreset = (next: DatePreset) => {
    setPreset(next);
    setPosPage(1);
    setCommissionPage(1);
    setBuyoutPage(1);
    if (next === 'today') {
      setFrom(today);
      setTo(today);
      setGroupBy('hour');
    } else if (next === '7days') {
      setFrom(shiftIsoDate(today, -6));
      setTo(today);
      setGroupBy('day');
    } else if (next === 'month') {
      setFrom(monthStartIso(today));
      setTo(today);
      setGroupBy('day');
    }
  };

  const loadOverview = useCallback(async () => {
    if (rangeError) {
      setError(rangeError);
      setOverviewLoading(false);
      return;
    }
    const seq = ++overviewSeqRef.current;
    setOverviewLoading(true);
    setError('');
    try {
      const ov = await reportsApi.overview({ from, to, groupBy: effectiveGroupBy });
      if (seq !== overviewSeqRef.current) return;
      setOverview(ov);
    } catch (err) {
      if (seq !== overviewSeqRef.current) return;
      setError(getApiErrorMessage(err));
    } finally {
      if (seq === overviewSeqRef.current) setOverviewLoading(false);
    }
  }, [effectiveGroupBy, from, rangeError, to]);

  const loadActiveTabReport = useCallback(async () => {
    if (rangeError) {
      setTabLoading(false);
      return;
    }
    const seq = ++tabSeqRef.current;
    setTabLoading(true);
    setError('');
    const baseParams = { from, to, groupBy: effectiveGroupBy, pageSize };
    try {
      if (activeTab === 'pos') {
        const res = await reportsApi.posRevenue({
          ...baseParams,
          paymentMethod: paymentMethod || undefined,
          page: posPage,
        });
        if (seq !== tabSeqRef.current) return;
        setPosReport(res);
      } else if (activeTab === 'commission') {
        const res = await reportsApi.consignmentCommissions({
          ...baseParams,
          page: commissionPage,
        });
        if (seq !== tabSeqRef.current) return;
        setCommissionReport(res);
      } else {
        const res = await reportsApi.buyoutProfit({
          ...baseParams,
          page: buyoutPage,
        });
        if (seq !== tabSeqRef.current) return;
        setBuyoutReport(res);
      }
    } catch (err) {
      if (seq !== tabSeqRef.current) return;
      setError(getApiErrorMessage(err));
    } finally {
      if (seq === tabSeqRef.current) setTabLoading(false);
    }
  }, [activeTab, buyoutPage, commissionPage, effectiveGroupBy, from, paymentMethod, posPage, rangeError, to]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    void loadActiveTabReport();
  }, [loadActiveTabReport]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleRefresh = () => {
    void loadOverview();
    void loadActiveTabReport();
  };

  const handleExportExcel = async () => {
    if (!overview || rangeError) return;
    setExporting(true);
    try {
      const baseParams = { from, to, groupBy: effectiveGroupBy };
      const [posBlob, commissionBlob, buyoutBlob] = await Promise.all([
        reportsApi.exportCsv('pos', { ...baseParams, paymentMethod: paymentMethod || undefined }),
        reportsApi.exportCsv('commission', baseParams),
        reportsApi.exportCsv('buyout', baseParams),
      ]);
      const [posCsvText, commissionCsvText, buyoutCsvText] = await Promise.all([
        posBlob.text(),
        commissionBlob.text(),
        buyoutBlob.text(),
      ]);

      const [{ buildFinancialWorkbook }, { default: mascotLogo }] = await Promise.all([
        import('./reports/reportWorkbook'),
        import('@/assets/images/mascot-logo.png'),
      ]);
      const wb = await buildFinancialWorkbook({
        from,
        to,
        groupBy: effectiveGroupBy,
        paymentMethod: paymentMethod || undefined,
        overview,
        posCsvText,
        commissionCsvText,
        buyoutCsvText,
        logoUrl: mascotLogo,
      });

      const buffer = await wb.xlsx.writeBuffer();
      const excelBlob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(excelBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `bao-cao-tai-chinh-${from}-${to}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setToast({ variant: 'success', message: `Đã xuất báo cáo tài chính (${from} - ${to}) ra file Excel.` });
    } catch {
      setToast({ variant: 'error', message: 'Xuất file Excel thất bại. Vui lòng thử lại.' });
    } finally {
      setExporting(false);
    }
  };

  const cashTotal = useMemo(
    () => (overview ? overview.series.reduce((sum, s) => sum + s.posCashRevenue, 0) : 0),
    [overview],
  );
  const vietQrTotal = useMemo(
    () => (overview ? overview.series.reduce((sum, s) => sum + s.posVietQrRevenue, 0) : 0),
    [overview],
  );
  const otherPosTotal = useMemo(
    () => (overview ? overview.series.reduce((sum, s) => sum + s.posOtherRevenue, 0) : 0),
    [overview],
  );
  const totalGrossProfit = useMemo(
    () =>
      overview
        ? (overview.completedCommission ?? 0) +
          (overview.buyoutResaleProfit ?? 0) +
          (overview.storeProfit ?? 0)
        : undefined,
    [overview],
  );

  const avgOrderValue = useMemo(
    () => (overview && overview.posInvoiceCount > 0 ? Math.round(overview.posRevenue / overview.posInvoiceCount) : 0),
    [overview],
  );

  const posColumns: TableColumn<PosRevenueDetail>[] = [
    { key: 'invoiceNumber', header: 'Mã hóa đơn', render: r => <span className="font-semibold text-ink">{r.invoiceNumber}</span> },
    { key: 'occurredAt', header: 'Thời gian', render: r => <span className="text-xs text-muted tabular-nums">{dateTime(r.occurredAt)}</span> },
    {
      key: 'paymentMethod',
      header: 'Phương thức',
      render: r => (
        <Badge variant={r.paymentMethod === 'VietQr' ? 'payment' : 'info'}>
          {formatPaymentMethodLabel(r.paymentMethod)}
        </Badge>
      ),
    },
    { key: 'itemCount', header: 'SL SP', render: r => <span className="tabular-nums">{r.itemCount}</span> },
    { key: 'amount', header: 'Số tiền', render: r => <span className="font-bold text-ink tabular-nums">{money(r.amount)}</span> },
    { key: 'cashierName', header: 'Thu ngân', render: r => <span className="text-xs text-muted">{r.cashierName || '—'}</span> },
    {
      key: 'actions',
      header: 'Thao tác',
      headerClassName: 'w-28 text-center whitespace-nowrap',
      cellClassName: 'text-center whitespace-nowrap',
      render: r => (
        <TableDetailButton
          onClick={() => {
            setSelectedRowKey(r.transactionId);
            setDetailModal({ kind: 'pos', row: r });
          }}
        />
      ),
    },
  ];

  const commissionColumns: TableColumn<ConsignmentCommissionDetail>[] = [
    {
      key: 'payoutNumber',
      header: 'Lệnh chi & Hợp đồng',
      render: r => (
        <div className="min-w-0 max-w-[230px]">
          <p className="truncate font-semibold text-ink" title={r.payoutNumber}>{r.payoutNumber}</p>
          <p className="mt-0.5 truncate font-mono text-[11px] text-muted">{r.contractNumber}</p>
        </div>
      ),
    },
    {
      key: 'customerName',
      header: 'Khách hàng',
      render: r => (
        <div className="min-w-0">
          <p className="truncate font-medium text-ink" title={r.customerName || undefined}>{r.customerName || '—'}</p>
          <p className="mt-0.5 text-[11px] text-muted tabular-nums">{dateTime(r.completedAt)}</p>
        </div>
      ),
    },
    { key: 'saleProceedsAmount', header: 'Doanh số bán', render: r => <span className="whitespace-nowrap tabular-nums text-ink">{money(r.saleProceedsAmount)}</span> },
    {
      key: 'commissionAmount',
      header: 'Hoa hồng shop',
      render: r => (
        <div className="whitespace-nowrap">
          <p className="font-bold tabular-nums text-brand-highlight">{money(r.commissionAmount)}</p>
          {r.serviceFeeAmount > 0 && (
            <p className="mt-0.5 text-[11px] tabular-nums text-muted">Phí DV: {money(r.serviceFeeAmount)}</p>
          )}
        </div>
      ),
    },
    { key: 'netPayoutAmount', header: 'Thực chi khách', render: r => <span className="whitespace-nowrap font-semibold tabular-nums text-ink">{money(r.netPayoutAmount)}</span> },
    {
      key: 'actions',
      header: 'Thao tác',
      headerClassName: 'w-24 text-center whitespace-nowrap',
      cellClassName: 'text-center whitespace-nowrap',
      render: r => (
        <TableDetailButton
          onClick={() => {
            setSelectedRowKey(r.payoutId);
            setDetailModal({ kind: 'commission', row: r });
          }}
        />
      ),
    },
  ];

  const buyoutColumns: TableColumn<BuyoutProfitDetail>[] = [
    {
      key: 'productName',
      header: 'Sản phẩm',
      render: r => (
        <div className="min-w-0 max-w-[230px]">
          <p className="truncate font-semibold text-ink" title={r.productName}>{r.productName}</p>
          <p className="mt-0.5 truncate font-mono text-[11px] text-muted">{r.barcode}</p>
        </div>
      ),
    },
    {
      key: 'invoiceNumber',
      header: 'Chứng từ bán',
      render: r => (
        <div className="min-w-0">
          <p className="font-medium text-brand-ink">{r.invoiceNumber}{r.buyoutNumber ? <span className="text-muted"> · {r.buyoutNumber}</span> : null}</p>
          <p className="mt-0.5 text-[11px] text-muted tabular-nums">{dateTime(r.soldAt)}</p>
        </div>
      ),
    },
    { key: 'purchasePrice', header: 'Giá thu mua', render: r => <span className="whitespace-nowrap tabular-nums text-muted">{money(r.purchasePrice)}</span> },
    { key: 'salePrice', header: 'Giá bán lại', render: r => <span className="whitespace-nowrap font-semibold tabular-nums text-ink">{money(r.salePrice)}</span> },
    {
      key: 'profit',
      header: 'Lãi gộp',
      render: r => (
        <span className={`whitespace-nowrap font-bold tabular-nums ${r.profit < 0 ? 'text-state-danger' : 'text-state-success-strong'}`}>
          {money(r.profit)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      headerClassName: 'w-24 text-center whitespace-nowrap',
      cellClassName: 'text-center whitespace-nowrap',
      render: r => (
        <TableDetailButton
          onClick={() => {
            setSelectedRowKey(r.productId);
            setDetailModal({ kind: 'buyout', row: r });
          }}
        />
      ),
    },
  ];

  const switchTab = (next: ReportTab, shouldScroll = false) => {
    setActiveTab(next);
    setSelectedRowKey(null);
    if (shouldScroll) {
      tabsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="space-y-4">
      {toast && typeof document !== 'undefined' && createPortal(
        <div className="fixed right-4 top-4 z-[3000] w-[calc(100%-2rem)] max-w-md animate-in fade-in slide-in-from-right-4 duration-300 motion-reduce:animate-none">
          <Toast
            variant={toast.variant}
            title={toast.variant === 'success' ? 'Thành công' : 'Có lỗi'}
            message={toast.message}
            onClose={() => setToast(null)}
          />
        </div>,
        document.body,
      )}

      <PageHeaderCard
        icon={<BarChart3 size={24} aria-hidden="true" />}
        title="Báo Cáo Tài Chính"
        description="Tổng hợp doanh thu POS, hoa hồng ký gửi, thu mua đứt và hàng cửa hàng theo kỳ."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              onClick={handleRefresh}
              disabled={overviewLoading || tabLoading || Boolean(rangeError)}
              startIcon={<RefreshCw size={15} className={overviewLoading || tabLoading ? 'animate-spin' : ''} />}
            >
              Làm mới
            </Button>
            <Button
              variant="excel"
              onClick={() => void handleExportExcel()}
              loading={exporting}
              disabled={overviewLoading || Boolean(rangeError) || !overview}
              startIcon={<Download size={16} />}
            >
              Xuất Excel
            </Button>
          </div>
        }
      />

      {/* Compact Inline Filter Strip (no extra Card layer) */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div
          role="group"
          aria-label="Khoảng thời gian nhanh"
          className="inline-flex h-11 items-stretch rounded-control border border-border bg-white p-1"
        >
          {(
            [
              ['today', 'Hôm nay'],
              ['7days', '7 ngày qua'],
              ['month', 'Tháng này'],
            ] as const
          ).map(([id, label]) => {
            const active = preset === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => applyPreset(id)}
                className={`cursor-pointer rounded-lg px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-highlight ${
                  active
                    ? 'bg-brand-ink text-white'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="w-44">
            <DatePicker
              label="Từ ngày"
              value={from}
              max={to}
              onChange={next => {
                const nextFrom = next || (to < today ? to : today);
                setPreset('custom');
                setFrom(nextFrom);
                if (nextFrom !== to && groupBy === 'hour') setGroupBy('day');
                setPosPage(1);
                setCommissionPage(1);
                setBuyoutPage(1);
              }}
            />
          </div>
          <div className="w-44">
            <DatePicker
              label="Đến ngày"
              value={to}
              min={from}
              onChange={next => {
                const nextTo = next || (from > today ? from : today);
                setPreset('custom');
                setTo(nextTo);
                if (from !== nextTo && groupBy === 'hour') setGroupBy('day');
                setPosPage(1);
                setCommissionPage(1);
                setBuyoutPage(1);
              }}
            />
          </div>
          <div className="w-40">
            <Combobox
              label="Chu kỳ"
              value={effectiveGroupBy}
              options={groupByOptions}
              onChange={val => {
                setGroupBy(val as ReportGroupBy);
                setPosPage(1);
                setCommissionPage(1);
                setBuyoutPage(1);
              }}
            />
          </div>
        </div>
      </div>

      {error && (
        <ErrorState
          className="rounded-card border border-brand-lavender/60 bg-white"
          description={error}
          onRetry={rangeError ? undefined : handleRefresh}
        />
      )}

      {/* Single Top Financial KPI Strip */}
      <ShopSummaryStrip<ReportSummaryId>
        gridClassName="grid-cols-1 sm:grid-cols-2 xl:grid-cols-4"
        loading={overviewLoading && !overview}
        activeQuickFilter={activeTab}
        onSelectQuickFilter={id => {
          if (id === 'profit') {
            tabsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            return;
          }
          switchTab(id, true);
        }}
        ariaLabel="Chỉ số tài chính tổng hợp"
        loadingLabel="Đang tổng hợp dữ liệu báo cáo tài chính..."
        cards={
          [
            {
              id: 'pos',
              label: 'Tổng doanh thu POS',
              value: overview?.posRevenue,
              formatValue: money,
              hint: overview
                ? `${overview.posInvoiceCount} hóa đơn · TB ${money(avgOrderValue)}/đơn`
                : undefined,
              icon: Receipt,
              tone: 'bg-brand-pink-light text-brand-highlight',
            },
            {
              id: 'commission',
              label: 'Hoa hồng ký gửi',
              value: overview?.completedCommission,
              formatValue: money,
              hint: overview
                ? `${overview.completedPayoutCount} lệnh chi đã tất toán`
                : undefined,
              icon: Percent,
              tone: 'bg-state-info-soft text-brand-blue',
            },
            {
              id: 'buyout',
              label: 'Lãi gộp thu mua đứt',
              value: overview?.buyoutResaleProfit,
              formatValue: money,
              valueClassName: (overview?.buyoutResaleProfit ?? 0) < 0 ? 'text-state-danger' : 'text-brand-ink',
              hint: overview
                ? `Vốn mua ${money(overview.buyoutPurchaseCost)} · Bán ${overview.soldBuyoutProductCount} món`
                : undefined,
              icon: ShoppingBag,
              tone: 'bg-brand-pink-light text-brand-pink',
            },
            {
              id: 'profit',
              label: 'Tổng lợi nhuận gộp',
              value: totalGrossProfit,
              formatValue: money,
              valueClassName: (totalGrossProfit ?? 0) < 0 ? 'text-state-danger' : 'text-state-success-strong',
              hint: overview
                ? `Ký gửi + Mua đứt + Hàng shop (${money(overview.storeProfit ?? 0)})`
                : undefined,
              icon: PiggyBank,
              tone: 'bg-state-success-soft text-state-success-strong',
            },
          ] satisfies ShopSummaryCard<ReportSummaryId>[]
        }
      />

      {overview ? (
        <>
          {/* 3-Tab Financial Details (FolderTabs + Single Unified DataTableCard) */}
          <div ref={tabsSectionRef} className="scroll-mt-4">
            <FolderTabs
              tabs={REPORT_TABS}
              value={activeTab}
              onChange={next => switchTab(next, false)}
              ariaLabel="Chi tiết báo cáo tài chính"
            />

            <DataTableCard className="overflow-hidden !rounded-tl-none !bg-surface-default">
              {activeTab === 'pos' && (
                <>
                  <div className="grid border-b border-border bg-white lg:grid-cols-3 lg:divide-x lg:divide-border">
                    <div className="p-4 sm:p-6 lg:col-span-2">
                      <div className="mb-3">
                        <h2 className="text-base font-bold text-brand-ink">Doanh thu POS theo thời gian</h2>
                        <p className="text-xs text-muted">Chọn từng mốc để xem chi tiết Tiền mặt và VietQR.</p>
                      </div>
                      <PosRevenueChart series={posReport?.series ?? overview.series} />
                    </div>

                    <div className="border-t border-border p-4 sm:p-6 lg:border-t-0">
                      <h3 className="mb-4 text-sm font-bold text-brand-ink">Cơ cấu thu tiền</h3>
                      <PaymentDonutCard
                        totalRevenue={overview.posRevenue}
                        cashTotal={cashTotal}
                        vietQrTotal={vietQrTotal}
                        otherTotal={otherPosTotal}
                        breakdown={posReport?.breakdown ?? []}
                      />
                    </div>
                  </div>

                  {/* Subtle flat financial & inventory strip without extra Card boxes */}
                  <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-border bg-brand-surface-soft/50 px-4 py-2.5 text-xs text-muted sm:px-6 tabular-nums">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span>
                        Hàng cửa hàng: <strong className="text-ink">{overview.storeSoldCount} món</strong> · Doanh thu <strong className="text-ink">{money(overview.storeRevenue)}</strong> · Lãi gộp <strong className={overview.storeProfit < 0 ? 'text-state-danger' : 'text-state-success-strong'}>{money(overview.storeProfit)}</strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Đang bán: <strong className="text-ink">{overview.activeOnSaleCount} món</strong>
                      </span>
                      {overview.refundedPosAmount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            Hoàn tiền: <strong className="text-state-danger">{money(overview.refundedPosAmount)}</strong>
                          </span>
                        </>
                      )}
                    </div>
                    {overview.pendingPosTransactionCount > 0 && (
                      <button
                        type="button"
                        onClick={() => navigate('/shop/pos?tab=vietqr')}
                        className="font-semibold text-brand-highlight hover:underline cursor-pointer"
                      >
                        {overview.pendingPosTransactionCount} giao dịch chờ VietQR →
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-white px-4 py-4 sm:px-6">
                    <div>
                      <h3 className="text-base font-bold text-brand-ink">Giao dịch và hóa đơn POS</h3>
                      <p className="text-xs text-muted">
                        {posReport ? `${posReport.details.totalCount} giao dịch thành công` : 'Đang tải danh sách...'}
                        {paymentMethod ? ` · Lọc: ${formatPaymentMethodLabel(paymentMethod)}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {paymentMethod && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setPaymentMethod('');
                            setPosPage(1);
                          }}
                        >
                          Bỏ lọc phương thức
                        </Button>
                      )}
                      <div className="w-48">
                        <Combobox
                          ariaLabel="Lọc theo phương thức thanh toán"
                          value={paymentMethod}
                          options={PAYMENT_METHOD_OPTIONS}
                          onChange={val => {
                            setPaymentMethod(val);
                            setPosPage(1);
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  <Table
                    className="!rounded-none !border-0 !bg-white"
                    columns={posColumns}
                    data={posReport?.details.items ?? []}
                    rowKey="transactionId"
                    loading={tabLoading}
                    selectedRowKey={selectedRowKey}
                    selectionAppearance="accent"
                    onRowClick={row => setSelectedRowKey(row.transactionId)}
                    onRowDoubleClick={row => {
                      setSelectedRowKey(row.transactionId);
                      setDetailModal({ kind: 'pos', row });
                    }}
                    emptyTitle="Chưa có giao dịch POS thành công trong kỳ"
                  />

                  {posReport && (
                    <Pagination
                      className="border-t border-border bg-white p-4"
                      page={posPage}
                      totalPages={Math.ceil(posReport.details.totalCount / posReport.details.pageSize)}
                      onPageChange={setPosPage}
                    />
                  )}
                </>
              )}

              {activeTab === 'commission' && (
                <>
                  <div className="border-b border-border bg-white p-4 sm:p-6">
                    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <h2 className="text-base font-bold text-brand-ink">Hoa hồng ký gửi theo thời gian</h2>
                        <p className="text-xs text-muted">Tính theo các lệnh chi đã hoàn tất trong kỳ.</p>
                      </div>
                      {commissionReport && (
                        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted tabular-nums">
                          <span>Doanh số bán: <strong className="text-ink">{money(commissionReport.totalSaleProceeds)}</strong></span>
                          <span aria-hidden="true">·</span>
                          <span>Hoa hồng: <strong className="text-brand-highlight">{money(commissionReport.totalCommission)}</strong></span>
                          <span aria-hidden="true">·</span>
                          <span>Thực chi khách: <strong className="text-ink">{money(commissionReport.totalNetPayout)}</strong></span>
                        </p>
                      )}
                    </div>
                    <CommissionSeriesChart series={commissionReport?.series ?? []} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-white px-4 py-4 sm:px-6">
                    <div>
                      <h3 className="text-base font-bold text-brand-ink">Chi tiết lệnh chi ký gửi hoàn tất</h3>
                      <p className="text-xs text-muted">
                        {commissionReport ? `${commissionReport.details.totalCount} lệnh chi` : 'Đang tải danh sách...'}
                      </p>
                    </div>
                  </div>

                  <Table
                    className="!rounded-none !border-0 !bg-white"
                    columns={commissionColumns}
                    data={commissionReport?.details.items ?? []}
                    rowKey="payoutId"
                    loading={tabLoading}
                    selectedRowKey={selectedRowKey}
                    selectionAppearance="accent"
                    onRowClick={row => setSelectedRowKey(row.payoutId)}
                    onRowDoubleClick={row => {
                      setSelectedRowKey(row.payoutId);
                      setDetailModal({ kind: 'commission', row });
                    }}
                    emptyTitle="Chưa có lệnh chi ký gửi hoàn tất trong kỳ"
                  />

                  {commissionReport && (
                    <Pagination
                      className="border-t border-border bg-white p-4"
                      page={commissionPage}
                      totalPages={Math.ceil(commissionReport.details.totalCount / commissionReport.details.pageSize)}
                      onPageChange={setCommissionPage}
                    />
                  )}
                </>
              )}

              {activeTab === 'buyout' && (
                <>
                  <div className="border-b border-border bg-white p-4 sm:p-6">
                    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <h2 className="text-base font-bold text-brand-ink">Lợi nhuận thu mua đứt theo thời gian</h2>
                        <p className="text-xs text-muted">Đối chiếu vốn thu mua với doanh thu và lãi gộp bán lại trong kỳ.</p>
                      </div>
                      {buyoutReport && (
                        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted tabular-nums">
                          <span>Vốn mua ({buyoutReport.paidBuyoutCount} phiếu): <strong className="text-ink">{money(buyoutReport.totalPurchaseCost)}</strong></span>
                          <span aria-hidden="true">·</span>
                          <span>Bán lại: <strong className="text-ink">{money(buyoutReport.resaleRevenue)}</strong></span>
                          <span aria-hidden="true">·</span>
                          <span>Lãi gộp ({buyoutReport.soldProductCount} món): <strong className={buyoutReport.resaleProfit < 0 ? 'text-state-danger' : 'text-state-success-strong'}>{money(buyoutReport.resaleProfit)}</strong></span>
                        </p>
                      )}
                    </div>
                    <BuyoutProfitChart series={buyoutReport?.series ?? []} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-white px-4 py-4 sm:px-6">
                    <div>
                      <h3 className="text-base font-bold text-brand-ink">Sản phẩm thu mua đứt đã bán</h3>
                      <p className="text-xs text-muted">
                        {buyoutReport ? `${buyoutReport.details.totalCount} sản phẩm` : 'Đang tải danh sách...'}
                      </p>
                    </div>
                  </div>

                  <Table
                    className="!rounded-none !border-0 !bg-white"
                    columns={buyoutColumns}
                    data={buyoutReport?.details.items ?? []}
                    rowKey="productId"
                    loading={tabLoading}
                    selectedRowKey={selectedRowKey}
                    selectionAppearance="accent"
                    onRowClick={row => setSelectedRowKey(row.productId)}
                    onRowDoubleClick={row => {
                      setSelectedRowKey(row.productId);
                      setDetailModal({ kind: 'buyout', row });
                    }}
                    emptyTitle="Chưa có sản phẩm thu mua đứt được bán trong kỳ"
                  />

                  {buyoutReport && (
                    <Pagination
                      className="border-t border-border bg-white p-4"
                      page={buyoutPage}
                      totalPages={Math.ceil(buyoutReport.details.totalCount / buyoutReport.details.pageSize)}
                      onPageChange={setBuyoutPage}
                    />
                  )}
                </>
              )}
            </DataTableCard>
          </div>
        </>
      ) : overviewLoading ? (
        <SkeletonLoading variant="report" columns={posColumns.length} label="Đang tải báo cáo tài chính…" />
      ) : null}

      {/* Unified Detail Modal */}
      <Modal
        open={detailModal !== null}
        onClose={() => setDetailModal(null)}
        title={
          detailModal?.kind === 'pos'
            ? `Chi tiết hóa đơn ${detailModal.row.invoiceNumber}`
            : detailModal?.kind === 'commission'
              ? `Chi tiết lệnh chi ${detailModal.row.payoutNumber}`
              : detailModal?.kind === 'buyout'
                ? `Chi tiết sản phẩm ${detailModal.row.barcode}`
                : ''
        }
        footer={<Button variant="outline" onClick={() => setDetailModal(null)}>Đóng</Button>}
      >
        {detailModal?.kind === 'pos' && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-dashboard p-4">
              <div>
                <p className="text-xs text-muted">Số tiền thanh toán</p>
                <p className="mt-0.5 text-xl font-bold tabular-nums text-brand-highlight">{money(detailModal.row.amount)}</p>
              </div>
              <Badge variant={detailModal.row.paymentMethod === 'VietQr' ? 'payment' : 'info'}>
                {formatPaymentMethodLabel(detailModal.row.paymentMethod)}
              </Badge>
            </div>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted">Mã hóa đơn</dt>
                <dd className="mt-1 font-semibold text-ink">{detailModal.row.invoiceNumber}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Thời gian thu</dt>
                <dd className="mt-1 font-medium tabular-nums text-ink">{dateTime(detailModal.row.occurredAt)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Số sản phẩm</dt>
                <dd className="mt-1 font-medium tabular-nums text-ink">{detailModal.row.itemCount} sản phẩm</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Thu ngân</dt>
                <dd className="mt-1 font-medium text-ink">{detailModal.row.cashierName || '—'}</dd>
              </div>
            </dl>
          </div>
        )}

        {detailModal?.kind === 'commission' && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-dashboard p-4">
              <div>
                <p className="text-xs text-muted">Hoa hồng shop ghi nhận</p>
                <p className="mt-0.5 text-xl font-bold tabular-nums text-brand-highlight">{money(detailModal.row.commissionAmount)}</p>
              </div>
              <Badge variant="success">Hoàn tất</Badge>
            </div>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted">Mã lệnh chi</dt>
                <dd className="mt-1 font-semibold text-ink">{detailModal.row.payoutNumber}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Mã hợp đồng</dt>
                <dd className="mt-1 font-mono font-semibold text-ink">{detailModal.row.contractNumber}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Khách hàng</dt>
                <dd className="mt-1 font-medium text-ink">{detailModal.row.customerName || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Hoàn tất lúc</dt>
                <dd className="mt-1 font-medium tabular-nums text-ink">{dateTime(detailModal.row.completedAt)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Doanh số bán</dt>
                <dd className="mt-1 font-semibold tabular-nums text-ink">{money(detailModal.row.saleProceedsAmount)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Phí dịch vụ</dt>
                <dd className="mt-1 font-medium tabular-nums text-ink">{money(detailModal.row.serviceFeeAmount)}</dd>
              </div>
              <div className="sm:col-span-2 border-t border-border pt-3">
                <dt className="text-xs text-muted">Thực chi cho khách</dt>
                <dd className="mt-1 text-base font-bold tabular-nums text-brand-ink">{money(detailModal.row.netPayoutAmount)}</dd>
              </div>
            </dl>
          </div>
        )}

        {detailModal?.kind === 'buyout' && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-dashboard p-4">
              <div>
                <p className="text-xs text-muted">Lợi nhuận gộp bán lại</p>
                <p className={`mt-0.5 text-xl font-bold tabular-nums ${detailModal.row.profit < 0 ? 'text-state-danger' : 'text-state-success-strong'}`}>
                  {money(detailModal.row.profit)}
                </p>
              </div>
              <Badge variant={detailModal.row.profit < 0 ? 'danger' : 'success'}>
                {detailModal.row.purchasePrice > 0
                  ? `${detailModal.row.profit >= 0 ? '+' : ''}${Math.round((detailModal.row.profit * 1000) / detailModal.row.purchasePrice) / 10}% trên vốn`
                  : 'Đã bán'}
              </Badge>
            </div>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted">Tên sản phẩm</dt>
                <dd className="mt-1 font-semibold text-ink">{detailModal.row.productName}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Barcode</dt>
                <dd className="mt-1 font-mono font-semibold text-ink">{detailModal.row.barcode}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Phiếu thu mua</dt>
                <dd className="mt-1 font-medium text-ink">{detailModal.row.buyoutNumber || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Hóa đơn bán</dt>
                <dd className="mt-1 font-semibold text-ink">{detailModal.row.invoiceNumber}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Thời điểm bán</dt>
                <dd className="mt-1 font-medium tabular-nums text-ink">{dateTime(detailModal.row.soldAt)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Giá thu mua (vốn)</dt>
                <dd className="mt-1 font-medium tabular-nums text-muted">{money(detailModal.row.purchasePrice)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Giá bán lại</dt>
                <dd className="mt-1 font-bold tabular-nums text-ink">{money(detailModal.row.salePrice)}</dd>
              </div>
            </dl>
          </div>
        )}
      </Modal>
    </div>
  );
};
