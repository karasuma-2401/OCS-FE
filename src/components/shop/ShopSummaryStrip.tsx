import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { Card, Skeleton } from "@/components/shared";

export interface ShopSummaryCard<T extends string = string> {
  id: T;
  label: string;
  value: number | undefined;
  formatValue?: (value: number) => string;
  hint?: string;
  detail?: string;
  valueClassName?: string;
  icon: LucideIcon;
  tone: string;
}
interface ShopSummaryStripProps<T extends string> {
  cards: ShopSummaryCard<T>[];
  loading: boolean;
  activeQuickFilter: T | null;
  onSelectQuickFilter: (filter: T) => void;
  ariaLabel: string;
  loadingLabel: string;
  gridClassName?: string;
}

export function useAnimatedNumber(target: number | undefined, durationMs = 520) {
  const [display, setDisplay] = useState<number | undefined>(
    target === undefined ? undefined : 0,
  );
  const currentRef = useRef<number>(0);

  useEffect(() => {
    if (target === undefined) {
      currentRef.current = 0;
      setDisplay(undefined);
      return;
    }
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    const startValue = currentRef.current;
    if (startValue === target) {
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      const next = elapsed === 1 ? target : Math.round(startValue + (target - startValue) * eased);
      currentRef.current = next;
      setDisplay(next);
      if (elapsed < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        currentRef.current = target;
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return display;
}

function KpiCounter({
  value,
  formatValue,
  valueClassName,
}: {
  value: number | undefined;
  formatValue?: (value: number) => string;
  valueClassName?: string;
}) {
  const animated = useAnimatedNumber(value);
  return (
    <p className={`mt-1.5 truncate text-2xl font-bold leading-8 tabular-nums ${valueClassName ?? 'text-brand-ink'}`}>
      {animated !== undefined
        ? formatValue
          ? formatValue(animated)
          : animated.toLocaleString("vi-VN")
        : "—"}
    </p>
  );
}

export function ShopSummaryStrip<T extends string>({
  cards,
  ariaLabel,
  loadingLabel,
  gridClassName = "grid-cols-2 sm:grid-cols-3 xl:grid-cols-5",
  loading,
  activeQuickFilter,
  onSelectQuickFilter,
}: ShopSummaryStripProps<T>) {
  const gridRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Partial<Record<string, HTMLButtonElement | null>>>({});
  const [indicator, setIndicator] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
    visible: boolean;
  }>({ x: 0, y: 0, width: 0, height: 0, visible: false });

  const updateIndicator = useCallback(() => {
    if (!activeQuickFilter) {
      setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const el = cardRefs.current[activeQuickFilter];
    if (!el) {
      setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    setIndicator({
      x: el.offsetLeft,
      y: el.offsetTop,
      width: el.offsetWidth,
      height: el.offsetHeight,
      visible: true,
    });
  }, [activeQuickFilter]);

  useLayoutEffect(() => {
    updateIndicator();
  }, [updateIndicator, cards]);

  useEffect(() => {
    const container = gridRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      updateIndicator();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [updateIndicator]);

  return (
    <div
      ref={gridRef}
      className={`relative grid gap-2 xl:gap-3 ${gridClassName}`}
      role="region"
      aria-busy={loading}
      aria-label={ariaLabel}
    >
      {/* Viền trượt mượt theo thẻ KPI đang chọn (chỉ vẽ viền, không phủ nền đè lên chữ) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 z-10 rounded-card border-[1.5px] border-brand-highlight/75 shadow-xs transition-[transform,width,height,opacity] duration-300 ease-[cubic-bezier(.22,1,.36,1)] will-change-transform motion-reduce:transition-none"
        style={{
          width: `${indicator.width}px`,
          height: `${indicator.height}px`,
          transform: `translate3d(${indicator.x}px, ${indicator.y}px, 0)`,
          opacity: indicator.visible ? 1 : 0,
        }}
      />

      {loading && (
        <span className="sr-only" role="status">
          {loadingLabel}
        </span>
      )}
      {cards.map((card, index) => {
        const Icon = card.icon;
        const active = activeQuickFilter === card.id;
        const subtitle = card.hint ?? card.detail;
        return (
          <button
            key={card.id}
            ref={(node) => {
              cardRefs.current[card.id] = node;
            }}
            type="button"
            aria-pressed={active}
            onClick={() => onSelectQuickFilter(card.id)}
            style={{ animationDelay: `${index * 45}ms` }}
            className="animate-inv-fade-in group relative flex h-full w-full cursor-pointer flex-col rounded-2xl text-left transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-pink-focus motion-reduce:transition-none"
          >
            <Card
              className={`flex h-full w-full flex-col !gap-0 !p-3 transition-all xl:!p-4 duration-200 ${
                active
                  ? "!border-transparent !bg-brand-pink-surface/45 shadow-xs"
                  : "!bg-white hover:!border-brand-pink-focus hover:-translate-y-1 hover:shadow-md"
              }`}
            >
              {loading && card.value === undefined ? (
                <>
                  <div className="flex min-h-8 items-center justify-between gap-2">
                    <Skeleton className="h-4 w-24 max-w-full" />
                    <Skeleton className="size-7 shrink-0 rounded-lg" />
                  </div>
                  <div className="mt-1.5 flex h-8 items-center">
                    <Skeleton className="h-6 w-12 rounded-md" />
                  </div>
                  <Skeleton className="mt-1 h-4 w-28 max-w-full" />
                </>
              ) : (
                <>
                  <div className="flex min-h-8 items-center justify-between gap-2">
                    <span className="line-clamp-2 text-xs font-semibold leading-4 text-text-secondary">
                      {card.label}
                    </span>
                    <span
                      className={`inline-flex size-7 shrink-0 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-110 motion-reduce:transition-none ${card.tone}`}
                    >
                      <Icon size={15} aria-hidden="true" />
                    </span>
                  </div>
                  <KpiCounter value={card.value} formatValue={card.formatValue} valueClassName={card.valueClassName} />
                  <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-muted">
                    {subtitle || "\u00A0"}
                  </p>
                </>
              )}
            </Card>
          </button>
        );
      })}
    </div>
  );
}
