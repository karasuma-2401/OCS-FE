import React, { Suspense } from 'react';
import { Routes, Route, Outlet } from 'react-router-dom';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { AuthLayout } from './components/layout/AuthLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { HomePage } from './pages/HomePage';
import { SkeletonLoading } from './components/shared';

const CatalogPage = React.lazy(() => import('./pages/CatalogPage').then((m) => ({ default: m.CatalogPage })));
const ConsignPage = React.lazy(() => import('./pages/ConsignPage').then((m) => ({ default: m.ConsignPage })));
const UIComponentsPage = React.lazy(() => import('./pages/UIComponentsPage').then((m) => ({ default: m.UIComponentsPage })));
const LoginPage = React.lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = React.lazy(() => import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const VerifyOtpPage = React.lazy(() => import('./pages/VerifyOtpPage').then((m) => ({ default: m.VerifyOtpPage })));
const ForgotPasswordPage = React.lazy(() => import('./pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })));
const ShopDashboardPage = React.lazy(() => import('./pages/ShopDashboardPage').then((m) => ({ default: m.ShopDashboardPage })));
const AppointmentSlotsPage = React.lazy(() => import('./pages/AppointmentSlotsPage').then((m) => ({ default: m.AppointmentSlotsPage })));
const UnauthorizedPage = React.lazy(() => import('./pages/UnauthorizedPage').then((m) => ({ default: m.UnauthorizedPage })));
const NotFoundPage = React.lazy(() => import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));
const AppointmentsPage = React.lazy(() => import('./pages/AppointmentsPage').then((m) => ({ default: m.AppointmentsPage })));
const ConsignmentTrackingPage = React.lazy(() => import('./pages/ConsignmentTrackingPage').then((m) => ({ default: m.ConsignmentTrackingPage })));
const CustomerEarlyWithdrawalsPage = React.lazy(() => import('./pages/EarlyWithdrawalsPage').then((m) => ({ default: m.CustomerEarlyWithdrawalsPage })));
const ProfilePage = React.lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const NotificationsPage = React.lazy(() => import('./pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage })));
const ReceptionPage = React.lazy(() => import('./pages/ReceptionPage').then((m) => ({ default: m.ReceptionPage })));
const BuyoutReceptionPage = React.lazy(() => import('./pages/BuyoutReceptionPage').then((m) => ({ default: m.BuyoutReceptionPage })));
const ContractIntakePage = React.lazy(() => import('./pages/ContractIntakePage').then((m) => ({ default: m.ContractIntakePage })));
const ContractListPage = React.lazy(() => import('./pages/ContractDocumentsPage').then((m) => ({ default: m.ContractListPage })));
const ContractPdfPage = React.lazy(() => import('./pages/ContractDocumentsPage').then((m) => ({ default: m.ContractPdfPage })));
const ContractTemplatePage = React.lazy(() => import('./pages/ContractTemplatePage').then((m) => ({ default: m.ContractTemplatePage })));
const BarcodePrintPage = React.lazy(() => import('./pages/BarcodePrintPage').then((m) => ({ default: m.BarcodePrintPage })));
const ProductRailPreviewPage = React.lazy(() => import('./pages/ProductRailPreviewPage'));

const CustomerLayout: React.FC = () => {
  return (
    <div className={`
      landing bg-[#f9f7f8] font-sans text-[#28252e] [&_a]:no-underline [&_a:focus-visible]:outline-2
      [&_a:focus-visible]:outline-offset-4 [&_a:focus-visible]:outline-[#bd6b8a]
      [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-4
      [&_button:focus-visible]:outline-[#bd6b8a] [&_h2]:mt-3 [&_h2]:text-[clamp(1.7rem,2.8vw,2.55rem)]
      [&_h2]:leading-[1.16] [&_h2]:font-bold [&_h2]:tracking-[-.045em] motion-reduce:[&_*]:!duration-[0.01ms]
      customer-layout flex min-h-screen flex-col
    `}>
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
};

export default function App() {
  return (
    <Suspense fallback={<SkeletonLoading variant="page" label="Đang tải trang..." className="p-6" />}>
      <Routes>
      <Route path="/" element={<HomePage />} />

      {/* Public Customer Layout routes */}
      <Route element={<CustomerLayout />}>
        <Route path="/catalog" element={<CatalogPage />} />
        <Route path="/explore" element={<CatalogPage />} />
        <Route path="/consign" element={<ConsignPage />} />
        <Route path="/appointments" element={<ProtectedRoute allowedRoles={['Customer']}><AppointmentsPage /></ProtectedRoute>} />
        <Route path="/my-consignments" element={<ProtectedRoute allowedRoles={['Customer']}><ConsignmentTrackingPage /></ProtectedRoute>} />
        <Route path="/my-withdrawals" element={<ProtectedRoute allowedRoles={['Customer']}><CustomerEarlyWithdrawalsPage /></ProtectedRoute>} />
        <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />
      </Route>

      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify-otp" element={<VerifyOtpPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>

      {/* UI Components Kit preview */}
      <Route path="/ui-components" element={<UIComponentsPage />} />
      <Route path="/ui-components/product-rail-gallery" element={<React.Suspense fallback={<SkeletonLoading variant="page" label="Đang tải thư viện sản phẩm..." className="p-6" />}><ProductRailPreviewPage /></React.Suspense>} />

      {/* Protected Shop / Admin routes */}
      <Route path="/shop/notifications" element={<ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}><NotificationsPage /></ProtectedRoute>} />
      <Route path="/admin/notifications" element={<ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}><NotificationsPage /></ProtectedRoute>} />
      <Route path="/shop/reception/buyout/new" element={<ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}><BuyoutReceptionPage /></ProtectedRoute>} />
      <Route path="/shop/reception/new" element={<ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}><ReceptionPage /></ProtectedRoute>} />
      <Route path="/shop/contracts/new" element={<ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}><ContractIntakePage /></ProtectedRoute>} />
      <Route path="/shop/appointment-slots" element={<ProtectedRoute allowedRoles={['Admin', 'Manager']}><AppointmentSlotsPage /></ProtectedRoute>} />
      <Route path="/shop/contracts/template" element={<ProtectedRoute allowedRoles={['Admin', 'Manager']}><ContractTemplatePage /></ProtectedRoute>} />
      <Route path="/shop/contracts" element={<ProtectedRoute allowedRoles={['Admin', 'Manager']}><ContractListPage /></ProtectedRoute>} />
      <Route path="/shop/contracts/:id" element={<ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}><ContractPdfPage /></ProtectedRoute>} />
      <Route path="/shop/inventory/barcode" element={<ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}><BarcodePrintPage /></ProtectedRoute>} />
      <Route path="/shop/inventory/expiry" element={<ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}><ShopDashboardPage initialTab="expiry" /></ProtectedRoute>} />
      <Route path="/shop/products/barcode" element={<ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}><BarcodePrintPage /></ProtectedRoute>} />
      <Route path="/admin/accounts" element={<ProtectedRoute allowedRoles={['Admin', 'Manager']}><ShopDashboardPage initialTab="accounts" /></ProtectedRoute>} />
      <Route path="/shop/accounts" element={<ProtectedRoute allowedRoles={['Admin', 'Manager']}><ShopDashboardPage initialTab="accounts" /></ProtectedRoute>} />
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}>
            <ShopDashboardPage initialTab="reports" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/pos"
        element={
          <ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}>
            <ShopDashboardPage initialTab="pos" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/products"
        element={
          <ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}>
            <ShopDashboardPage initialTab="inventory" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/*"
        element={
          <ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}>
            <ShopDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/shop/*"
        element={
          <ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}>
            <ShopDashboardPage />
          </ProtectedRoute>
        }
      />

      {/* 404 Catch-All */}
      <Route element={<CustomerLayout />}>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      </Routes>
    </Suspense>
  );
}
