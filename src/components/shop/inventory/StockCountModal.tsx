import { Suspense, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { AlertTriangle, Boxes, CheckCircle2, CircleDashed, MapPin, PackageCheck, PackageSearch, RotateCcw, ScanBarcode, SearchX, Smartphone, X } from 'lucide-react';
import { inventoryApi, type StockCountItem } from '@/api/inventory';
import { Badge, Button, EmptyState, ErrorState, Input, Modal, SkeletonLoading } from '@/components/shared';
import { PosBarcodeScannerModal } from '@/components/shop/pos/PosBarcodeScannerModal';
import { posAudio } from '@/components/shop/pos/posAudio';
import { ShopSummaryStrip, type ShopSummaryCard } from '@/components/shop/ShopSummaryStrip';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useRemoteScannerSession } from '@/hooks/useRemoteScannerSession';
import { lazyWithRetry } from '@/utils/lazyWithRetry';
import { canReportProductIncident } from './incidentReport';
import { inventoryErrorText, sourceLabels, statusBadgeVariant, statusLabel } from './inventoryHelpers';
import { loadStockCount, newStockCount, recordStockScan, saveStockCount, summarizeStockCount, type StockCountDraft, type StockScanResult } from './stockCount';
import { downloadCount } from './storeWorkbook';

const IncidentCreateModal = lazyWithRetry(() => import('@/components/shop/IncidentManagement').then(module => ({ default: module.IncidentCreateModal })));

type CountView = 'all' | 'missing' | 'matched' | 'extra';
const startedAtText = (value: string) => new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(value));

const scanStyles = {
  matched: { icon: CheckCircle2, box: 'border-state-success-border bg-state-success-soft text-state-success-strong', title: 'Đã khớp' },
  repeated: { icon: AlertTriangle, box: 'border-state-warning-border bg-state-warning-soft text-state-warning-strong', title: 'Mã này đã quét rồi' },
  extra: { icon: SearchX, box: 'border-state-danger-border bg-state-danger-soft text-state-danger', title: 'Không có trong danh sách kiểm kê' },
} as const;

function ScanFeedback({ result }: { result: StockScanResult | null }) {
  if (!result) return null;
  const { icon: Icon, box, title } = scanStyles[result.kind];
  return <div className={`flex items-center gap-3 rounded-card border px-3 py-2.5 ${box}`}>
    <Icon size={20} className="shrink-0" aria-hidden="true" />
    <div className="min-w-0 flex-1">
      <p className="text-xs font-semibold">{title}</p>
      <p className="truncate text-sm font-bold text-brand-ink">{result.item?.name ?? result.code}</p>
    </div>
    {result.item && <LocationTag location={result.item.location} />}
  </div>;
}

function LocationTag({ location }: { location: string | null }) {
  return <span className={`inline-flex shrink-0 items-center gap-1 rounded-lg border border-border bg-white px-2 py-1 text-xs font-semibold ${location ? 'text-brand-ink' : 'text-text-muted'}`}>
    <MapPin size={12} aria-hidden="true" />{location ?? 'Chưa xếp'}
  </span>;
}

function CountRow({ scanned, location, title, detail, badge, action }: { scanned?: boolean; location?: ReactNode; title: ReactNode; detail: ReactNode; badge?: ReactNode; action?: ReactNode }) {
  return <li className={`flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 transition-colors motion-reduce:transition-none sm:flex-nowrap ${scanned ? 'bg-state-success-soft/60' : ''}`}>
    {scanned !== undefined && <span className="shrink-0">
      {scanned ? <CheckCircle2 size={20} className="text-state-success" aria-hidden="true" /> : <CircleDashed size={20} className="text-text-muted" aria-hidden="true" />}
      <span className="sr-only">{scanned ? 'Đã quét' : 'Chưa quét'}</span>
    </span>}
    {location && <div className="shrink-0 sm:w-24">{location}</div>}
    <div className="min-w-[45%] flex-1 sm:min-w-0">
      <p className="truncate text-sm font-bold text-brand-ink">{title}</p>
      <p className="mt-0.5 truncate text-xs text-text-secondary">{detail}</p>
    </div>
    {badge}
    {action && <div className="ml-auto flex shrink-0 items-center gap-1">{action}</div>}
  </li>;
}

