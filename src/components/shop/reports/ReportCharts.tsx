import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type {
  BuyoutProfitSeries,
  ConsignmentCommissionSeries,
  OverviewSeriesPoint,
  PosMethodBreakdown,
} from '@/api/reports';
import { EmptyState } from '@/components/shared';
import { useAnimatedNumber } from '../ShopSummaryStrip';

function money(value: number): string {
  return `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(value)} ₫`;
}

function compactVnd(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    const b = abs / 1_000_000_000;
    return `${sign}${b % 1 === 0 ? b.toFixed(0) : b.toFixed(1)}Tỷ`;
  }
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000;
    return `${sign}${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1)}Tr`;
  }
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}k`;
  return `${sign}${Math.round(abs)}`;
}

function buildMonotonePath(points: ReadonlyArray<{ x: number; y: number }>, baseY: number): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(2)},${points[0].y.toFixed(2)}`;

  const n = points.length;
  const dx: number[] = [];
  const slopes: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const stepX = points[i + 1].x - points[i].x || 1;
    dx.push(stepX);
    slopes.push((points[i + 1].y - points[i].y) / stepX);
  }

  const tangents = new Array<number>(n).fill(0);
  tangents[0] = slopes[0];
  tangents[n - 1] = slopes[n - 2];
  for (let i = 1; i < n - 1; i++) {
    tangents[i] = slopes[i - 1] * slopes[i] <= 0 ? 0 : (slopes[i - 1] + slopes[i]) / 2;
  }

  let d = `M ${points[0].x.toFixed(2)},${points[0].y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const seg = dx[i] / 3;
    const cp1x = points[i].x + seg;
    const cp1y = Math.min(baseY, points[i].y + tangents[i] * seg);
    const cp2x = points[i + 1].x - seg;
    const cp2y = Math.min(baseY, points[i + 1].y - tangents[i + 1] * seg);
    d += ` C ${cp1x.toFixed(2)},${cp1y.toFixed(2)} ${cp2x.toFixed(2)},${cp2y.toFixed(2)} ${points[i + 1].x.toFixed(2)},${points[i + 1].y.toFixed(2)}`;
  }
  return d;
}

interface InteractiveBucket {
  bucketKey: string;
  label: string;
  primary: number;
  secondary?: number;
  tertiary?: number;
  breakdown?: Array<{ label: string; value: number; dotClass: string }>;
}

interface ResponsiveSeriesChartProps {
  buckets: InteractiveBucket[];
  primaryLabel: string;
  secondaryLabel?: string;
  modeLabels?: [string, string];
  emptyTitle: string;
  emptyDescription: string;
  ariaLabel: string;
  stackedColors?: [string, string, string];
}

function ResponsiveSeriesChart({
  buckets,
  primaryLabel,
  secondaryLabel,
  modeLabels = ['Xu hướng', 'Chi tiết'],
  emptyTitle,
  emptyDescription,
  ariaLabel,
  stackedColors = ['var(--color-brand-blue)', 'var(--color-brand-pink)', 'var(--color-brand-lavender)'],
}: ResponsiveSeriesChartProps) {
  const uid = useId().replace(/:/g, '');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [mode, setMode] = useState<'primary' | 'split'>('primary');
  const plotRef = useRef<HTMLDivElement>(null);
  const [plotWidth, setPlotWidth] = useState(0);

  const hasSecondarySeries = useMemo(
    () => Boolean(secondaryLabel && buckets.some(b => (b.secondary ?? 0) > 0 || (b.breakdown?.length ?? 0) > 0)),
    [buckets, secondaryLabel],
  );

  const maxPrimary = useMemo(
    () => Math.max(0, ...buckets.map(b => Math.max(0, b.primary)), ...(mode === 'split' ? buckets.map(b => Math.max(0, b.secondary ?? 0)) : [0])),
    [buckets, mode],
  );

  const peakBucket = useMemo(
    () =>
      buckets.reduce<InteractiveBucket | undefined>(
        (best, cur) => (!best || cur.primary > best.primary ? cur : best),
        undefined,
      ),
    [buckets],
  );

  const hasData = buckets.some(
    b => b.primary !== 0 || (b.secondary ?? 0) !== 0 || (b.tertiary ?? 0) !== 0,
  );

  useEffect(() => {
    const plot = plotRef.current;
    if (!plot || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => setPlotWidth(entry.contentRect.width));
    observer.observe(plot);
    return () => observer.disconnect();
  }, [hasData]);

  if (!hasData || buckets.length === 0) {
    return (
      <EmptyState
        className="min-h-56"
        title={emptyTitle}
        description={emptyDescription}
      />
    );
  }

  const activeKey = hoveredKey ?? selectedKey ?? peakBucket?.bucketKey ?? null;
  const activeBucket = buckets.find(b => b.bucketKey === activeKey) ?? peakBucket ?? buckets[0];
  const isPeakActive = Boolean(peakBucket && activeBucket && peakBucket.bucketKey === activeBucket.bucketKey && peakBucket.primary > 0);

  const chartHeight = 204;
  const topPad = 18;
  const bottomPad = 4;
  const plotHeight = chartHeight - topPad - bottomPad;
  const baseY = topPad + plotHeight;
  const niceMax = maxPrimary > 0 ? maxPrimary : 1;
  const vbWidth = 640;
  const colStep = vbWidth / Math.max(buckets.length, 1);
  const barWidth = Math.min(28, colStep * 0.44);

  const nodes = buckets.map((bucket, index) => {
    const cx = colStep * index + colStep / 2;
    const clampedPrimary = Math.max(0, bucket.primary);
    const ratio = Math.max(0, Math.min(1, clampedPrimary / niceMax));
    const totalH = clampedPrimary > 0 ? Math.max(3, ratio * plotHeight) : 0;
    const y = baseY - totalH;

    const parts = bucket.breakdown ?? [];
    const sumParts = parts.reduce((sum, p) => sum + Math.max(0, p.value), 0);
    const scale = sumParts > 0 ? totalH / sumParts : 0;

    const secondaryVal = Math.max(0, bucket.secondary ?? 0);
    const secondaryH = secondaryVal > 0 ? Math.max(3, Math.min(1, secondaryVal / niceMax) * plotHeight) : 0;

    return {
      bucket,
      index,
      cx,
      y,
      totalH,
      secondaryH,
      partsH: parts.map(p => Math.max(0, p.value) * scale),
    };
  });

  const linePath = buildMonotonePath(nodes.map(n => ({ x: n.cx, y: n.y })), baseY);
  const areaPath =
    nodes.length > 1
      ? `${linePath} L ${nodes[nodes.length - 1].cx.toFixed(2)},${baseY} L ${nodes[0].cx.toFixed(2)},${baseY} Z`
      : '';

  const lastIndex = buckets.length - 1;
  const minLabelSpacing = 56;
  const labelStep = Math.ceil((minLabelSpacing * buckets.length) / Math.max(plotWidth, 1));
  const activeNode = nodes.find(n => n.bucket.bucketKey === activeBucket?.bucketKey) ?? nodes[0];

  return (
    <div className="space-y-3">
      <div>
        <div className="flex items-center justify-between gap-3">
          <div
            className="flex min-w-0 items-baseline gap-x-2.5 overflow-hidden"
            aria-live="polite"
            aria-atomic="true"
          >
            <span className="shrink-0 text-xs font-semibold text-muted">{activeBucket?.label}</span>
            <span className={`truncate text-base font-bold tracking-tight tabular-nums ${(activeBucket?.primary ?? 0) < 0 ? 'text-state-danger' : 'text-brand-ink'}`}>
              {primaryLabel}: {money(activeBucket?.primary ?? 0)}
            </span>
            {isPeakActive && (
              <span className="shrink-0 text-[11px] font-semibold text-brand-highlight">(Cao nhất kỳ)</span>
            )}
          </div>

          {hasSecondarySeries && (
            <div
              role="group"
              aria-label="Chế độ hiển thị biểu đồ"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-surface-dashboard p-0.5 text-xs"
            >
              <button
                type="button"
                aria-pressed={mode === 'primary'}
                onClick={() => setMode('primary')}
                className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold transition-colors ${
                  mode === 'primary'
                    ? 'bg-white text-brand-highlight shadow-2xs'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {modeLabels[0]}
              </button>
              <button
                type="button"
                aria-pressed={mode === 'split'}
                onClick={() => setMode('split')}
                className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold transition-colors ${
                  mode === 'split'
                    ? 'bg-white text-brand-highlight shadow-2xs'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {modeLabels[1]}
              </button>
            </div>
          )}
        </div>

        <div className="mt-1 flex min-h-5 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          {activeBucket?.breakdown && activeBucket.breakdown.some(b => b.value !== 0) ? (
            activeBucket.breakdown.filter(b => b.value !== 0).map(item => (
              <span key={item.label} className="inline-flex items-center gap-1.5 tabular-nums">
                <span className={`size-1.5 rounded-full ${item.dotClass}`} aria-hidden="true" />
                {item.label}: {money(item.value)}
              </span>
            ))
          ) : (
            <span className="text-muted/80">Không có giao dịch ở mốc này</span>
          )}
        </div>
      </div>

      <div className="flex gap-3">
        <div
          className="flex shrink-0 flex-col justify-between pb-6 pt-3 text-right text-[11px] font-medium tabular-nums text-muted"
          style={{ width: '42px', height: `${chartHeight + 24}px` }}
          aria-hidden="true"
        >
          <span>{compactVnd(niceMax)}</span>
          <span>{compactVnd(niceMax / 2)}</span>
          <span>0</span>
        </div>

        <div ref={plotRef} className="min-w-0 flex-1 pb-1">
          <div className="relative" onMouseLeave={() => setHoveredKey(null)}>
            <svg
              viewBox={`0 0 ${vbWidth} ${chartHeight}`}
              preserveAspectRatio="none"
              className="block w-full overflow-visible"
              style={{ height: `${chartHeight}px` }}
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={`${uid}-area`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-brand-highlight)" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="var(--color-brand-highlight)" stopOpacity="0" />
                </linearGradient>
              </defs>

              {[0, 0.5, 1].map(step => {
                const gy = topPad + plotHeight * step;
                return (
                  <line
                    key={step}
                    x1={0}
                    x2={vbWidth}
                    y1={gy}
                    y2={gy}
                    stroke="var(--color-border)"
                    strokeOpacity={step === 1 ? 1 : 0.65}
                    strokeDasharray={step === 1 ? undefined : '3 4'}
                    strokeWidth={1}
                    vectorEffect="non-scaling-stroke"
                  />
                );
              })}

              {activeNode && (
                <line
                  x1={activeNode.cx}
                  x2={activeNode.cx}
                  y1={topPad}
                  y2={baseY}
                  stroke="var(--color-brand-highlight)"
                  strokeOpacity={0.22}
                  strokeDasharray="2 3"
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                />
              )}

              {mode === 'primary' && (
                <>
                  {areaPath && <path d={areaPath} fill={`url(#${uid}-area)`} />}
                  {nodes.map(node => {
                    if (node.totalH <= 0) return null;
                    const isActive = node.bucket.bucketKey === activeBucket?.bucketKey;
                    return (
                      <rect
                        key={node.bucket.bucketKey}
                        x={node.cx - barWidth / 2}
                        y={node.y}
                        width={barWidth}
                        height={node.totalH}
                        rx={Math.min(4, barWidth / 2)}
                        fill={isActive ? 'var(--color-brand-highlight)' : 'var(--color-brand-pink-light)'}
                        fillOpacity={isActive ? 0.24 : 0.78}
                      />
                    );
                  })}
                  {nodes.length > 1 && (
                    <path
                      d={linePath}
                      fill="none"
                      stroke="var(--color-brand-highlight)"
                      strokeWidth={2}
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}
                </>
              )}

              {mode === 'split' &&
                nodes.map(node => {
                  const isActive = node.bucket.bucketKey === activeBucket?.bucketKey;
                  const hasStackedBreakdown = (node.bucket.breakdown?.length ?? 0) > 0 && node.partsH.some(h => h > 0);
                  if (hasStackedBreakdown) {
                    let cursorY = baseY;
                    return (
                      <g key={node.bucket.bucketKey} opacity={isActive ? 1 : 0.75}>
                        {node.partsH.map((h, i) => {
                          if (h <= 0) return null;
                          cursorY -= h;
                          return (
                            <rect
                              key={i}
                              x={node.cx - barWidth / 2}
                              y={cursorY}
                              width={barWidth}
                              height={h}
                              rx={2}
                              fill={stackedColors[i % stackedColors.length]}
                            />
                          );
                        })}
                      </g>
                    );
                  }

                  const pairW = Math.min(16, barWidth * 0.48);
                  return (
                    <g key={node.bucket.bucketKey} opacity={isActive ? 1 : 0.75}>
                      {node.secondaryH > 0 && (
                        <rect
                          x={node.cx - pairW - 1.5}
                          y={baseY - node.secondaryH}
                          width={pairW}
                          height={node.secondaryH}
                          rx={3}
                          fill={stackedColors[0]}
                        />
                      )}
                      {node.totalH > 0 && (
                        <rect
                          x={node.cx + 1.5}
                          y={baseY - node.totalH}
                          width={pairW}
                          height={node.totalH}
                          rx={3}
                          fill={stackedColors[1]}
                        />
                      )}
                    </g>
                  );
                })}
            </svg>

            {mode === 'primary' && (
              <div
                className="pointer-events-none absolute inset-x-0 top-0"
                style={{ height: `${chartHeight}px` }}
                aria-hidden="true"
              >
                {nodes.map(node => {
                  const isActive = node.bucket.bucketKey === activeBucket?.bucketKey;
                  if (!isActive && node.bucket.primary <= 0) return null;
                  const leftPct = ((node.index + 0.5) / buckets.length) * 100;
                  const topPct = (node.y / chartHeight) * 100;
                  return (
                    <span
                      key={`dot-${node.bucket.bucketKey}`}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-transform duration-150 motion-reduce:transition-none ${
                        isActive
                          ? 'size-2.5 border-2 border-white bg-brand-ink ring-2 ring-brand-highlight/35'
                          : 'size-1.5 border border-brand-highlight bg-white'
                      }`}
                      style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                    />
                  );
                })}
              </div>
            )}

            <div
              className="absolute inset-x-0 top-0 flex"
              style={{ height: `${chartHeight + 24}px` }}
              role="group"
              aria-label={ariaLabel}
            >
              {buckets.map((bucket, index) => {
                const isActive = bucket.bucketKey === activeBucket?.bucketKey;
                const showLabel =
                  index === 0 ||
                  index === lastIndex ||
                  (index % labelStep === 0 && lastIndex - index >= labelStep);
                const edgeAlign =
                  labelStep === 1 || lastIndex === 0
                    ? ''
                    : index === 0
                      ? 'self-start'
                      : index === lastIndex
                        ? 'self-end'
                        : '';
                return (
                  <button
                    key={`${bucket.bucketKey}-${index}`}
                    type="button"
                    onMouseEnter={() => setHoveredKey(bucket.bucketKey)}
                    onFocus={() => setSelectedKey(bucket.bucketKey)}
                    onClick={() => setSelectedKey(bucket.bucketKey)}
                    aria-pressed={isActive}
                    aria-label={`${bucket.label}: ${money(bucket.primary)}`}
                    className="group flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-end rounded-md focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-highlight"
                  >
                    <span
                      className={`mt-auto whitespace-nowrap pt-2 text-[11px] leading-none tabular-nums transition-colors ${edgeAlign} ${
                        isActive
                          ? 'font-bold text-brand-ink'
                          : 'font-medium text-muted group-hover:text-brand-highlight'
                      }`}
                      aria-hidden="true"
                    >
                      {showLabel ? bucket.label : ''}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="h-6" aria-hidden="true" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function PosRevenueChart({ series }: { series: OverviewSeriesPoint[] }) {
  const buckets = useMemo<InteractiveBucket[]>(
    () =>
      series.map(s => ({
        bucketKey: s.bucketKey,
        label: s.label,
        primary: s.posTotalRevenue,
        secondary: s.posCashRevenue + s.posVietQrRevenue + s.posOtherRevenue,
        breakdown: [
          { label: 'Tiền mặt', value: s.posCashRevenue, dotClass: 'bg-brand-blue' },
          { label: 'VietQR', value: s.posVietQrRevenue, dotClass: 'bg-brand-pink' },
          ...(s.posOtherRevenue > 0
            ? [{ label: 'Khác', value: s.posOtherRevenue, dotClass: 'bg-brand-lavender' }]
            : []),
        ],
      })),
    [series],
  );

  return (
    <ResponsiveSeriesChart
      buckets={buckets}
      primaryLabel="Tổng POS"
      secondaryLabel="Theo phương thức"
      modeLabels={['Tổng thu', 'Tiền mặt / QR']}
      emptyTitle="Chưa có doanh thu POS trong kỳ"
      emptyDescription="Biểu đồ sẽ tự động hiển thị ngay khi cửa hàng có hóa đơn thanh toán thành công."
      ariaLabel="Biểu đồ doanh thu POS theo thời gian"
    />
  );
}

export function CommissionSeriesChart({ series }: { series: ConsignmentCommissionSeries[] }) {
  const buckets = useMemo<InteractiveBucket[]>(
    () =>
      series.map(s => ({
        bucketKey: s.bucketKey,
        label: s.label,
        primary: s.commissionAmount,
        secondary: s.saleProceedsAmount,
        breakdown: [
          { label: 'Doanh số bán', value: s.saleProceedsAmount, dotClass: 'bg-brand-blue' },
        ],
      })),
    [series],
  );

  return (
    <ResponsiveSeriesChart
      buckets={buckets}
      primaryLabel="Hoa hồng"
      secondaryLabel="Doanh số bán"
      modeLabels={['Hoa hồng', 'So với doanh số']}
      emptyTitle="Chưa có lệnh chi ký gửi hoàn tất"
      emptyDescription="Biểu đồ hoa hồng sẽ hiển thị khi có lệnh chi ký gửi chuyển sang trạng thái Hoàn tất trong kỳ."
      ariaLabel="Biểu đồ hoa hồng ký gửi theo thời gian"
    />
  );
}

export function BuyoutProfitChart({ series }: { series: BuyoutProfitSeries[] }) {
  const buckets = useMemo<InteractiveBucket[]>(
    () =>
      series.map(s => ({
        bucketKey: s.bucketKey,
        label: s.label,
        primary: s.resaleProfit,
        secondary: s.resaleRevenue,
        tertiary: s.purchaseCost,
        breakdown: [
          { label: 'Bán lại', value: s.resaleRevenue, dotClass: 'bg-brand-blue' },
          { label: 'Vốn chi mua', value: s.purchaseCost, dotClass: 'bg-brand-lavender' },
        ],
      })),
    [series],
  );

  return (
    <ResponsiveSeriesChart
      buckets={buckets}
      primaryLabel="Lãi gộp bán lại"
      secondaryLabel="Doanh thu bán lại"
      modeLabels={['Lãi gộp', 'So với doanh thu']}
      emptyTitle="Chưa có giao dịch thu mua đứt trong kỳ"
      emptyDescription="Biểu đồ sẽ hiển thị khi có phiếu thu mua đã chi hoặc sản phẩm thu mua đứt được bán trong kỳ."
      ariaLabel="Biểu đồ lợi nhuận thu mua đứt theo thời gian"
    />
  );
}

interface DonutAnimState {
  cashPct: number;
  qrPct: number;
  otherPct: number;
  centerPct: number;
}

export function PaymentDonutCard({
  totalRevenue,
  cashTotal,
  vietQrTotal,
  otherTotal,
  breakdown,
}: {
  totalRevenue: number;
  cashTotal: number;
  vietQrTotal: number;
  otherTotal: number;
  breakdown: PosMethodBreakdown[];
}) {
  const cashPct = totalRevenue > 0 ? Math.round((cashTotal * 1000) / totalRevenue) / 10 : 0;
  const qrPct = totalRevenue > 0 ? Math.round((vietQrTotal * 1000) / totalRevenue) / 10 : 0;
  const otherPct = totalRevenue > 0 ? Math.max(0, Math.round(((100 - cashPct - qrPct) * 10)) / 10) : 0;

  const animCashAmount = useAnimatedNumber(cashTotal, 620) ?? 0;
  const animQrAmount = useAnimatedNumber(vietQrTotal, 620) ?? 0;
  const animOtherAmount = useAnimatedNumber(otherTotal, 620) ?? 0;

  const target: DonutAnimState = useMemo(() => {
    if (totalRevenue <= 0) return { cashPct: 0, qrPct: 0, otherPct: 0, centerPct: 0 };
    return { cashPct, qrPct, otherPct, centerPct: 100 };
  }, [totalRevenue, cashPct, qrPct, otherPct]);

  const currentRef = useRef<DonutAnimState>({ cashPct: 0, qrPct: 0, otherPct: 0, centerPct: 0 });
  const [display, setDisplay] = useState<DonutAnimState>(currentRef.current);

  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }
    const start = currentRef.current;
    if (
      start.cashPct === target.cashPct &&
      start.qrPct === target.qrPct &&
      start.otherPct === target.otherPct &&
      start.centerPct === target.centerPct
    ) {
      return;
    }
    let rafId = 0;
    const startTime = performance.now();
    const durationMs = 700;
    const step = (now: number) => {
      const elapsed = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      const next: DonutAnimState = {
        cashPct: start.cashPct + (target.cashPct - start.cashPct) * eased,
        qrPct: start.qrPct + (target.qrPct - start.qrPct) * eased,
        otherPct: start.otherPct + (target.otherPct - start.otherPct) * eased,
        centerPct: start.centerPct + (target.centerPct - start.centerPct) * eased,
      };
      currentRef.current = next;
      setDisplay(next);
      if (elapsed < 1) rafId = window.requestAnimationFrame(step);
      else currentRef.current = target;
    };
    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [target]);

  const size = 136;
  const center = size / 2;
  const radius = 50;
  const strokeWidth = 20;
  const circumference = 2 * Math.PI * radius;
  const cashLen = (display.cashPct / 100) * circumference;
  const qrLen = (display.qrPct / 100) * circumference;
  const otherLen = (display.otherPct / 100) * circumference;

  const cashCount = breakdown.find(b => b.method === 'Cash')?.transactionCount ?? 0;
  const qrCount = breakdown.find(b => b.method === 'VietQr')?.transactionCount ?? 0;
  const otherCount = breakdown
    .filter(b => b.method !== 'Cash' && b.method !== 'VietQr')
    .reduce((sum, b) => sum + b.transactionCount, 0);

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative flex h-[136px] w-[136px] items-center justify-center">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Biểu đồ tròn cơ cấu thu tiền">
          <circle cx={center} cy={center} r={radius} fill="none" stroke="var(--color-surface-subtle)" strokeWidth={strokeWidth} />
          {cashLen > 0.05 && (
            <circle cx={center} cy={center} r={radius} fill="none" stroke="var(--color-brand-blue)" strokeWidth={strokeWidth} strokeDasharray={`${cashLen} ${circumference}`} strokeDashoffset={0} transform={`rotate(-90 ${center} ${center})`} />
          )}
          {qrLen > 0.05 && (
            <circle cx={center} cy={center} r={radius} fill="none" stroke="var(--color-brand-pink)" strokeWidth={strokeWidth} strokeDasharray={`${qrLen} ${circumference}`} strokeDashoffset={-cashLen} transform={`rotate(-90 ${center} ${center})`} />
          )}
          {otherLen > 0.1 && (
            <circle cx={center} cy={center} r={radius} fill="none" stroke="var(--color-brand-lavender)" strokeWidth={strokeWidth} strokeDasharray={`${otherLen} ${circumference}`} strokeDashoffset={-(cashLen + qrLen)} transform={`rotate(-90 ${center} ${center})`} />
          )}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm font-bold text-ink tabular-nums">
          {Math.round(display.centerPct)}%
        </div>
      </div>

      <div className="w-full space-y-2 text-xs">
        <div className="flex justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-medium text-ink">
            <span className="h-2 w-2 rounded-full bg-brand-blue" />
            Tiền mặt · {cashPct}% {cashCount > 0 ? <span className="text-muted">({cashCount} GD)</span> : null}
          </span>
          <span className="tabular-nums text-muted">{money(animCashAmount)}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-medium text-ink">
            <span className="h-2 w-2 rounded-full bg-brand-pink" />
            VietQR · {qrPct}% {qrCount > 0 ? <span className="text-muted">({qrCount} GD)</span> : null}
          </span>
          <span className="tabular-nums text-muted">{money(animQrAmount)}</span>
        </div>
        {(otherTotal > 0 || otherCount > 0) && (
          <div className="flex justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium text-ink">
              <span className="h-2 w-2 rounded-full bg-brand-lavender" />
              Khác · {otherPct}% {otherCount > 0 ? <span className="text-muted">({otherCount} GD)</span> : null}
            </span>
            <span className="tabular-nums text-muted">{money(animOtherAmount)}</span>
          </div>
        )}
        <div className="flex justify-between border-t border-border pt-2 font-bold text-ink">
          <span>Tổng khớp POS</span>
          <span className="tabular-nums">{money(animCashAmount + animQrAmount + animOtherAmount)}</span>
        </div>
      </div>
    </div>
  );
}
