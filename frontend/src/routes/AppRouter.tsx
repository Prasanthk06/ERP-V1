import React, { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { ProtectedAdminRoute } from '@/components/dashboard/ProtectedAdminRoute';
import { AdminLayout } from '@/components/dashboard/AdminLayout';
import { HomePage } from '@/pages/public/HomePage';
import { InvoicePage } from '@/pages/invoice/InvoicePage';

const AboutPage = lazy(() =>
  import('@/pages/public/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const CheckoutPage = lazy(() =>
  import('@/pages/checkout/CheckoutPage').then((m) => ({ default: m.CheckoutPage }))
);
const PaymentStatusPage = lazy(() =>
  import('@/pages/payment/PaymentStatusPage').then((m) => ({ default: m.PaymentStatusPage }))
);
const ChatbotPage = lazy(() =>
  import('@/pages/chatbot/ChatbotPage').then((m) => ({ default: m.ChatbotPage }))
);
const AdminLoginPage = lazy(() =>
  import('@/pages/admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const AdminDashboardPage = lazy(() =>
  import('@/pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminCustomersPage = lazy(() =>
  import('@/pages/admin/AdminCustomersPage').then((m) => ({ default: m.AdminCustomersPage }))
);
const AdminServicesPage = lazy(() =>
  import('@/pages/admin/AdminServicesPage').then((m) => ({ default: m.AdminServicesPage }))
);
const AdminEmployeesPage = lazy(() =>
  import('@/pages/admin/AdminEmployeesPage').then((m) => ({ default: m.AdminEmployeesPage }))
);
const SuperTechEmployeesPage = lazy(() =>
  import('@/pages/admin/SuperTechEmployeesPage').then((m) => ({ default: m.SuperTechEmployeesPage }))
);
const AdminOrdersPage = lazy(() =>
  import('@/pages/admin/AdminOrdersPage').then((m) => ({ default: m.AdminOrdersPage }))
);
const AdminPaymentsPage = lazy(() =>
  import('@/pages/admin/AdminPaymentsPage').then((m) => ({ default: m.AdminPaymentsPage }))
);
const AdminOnboardingPage = lazy(() =>
  import('@/pages/admin/AdminOnboardingPage').then((m) => ({ default: m.AdminOnboardingPage }))
);
const AdminConversationsPage = lazy(() =>
  import('@/pages/admin/AdminConversationsPage').then((m) => ({ default: m.AdminConversationsPage }))
);
const AdminSettingsPage = lazy(() =>
  import('@/pages/admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage }))
);
const NotFoundPage = lazy(() =>
  import('@/pages/public/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);

export const AppRouter: React.FC = () => {
  return (
    <Suspense fallback={<LoadingSpinner fullScreen label="Loading Lin and S Corporation..." />}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/payment/status" element={<PaymentStatusPage />} />
        <Route path="/chat" element={<ChatbotPage />} />
        <Route path="/invoice/:token"element={<InvoicePage />}/>

        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/employee/login" element={<AdminLoginPage />} />
        <Route path="/technician/login" element={<Navigate to="/employee/login" replace />} />
        <Route path="/super-tech/login" element={<AdminLoginPage />} />

        {/* Shared Portal Shell (Employee, Admin, Super Technician) */}
        <Route element={<ProtectedAdminRoute />}>
          <Route element={<AdminLayout />}>
            <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="/employee/dashboard" element={<AdminDashboardPage />} />
            <Route element={<ProtectedAdminRoute allowedRoles={['AGENT']} />}>
              <Route path="/employee/customers" element={<AdminCustomersPage />} />
            </Route>
            <Route path="/technician/dashboard" element={<Navigate to="/employee/dashboard" replace />} />
            <Route path="/super-tech/dashboard" element={<AdminDashboardPage />} />
            <Route path="/super-tech/customers" element={<AdminCustomersPage />} />
            <Route element={<ProtectedAdminRoute allowedRoles={['SUPER_TECHNICIAN']} />}>
              <Route path="/super-tech/employees" element={<SuperTechEmployeesPage />} />
              <Route path="/super-tech/settings" element={<AdminSettingsPage />} />
            </Route>
            <Route path="/admin/conversations" element={<AdminConversationsPage />} />

            {/* Admin-Only Complete Platform Access */}
            <Route element={<ProtectedAdminRoute allowedRoles={['ADMIN']} />}>
              <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
              <Route path="/admin/customers" element={<AdminCustomersPage />} />
              <Route path="/admin/services" element={<AdminServicesPage />} />
              <Route path="/admin/employees" element={<AdminEmployeesPage />} />
              <Route path="/admin/orders" element={<AdminOrdersPage />} />
              <Route path="/admin/payments" element={<AdminPaymentsPage />} />
              <Route path="/admin/onboarding" element={<AdminOnboardingPage />} />
              <Route path="/admin/settings" element={<AdminSettingsPage />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
};
