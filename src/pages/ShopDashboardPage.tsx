import React, { Suspense, useEffect, useState } from 'react';
import { Navigate, useNavigate, useLocation } from 'react-router-dom';
import { BarChart3, Users } from 'lucide-react';
import ShopNavBar, { type ShopNavItem } from '@/components/layout/shop/ShopNavBar';
import { SHOP_FRAME_CLASS, SHOP_MAIN_CLASS } from '@/components/layout/shop/ShopPageFrame';
import { useAuth } from '@/context/AuthContext';
import { Card, PageHeaderCard, SkeletonLoading } from '@/components/shared';
import { CustomerReturnButton } from '@/components/shop/customers/CustomerReturnButton';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { screenByPath, screenOrder, screenPaths, screenPermissions, screenRequirements, type ShopNavId } from '@/auth/permissions';

const AppointmentManagement = React.lazy(() => import('@/components/shop/AppointmentManagement').then((m) => ({ default: m.AppointmentManagement })));
const AccountManagement = React.lazy(() => import('@/components/shop/AccountManagement').then((m) => ({ default: m.AccountManagement })));
const SystemSettingsWorkspace = React.lazy(() => import('@/components/shop/SystemSettingsWorkspace').then((m) => ({ default: m.SystemSettingsWorkspace })));
const InventoryManagement = React.lazy(() => import('@/components/shop/InventoryManagement').then((m) => ({ default: m.InventoryManagement })));
const CatalogManagement = React.lazy(() => import('@/components/shop/CatalogManagement').then((m) => ({ default: m.CatalogManagement })));
const ExpiryProcessingPage = React.lazy(() => import('@/pages/ExpiryProcessingPage').then((m) => ({ default: m.ExpiryProcessingPage })));
const StaffEarlyWithdrawalsPage = React.lazy(() => import('@/pages/EarlyWithdrawalsPage').then((m) => ({ default: m.StaffEarlyWithdrawalsPage })));
const BuyoutManagement = React.lazy(() => import('@/components/shop/BuyoutManagement').then((m) => ({ default: m.BuyoutManagement })));
const CustomerManagement = React.lazy(() => import('@/components/shop/CustomerManagement').then((m) => ({ default: m.CustomerManagement })));
const IncidentManagement = React.lazy(() => import('@/components/shop/IncidentManagement').then((m) => ({ default: m.IncidentManagement })));
const SettlementManagement = React.lazy(() => import('@/components/shop/SettlementManagement').then((m) => ({ default: m.SettlementManagement })));
const ReportsDashboard = React.lazy(() => import('@/components/shop/ReportsDashboard').then((m) => ({ default: m.ReportsDashboard })));
const ShopOverviewDashboard = React.lazy(() => import('@/components/shop/dashboard/ShopOverviewDashboard').then((m) => ({ default: m.ShopOverviewDashboard })));
const PosPage = React.lazy(() => import('@/components/shop/pos/PosPage').then((m) => ({ default: m.PosPage })));

interface ShopDashboardPageProps {
  initialTab?: ShopNavId;
}

const tabTitles: Record<ShopNavId, { title: string; desc: string }> = {
  dashboard: { title: 'Tổng quan cửa hàng', desc: 'Tình hình kinh doanh và công việc cần xử lý.' },
  withdrawals: { title: 'Rút Hàng Sớm', desc: 'Duyệt yêu cầu, thu phí và bàn giao hàng rút sớm.' },
  pos: {
    title: 'POS Bán Hàng Trực Tiếp',
    desc: 'Tạo đơn hàng nhanh chóng, quét mã vạch sản phẩm và in hóa đơn bán lẻ tại quầy.',
  },
  inventory: {
    title: 'Quản Lý Kho Hàng & Sản Phẩm',
    desc: 'Quản lý danh sách sản phẩm, in nhãn barcode và cập nhật tình trạng hàng hóa.',
  },
  catalogs: {
    title: 'Quản lý danh mục',
    desc: 'Danh mục, thương hiệu, kích thước và chất liệu dùng khi nhập sản phẩm.',
  },
  expiry: {
    title: 'Xử Lý Hàng Ký Gửi Hết Hạn',
    desc: 'Theo dõi và xác nhận bàn giao hàng ký gửi đã hết hạn.',
  },
  buyout: {
    title: 'Thu mua đứt',
    desc: 'Lập phiếu, duyệt và theo dõi các khoản thu mua.',
  },
  consignment: {
    title: 'Tiếp Nhận Ký Gửi',
    desc: 'Lập hợp đồng ký gửi mới, phân loại đồ cũ và tính toán mức hoa hồng thỏa thuận với khách hàng.',
  },
  customers: {
    title: 'Danh Sách Khách Hàng & Người Ký Gửi',
    desc: 'Tra cứu thông tin hồ sơ khách hàng, lịch sử mua sắm và các hợp đồng ký gửi liên quan.',
  },
  incidents: {
    title: 'Sự cố & bồi thường',
    desc: 'Lập, tra cứu biên bản sự cố hàng ký gửi và theo dõi phê duyệt, bồi thường.',
  },
  settlement: {
    title: 'Quyết Toán Tiền Ký Gửi',
    desc: 'Tổng hợp doanh số bán hàng từ đồ ký gửi và lập lệnh chi trả cho người gửi đồ định kỳ.',
  },
  reports: {
    title: 'Báo Cáo & Thống Kê Kinh Doanh',
    desc: 'Biểu đồ doanh thu theo ngày/tháng, tỷ lệ hàng bán thành công và phân tích sản phẩm bán chạy.',
  },
  settings: {
    title: 'Cấu Hình Hệ Thống Cửa Hàng',
    desc: 'Thiết lập vai trò và quyền sử dụng các chức năng trong hệ thống.',
  },
  accounts: {
    title: 'Quản lý tài khoản',
    desc: 'Danh sách tài khoản và phân quyền nhân sự.',
  },
};

