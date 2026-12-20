import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { ThemeProvider } from './store/themeStore';
import { AuthRoleProvider, useAuthRole } from './store/authRoleStore';
import { DataStoreProvider } from './store/dataStore';
import { ClientPortalProvider } from './store/clientPortalStore';
import { ToastProvider } from './components/ui/Toast';
import { AppShell } from './components/layout/AppShell';
import { ClientPortalLayout } from './components/layout/ClientPortalLayout';
import { LiveAuthGate } from './components/auth/LiveAuthGate';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { AccountPendingPage } from './pages/auth/AccountPendingPage';
import { AccessDeniedPage } from './pages/auth/AccessDeniedPage';

// Admin routes (code-split)
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const ClientsPage = lazy(() => import('./pages/ClientsPage').then((m) => ({ default: m.ClientsPage })));
const ClientDetailPage = lazy(() => import('./pages/ClientDetailPage').then((m) => ({ default: m.ClientDetailPage })));
const VideosPage = lazy(() => import('./pages/VideosPage').then((m) => ({ default: m.VideosPage })));
const VideoDetailPage = lazy(() => import('./pages/VideoDetailPage').then((m) => ({ default: m.VideoDetailPage })));
const CalendarPage = lazy(() => import('./pages/CalendarPage').then((m) => ({ default: m.CalendarPage })));
const ServicesPage = lazy(() => import('./pages/ServicesPage').then((m) => ({ default: m.ServicesPage })));
const InvoicesPage = lazy(() => import('./pages/InvoicesPage').then((m) => ({ default: m.InvoicesPage })));
const InvoiceDetailPage = lazy(() => import('./pages/InvoiceDetailPage').then((m) => ({ default: m.InvoiceDetailPage })));
const PaymentsPage = lazy(() => import('./pages/PaymentsPage').then((m) => ({ default: m.PaymentsPage })));
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));

// Client Portal routes (code-split)
const PortalDashboardPage = lazy(() => import('./pages/portal/PortalDashboardPage').then((m) => ({ default: m.PortalDashboardPage })));
const PortalVideosPage = lazy(() => import('./pages/portal/PortalVideosPage').then((m) => ({ default: m.PortalVideosPage })));
const PortalVideoDetailPage = lazy(() => import('./pages/portal/PortalVideoDetailPage').then((m) => ({ default: m.PortalVideoDetailPage })));
const PortalSubmitFootagePage = lazy(() => import('./pages/portal/PortalSubmitFootagePage').then((m) => ({ default: m.PortalSubmitFootagePage })));
const PortalApprovalsPage = lazy(() => import('./pages/portal/PortalApprovalsPage').then((m) => ({ default: m.PortalApprovalsPage })));
const PortalCalendarPage = lazy(() => import('./pages/portal/PortalCalendarPage').then((m) => ({ default: m.PortalCalendarPage })));
const PortalPublishedPage = lazy(() => import('./pages/portal/PortalPublishedPage').then((m) => ({ default: m.PortalPublishedPage })));
const PortalInvoicesPage = lazy(() => import('./pages/portal/PortalInvoicesPage').then((m) => ({ default: m.PortalInvoicesPage })));
const PortalPaymentsPage = lazy(() => import('./pages/portal/PortalPaymentsPage').then((m) => ({ default: m.PortalPaymentsPage })));
const PortalNotificationsPage = lazy(() => import('./pages/portal/PortalNotificationsPage').then((m) => ({ default: m.PortalNotificationsPage })));
const PortalProfilePage = lazy(() => import('./pages/portal/PortalProfilePage').then((m) => ({ default: m.PortalProfilePage })));

function PageLoader() {
  return (
    <div className="flex items-center justify-center py-20 gap-2 text-[13px] text-[var(--text-muted)]">
      <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-primary)]" aria-hidden="true" />
      Loading view...
    </div>
  );
}

function AdminApp() {
  return (
    <DataStoreProvider>
      <AppShell>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/admin/dashboard" element={<DashboardPage />} />
            <Route path="/" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="/clients" element={<ClientsPage />} />
            <Route path="/clients/:clientId" element={<ClientDetailPage />} />
            <Route path="/videos" element={<VideosPage />} />
            <Route path="/videos/:videoId" element={<VideoDetailPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/invoices" element={<InvoicesPage />} />
            <Route path="/invoices/:invoiceId" element={<InvoiceDetailPage />} />
            <Route path="/payments" element={<PaymentsPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/login" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="/register" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="/account-pending" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="/access-denied" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="/client/*" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="/portal/*" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
          </Routes>
        </Suspense>
      </AppShell>
    </DataStoreProvider>
  );
}

function ClientPortalApp() {
  // Never mounts DataStoreProvider so admin-wide Firestore listeners never run for clients
  return (
    <ClientPortalProvider>
      <ClientPortalLayout>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/client/dashboard" element={<PortalDashboardPage />} />
            <Route path="/portal" element={<Navigate to="/client/dashboard" replace />} />
            <Route path="/" element={<Navigate to="/client/dashboard" replace />} />
            <Route path="/portal/videos" element={<PortalVideosPage />} />
            <Route path="/portal/videos/:videoId" element={<PortalVideoDetailPage />} />
            <Route path="/portal/submit" element={<PortalSubmitFootagePage />} />
            <Route path="/portal/approvals" element={<PortalApprovalsPage />} />
            <Route path="/portal/calendar" element={<PortalCalendarPage />} />
            <Route path="/portal/published" element={<PortalPublishedPage />} />
            <Route path="/portal/invoices" element={<PortalInvoicesPage />} />
            <Route path="/portal/payments" element={<PortalPaymentsPage />} />
            <Route path="/portal/notifications" element={<PortalNotificationsPage />} />
            <Route path="/portal/profile" element={<PortalProfilePage />} />
            <Route path="/login" element={<Navigate to="/client/dashboard" replace />} />
            <Route path="/register" element={<Navigate to="/client/dashboard" replace />} />
            <Route path="/account-pending" element={<Navigate to="/client/dashboard" replace />} />
            <Route path="/access-denied" element={<Navigate to="/client/dashboard" replace />} />
            {/* Clients cannot access admin routes */}
            <Route path="/admin/*" element={<Navigate to="/client/dashboard" replace />} />
            <Route path="/clients/*" element={<Navigate to="/client/dashboard" replace />} />
            <Route path="/settings" element={<Navigate to="/client/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/client/dashboard" replace />} />
          </Routes>
        </Suspense>
      </ClientPortalLayout>
    </ClientPortalProvider>
  );
}

function RoleRouter() {
  const { ready, role } = useAuthRole();

  if (!ready) {
    return <LiveAuthGate loading />;
  }

  if (role === 'unauthenticated') {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  if (role === 'pending') {
    return (
      <Routes>
        <Route path="/account-pending" element={<AccountPendingPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="*" element={<Navigate to="/account-pending" replace />} />
      </Routes>
    );
  }

  if (role === 'deactivated') {
    return (
      <Routes>
        <Route path="/access-denied" element={<AccessDeniedPage />} />
        <Route path="*" element={<Navigate to="/access-denied" replace />} />
      </Routes>
    );
  }

  if (role === 'client') {
    return <ClientPortalApp />;
  }

  return <AdminApp />;
}

export function App() {
  return (
    <ThemeProvider>
      <AuthRoleProvider>
        <ToastProvider>
          <BrowserRouter>
            <RoleRouter />
          </BrowserRouter>
        </ToastProvider>
      </AuthRoleProvider>
    </ThemeProvider>
  );
}

export default App;