export interface StockCountModalProps {
  canReportIncident: boolean;
  onClose: () => void;
  onIncidentCreated: () => void;
  /** Đóng kiểm kê và mở sản phẩm có mã này trong kho; bỏ trống khi không được xem kho. */
  onOpenProduct?: (barcode: string) => void;
}

export function StockCountModal({ canReportIncident, onClose, onIncidentCreated, onOpenProduct }: StockCountModalProps) {
  const toast = useToast();
  const accountId = useAuth().user?.id ?? '';
  const [items, setItems] = useState<StockCountItem[]>();
  const [draft, setDraft] = useState(() => loadStockCount(accountId));
  const [result, setResult] = useState<StockScanResult | null>(null);
  const [view, setView] = useState<CountView>('all');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [incidentCode, setIncidentCode] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  // Điện thoại có thể gửi nhiều mã liền nhau trước khi giao diện vẽ lại, hoặc trước khi danh sách tải xong.
  const itemsRef = useRef<StockCountItem[] | undefined>(undefined);
  const draftRef = useRef(draft);
  const waitingScans = useRef<string[]>([]);

  const applyDraft = (next: StockCountDraft) => {
    draftRef.current = next;
    setDraft(next);
    saveStockCount(accountId, next);
  };
  const scan = (raw: string) => {
    if (!itemsRef.current) { waitingScans.current.push(raw); return; }
    const recorded = recordStockScan(itemsRef.current, draftRef.current, raw);
    if (!recorded) return;
    if (recorded.draft !== draftRef.current) applyDraft(recorded.draft);
    setResult(recorded.result);
  };
  const remoteSession = useRemoteScannerSession({
    onScan: barcode => { posAudio.playScanBeep(); scan(barcode); },
    persistKey: 'ocs:stock-count-remote-scanner',
  });

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    inventoryApi.stockCount(controller.signal).then(loaded => {
      if (controller.signal.aborted) return;
      itemsRef.current = loaded;
      setItems(loaded);
      waitingScans.current.splice(0).forEach(scan);
    }).catch(cause => {
      if (!controller.signal.aborted) setError(inventoryErrorText(cause));
    });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retry]);

  const { matched, missing, extra } = useMemo(() => summarizeStockCount(items ?? [], draft), [items, draft]);
  const scannedIds = useMemo(() => new Set(matched.map(item => item.id)), [matched]);
  const total = items?.length ?? 0;
  const percent = total ? Math.floor(matched.length / total * 100) : 0;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    scan(code);
    setCode('');
    formRef.current?.querySelector('input')?.focus();
  };
  const reset = () => { applyDraft(newStockCount()); setResult(null); setView('all'); setConfirmReset(false); };
  const removeExtra = (barcode: string) => {
    applyDraft({ ...draftRef.current, scans: draftRef.current.scans.filter(item => item.code !== barcode) });
    setResult(current => current?.code === barcode ? null : current);
  };
  const reported = (productId: string) => {
    const next = itemsRef.current?.map(item => item.id === productId ? { ...item, status: 'IncidentPending' } : item);
    itemsRef.current = next;
    setItems(next);
    setIncidentCode(null);
    toast.success('Đã gửi biên bản. Sản phẩm được tạm giữ cho tới khi quản lý xử lý.');
    onIncidentCreated();
  };
  const excelRow = (label: string) => (item: StockCountItem) => [item.barcode, item.name, sourceLabels[item.sourceType] ?? '', item.location ?? '',
    item.status === 'IncidentPending' ? `${label} (đang có biên bản sự cố)` : label];
  const exportExcel = () => downloadCount([
    ...missing.map(excelRow('Chưa quét')),
    ...matched.map(excelRow('Đã khớp')),
    ...extra.map(barcode => [barcode, '', '', '', 'Ngoài danh sách']),
  ]);

  const cards: ShopSummaryCard<CountView>[] = [
    { id: 'all', label: 'Tất cả', value: items && total, hint: 'Hàng đang ở cửa hàng', icon: Boxes, tone: 'bg-brand-pink-surface text-brand-highlight' },
    { id: 'missing', label: 'Chưa quét', value: items && missing.length, hint: 'Còn phải tìm trên kệ', icon: CircleDashed, tone: 'bg-state-warning-soft text-state-warning' },
    { id: 'matched', label: 'Đã khớp', value: items && matched.length, hint: 'Đúng với danh sách', icon: PackageCheck, tone: 'bg-state-success-soft text-state-success' },
    { id: 'extra', label: 'Ngoài danh sách', value: items && extra.length, hint: 'Mã lạ, cần kiểm tra', icon: SearchX, tone: 'bg-state-danger-soft text-state-danger' },
  ];
  const itemRow = (item: StockCountItem) => <CountRow
    key={item.id}
    scanned={scannedIds.has(item.id)}
    location={<LocationTag location={item.location} />}
    title={item.name}
    detail={<><span className="font-mono font-semibold">{item.barcode}</span> · {sourceLabels[item.sourceType] ?? '—'}</>}
    badge={item.status !== 'OnSale' && <Badge variant={statusBadgeVariant(item.status)} className="shrink-0">{item.status === 'IncidentPending' ? 'Đang có biên bản sự cố' : statusLabel(item.status)}</Badge>}
    action={canReportIncident && canReportProductIncident(item)
      && <Button variant="outline" size="sm" className="bg-white" aria-label={`Báo sự cố ${item.name}`} startIcon={<AlertTriangle size={14} aria-hidden="true" />} onClick={() => setIncidentCode(item.barcode)}>Báo sự cố</Button>}
  />;
  const rows = view === 'extra'
    ? extra.map(barcode => <CountRow
      key={barcode}
      title={<span className="font-mono">{barcode}</span>}
      detail="Có thể đã bán, đã trả khách hoặc dán nhầm tem."
      action={<>
        {onOpenProduct && <Button variant="outline" size="sm" className="bg-white" aria-label={`Tra cứu mã ${barcode}`} startIcon={<PackageSearch size={14} aria-hidden="true" />} onClick={() => onOpenProduct(barcode)}>Tra cứu</Button>}
        <Button variant="ghost" size="sm" aria-label={`Bỏ mã ${barcode}`} title="Bỏ mã này" onClick={() => removeExtra(barcode)}><X size={15} aria-hidden="true" /></Button>
      </>}
    />)
    // Món vừa quét lên đầu để thấy ngay dấu check mà không phải cuộn.
    : { all: [...matched, ...missing], matched, missing }[view].map(itemRow);
  const emptyText = {
    all: 'Chưa có hàng nào tại cửa hàng',
    missing: total ? 'Đã quét đủ mọi sản phẩm' : 'Chưa có hàng nào tại cửa hàng',
    matched: 'Chưa quét món nào',
    extra: 'Không có mã lạ',
  }[view];
  const phoneConnected = remoteSession.status === 'connected';

  return <>
    <Modal
      open
      title="Kiểm kê kho"
      description="Quét tem từng món để đối chiếu với hàng đang ở cửa hàng. Kiểm kê không tự thay đổi tồn kho."
      onClose={onClose}
      closeOnBackdrop={false}
      className="!max-w-3xl"
      contentClassName="space-y-4"
      footerClassName="justify-between"
      footer={items && (confirmReset ? <>
        <p className="self-center text-sm font-semibold text-brand-ink">Xóa {draft.scans.length} mã đã quét và đếm lại?</p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setConfirmReset(false)}>Giữ lại</Button>
          <Button variant="danger" onClick={reset}>Đếm lại</Button>
        </div>
      </> : <>
        <Button variant="ghost" disabled={!draft.scans.length} startIcon={<RotateCcw size={15} aria-hidden="true" />} onClick={() => setConfirmReset(true)}>Đếm lại từ đầu</Button>
        <Button variant="excel" className="bg-white" onClick={exportExcel}>Xuất kết quả Excel</Button>
      </>)}
    >
      {error ? <ErrorState title="Không tải được danh sách kiểm kê" description={error} onRetry={() => setRetry(current => current + 1)} />
        : !items ? <SkeletonLoading variant="list" count={4} label="Đang tải danh sách kiểm kê..." />
        : <>
          <form ref={formRef} onSubmit={submit} className="flex items-end gap-2">
            <div className="min-w-0 flex-1"><Input
              autoFocus
              label="Quét hoặc nhập barcode"
              value={code}
              maxLength={100}
              autoComplete="off"
              spellCheck={false}
              onChange={event => setCode(event.target.value)}
              placeholder="Quét tem hoặc gõ mã"
              startAdornment={<ScanBarcode size={17} aria-hidden="true" />}
            /></div>
            {code.trim()
              ? <Button key="submit" type="submit" className="min-w-32">Ghi nhận</Button>
              : <Button
                key="scan"
                variant="outline"
                className="min-w-32 bg-white"
                title={phoneConnected ? 'Điện thoại đang kết nối và quét được' : 'Quét bằng điện thoại hoặc camera'}
                startIcon={phoneConnected ? <Smartphone size={17} className="text-state-success" aria-hidden="true" /> : <ScanBarcode size={17} aria-hidden="true" />}
                onClick={() => setScannerOpen(true)}
              >Quét mã</Button>}
          </form>

          <div role="status"><ScanFeedback result={result} /></div>

          <div>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-xs text-text-secondary">
              <span>Đã khớp <strong className="tabular-nums text-brand-ink">{matched.length}/{total}</strong> món</span>
              {draft.scans.length > 0 && <span>Bắt đầu lúc {startedAtText(draft.startedAt)}</span>}
            </div>
            <div role="progressbar" aria-label="Tiến độ kiểm kê" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-2 overflow-hidden rounded-full bg-brand-pink-light">
              <div className="h-full rounded-full bg-state-success transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${percent}%` }} />
            </div>
          </div>

          <ShopSummaryStrip cards={cards} loading={false} activeQuickFilter={view} onSelectQuickFilter={setView} ariaLabel="Kết quả kiểm kê" loadingLabel="Đang tải kết quả kiểm kê" gridClassName="grid-cols-2 sm:grid-cols-4" />

          {rows.length
            ? <ul aria-label={cards.find(card => card.id === view)?.label} className="max-h-80 divide-y divide-border overflow-y-auto rounded-card border border-border">{rows}</ul>
            : <EmptyState className="rounded-card border border-dashed border-border !py-8" icon={view === 'missing' && total ? <PackageCheck size={22} aria-hidden="true" /> : undefined} title={emptyText} />}
        </>}
    </Modal>

    <PosBarcodeScannerModal
      open={scannerOpen}
      onClose={() => setScannerOpen(false)}
      onScanSuccess={scan}
      externalRemoteSession={remoteSession}
      continuous={{
        doneLabel: 'Xem kết quả kiểm kê',
        hint: 'Bấm Xem kết quả kiểm kê để xem danh sách; điện thoại vẫn quét tiếp được.',
        feedback: <ScanFeedback result={result} />,
      }}
    />

    {incidentCode && <Suspense fallback={null}>
      <IncidentCreateModal initialBarcode={incidentCode} onClose={() => setIncidentCode(null)} onCreated={report => reported(report.productId)} />
    </Suspense>}
  </>;
}
