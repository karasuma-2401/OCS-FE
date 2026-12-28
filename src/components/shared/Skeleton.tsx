import type { CSSProperties, HTMLAttributes } from 'react';

/** Decorative building block; the containing loading state supplies its accessible label. */
export function Skeleton({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} aria-hidden="true" className={`animate-pulse rounded-lg bg-surface-skeleton motion-reduce:animate-none ${className}`} />;
}

export function ListCountSkeleton() {
  return <div role="status" aria-label="Đang tải số lượng kết quả" className="mt-0.5 flex h-4 items-center"><Skeleton className="h-3 w-32" /></div>;
}

export type SkeletonVariant =
  | 'table'
  | 'cards'
  | 'list'
  | 'detail'
  | 'page'
  | 'slots'
  | 'products'
  | 'permissions'
  | 'rail'
  | 'catalog'
  | 'consign'
  | 'auth-form'
  | 'rows'
  | 'chart'
  | 'breakdown'
  | 'pos-products'
  | 'report';

export interface SkeletonLoadingProps {
  variant?: SkeletonVariant;
  label?: string;
  count?: number;
  columns?: number;
  /** Bảng có ảnh ở cột đầu, dòng cao hơn. */
  media?: boolean;
  /** Số ô tổng hợp nằm giữa bộ lọc và bảng. */
  totals?: number;
  className?: string;
}

/** Cùng dải tiêu đề, chiều cao dòng và cột thao tác với Table. */
function TableShape({ columns, rows, media, totals }: { columns: number; rows: number; media: boolean; totals: number }) {
  const grid = { gridTemplateColumns: columns > 1 ? `minmax(0, 1.6fr) repeat(${columns - 1}, minmax(0, 1fr))` : 'minmax(0, 1fr)' };
  const cells = Array.from({ length: columns }, (_, i) => i);
  const last = columns > 2 ? columns - 1 : -1;
  return <div className="overflow-hidden bg-white" aria-hidden="true">
    {totals > 0 && <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-y border-border px-4 py-4 sm:px-6 sm:[grid-template-columns:var(--totals)]" style={{ '--totals': `repeat(${totals}, minmax(0, 1fr))` } as CSSProperties}>
      {Array.from({ length: totals }, (_, i) => <div key={i} className="space-y-2"><Skeleton className="h-3 w-4/5" /><Skeleton className="h-4 w-1/2" /></div>)}
    </div>}
    <div className="min-w-[640px]">
      <div className={`grid items-center gap-4 bg-surface-dashboard/70 px-4 ${media ? 'h-[50px]' : 'h-10'}`} style={grid}>
        {cells.map(i => <Skeleton key={i} className={`h-3 ${i === last ? 'mx-auto w-14' : 'w-3/5'}`} />)}
      </div>
      {Array.from({ length: rows }, (_, row) => <div key={row} className={`grid items-center gap-4 border-t border-border px-4 ${media ? 'h-[73px]' : 'h-[61px]'}`} style={grid}>
        {cells.map(i => i === 0 && media
          ? <div key={i} className="flex items-center gap-3"><Skeleton className="size-12 shrink-0" /><div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-4/5" /><Skeleton className="h-3 w-1/2" /></div></div>
          : <Skeleton key={i} className={i === last ? 'mx-auto h-9 w-16 max-w-full rounded-control' : `h-4 ${i === 0 ? 'w-3/4' : 'w-3/5'}`} />)}
      </div>)}
    </div>
  </div>;
}

