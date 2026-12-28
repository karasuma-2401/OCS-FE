/* Lucian UX/UI Prompt #472 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#472 */
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { screenPaths } from '@/auth/permissions';
import './InventoryHealthMeter.css';

export interface InventoryHealthMeterProps {
  totalCount: number;
  onSaleCount: number;
  pendingProcessingCount: number;
  unassignedLocationCount: number;
  expiredCount: number;
  expiryHref: string;
}

type SegmentKey = 'onSale' | 'pending' | 'unassigned' | 'expired' | 'f';

interface LegendItem {
  key: SegmentKey;
  label: string;
  count: number;
  pct: number;
  href?: string;
  isDanger?: boolean;
  isFree?: boolean;
}

interface BarSegment {
  key: SegmentKey;
  count: number;
  pct: number;
  widthPct: number;
}

export function InventoryHealthMeter({
  totalCount,
  onSaleCount,
  pendingProcessingCount,
  unassignedLocationCount,
  expiredCount,
  expiryHref,
}: InventoryHealthMeterProps) {
  const titleId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const legendRef = useRef<HTMLUListElement>(null);

  const [isIn, setIsIn] = useState(false);
  const [activeKey, setActiveKey] = useState<SegmentKey | null>(null);
  const [tickCount, setTickCount] = useState(0);
  const [displayOnSale, setDisplayOnSale] = useState(0);
  const prevActiveRef = useRef<SegmentKey | null>(null);

  const onSalePct = totalCount > 0 ? Math.round((onSaleCount / totalCount) * 100) : 0;
  const barBase = Math.max(totalCount, onSaleCount + pendingProcessingCount + expiredCount, 1);
  const otherCount = Math.max(0, barBase - (onSaleCount + pendingProcessingCount + expiredCount));

  const pctOf = (value: number) => (barBase > 0 ? Math.round((value / barBase) * 100) : 0);

  const barSegments = useMemo<BarSegment[]>(() => {
    const segs: BarSegment[] = [];
    if (onSaleCount > 0) {
      segs.push({
        key: 'onSale',
        count: onSaleCount,
        pct: pctOf(onSaleCount),
        widthPct: Math.max(1.5, (onSaleCount / barBase) * 100),
      });
    }
    if (pendingProcessingCount > 0) {
      segs.push({
        key: 'pending',
        count: pendingProcessingCount,
        pct: pctOf(pendingProcessingCount),
        widthPct: Math.max(1.5, (pendingProcessingCount / barBase) * 100),
      });
    }
    if (expiredCount > 0) {
      segs.push({
        key: 'expired',
        count: expiredCount,
        pct: pctOf(expiredCount),
        widthPct: Math.max(1.5, (expiredCount / barBase) * 100),
      });
    }
    if (otherCount > 0 || segs.length === 0) {
      segs.push({
        key: 'f',
        count: otherCount,
        pct: pctOf(otherCount),
        widthPct: (otherCount / barBase) * 100,
      });
    }
    return segs;
  }, [onSaleCount, pendingProcessingCount, expiredCount, otherCount, barBase]);

  const legendItems = useMemo<LegendItem[]>(
    () => [
      {
        key: 'onSale',
        label: 'Đang bán',
        count: onSaleCount,
        pct: pctOf(onSaleCount),
        href: `${screenPaths.inventory}?status=OnSale`,
      },
      {
        key: 'pending',
        label: 'Chờ xử lý',
        count: pendingProcessingCount,
        pct: pctOf(pendingProcessingCount),
        href: `${screenPaths.inventory}?status=PendingProcessing`,
      },
      {
        key: 'unassigned',
        label: 'Chưa xếp kệ',
        count: unassignedLocationCount,
        pct: pctOf(unassignedLocationCount),
        href: `${screenPaths.inventory}?unassigned=true`,
      },
      {
        key: 'expired',
        label: 'Hết hạn',
        count: expiredCount,
        pct: pctOf(expiredCount),
        href: expiryHref,
        isDanger: expiredCount > 0,
      },
    ],
    [onSaleCount, pendingProcessingCount, unassignedLocationCount, expiredCount, expiryHref, barBase],
  );

  const activeDetail = useMemo(() => {
    if (!activeKey) return null;
    if (activeKey === 'f') {
      return {
        key: 'f' as SegmentKey,
        label: 'Khác',
        count: otherCount,
        pct: pctOf(otherCount),
        isFree: true,
      };
    }
    const found = legendItems.find(item => item.key === activeKey);
    return found ? { ...found, isFree: false } : null;
  }, [activeKey, legendItems, otherCount, barBase]);

  const selectKey = (key: SegmentKey | null) => {
    if (key === prevActiveRef.current) return;
    const wasActive = prevActiveRef.current !== null;
    prevActiveRef.current = key;
    setActiveKey(key);
    if (key !== null && wasActive) {
      setTickCount(c => c + 1);
    }
  };

  // Scroll-into-view trigger + count-up animation (with prefers-reduced-motion support)
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;

    const play = () => {
      setIsIn(true);
      if (prefersReducedMotion) {
        setDisplayOnSale(onSaleCount);
        return;
      }
      const t0 = performance.now();
      const duration = 1250;
      setDisplayOnSale(0);

      const step = (now: number) => {
        const k = Math.min(1, Math.max(0, (now - t0 - 120) / duration));
        const eased = 1 - Math.pow(1 - k, 3);
        setDisplayOnSale(Math.round(onSaleCount * eased));
        if (k < 1) {
          rafId = requestAnimationFrame(step);
        }
      };
      rafId = requestAnimationFrame(step);
    };

    if (typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver(
        entries => {
          if (entries.some(entry => entry.isIntersecting)) {
            io.disconnect();
            play();
          }
        },
        { threshold: 0.4 },
      );
      io.observe(el);
      return () => {
        io.disconnect();
        if (rafId) cancelAnimationFrame(rafId);
      };
    }

    play();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [onSaleCount]);

  return (
    <div
      ref={rootRef}
      className={`u472${isIn ? ' is-in' : ''}${activeKey !== null ? ' is-hl' : ''}`}
    >
      <section className="u472-c" aria-labelledby={titleId}>
        <div className="u472-hd">
          <h3 id={titleId} className="text-[15px] font-bold tracking-[-0.015em] text-brand-ink-deep">
            Tình trạng kho hàng
          </h3>
          <Link
            to={screenPaths.inventory}
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-highlight transition-colors hover:text-brand-ink-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-highlight"
          >
            Quản lý kho <ArrowUpRight size={13} aria-hidden="true" />
          </Link>
        </div>

        <div className="u472-sw">
          <p className="u472-us">
            <b className="u472-n">{displayOnSale.toLocaleString('vi-VN')}</b>
            <span>
              sản phẩm đang bán / {totalCount.toLocaleString('vi-VN')} trong kho ({onSalePct}%)
            </span>
          </p>
          <p
            key={tickCount}
            className={`u472-si${tickCount > 0 ? ' is-tick' : ''}`}
            aria-hidden="true"
          >
            {activeDetail && (
              <>
                <i
                  style={{
                    backgroundColor:
                      activeDetail.key === 'onSale'
                        ? 'var(--color-state-success-icon, #16A34A)'
                        : activeDetail.key === 'pending'
                          ? 'var(--color-state-warning-icon, #D97706)'
                          : activeDetail.key === 'unassigned'
                            ? 'var(--color-state-info-icon, #2563EB)'
                            : activeDetail.key === 'expired'
                              ? 'var(--color-state-danger-icon, #EF4444)'
                              : 'var(--color-brand-surface-tint, #F5EEF2)',
                    boxShadow: activeDetail.isFree
                      ? 'inset 0 0 0 1.5px var(--ux-ink-3)'
                      : undefined,
                  }}
                />
                <span>{activeDetail.label}</span>
                <b>{activeDetail.count.toLocaleString('vi-VN')} sản phẩm</b>
                <em>· {activeDetail.pct}%</em>
              </>
            )}
          </p>
        </div>

        <div
          className="u472-bar"
          aria-hidden="true"
          onPointerLeave={() => {
            if (!legendRef.current?.contains(document.activeElement)) {
              selectKey(null);
            }
          }}
        >
          {barSegments.map((seg, index) => (
            <span
              key={seg.key}
              className={`u472-s${activeKey === seg.key ? ' is-on' : ''}`}
              data-k={seg.key}
              style={
                {
                  '--u472-i': index,
                  '--u472-w': `${seg.widthPct}%`,
                } as CSSProperties
              }
              onPointerEnter={() => selectKey(seg.key)}
            />
          ))}
        </div>

        <ul ref={legendRef} className="u472-lg">
          {legendItems.map(item => {
            const isOn = activeKey === item.key;
            return (
              <li key={item.key}>
                <Link
                  to={item.href ?? screenPaths.inventory}
                  data-k={item.key}
                  className={`${isOn ? 'is-on' : ''}${item.isDanger ? ' is-danger' : ''}`}
                  onPointerEnter={() => selectKey(item.key)}
                  onPointerLeave={e => {
                    if (document.activeElement !== e.currentTarget) {
                      selectKey(null);
                    }
                  }}
                  onFocus={() => selectKey(item.key)}
                  onBlur={() => selectKey(null)}
                >
                  <i aria-hidden="true" />
                  <span>{item.label}</span>
                  <strong>{item.count.toLocaleString('vi-VN')}</strong>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