export const ShopDashboardPage: React.FC<ShopDashboardPageProps> = ({ initialTab = 'pos' }) => {
  const { user, logout, hasPermission, hasRole } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const getTabFromPath = (): ShopNavId => screenByPath[location.pathname] ?? initialTab;

  const [activeTab, setActiveTab] = useState<ShopNavId>(getTabFromPath());
  const [logoutError, setLogoutError] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setActiveTab(getTabFromPath());
  }, [location.pathname]);

  const handleNavigate = (item: ShopNavItem) => {
    setActiveTab(item.id);
    navigate(item.href);
  };

  const currentTabInfo = tabTitles[activeTab];
  const canOpenScreen = (id: ShopNavId) => {
    if (id === 'dashboard') return true;
    if (id === 'expiry' && hasRole('Admin')) return true;
    const required = screenRequirements[id];
    return hasPermission(screenPermissions[id]) && (!required || hasPermission(required));
  };
  const allowedItems = screenOrder.filter(canOpenScreen);
  const defaultScreen = allowedItems.length > 0 ? screenPaths[allowedItems[0]] : '/unauthorized';
  if (!Object.hasOwn(screenByPath, location.pathname)) {
    return <Navigate to="/unauthorized" replace />;
  }
  if (!canOpenScreen(activeTab)) {
    return <Navigate to={location.pathname === '/admin' ? defaultScreen : '/unauthorized'} replace />;
  }

  return (
    <div className={SHOP_FRAME_CLASS}>
      <ShopNavBar
        activeItem={activeTab}
        showAccounts={canOpenScreen('accounts')}
        allowedItems={allowedItems}
        showContractManagement={hasRole('Admin') || hasRole('Manager')}
        onContracts={() => navigate('/shop/contracts')}
        actions={<NotificationBell align="left" placement="above" showLabel />}
        profileName={user?.fullName || user?.email || 'Nhân viên'}
        onNavigate={handleNavigate}
        onProfileClick={() => navigate('/profile')}
        onHome={() => navigate('/')}
        loggingOut={loggingOut}
        onLogout={async () => {
          setLoggingOut(true);
          setLogoutError(false);
          try {
            await logout();
            navigate('/');
          } catch {
            setLogoutError(true);
          } finally {
            setLoggingOut(false);
          }
        }}
      />

      <main className={SHOP_MAIN_CLASS}>
        {activeTab !== 'consignment' && <h1 className="sr-only">{currentTabInfo.title}</h1>}

        {logoutError && <p role="alert" className="mb-4 text-sm text-state-danger">Không thể đăng xuất. Vui lòng thử lại.</p>}
        <CustomerReturnButton />
        <Suspense
          fallback={
            <SkeletonLoading
              variant={
                activeTab === 'dashboard' || activeTab === 'reports'
                  ? 'shop-dashboard'
                  : activeTab === 'pos'
                    ? 'shop-pos'
                    : activeTab === 'settings'
                      ? 'permissions'
                      : 'shop-table'
              }
              label="Đang tải..."
            />
          }
        >
        {activeTab === 'dashboard' ? <ShopOverviewDashboard /> : activeTab === 'customers' ? <CustomerManagement /> : activeTab === 'accounts' ? <AccountManagement /> : activeTab === 'consignment' ? <AppointmentManagement /> : activeTab === 'inventory' ? <InventoryManagement /> : activeTab === 'catalogs' ? <CatalogManagement /> : activeTab === 'withdrawals' ? <StaffEarlyWithdrawalsPage /> : activeTab === 'expiry' ? <ExpiryProcessingPage /> : activeTab === 'buyout' ? <BuyoutManagement /> : activeTab === 'pos' ? <PosPage /> : activeTab === 'settings' ? <SystemSettingsWorkspace /> : activeTab === 'incidents' ? <IncidentManagement /> : activeTab === 'settlement' ? <SettlementManagement /> : activeTab === 'reports' ? <ReportsDashboard /> : <div className="flex flex-col gap-6">
          <PageHeaderCard
            icon={activeTab === 'customers' ? <Users size={24} aria-hidden="true" /> : <BarChart3 size={24} aria-hidden="true" />}
            title={currentTabInfo.title}
            description={currentTabInfo.desc}
          />
          <Card className="p-6">
            <div className="rounded-xl border border-dashed border-border bg-surface-default p-8 text-center">
              <p className="text-sm font-semibold text-ink">
                Mô-đun {currentTabInfo.title} đang hoạt động trong phiên bản {user?.roles?.join('/')} .
              </p>
              <p className="mt-2 text-xs text-muted">
                Dữ liệu được xác thực an toàn qua phiên HttpOnly cookie và bảo vệ CSRF.
              </p>
            </div>
          </Card>
        </div>}
        </Suspense>
      </main>
    </div>
  );
};
