import type { CSSProperties, ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { screenByPath, type ShopNavId } from '@/auth/permissions';
import { SHOP_FRAME_CLASS, SHOP_MAIN_CLASS } from '@/components/layout/shop/ShopPageFrame';
import { Card, DataTableCard, PageHeaderCard, Skeleton, SkeletonLoading } from '@/components/shared';
import { useAuth } from '@/context/AuthContext';
import '@/components/layout/shop/ShopNavBar.css';

export type ShopSkeletonPage = ShopNavId | 'contracts';

/** Tiêu đề hiện ngay khi trang còn đang tải, phải trùng với PageHeaderCard của từng trang. */
export const shopPageHeaders: Record<Exclude<ShopSkeletonPage, 'dashboard' | 'settings'>, { title: string; description: string }> = {
  pos: { title: 'Web POS Bán Hàng Trực Tiếp', description: 'Quét mã vạch sản phẩm, kiểm tra điều kiện bán và thanh toán nhanh chóng.' },
  inventory: { title: 'Sản phẩm và kho', description: 'Theo dõi trạng thái, xếp vị trí kệ kho, mở bán và in tem barcode.' },
  catalogs: { title: 'Quản lý danh mục', description: 'Danh mục sản phẩm, thương hiệu, kích thước và chất liệu dùng khi nhập sản phẩm.' },
  expiry: { title: 'Xử lý hàng ký gửi hết hạn', description: 'Theo dõi hàng cần trả khách hoặc bàn giao quyên góp.' },
  withdrawals: { title: 'Xử lý rút hàng sớm', description: 'Duyệt yêu cầu, ghi nhận phí đã thu và xác nhận giao đủ hàng cho khách.' },
  buyout: { title: 'Thu mua đứt', description: 'Lập phiếu, xét duyệt và theo dõi việc chi tiền thu mua.' },
  consignment: { title: 'Lịch hẹn và tiếp nhận', description: 'Xem lịch hẹn và tiếp nhận khách ký gửi.' },
  customers: { title: 'Khách hàng', description: 'Tra cứu hồ sơ, sản phẩm và lịch sử giao dịch của từng khách hàng.' },
  incidents: { title: 'Danh sách biên bản sự cố', description: 'Tra cứu biên bản, xem chứng cứ và xử lý bồi thường.' },
  settlement: { title: 'Quyết toán và giải ngân', description: 'Thống kê nguồn tiền hợp đồng, giải thích điều kiện lập quyết toán, duyệt lệnh chi và lưu chứng từ chuyển khoản.' },
  reports: { title: 'Báo Cáo Doanh Thu POS', description: 'Theo dõi doanh thu POS, lợi nhuận thu được, cơ cấu thanh toán và chi tiết hóa đơn theo thời gian.' },
  accounts: { title: 'Quản lý tài khoản', description: 'Quản lý khách hàng và nhân sự nội bộ.' },
  contracts: { title: 'Quản lý hợp đồng', description: 'Tra cứu hợp đồng đã lập, theo dõi hiệu lực ký gửi và quản lý mẫu hợp đồng.' },
};

interface ListLayout {
  cards?: number;
  cardGrid?: string;
  /** Bề rộng từng tab, tab đầu đang chọn. */
  tabs?: number[];
  /** Bề rộng các nút bên phải tiêu đề danh sách. */
  actions?: number[];
  /** Mỗi hàng là một grid-template-columns; `label` khi ô có nhãn phía trên. */
  filters: { columns: string; label?: boolean }[];
  columns: number;
  media?: boolean;
  totals?: number;
  /** Khoảng thêm dưới bộ lọc (px): hàng chip lọc sẵn hoặc lề riêng của trang. */
  tail?: number;
}

const SEARCH = 'minmax(0, 1fr) 96px';
const SEARCH_STATUS = 'minmax(0, 1fr) 208px 96px';
const QUARTERS = 'repeat(4, minmax(0, 1fr))';
const FOUR_CARDS = 'grid-cols-2 sm:grid-cols-4';
const FIVE_CARDS = 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-5';

const listLayouts: Record<Exclude<ShopSkeletonPage, 'dashboard' | 'pos' | 'reports' | 'settings'>, ListLayout> = {
  inventory: { cards: 5, cardGrid: FIVE_CARDS, actions: [72, 112, 200, 98], filters: [{ columns: 'minmax(0, 1fr) 118px 96px' }, { columns: QUARTERS, label: true }], columns: 6, media: true },
  catalogs: { tabs: [197, 142, 132, 119], actions: [98, 202], filters: [{ columns: 'minmax(0, 1fr) 208px', label: true }], columns: 4, tail: 12 },
  expiry: { cards: 4, cardGrid: FOUR_CARDS, actions: [98], filters: [{ columns: 'minmax(0, 1fr) minmax(0, 1fr) 96px' }, { columns: QUARTERS, label: true }], columns: 9, tail: 42 },
  withdrawals: { cards: 5, cardGrid: FIVE_CARDS, actions: [98], filters: [{ columns: SEARCH }, { columns: 'repeat(3, minmax(0, 1fr)) minmax(0, 1fr)', label: true }], columns: 6 },
  buyout: { cards: 4, cardGrid: FOUR_CARDS, actions: [98], filters: [{ columns: SEARCH_STATUS, label: true }], columns: 7 },
  consignment: { actions: [98], filters: [{ columns: 'minmax(0, 1fr) 208px 208px 96px', label: true }], columns: 6 },
  customers: { cards: 3, cardGrid: 'grid-cols-1 sm:grid-cols-3', actions: [98], filters: [{ columns: SEARCH_STATUS, label: true }], columns: 8, tail: 12 },
  incidents: { cards: 5, cardGrid: FIVE_CARDS, actions: [98], filters: [{ columns: SEARCH_STATUS, label: true }], columns: 5 },
  settlement: { cards: 4, cardGrid: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4', tabs: [251, 188], actions: [98], filters: [{ columns: SEARCH_STATUS, label: true }], columns: 9, totals: 5 },
  accounts: { tabs: [140, 170], actions: [98, 180], filters: [{ columns: 'minmax(0, 1fr) 176px 176px 96px', label: true }], columns: 7 },
  contracts: { cards: 4, cardGrid: FOUR_CARDS, tabs: [200, 171], actions: [98], filters: [{ columns: SEARCH }, { columns: 'repeat(3, minmax(0, 1fr))', label: true }], columns: 7 },
};

function SummaryCards({ count, grid }: { count: number; grid: string }) {
  return <div className={`grid gap-2 xl:gap-3 ${grid}`}>{Array.from({ length: count }, (_, i) => <Card key={i} className="!gap-0 !bg-white !p-3 xl:!p-4">
    <div className="flex min-h-8 items-center justify-between gap-2"><Skeleton className="h-4 w-24 max-w-full" /><Skeleton className="size-7 shrink-0 rounded-lg" /></div>
    <div className="mt-1.5 flex h-8 items-center"><Skeleton className="h-6 w-12 rounded-md" /></div>
    <Skeleton className="mt-1 h-4 w-28 max-w-full" />
  </Card>)}</div>;
}

function TabShapes({ widths }: { widths: number[] }) {
  return <div className="relative z-10 -mb-px flex h-12 items-end gap-7 overflow-hidden sm:gap-8">{widths.map((width, i) => <div key={width}
    className={`flex shrink items-center justify-center rounded-t-2xl px-5 ${i === 0 ? 'h-12 border border-b-0 border-brand-lavender/40 bg-surface-default' : 'h-11 bg-brand-pink-light'}`} style={{ width }}>
    <Skeleton className="h-3.5 w-full" />
  </div>)}</div>;
}

function FilterRow({ columns, label }: ListLayout['filters'][number]) {
  const count = columns.startsWith('repeat(4') ? 4 : columns.startsWith('repeat(3') ? 3 : columns.replace(/minmax\([^)]*\)/g, 'x').split(' ').length;
  return <div className="mt-4 grid items-end gap-3 sm:[grid-template-columns:var(--columns)]" style={{ '--columns': columns } as CSSProperties}>
    {Array.from({ length: count }, (_, i) => <div key={i}>
      {label && !(i === count - 1 && columns.endsWith('96px')) && <div className="mb-1.5 flex h-4 items-center"><Skeleton className="h-3 w-20" /></div>}
      <Skeleton className="h-11 w-full rounded-control" />
    </div>)}
  </div>;
}

function ListBody({ layout }: { layout: ListLayout }) {
  const card = <DataTableCard className={`overflow-hidden !bg-white ${layout.tabs ? '!rounded-tl-none' : ''}`}>
    <div className="border-b border-border px-4 py-5 sm:px-6">
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-3">
        <div className="space-y-2"><Skeleton className="h-5 w-44" /><Skeleton className="h-3 w-32" /></div>
        <div className="flex gap-2">{layout.actions?.map(width => <Skeleton key={width} className="h-9 rounded-control" style={{ width }} />)}</div>
      </div>
      {layout.filters.map(row => <FilterRow key={row.columns} {...row} />)}
      {layout.tail && <div style={{ height: layout.tail }} />}
    </div>
    <SkeletonLoading variant="table" columns={layout.columns} count={6} media={layout.media} totals={layout.totals} />
  </DataTableCard>;
  return <>
    {layout.cards && <SummaryCards count={layout.cards} grid={layout.cardGrid ?? ''} />}
    {layout.tabs ? <div><TabShapes widths={layout.tabs} />{card}</div> : card}
  </>;
}

const sheet = 'overflow-hidden rounded-card border border-brand-lavender/45 bg-surface-default shadow-dashboard-card';

function DashboardBody() {
  const heading = <div className="flex items-center justify-between"><Skeleton className="h-5 w-36" /><Skeleton className="h-3.5 w-20" /></div>;
  return <div className="grid items-start gap-5 xl:grid-cols-12">
    <div className="min-w-0 space-y-5 xl:col-span-8">
      <div className={sheet}>
        <div className="grid grid-cols-2 divide-y divide-brand-border-soft border-b border-brand-border-soft lg:grid-cols-4 lg:divide-x lg:divide-y-0">{Array.from({ length: 4 }, (_, i) => <div key={i} className="space-y-2.5 p-4 sm:p-5"><Skeleton className="h-3.5 w-24 max-w-full" /><Skeleton className="h-7 w-3/4" /><Skeleton className="h-3.5 w-1/2" /></div>)}</div>
        <div className="p-5 sm:p-6"><SkeletonLoading variant="chart" /></div>
        <div className="flex justify-between border-t border-brand-border-soft bg-brand-surface-soft px-5 py-3 sm:px-6"><Skeleton className="h-4 w-1/2" /><Skeleton className="h-4 w-28" /></div>
      </div>
      <div className={sheet}>
        <div className="space-y-4 border-b border-brand-border-soft p-5 sm:p-6">{heading}<Skeleton className="h-7 w-1/3" /><Skeleton className="h-2 w-full rounded-full" /></div>
        <div className="p-5 sm:p-6">{heading}<div className="mt-3"><SkeletonLoading variant="rows" count={3} /></div></div>
      </div>
    </div>
    <div className="min-w-0 space-y-5 xl:col-span-4">
      <div className={sheet}>
        <div className="border-b border-brand-border-soft p-5">{heading}<div className="mt-3.5 grid grid-cols-3 gap-3">{[0, 1, 2].map(i => <div key={i} className="space-y-2"><Skeleton className="h-3 w-3/4" /><Skeleton className="h-5 w-8" /></div>)}</div></div>
        <div className="p-5"><SkeletonLoading variant="rows" count={3} /></div>
      </div>
      <div className={`${sheet} p-5`}>{heading}<div className="mt-4"><SkeletonLoading variant="breakdown" count={3} /></div></div>
    </div>
  </div>;
}

function PosBody() {
  const column = 'flex h-[520px] min-h-0 min-w-0 flex-col overflow-hidden sm:h-[600px] xl:h-full';
  return <div className="grid grid-cols-1 gap-4 xl:h-[calc(100dvh-150px)] xl:grid-cols-12 xl:grid-rows-[minmax(0,1fr)]">
    <div className={`${column} xl:col-span-7`}><Card className="h-full min-h-0 !gap-0 overflow-hidden !bg-white !p-3.5 sm:!p-4">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-border/70 pb-2.5"><Skeleton className="h-5 w-44" /><Skeleton className="h-7 w-24" /></div>
      <div className="mt-6 flex shrink-0 flex-wrap gap-2">{[62, 77, 86, 101, 70].map(width => <Skeleton key={width} className="h-6" style={{ width }} />)}</div>
      <div className="mt-2 flex shrink-0 gap-1.5">{[112, 128, 95].map(width => <Skeleton key={width} className="h-7" style={{ width }} />)}</div>
      <div className="mt-6 flex shrink-0 gap-2"><Skeleton className="h-9 flex-1 rounded-control" /><Skeleton className="h-9 w-32 rounded-control" /></div>
      <div className="mt-6 min-h-0 flex-1 overflow-hidden pr-4"><SkeletonLoading variant="pos-products" /></div>
    </Card></div>
    <div className={`${column} xl:col-span-5`}><Card className="h-full min-h-0 !gap-0 overflow-hidden !bg-white !p-3.5 sm:!p-4">
      <div className="space-y-2 border-b border-border/70 pb-2"><div className="flex items-center gap-2"><Skeleton className="size-8" /><Skeleton className="h-5 w-16" /></div><div className="flex gap-2"><Skeleton className="h-6 w-16" /><Skeleton className="h-6 w-24" /></div></div>
      <div className="m-auto flex flex-col items-center gap-3"><Skeleton className="size-14 rounded-full" /><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-52" /></div>
      <div className="shrink-0 space-y-3 border-t border-border/70 pt-3"><Skeleton className="h-4 w-44" /><Skeleton className="h-11 w-full rounded-control" /><Skeleton className="h-28 w-full rounded-control" /><Skeleton className="h-11 w-full rounded-control" /></div>
    </Card></div>
  </div>;
}

function ReportsBody() {
  return <div className="space-y-4">
    <Card className="!bg-white !p-4"><div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex gap-2">{[77, 91, 88].map(width => <Skeleton key={width} className="h-9 rounded-control" style={{ width }} />)}</div>
      <div className="flex flex-wrap gap-3">{[0, 1, 2].map(i => <div key={i} className="w-40"><div className="mb-1.5 flex h-4 items-center"><Skeleton className="h-3 w-16" /></div><Skeleton className="h-11 w-full rounded-control" /></div>)}</div>
    </div></Card>
    <SummaryCards count={4} grid="grid-cols-1 sm:grid-cols-2 xl:grid-cols-4" />
    <SkeletonLoading variant="report" columns={7} />
  </div>;
}

function SettingsBody() {
  return <div className="space-y-4">
    <div className="flex flex-wrap gap-2">{[183, 151, 144].map(width => <Skeleton key={width} className="h-9 rounded-control" style={{ width }} />)}</div>
    <div className="space-y-5">
      <PageHeaderCard title="Phân quyền theo chức năng" description="Chọn vai trò, sau đó chọn các chức năng vai trò đó được phép sử dụng." />
      <SkeletonLoading variant="permissions" />
    </div>
  </div>;
}

/** Khung chờ phần nội dung của một trang chính; tiêu đề trang hiện thật, không dùng khung chờ. */
export function ShopPageSkeleton({ page }: { page: ShopSkeletonPage }) {
  const { user, hasRole } = useAuth();
  const staffOnly = page === 'accounts' && Boolean(user) && !hasRole('Admin');
  let body: ReactNode;
  if (page === 'dashboard') body = <DashboardBody />;
  else if (page === 'pos') body = <PosBody />;
  else if (page === 'reports') body = <ReportsBody />;
  else if (page === 'settings') body = <SettingsBody />;
  // Chỉ Admin thấy hai tab ở trang tài khoản.
  else body = <ListBody layout={staffOnly ? { ...listLayouts.accounts, tabs: undefined, filters: [{ columns: SEARCH_STATUS, label: true }] } : listLayouts[page]} />;

  // Lời chào ở trang tổng quan phụ thuộc người dùng nên chỉ giữ chỗ.
  const header = page === 'settings' ? null : page === 'dashboard' ? { title: '\u00A0', description: '\u00A0' }
    : staffOnly ? { ...shopPageHeaders.accounts, description: 'Quản lý tài khoản nhân viên Staff.' } : shopPageHeaders[page];
  return <div role="status" aria-busy="true" aria-label="Đang tải trang…" className={page === 'pos' ? 'space-y-3.5' : page === 'reports' ? 'space-y-4' : 'space-y-5'}>
    {header && <PageHeaderCard title={header.title} description={header.description} />}
    <div aria-hidden="true" className="space-y-5">{body}</div>
  </div>;
}

function readCollapsed() {
  try {
    return window.sessionStorage.getItem('ocs:shop-nav-collapsed') === 'true';
  } catch {
    return false;
  }
}

/** Khung chờ cả trang khi chưa có menu: lúc kiểm tra phiên đăng nhập hoặc đang tải mã trang. */
export function ShopRouteSkeleton() {
  const { pathname } = useLocation();
  const collapsed = readCollapsed();
  const path = pathname.replace(/\/+$/, '');
  const page: ShopSkeletonPage | undefined = path === '/shop/contracts' ? 'contracts' : screenByPath[path];
  return <div className={SHOP_FRAME_CLASS}>
    <div aria-hidden="true" className={`hidden lg:block lg:shrink-0 ${collapsed ? 'lg:w-16' : 'lg:w-64'}`} />
    <div aria-hidden="true" className={`u417 lg:-ml-4 ${collapsed ? 'is-rail' : ''}`}>
      <div className="u417-sb font-sans"><div className={`u417-shell flex min-h-[56px] flex-col gap-2.5 p-3 lg:h-full ${collapsed ? 'lg:items-center lg:px-2' : ''}`}>
        <div className="u417-hd"><Skeleton className="u417-mk !bg-surface-skeleton" /><b className="u417-lb">OCS</b></div>
        <div className="hidden w-full min-w-0 flex-1 overflow-hidden py-0.5 lg:block"><div className="u417-nav">{Array.from({ length: 15 }, (_, i) => <div key={i} className="u417-it">
          <Skeleton className="size-[18px] shrink-0 rounded" />{!collapsed && <Skeleton className="h-3" style={{ width: [84, 92, 78, 116, 128][i % 5] }} />}
        </div>)}</div></div>
        <div className="mt-auto hidden w-full shrink-0 flex-col gap-2 lg:flex"><Skeleton className="h-9 w-full rounded-control" /><Skeleton className="h-9 w-full rounded-control" /></div>
      </div></div>
    </div>
    <main className={SHOP_MAIN_CLASS}>
      {page ? <ShopPageSkeleton page={page} /> : <div role="status" aria-busy="true" aria-label="Đang tải trang…" className="space-y-5 pt-24">
        <Card className="!bg-white"><SkeletonLoading variant="chart" /></Card>
      </div>}
    </main>
  </div>;
}