/** Layout-aware placeholder for content that is being fetched. */
export function SkeletonLoading({ variant = 'list', label = 'Đang tải dữ liệu...', count, columns = 4, media = false, totals = 0, className = '' }: SkeletonLoadingProps) {
  const items = Array.from({ length: count ?? (variant === 'products' || variant === 'catalog' ? 6 : variant === 'pos-products' ? 12 : variant === 'slots' ? 6 : 4) });
  const lines = <div className="space-y-3"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-4/5" /></div>;

  return <div role="status" aria-live="polite" aria-busy="true" className={className}>
    <span className="sr-only">{label}</span>
    {variant === 'table' && <TableShape columns={Math.max(1, columns)} rows={items.length} media={media} totals={totals} />}
    {variant === 'list' && <div className="space-y-3" aria-hidden="true">{items.map((_, i) => <div key={i} className="flex items-center gap-3 rounded-xl border border-border/60 p-3"><Skeleton className="size-10 shrink-0 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-3 w-1/2" /><Skeleton className="h-3 w-4/5" /></div></div>)}</div>}
    {variant === 'cards' && <div className="grid gap-4 md:grid-cols-2" aria-hidden="true">{items.map((_, i) => <div key={i} className="space-y-5 rounded-2xl border border-border bg-paper p-5"><div className="flex justify-between gap-4"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-5 w-20 rounded-full" /></div>{lines}<Skeleton className="h-9 w-28" /></div>)}</div>}
    {variant === 'slots' && <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-hidden="true">{items.map((_, i) => <Skeleton key={i} className="h-[68px] rounded-2xl" />)}</div>}
    {variant === 'products' && <div className="catalog-grid grid grid-cols-5 gap-4 max-[1100px]:grid-cols-3 max-[850px]:grid-cols-2 max-[600px]:gap-3" aria-hidden="true">{items.map((_, i) => <div key={i} className="space-y-3"><Skeleton className="aspect-[3/4] w-full rounded-xl" /><Skeleton className="h-3 w-1/2" /><Skeleton className="h-4 w-5/6" /><Skeleton className="h-4 w-2/5" /></div>)}</div>}
    {variant === 'detail' && <div className="grid gap-5 sm:grid-cols-2" aria-hidden="true"><Skeleton className="h-60 w-full" /><div className="space-y-5">{lines}<Skeleton className="h-9 w-1/2" /></div></div>}
    {variant === 'page' && <div className="mx-auto max-w-6xl space-y-6" aria-hidden="true"><Skeleton className="h-10 w-40" /><Skeleton className="h-8 w-2/5" /><Skeleton className="h-4 w-3/5" /><div className="grid gap-4 md:grid-cols-2">{items.slice(0, 2).map((_, i) => <div key={i} className="space-y-5 rounded-2xl border border-border p-6">{lines}<Skeleton className="h-24 w-full" /></div>)}</div></div>}
    {variant === 'permissions' && <div className="grid items-start gap-5 lg:grid-cols-[280px_minmax(0,1fr)]" aria-hidden="true">
      <div className="rounded-card border border-brand-lavender/60 bg-surface-default p-4 shadow-[var(--shadow-card)] sm:p-6">
        <div className="mb-4 h-[74px] space-y-3"><Skeleton className="h-5 w-20" /><Skeleton className="h-3.5 w-full" /><Skeleton className="h-3.5 w-2/5" /></div>
        <div className="space-y-2">{items.map((_, i) => <div key={i} className="flex h-[70px] items-center justify-between gap-3 rounded-xl border border-border px-4"><div className="flex-1 space-y-2"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-3 w-1/2" /></div><Skeleton className="h-6 w-16 rounded-full" /></div>)}</div>
      </div>
      <div className="min-w-0 rounded-card border border-brand-lavender/60 bg-surface-default p-4 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-border pb-4"><div className="flex-1 space-y-2.5"><Skeleton className="h-3 w-28" /><Skeleton className="h-6 w-44" /><Skeleton className="h-3.5 w-60 max-w-full" /></div><Skeleton className="h-6 w-24 rounded-full" /></div>
        <div className="mt-5 max-w-md space-y-2"><Skeleton className="h-3 w-24" /><Skeleton className="h-11 w-full rounded-control" /></div>
        <div className="mt-5 space-y-4">{Array.from({ length: 3 }, (_, i) => <div key={i} className="overflow-hidden rounded-xl border border-border">
          <div className="flex h-[65px] items-center justify-between gap-3 border-b border-border bg-paper px-4"><div className="flex-1 space-y-2"><Skeleton className="h-4 w-36" /><Skeleton className="h-3 w-28" /></div><Skeleton className="h-4 w-24" /></div>
          {Array.from({ length: 2 }, (_, row) => <div key={row} className="flex h-[83px] items-center gap-3 border-b border-border px-4 last:border-b-0"><Skeleton className="size-4 shrink-0 rounded" /><div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-1/3" /><Skeleton className="h-3 w-3/5" /><Skeleton className="h-3 w-24" /></div></div>)}
        </div>)}</div>
      </div>
    </div>}
    {variant === 'rows' && <div className="divide-y divide-border/60" aria-hidden="true">{items.map((_, i) => <div key={i} className="flex h-[60px] items-center gap-3"><Skeleton className="h-3.5 w-10 shrink-0" /><div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-3/5" /><Skeleton className="h-3 w-2/5" /></div><Skeleton className="h-3.5 w-14 shrink-0" /></div>)}</div>}
    {variant === 'chart' && <div className="space-y-4" aria-hidden="true">
      <div className="flex items-center justify-between gap-3"><Skeleton className="h-4 w-40" /><Skeleton className="h-4 w-28" /></div>
      <div className="flex h-48 items-end gap-3 border-b border-border px-2 sm:gap-6">{[45, 70, 35, 85, 60, 95, 50].map((height, i) => <Skeleton key={i} className="flex-1 !rounded-b-none" style={{ height: `${height}%` }} />)}</div>
      <div className="flex gap-4"><Skeleton className="h-3 w-20" /><Skeleton className="h-3 w-20" /><Skeleton className="h-3 w-28" /></div>
    </div>}
    {variant === 'breakdown' && <div aria-hidden="true"><Skeleton className="h-2 w-full rounded-full" /><div className="mt-3.5 space-y-2.5">{items.map((_, i) => <div key={i} className="flex justify-between"><Skeleton className="h-4 w-28" /><Skeleton className="h-4 w-20" /></div>)}</div></div>}
    {variant === 'pos-products' && <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 2xl:grid-cols-4" aria-hidden="true">{items.map((_, i) => <div key={i} className="flex flex-col rounded-xl border border-border/80 bg-surface-default p-2.5"><Skeleton className="aspect-square w-full" /><Skeleton className="mt-2.5 h-2.5 w-2/5" /><Skeleton className="mt-2 h-3 w-full" /><Skeleton className="mt-1.5 h-3 w-3/5" /><Skeleton className="mt-2.5 h-4 w-1/2" /><Skeleton className="mt-2.5 h-7 w-full rounded-control" /></div>)}</div>}
    {variant === 'report' && <div className="space-y-4" aria-hidden="true">
      <div className="rounded-card border border-brand-lavender/60 bg-white p-5 shadow-[var(--shadow-card)] md:h-[130px]"><Skeleton className="h-5 w-32" /><div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="space-y-2"><Skeleton className="h-4 w-28 max-w-full" /><Skeleton className="h-4 w-16" /></div>)}</div></div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="h-[373px] rounded-card border border-brand-lavender/60 bg-white p-5 shadow-[var(--shadow-card)] lg:col-span-2"><Skeleton className="h-5 w-56 max-w-full" /><div className="mt-5 flex gap-4"><Skeleton className="h-3 w-16" /><Skeleton className="h-3 w-16" /><Skeleton className="h-3 w-28" /></div><div className="mt-5 flex h-56 items-end gap-3 border-b border-border px-2 sm:gap-5">{[40, 65, 30, 80, 55, 95, 70, 45, 60].map((height, i) => <Skeleton key={i} className="flex-1 !rounded-b-none" style={{ height: `${height}%` }} />)}</div></div>
        <div className="flex h-[373px] flex-col rounded-card border border-brand-lavender/60 bg-white p-5 shadow-[var(--shadow-card)]"><Skeleton className="h-5 w-36" /><div className="m-auto size-40 animate-pulse rounded-full border-[18px] border-surface-skeleton motion-reduce:animate-none" /><div className="space-y-3">{Array.from({ length: 3 }, (_, i) => <div key={i} className="flex justify-between"><Skeleton className="h-3 w-24" /><Skeleton className="h-3 w-14" /></div>)}</div></div>
      </div>
      <div className="overflow-hidden rounded-card border border-brand-lavender/60 bg-white shadow-[var(--shadow-card)]"><div className="flex items-center justify-between gap-3 border-b border-border px-4 py-5 sm:px-6"><Skeleton className="h-5 w-40" /><Skeleton className="h-11 w-48 rounded-control" /></div><TableShape columns={Math.max(1, columns)} rows={4} media={false} totals={0} /></div>
    </div>}
    {variant === 'rail' && <div className="space-y-5" aria-hidden="true"><Skeleton className="h-8 w-1/3" /><Skeleton className="h-4 w-1/2" /><Skeleton className="h-80 w-full rounded-3xl" /></div>}
    {variant === 'catalog' && <div className="mx-auto w-[min(calc(100%_-_5rem),1320px)] pt-8 pb-20 max-[850px]:w-[min(calc(100%_-_2.5rem),1320px)] max-[600px]:pt-6 max-[600px]:pb-12 space-y-6" aria-hidden="true">
      <div className="space-y-2"><Skeleton className="h-3.5 w-28" /><Skeleton className="h-7 w-72 max-w-full" /><Skeleton className="h-4 w-80 max-w-full" /></div>
      <div className="flex flex-wrap gap-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-9 w-20 rounded-full" />)}</div>
      <div className="flex flex-col gap-3 rounded-card border border-border/70 bg-paper p-3 sm:flex-row sm:items-center sm:justify-between"><Skeleton className="h-10 flex-1 rounded-control" /><div className="flex gap-2"><Skeleton className="h-10 w-28 rounded-control" /><Skeleton className="h-10 w-28 rounded-control" /></div></div>
      <div className="grid grid-cols-3 gap-[1.15rem] max-[850px]:grid-cols-2 max-[600px]:gap-[.65rem]">{items.map((_, i) => <div key={i} className="space-y-3"><Skeleton className="aspect-[3/4] w-full rounded-xl" /><Skeleton className="h-3 w-1/2" /><Skeleton className="h-4 w-5/6" /><Skeleton className="h-4 w-2/5" /></div>)}</div>
    </div>}
    {variant === 'consign' && <div className="mx-auto w-[min(calc(100%_-_5rem),1320px)] pt-8 pb-20 max-[850px]:w-[min(calc(100%_-_2.5rem),1320px)] max-[600px]:pt-6 max-[600px]:pb-12 space-y-10" aria-hidden="true">
      <div className="grid min-h-[440px] grid-cols-1 gap-6 rounded-panel border border-brand-pink-light bg-brand-pink-surface p-8 sm:p-12 lg:grid-cols-2"><div className="my-auto space-y-4"><Skeleton className="h-10 w-4/5" /><Skeleton className="h-10 w-3/5" /><Skeleton className="h-4 w-3/4" /><Skeleton className="mt-4 h-11 w-44 rounded-pill" /></div><Skeleton className="min-h-60 w-full rounded-card" /></div>
      <div className="grid gap-4 md:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="space-y-3 rounded-card border border-border/70 bg-paper p-6"><Skeleton className="size-10 rounded-xl" /><Skeleton className="h-5 w-1/2" /><Skeleton className="h-3.5 w-full" /><Skeleton className="h-3.5 w-4/5" /></div>)}</div>
    </div>}
    {variant === 'auth-form' && <div className="space-y-5 py-2" aria-hidden="true">
      <div className="space-y-2"><Skeleton className="h-7 w-44" /><Skeleton className="h-4 w-64 max-w-full" /></div>
      <div className="space-y-4"><div className="space-y-2"><Skeleton className="h-3.5 w-24" /><Skeleton className="h-11 w-full rounded-control" /></div><div className="space-y-2"><Skeleton className="h-3.5 w-24" /><Skeleton className="h-11 w-full rounded-control" /></div></div>
      <Skeleton className="h-11 w-full rounded-control" />
    </div>}
  </div>;
}
