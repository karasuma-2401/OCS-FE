import React, { Suspense } from 'react';
import { Routes, Route, Outlet, useLocation } from 'react-router-dom';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { HomePage } from './pages/HomePage';
import { ErrorBoundary, SkeletonLoading } from './components/shared';
import { ShopRouteSkeleton } from './components/shop/ShopPageSkeleton';
import { lazyWithRetry } from './utils/lazyWithRetry';

const AuthLayout = lazyWithRetry(() => import('./components/layout/AuthLayout').then((m) => ({ default: m.AuthLayout })));

const CatalogPage = lazyWithRetry(() => import('./pages/CatalogPage').then((m) => ({ default: m.CatalogPage })));
const ConsignPage = lazyWithRetry(() => import('./pages/ConsignPage').then((m) => ({ default: m.ConsignPage })));
const UIComponentsPage = lazyWithRetry(() => import('./pages/UIComponentsPage').then((m) => ({ default: m.UIComponentsPage })));
const LoginPage = lazyWithRetry(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazyWithRetry(() => import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const VerifyOtpPage = lazyWithRetry(() => import('./pages/VerifyOtpPage').then((m) => ({ default: m.VerifyOtpPage })));
const ForgotPasswordPage = lazyWithRetry(() => import('./pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })));
const ShopDashboardPage = lazyWithRetry(() => import('./pages/ShopDashboardPage').then((m) => ({ default: m.ShopDashboardPage })));
const AppointmentSlotsPage = lazyWithRetry(() => import('./pages/AppointmentSlotsPage').then((m) => ({ default: m.AppointmentSlotsPage })));
const UnauthorizedPage = lazyWithRetry(() => import('./pages/UnauthorizedPage').then((m) => ({ default: m.UnauthorizedPage })));
const NotFoundPage = lazyWithRetry(() => import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));
const AppointmentsPage = lazyWithRetry(() => import('./pages/AppointmentsPage').then((m) => ({ default: m.AppointmentsPage })));
const ConsignmentTrackingPage = lazyWithRetry(() => import('./pages/ConsignmentTrackingPage').then((m) => ({ default: m.ConsignmentTrackingPage })));
const CustomerEarlyWithdrawalsPage = lazyWithRetry(() => import('./pages/EarlyWithdrawalsPage').then((m) => ({ default: m.CustomerEarlyWithdrawalsPage })));
const ProfilePage = lazyWithRetry(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const NotificationsPage = lazyWithRetry(() => import('./pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage })));
const ReceptionPage = lazyWithRetry(() => import('./pages/ReceptionPage').then((m) => ({ default: m.ReceptionPage })));
const BuyoutReceptionPage = lazyWithRetry(() => import('./pages/BuyoutReceptionPage').then((m) => ({ default: m.BuyoutReceptionPage })));
const ContractIntakePage = lazyWithRetry(() => import('./pages/ContractIntakePage').then((m) => ({ default: m.ContractIntakePage })));
const ContractListPage = lazyWithRetry(() => import('./pages/ContractDocumentsPage').then((m) => ({ default: m.ContractListPage })));
const ContractPdfPage = lazyWithRetry(() => import('./pages/ContractDocumentsPage').then((m) => ({ default: m.ContractPdfPage })));
const ContractTemplatePage = lazyWithRetry(() => import('./pages/ContractTemplatePage').then((m) => ({ default: m.ContractTemplatePage })));
const BarcodePrintPage = lazyWithRetry(() => import('./pages/BarcodePrintPage').then((m) => ({ default: m.BarcodePrintPage })));
const RemoteScannerPage = lazyWithRetry(() => import('./pages/RemoteScannerPage').then((m) => ({ default: m.RemoteScannerPage })));
const ProductRailPreviewPage = lazyWithRetry(() => import('./pages/ProductRailPreviewPage'));

const CustomerLayout: React.FC = () => {
  const location = useLocation();
  return (
    <div className={`
      landing bg-surface-dashboard/50 font-sans text-text-primary [&_a]:no-underline [&_a:focus-visible]:outline-2
      [&_a:focus-visible]:outline-offset-4 [&_a:focus-visible]:outline-brand-pink-focus
      [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-4
      [&_button:focus-visible]:outline-brand-pink-focus motion-reduce:[&_*]:!duration-[0.01ms]
      customer-layout flex min-h-screen flex-col
    `}>
      <Navbar />
      <main className="flex-1">
        <ErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={<SkeletonLoading variant="page" label="Đang tải trang..." className="mx-auto w-[min(calc(100%_-_5rem),1320px)] py-8 max-[850px]:w-[min(calc(100%_-_2.5rem),1320px)]" />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      <Footer />
    </div>
  );
};

const ShopRouteSuspense: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  return (
    <ErrorBoundary resetKey={location.pathname}>
      <Suspense fallback={<ShopRouteSkeleton />}>
        {children}
      </Suspense>
    </ErrorBoundary>
  );
};

export default function App() {
  return (
      <Routes>
      <Route path="/" element={<HomePage />} />

      {/* Public Customer Layout routes */}
      <Route element={<CustomerLayout />}>
        <Route path="/catalog" element={<Suspense fallback={<SkeletonLoading variant="catalog" label="Đang tải danh mục sản phẩm..." />}><CatalogPage /></Suspense>} />
        <Route path="/explore" element={<Suspense fallback={<SkeletonLoading variant="catalog" label="Đang tải danh mục sản phẩm..." />}><CatalogPage /></Suspense>} />
        <Route path="/consign" element={<Suspense fallback={<SkeletonLoading variant="consign" label="Đang tải trang ký gửi..." />}><ConsignPage /></Suspense>} />
        <Route path="/appointments" element={<ProtectedRoute allowedRoles={['Customer']}><AppointmentsPage /></ProtectedRoute>} />
        <Route path="/my-consignments" element={<ProtectedRoute allowedRoles={['Customer']}><ConsignmentTrackingPage /></ProtectedRoute>} />
        <Route path="/my-withdrawals" element={<ProtectedRoute allowedRoles={['Customer']}><CustomerEarlyWithdrawalsPage /></ProtectedRoute>} />
        <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />
      </Route>

      <Route element={<Suspense fallback={<SkeletonLoading variant="page" label="Đang tải..." className="min-h-screen p-6" />}><AuthLayout /></Suspense>}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify-otp" element={<VerifyOtpPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>

      {/* UI Components Kit preview */}
      <Route path="/ui-components" element={<Suspense fallback={<SkeletonLoading variant="page" label="Đang tải thư viện giao diện..." className="p-6" />}><UIComponentsPage /></Suspense>} />
      <Route path="/ui-components/product-rail-gallery" element={<Suspense fallback={<SkeletonLoading variant="rail" label="Đang tải thư viện sản phẩm..." className="p-6" />}><ProductRailPreviewPage /></Suspense>} />

      {/* Mobile remote barcode scanner paired via QR */}
      <Route path="/remote-scan" element={<Suspense fallback={<SkeletonLoading variant="page" label="Đang mở máy quét từ xa..." className="min-h-screen p-6" />}><RemoteScannerPage /></Suspense>} />

      {/* Protected Shop / Admin routes */}
      <Route path="/shop/notifications" element={<ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}><ShopRouteSuspense><NotificationsPage /></ShopRouteSuspense></ProtectedRoute>} />
      <Route path="/admin/notifications" element={<ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}><ShopRouteSuspense><NotificationsPage /></ShopRouteSuspense></ProtectedRoute>} />
      <Route path="/shop/reception/buyout/new" element={<ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}><ShopRouteSuspense><BuyoutReceptionPage /></ShopRouteSuspense></ProtectedRoute>} />
      <Route path="/shop/reception/new" element={<ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}><ShopRouteSuspense><ReceptionPage /></ShopRouteSuspense></ProtectedRoute>} />
      <Route path="/shop/contracts/new" element={<ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}><ShopRouteSuspense><ContractIntakePage /></ShopRouteSuspense></ProtectedRoute>} />
      <Route path="/shop/appointment-slots" element={<ProtectedRoute allowedRoles={['Admin', 'Manager']}><ShopRouteSuspense><AppointmentSlotsPage /></ShopRouteSuspense></ProtectedRoute>} />
      <Route path="/shop/contracts/template" element={<ProtectedRoute allowedRoles={['Admin', 'Manager']}><ShopRouteSuspense><ContractTemplatePage /></ShopRouteSuspense></ProtectedRoute>} />
      <Route path="/shop/contracts" element={<ProtectedRoute allowedRoles={['Admin', 'Manager']}><ShopRouteSuspense><ContractListPage /></ShopRouteSuspense></ProtectedRoute>} />
      <Route path="/shop/contracts/:id" element={<ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}><ShopRouteSuspense><ContractPdfPage /></ShopRouteSuspense></ProtectedRoute>} />
      <Route path="/shop/inventory/barcode" element={<ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}><ShopRouteSuspense><BarcodePrintPage /></ShopRouteSuspense></ProtectedRoute>} />
      <Route path="/shop/inventory/expiry" element={<ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}><ShopRouteSuspense><ShopDashboardPage initialTab="expiry" /></ShopRouteSuspense></ProtectedRoute>} />
      <Route path="/shop/products/barcode" element={<ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}><ShopRouteSuspense><BarcodePrintPage /></ShopRouteSuspense></ProtectedRoute>} />
      <Route path="/admin/accounts" element={<ProtectedRoute allowedRoles={['Admin', 'Manager']}><ShopRouteSuspense><ShopDashboardPage initialTab="accounts" /></ShopRouteSuspense></ProtectedRoute>} />
      <Route path="/shop/accounts" element={<ProtectedRoute allowedRoles={['Admin', 'Manager']}><ShopRouteSuspense><ShopDashboardPage initialTab="accounts" /></ShopRouteSuspense></ProtectedRoute>} />
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}>
            <ShopRouteSuspense>
              <ShopDashboardPage initialTab="reports" />
            </ShopRouteSuspense>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/pos"
        element={
          <ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}>
            <ShopRouteSuspense>
              <ShopDashboardPage initialTab="pos" />
            </ShopRouteSuspense>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/products"
        element={
          <ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}>
            <ShopRouteSuspense>
              <ShopDashboardPage initialTab="inventory" />
            </ShopRouteSuspense>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/*"
        element={
          <ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}>
            <ShopRouteSuspense>
              <ShopDashboardPage />
            </ShopRouteSuspense>
          </ProtectedRoute>
        }
      />
      <Route
        path="/shop/*"
        element={
          <ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}>
            <ShopRouteSuspense>
              <ShopDashboardPage />
            </ShopRouteSuspense>
          </ProtectedRoute>
        }
      />

      {/* 404 Catch-All */}
      <Route element={<CustomerLayout />}>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      </Routes>
  );
}
