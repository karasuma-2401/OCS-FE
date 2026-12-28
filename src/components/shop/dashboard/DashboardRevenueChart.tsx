/* Lucian UX/UI Prompt #095 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#095 */
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import type { OverviewSeriesPoint } from '@/api/reports';
import { EmptyState } from '@/components/shared';
import { formatCompactVnd, formatMoney } from './dashboardData';
import './DashboardRevenueChart.css';

type ChartViewMode = 'total' | 'split';

const MAX_BAR_SLOTS = 31;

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

function niceCeiling(maxVal: number): number {
  if (maxVal <= 0) return 3;
  const p = Math.pow(10, Math.floor(Math.log10(maxVal / 3)));
  const step = [1, 2, 2.5, 5, 10]
    .map(k => k * p)
    .find(k => k * 3 >= maxVal);
  return (step ?? 10 * p) * 3;
}

function formatDeltaPct(curr: number, prev: number): { text: string; isDown: boolean } | null {
  if (prev <= 0) return null;
  const r = (curr - prev) / prev;
  const pct = Math.abs(Math.round(r * 100));
  return {
    text: `${r >= 0 ? '+' : '−'}${pct}%`,
    isDown: r < 0,
  };
}

export function DashboardRevenueChart({ series }: { series: OverviewSeriesPoint[] }) {
  const uid = useId().replace(/:/g, '');
  const [mode, setMode] = useState<ChartViewMode>('total');
  const [hoveredIdx, setHoveredIdx] = useState<number>(-1);
  const [pinnedIdx, setPinnedIdx] = useState<number>(-1);
  const [focusedIdx, setFocusedIdx] = useState<number>(-1);
  const [rovingIdx, setRovingIdx] = useState<number>(Math.max(0, series.length - 1));
  const [mounted, setMounted] = useState(false);

  const chRef = useRef<HTMLDivElement>(null);
  const barsRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const barButtonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [plotWidth, setPlotWidth] = useState(0);
  const [tipPos, setTipPos] = useState<{ tx: number; ty: number }>({ tx: 0, ty: 0 });

  const maxValue = useMemo(
    () => Math.max(0, ...series.map(point => point.posTotalRevenue)),
    [series],
  );
  const hasRevenue = maxValue > 0;

  const peakIndex = useMemo(() => {
    let bestIdx = -1;
    let bestVal = -1;
    series.forEach((p, i) => {
      if (p.posTotalRevenue > bestVal) {
        bestVal = p.posTotalRevenue;
        bestIdx = i;
      }
    });
    return bestIdx;
  }, [series]);

  const hasMethodBreakdown = useMemo(
    () =>
      series.some(
        point =>
          (point.posCashRevenue ?? 0) > 0 ||
          (point.posVietQrRevenue ?? 0) > 0 ||
          (point.posOtherRevenue ?? 0) > 0,
      ),
    [series],
  );

  // Reset hover/pin when series changes (period switched) without unmounting
  useEffect(() => {
    setHoveredIdx(-1);
    setPinnedIdx(-1);
    setFocusedIdx(-1);
    setRovingIdx(Math.max(0, series.length - 1));
  }, [series]);

  // Initial mount animation (bars grow from 0 -> target once; subsequent period switches morph directly)
  useEffect(() => {
    const rm =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (rm) {
      setMounted(true);
      return;
    }
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setMounted(true));
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, []);

  useEffect(() => {
    const ch = chRef.current;
    if (!ch || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => setPlotWidth(entry.contentRect.width));
    observer.observe(ch);
    return () => observer.disconnect();
  }, [hasRevenue]);

  const activeIdx =
    hoveredIdx >= 0 && hoveredIdx < series.length
      ? hoveredIdx
      : focusedIdx >= 0 && focusedIdx < series.length
        ? focusedIdx
        : pinnedIdx >= 0 && pinnedIdx < series.length
          ? pinnedIdx
          : -1;

  const displayIdx = activeIdx >= 0 ? activeIdx : peakIndex >= 0 ? peakIndex : 0;
  const displayPoint = series[displayIdx];
  const isPeakActive = displayIdx === peakIndex && peakIndex >= 0;

  // Rolling number animation for the big revenue readout
  const targetAmount =
    activeIdx >= 0
      ? (series[activeIdx]?.posTotalRevenue ?? 0)
      : series.reduce((sum, p) => sum + p.posTotalRevenue, 0);

  const [shownAmount, setShownAmount] = useState(targetAmount);
  const shownRef = useRef(targetAmount);

  useEffect(() => {
    const rm =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (rm || typeof requestAnimationFrame === 'undefined') {
      shownRef.current = targetAmount;
      setShownAmount(targetAmount);
      return;
    }

    const from = shownRef.current;
    if (from === targetAmount) return;

    const t0 = performance.now();
    const dur = 420;
    let rafId = 0;

    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - k, 3);
      const next = from + (targetAmount - from) * eased;
      shownRef.current = next;
      setShownAmount(next);
      if (k < 1) {
        rafId = requestAnimationFrame(step);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [targetAmount]);

  const niceMax = useMemo(() => niceCeiling(maxValue), [maxValue]);
  const meanValue = useMemo(
    () => (series.length > 0 ? series.reduce((s, p) => s + p.posTotalRevenue, 0) / series.length : 0),
    [series],
  );
  const avgRatio = niceMax > 0 ? Math.min(1, Math.max(0, meanValue / niceMax)) : 0;

  // Monotone spline curve + area gradient matching original chart
  const vbWidth = 640;
  const vbHeight = 204;
  const splineNodes = useMemo(() => {
    const n = series.length;
    if (n === 0) return [];
    const colStep = vbWidth / n;
    return series.map((point, index) => {
      const ratio = niceMax > 0 ? Math.min(1, Math.max(point.posTotalRevenue > 0 ? 0.025 : 0, point.posTotalRevenue / niceMax)) : 0;
      const cx = colStep * index + colStep / 2;
      const y = vbHeight * (1 - ratio);
      return { point, index, cx, y, ratio };
    });
  }, [series, niceMax]);

  const linePath = useMemo(
    () => buildMonotonePath(splineNodes.map(n => ({ x: n.cx, y: n.y })), vbHeight),
    [splineNodes],
  );
  const areaPath = useMemo(
    () =>
      splineNodes.length > 1
        ? `${linePath} L ${splineNodes[splineNodes.length - 1].cx.toFixed(2)},${vbHeight} L ${splineNodes[0].cx.toFixed(2)},${vbHeight} Z`
        : '',
    [linePath, splineNodes],
  );

  // Position floating tooltip over the active bar
  useLayoutEffect(() => {
    if (activeIdx < 0 || !chRef.current || !tipRef.current) return;
    const ch = chRef.current;
    const barBtn = barButtonRefs.current[activeIdx];
    const tip = tipRef.current;
    if (!barBtn) return;

    const cw = ch.clientWidth;
    const tw = tip.offsetWidth || 96;
    const cx = barBtn.offsetLeft + barBtn.offsetWidth / 2;
    const hRatio = niceMax > 0 ? Math.min(1, Math.max(0, (series[activeIdx]?.posTotalRevenue ?? 0) / niceMax)) : 0;
    const hh = hRatio * Math.max(0, ch.clientHeight - 26);

    const tx = Math.max(0, Math.min(cw - tw, cx - tw / 2));
    const ty = Math.max(-6, ch.clientHeight - 26 - hh - 36);
    setTipPos({ tx, ty });
  }, [activeIdx, series, niceMax, plotWidth]);

  const idxAtClientX = useCallback(
    (clientX: number) => {
      const count = series.length;
      if (count === 0) return -1;
      let best = 0;
      for (let j = 0; j < count; j++) {
        const el = barButtonRefs.current[j];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (clientX >= rect.left) best = j;
      }
      return best;
    },
    [series.length],
  );

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const idx = idxAtClientX(e.clientX);
    if (idx >= 0) setHoveredIdx(idx);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') {
      e.currentTarget.setPointerCapture(e.pointerId);
      const idx = idxAtClientX(e.clientX);
      if (idx >= 0) setHoveredIdx(idx);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const n = series.length;
    if (n === 0) return;
    const current = barButtonRefs.current.indexOf(document.activeElement as HTMLButtonElement);
    const base = current >= 0 ? current : rovingIdx;

    let to: number | null = null;
    if (e.key === 'ArrowRight') to = base + 1;
    else if (e.key === 'ArrowLeft') to = base - 1;
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = n - 1;
    if (to === null) return;

    e.preventDefault();
    const clamped = Math.max(0, Math.min(n - 1, to));
    setRovingIdx(clamped);
    setFocusedIdx(clamped);
    barButtonRefs.current[clamped]?.focus();
  };

  if (!hasRevenue) {
    return (
      <EmptyState
        className="min-h-56"
        title="Chưa có doanh thu trong kỳ"
        description="Biểu đồ sẽ tự động hiển thị ngay khi cửa hàng có giao dịch POS thành công."
      />
    );
  }

  const slotCount = Math.max(MAX_BAR_SLOTS, series.length);
  const lastIndex = series.length - 1;
  const minLabelSpacing = 44;
  const effectivePlotWidth = Math.max(plotWidth - 48, 240);
  const labelStep = Math.max(1, Math.ceil((minLabelSpacing * series.length) / effectivePlotWidth));

  const activeDelta =
    activeIdx > 0
      ? formatDeltaPct(series[activeIdx].posTotalRevenue, series[activeIdx - 1].posTotalRevenue)
      : null;

  const headerLabel =
    activeIdx >= 0
      ? series[activeIdx]?.label
      : `Tổng doanh thu kỳ (${series.length} mốc)`;

  return (
    <div className={`u095${activeIdx >= 0 ? ' has' : ''}`}>
      {/* Header: rolling readout, delta, breakdown & mode switch */}
      <div className="u095-h">
        <div className="min-w-0 flex-1" aria-live="polite" aria-atomic="true">
          <div className="u095-top">
            <small className="u095-lab">{headerLabel}</small>
            {activeDelta && (
              <span className={`u095-dl${activeDelta.isDown ? ' dn' : ''}`}>
                {activeDelta.text} so với trước
              </span>
            )}
            {activeIdx < 0 && isPeakActive && displayPoint && (
              <span className="text-[11px] font-semibold text-brand-highlight">
                · Cao nhất: {displayPoint.label} ({formatMoney(displayPoint.posTotalRevenue)})
              </span>
            )}
            {activeIdx >= 0 && isPeakActive && (
              <span className="text-[11px] font-semibold text-brand-highlight">
                · Cao nhất kỳ
              </span>
            )}
          </div>

          <div className="u095-v">
            <b>{formatMoney(Math.round(shownAmount))}</b>
            {displayPoint && hasMethodBreakdown && (
              <div className="flex flex-wrap items-center gap-3 text-xs text-brand-muted">
                {(displayPoint.posCashRevenue ?? 0) > 0 && (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <span className="size-1.5 rounded-full bg-brand-blue" aria-hidden="true" />
                    Tiền mặt {formatMoney(displayPoint.posCashRevenue)}
                  </span>
                )}
                {(displayPoint.posVietQrRevenue ?? 0) > 0 && (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <span className="size-1.5 rounded-full bg-brand-pink" aria-hidden="true" />
                    VietQR {formatMoney(displayPoint.posVietQrRevenue)}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {hasMethodBreakdown && (
          <div
            role="group"
            aria-label="Chế độ hiển thị biểu đồ"
            className="inline-flex shrink-0 items-center gap-1 text-xs"
          >
            <button
              type="button"
              aria-pressed={mode === 'total'}
              onClick={() => setMode('total')}
              className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold transition-colors ${
                mode === 'total'
                  ? 'bg-brand-surface-tint text-brand-highlight'
                  : 'text-brand-muted hover:text-brand-ink-deep'
              }`}
            >
              Tổng thu
            </button>
            <button
              type="button"
              aria-pressed={mode === 'split'}
              onClick={() => setMode('split')}
              className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold transition-colors ${
                mode === 'split'
                  ? 'bg-brand-surface-tint text-brand-highlight'
                  : 'text-brand-muted hover:text-brand-ink-deep'
              }`}
            >
              Tiền mặt / QR
            </button>
          </div>
        )}
      </div>

      {/* Morphing Bar Chart Canvas */}
      <div ref={chRef} className="u095-ch">
        {/* Y-axis gridlines */}
        <div className="u095-grid" aria-hidden="true">
          {[0, 1, 2, 3].map(k => {
            const ratio = k / 3;
            const hideLabel = Math.abs(ratio - avgRatio) < 0.07;
            const val = (niceMax * k) / 3;
            return (
              <div
                key={k}
                className="u095-gl"
                style={{ bottom: `${(ratio * 100).toFixed(3)}%` }}
              >
                <span style={{ opacity: hideLabel ? 0 : 1 }}>
                  {val === 0 ? '0' : formatCompactVnd(val)}
                </span>
              </div>
            );
          })}
        </div>

        {/* Monotone spline curve + area gradient (total mode) */}
        {mode === 'total' && mounted && splineNodes.length > 0 && (
          <div
            className="pointer-events-none absolute inset-y-0 left-0 right-12 bottom-[26px] z-[2]"
            aria-hidden="true"
          >
            <svg
              viewBox={`0 0 ${vbWidth} ${vbHeight}`}
              preserveAspectRatio="none"
              className="block h-full w-full overflow-visible"
            >
              <defs>
                <linearGradient id={`${uid}-area`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-brand-highlight)" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="var(--color-brand-highlight)" stopOpacity="0.00" />
                </linearGradient>
              </defs>
              {areaPath && <path d={areaPath} fill={`url(#${uid}-area)`} />}
              {splineNodes.length > 1 && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="var(--color-brand-highlight)"
                  strokeWidth={2}
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </svg>

            {splineNodes.map(node => {
              const isDotActive = node.index === activeIdx || (activeIdx < 0 && node.index === peakIndex);
              if (!isDotActive && node.point.posTotalRevenue <= 0) return null;
              const leftPct = ((node.index + 0.5) / series.length) * 100;
              const topPct = (1 - node.ratio) * 100;
              return (
                <span
                  key={`dot-${node.point.bucketKey}`}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-150 motion-reduce:transition-none ${
                    isDotActive
                      ? 'size-2.5 border-2 border-surface-default bg-brand-ink-deep ring-2 ring-brand-highlight/35'
                      : 'size-1.5 border border-brand-highlight bg-surface-default'
                  }`}
                  style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                />
              );
            })}
          </div>
        )}

        {/* Morphing Bars */}
        <div
          ref={barsRef}
          className="u095-bars"
          role="group"
          aria-label="Doanh thu theo thời gian"
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
          onPointerLeave={() => setHoveredIdx(-1)}
          onKeyDown={handleKeyDown}
          onFocusCapture={e => {
            const idx = barButtonRefs.current.indexOf(e.target as unknown as HTMLButtonElement);
            if (idx >= 0) setFocusedIdx(idx);
          }}
          onBlurCapture={e => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setFocusedIdx(-1);
            }
          }}
        >
          {Array.from({ length: slotCount }, (_, slotIdx) => {
            const point = series[slotIdx];
            const isOn = Boolean(point);
            const isLast = slotIdx === lastIndex;
            const isSelected = isOn && (slotIdx === activeIdx || (activeIdx < 0 && slotIdx === peakIndex && series.length === 1));
            const isBarHighlighted = isOn && slotIdx === activeIdx;
            const isPinned = isOn && slotIdx === pinnedIdx;

            const heightRatio = isOn && mounted && niceMax > 0
              ? Math.min(1, Math.max(point.posTotalRevenue > 0 ? 0.025 : 0, point.posTotalRevenue / niceMax))
              : 0;

            const showLabel =
              isOn &&
              (slotIdx === 0 ||
                slotIdx === lastIndex ||
                (slotIdx % labelStep === 0 && lastIndex - slotIdx >= labelStep));

            // Split shares
            const cashVal = Math.max(0, point?.posCashRevenue ?? 0);
            const qrVal = Math.max(0, point?.posVietQrRevenue ?? 0);
            const otherVal = Math.max(0, point?.posOtherRevenue ?? 0);
            const sumMethods = cashVal + qrVal + otherVal;

            return (
              <button
                key={slotIdx}
                ref={el => {
                  barButtonRefs.current[slotIdx] = el;
                }}
                type="button"
                className={`u095-b${!isOn ? ' off' : ''}${isLast ? ' last' : ''}${isBarHighlighted ? ' on' : ''}${isPinned ? ' pin' : ''}${mode === 'split' ? ' split' : ''}`}
                tabIndex={isOn && slotIdx === rovingIdx ? 0 : -1}
                aria-hidden={!isOn || undefined}
                aria-pressed={isOn ? isSelected : undefined}
                aria-label={isOn ? `${point.label}: ${formatMoney(point.posTotalRevenue)}` : undefined}
                style={
                  {
                    '--d': slotIdx,
                    '--pad': series.length > 10 ? '2px' : '4px',
                    '--h': heightRatio.toFixed(3),
                  } as CSSProperties
                }
                onClick={() => {
                  if (!isOn) return;
                  setPinnedIdx(prev => (prev === slotIdx ? -1 : slotIdx));
                  setRovingIdx(slotIdx);
                }}
              >
                <i aria-hidden="true">
                  {isOn && mode === 'split' && sumMethods > 0 && (
                    <>
                      {otherVal > 0 && (
                        <span
                          style={{
                            height: `${(otherVal / sumMethods) * 100}%`,
                            backgroundColor: 'var(--color-brand-lavender)',
                          }}
                        />
                      )}
                      {qrVal > 0 && (
                        <span
                          style={{
                            height: `${(qrVal / sumMethods) * 100}%`,
                            backgroundColor: 'var(--color-brand-pink)',
                          }}
                        />
                      )}
                      {cashVal > 0 && (
                        <span
                          style={{
                            height: `${(cashVal / sumMethods) * 100}%`,
                            backgroundColor: 'var(--color-brand-blue)',
                          }}
                        />
                      )}
                    </>
                  )}
                </i>
                <em aria-hidden="true">{showLabel ? point.label : ''}</em>
              </button>
            );
          })}
        </div>

        {/* Average dashed line */}
        <div
          className="u095-avg"
          aria-hidden="true"
          style={{ '--a': avgRatio.toFixed(3) } as CSSProperties}
        >
          <span>TB</span>
        </div>

        {/* Floating Tooltip */}
        <div
          ref={tipRef}
          className="u095-tip"
          aria-hidden="true"
          style={
            {
              '--tx': `${tipPos.tx.toFixed(1)}px`,
              '--ty': `${tipPos.ty.toFixed(1)}px`,
            } as CSSProperties
          }
        >
          <span>{activeIdx >= 0 && series[activeIdx] ? formatMoney(series[activeIdx].posTotalRevenue) : ''}</span>
          {activeDelta && (
            <small className={activeDelta.isDown ? 'dn' : ''}>{activeDelta.text}</small>
          )}
        </div>
      </div>

      {mode === 'split' && (
        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-brand-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-brand-blue" aria-hidden="true" /> Tiền mặt
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-brand-pink" aria-hidden="true" /> VietQR
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-brand-lavender" aria-hidden="true" /> Khác
          </span>
        </div>
      )}
    </div>
  );
}
