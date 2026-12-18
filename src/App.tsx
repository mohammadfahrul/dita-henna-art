import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { ToastProvider } from '@/context/ToastContext';
import { SplashScreen } from '@/components/common/SplashScreen';

// Layouts
import { PublicLayout } from '@/layouts/PublicLayout';
import { AdminLayout } from '@/layouts/AdminLayout';

// Public Pages
import { HomePage } from '@/pages/public/HomePage';
import { AboutPage } from '@/pages/public/AboutPage';
import { PortfolioPage } from '@/pages/public/PortfolioPage';
import { PackagesPage } from '@/pages/public/PackagesPage';
import { PackageDetailPage } from '@/pages/public/PackageDetailPage';
import { AdditionalServicesPage } from '@/pages/public/AdditionalServicesPage';
import { ContactPage } from '@/pages/public/ContactPage';
import { BookingPage } from '@/pages/public/BookingPage';
import { BookingSuccessPage } from '@/pages/public/BookingSuccessPage';
import { BookingStatusLookupPage } from '@/pages/public/BookingStatusLookupPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

// Admin Pages
import { AdminLoginPage } from '@/pages/admin/AdminLoginPage';
import { DashboardOverviewPage } from '@/pages/admin/DashboardOverviewPage';
import { BookingListPage } from '@/pages/admin/BookingListPage';
import { BookingDetailPage } from '@/pages/admin/BookingDetailPage';
import { CalendarPage } from '@/pages/admin/CalendarPage';
import { CustomerListPage } from '@/pages/admin/CustomerListPage';
import { PaymentListPage } from '@/pages/admin/PaymentListPage';
import { EntitlementListPage } from '@/pages/admin/EntitlementListPage';
import { PackagesManagementPage } from '@/pages/admin/PackagesManagementPage';
import { ServicesManagementPage } from '@/pages/admin/ServicesManagementPage';
import { PortfolioManagementPage } from '@/pages/admin/PortfolioManagementPage';
import { SystemSettingsPage } from '@/pages/admin/SystemSettingsPage';
import { NotificationsPage } from '@/pages/admin/NotificationsPage';
import { AdminsManagementPage } from '@/pages/admin/AdminsManagementPage';
import { AuditLogsPage } from '@/pages/admin/AuditLogsPage';
import { ReviewsManagementPage } from '@/pages/admin/ReviewsManagementPage';

export function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <SplashScreen />
        <BrowserRouter>
          <Routes>
            {/* Public Website Routes */}
            <Route path="/" element={<PublicLayout />}>
              <Route index element={<HomePage />} />
              <Route path="about" element={<AboutPage />} />
              <Route path="portfolio" element={<PortfolioPage />} />
              <Route path="packages" element={<PackagesPage />} />
              <Route path="packages/:slug" element={<PackageDetailPage />} />
              <Route path="additional-services" element={<AdditionalServicesPage />} />
              <Route path="contact" element={<ContactPage />} />
              <Route path="booking" element={<BookingPage />} />
              <Route path="booking/success/:code" element={<BookingSuccessPage />} />
              <Route path="booking/status" element={<BookingStatusLookupPage />} />
              <Route path="404" element={<NotFoundPage />} />
            </Route>

            {/* Admin Authentication */}
            <Route path="/admin/login" element={<AdminLoginPage />} />

            {/* Admin Dashboard Protected Routes */}
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="dashboard" element={<DashboardOverviewPage />} />
              <Route path="bookings" element={<BookingListPage />} />
              <Route path="bookings/:id" element={<BookingDetailPage />} />
              <Route path="calendar" element={<CalendarPage />} />
              <Route path="customers" element={<CustomerListPage />} />
              <Route path="payments" element={<PaymentListPage />} />
              <Route path="entitlements" element={<EntitlementListPage />} />
              <Route path="packages" element={<PackagesManagementPage />} />
              <Route path="services" element={<ServicesManagementPage />} />
              <Route path="portfolio" element={<PortfolioManagementPage />} />
              <Route path="reviews" element={<ReviewsManagementPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="admins" element={<AdminsManagementPage />} />
              <Route path="audit-logs" element={<AuditLogsPage />} />
              <Route path="settings" element={<SystemSettingsPage />} />
            </Route>

            {/* Catch-all */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
