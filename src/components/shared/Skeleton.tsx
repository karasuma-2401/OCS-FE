import type { HTMLAttributes } from 'react';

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
  | 'shop-dashboard'
  | 'shop-table'
  | 'shop-pos'
  | 'shop-shell';

export interface SkeletonLoadingProps {
  variant?: SkeletonVariant;
  label?: string;
  count?: number;
  columns?: number;
  className?: string;
}

/** Layout-aware placeholder for content that is being fetched. */
export function SkeletonLoading({ variant = 'list', label = 'Đang tải dữ liệu...', count, columns = 4, className = '' }: SkeletonLoadingProps) {
  const items = Array.from({ length: count ?? (variant === 'products' || variant === 'catalog' ? 6 : variant === 'slots' ? 6 : 4) });
  const tableColumns = Array.from({ length: Math.max(1, columns) });
  const tableGrid = { gridTemplateColumns: `repeat(${tableColumns.length}, minmax(0, 1fr))` };
  const lines = <div className="space-y-3"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-4/5" /></div>;
  const shopHeader = (
    <div className="flex flex-col gap-3 rounded-panel border border-border/70 bg-paper p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div className="flex items-center gap-3.5">
        <Skeleton className="size-11 shrink-0 rounded-xl" />
        <div className="space-y-2">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-3.5 w-72 max-w-full" />
        </div>
      </div>
      <Skeleton className="h-9 w-32 rounded-control" />
    </div>
  );

  return <div role="status" aria-live="polite" aria-busy="true" className={className}>
    <span className="sr-only">{label}</span>
    {variant === 'table' && <div className="space-y-3" aria-hidden="true">
      <div className="grid gap-4 border-b border-border pb-3" style={tableGrid}>{tableColumns.map((_, i) => <Skeleton key={i} className="h-3 w-3/4" />)}</div>
      {items.map((_, i) => <div key={i} className="grid gap-4 border-b border-border/50 py-3" style={tableGrid}>{tableColumns.map((_, column) => <Skeleton key={column} className="h-4 w-3/4" />)}</div>)}
    </div>}
    {variant === 'list' && <div className="space-y-3" aria-hidden="true">{items.map((_, i) => <div key={i} className="flex items-center gap-3 rounded-xl border border-border/60 p-3"><Skeleton className="size-10 shrink-0 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-3 w-1/2" /><Skeleton className="h-3 w-4/5" /></div></div>)}</div>}
    {variant === 'cards' && <div className="grid gap-4 md:grid-cols-2" aria-hidden="true">{items.map((_, i) => <div key={i} className="space-y-5 rounded-2xl border border-border bg-paper p-5"><div className="flex justify-between gap-4"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-5 w-20 rounded-full" /></div>{lines}<Skeleton className="h-9 w-28" /></div>)}</div>}
    {variant === 'slots' && <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-hidden="true">{items.map((_, i) => <Skeleton key={i} className="h-[68px] rounded-2xl" />)}</div>}
    {variant === 'products' && <div className="catalog-grid grid grid-cols-3 gap-[1.15rem] max-[850px]:grid-cols-2 max-[600px]:gap-[.65rem]" aria-hidden="true">{items.map((_, i) => <div key={i} className="space-y-3"><Skeleton className="aspect-[3/4] w-full rounded-xl" /><Skeleton className="h-3 w-1/2" /><Skeleton className="h-4 w-5/6" /><Skeleton className="h-4 w-2/5" /></div>)}</div>}
    {variant === 'detail' && <div className="grid gap-5 sm:grid-cols-2" aria-hidden="true"><Skeleton className="h-60 w-full" /><div className="space-y-5">{lines}<Skeleton className="h-9 w-1/2" /></div></div>}
    {variant === 'page' && <div className="mx-auto max-w-6xl space-y-6" aria-hidden="true"><Skeleton className="h-10 w-40" /><Skeleton className="h-8 w-2/5" /><Skeleton className="h-4 w-3/5" /><div className="grid gap-4 md:grid-cols-2">{items.slice(0, 2).map((_, i) => <div key={i} className="space-y-5 rounded-2xl border border-border p-6">{lines}<Skeleton className="h-24 w-full" /></div>)}</div></div>}
    {variant === 'permissions' && <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]" aria-hidden="true"><div className="space-y-4 rounded-2xl border border-border bg-surface-default p-5"><Skeleton className="h-5 w-1/2" />{items.map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div><div className="space-y-5 rounded-2xl border border-border bg-surface-default p-5">{lines}{items.map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div></div>}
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
    {variant === 'shop-dashboard' && <div className="flex flex-col gap-6" aria-hidden="true">
      {shopHeader}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="space-y-3 rounded-card border border-brand-lavender/45 bg-surface-default p-5"><Skeleton className="h-3.5 w-1/2" /><Skeleton className="h-7 w-3/4" /><Skeleton className="h-3 w-2/5" /></div>)}</div>
      <div className="space-y-4 rounded-card border border-brand-lavender/45 bg-surface-default p-5"><div className="flex items-center justify-between"><Skeleton className="h-5 w-44" /><Skeleton className="h-8 w-36 rounded-control" /></div><Skeleton className="h-56 w-full rounded-xl" /></div>
      <div className="grid gap-4 lg:grid-cols-2">{Array.from({ length: 2 }).map((_, i) => <div key={i} className="space-y-4 rounded-card border border-brand-lavender/45 bg-surface-default p-5"><Skeleton className="h-5 w-40" />{lines}</div>)}</div>
    </div>}
    {variant === 'shop-table' && <div className="flex flex-col gap-6" aria-hidden="true">
      {shopHeader}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border/70 bg-paper p-4"><Skeleton className="h-10 w-64 max-w-full rounded-control" /><div className="flex gap-2"><Skeleton className="h-10 w-28 rounded-control" /><Skeleton className="h-10 w-28 rounded-control" /></div></div>
      <div className="space-y-3 rounded-card border border-border/70 bg-paper p-5">
        <div className="grid gap-4 border-b border-border pb-3" style={tableGrid}>{tableColumns.map((_, i) => <Skeleton key={i} className="h-3 w-3/4" />)}</div>
        {items.map((_, i) => <div key={i} className="grid gap-4 border-b border-border/50 py-3" style={tableGrid}>{tableColumns.map((_, column) => <Skeleton key={column} className="h-4 w-3/4" />)}</div>)}
      </div>
    </div>}
    {variant === 'shop-pos' && <div className="flex flex-col gap-5" aria-hidden="true">
      {shopHeader}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-4 rounded-card border border-border/70 bg-paper p-5"><div className="flex gap-3"><Skeleton className="h-10 flex-1 rounded-control" /><Skeleton className="h-10 w-32 rounded-control" /></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-32 w-full rounded-xl" />)}</div></div>
        <div className="space-y-4 rounded-card border border-border/70 bg-paper p-5"><Skeleton className="h-5 w-36" /><div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}</div><Skeleton className="h-11 w-full rounded-control" /></div>
      </div>
    </div>}
    {variant === 'shop-shell' && <div className="flex min-h-screen flex-col gap-4 bg-surface-dashboard/50 px-3 pb-12 pt-3 lg:flex-row lg:items-start" aria-hidden="true">
      <div className="hidden min-h-[calc(100vh-24px)] w-64 shrink-0 flex-col gap-3 rounded-panel border border-border/70 bg-paper p-4 lg:flex"><Skeleton className="h-9 w-28" /><div className="mt-2 space-y-2">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-9 w-full rounded-control" />)}</div></div>
      <div className="mx-auto w-full max-w-7xl min-w-0 flex-1 p-4 sm:p-6 lg:p-8 space-y-6">{shopHeader}<div className="space-y-3 rounded-card border border-border/70 bg-paper p-5">{lines}</div></div>
    </div>}
  </div>;
}
