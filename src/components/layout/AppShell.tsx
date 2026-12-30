import { useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { GlobalSearchModal } from './GlobalSearchModal';
import { useDataStore } from '../../store/dataStore';
import { selectDashboardMetrics } from '../../store/selectors';

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/admin/dashboard': 'Dashboard',
  '/clients': 'Clients',
  '/videos': 'Video Management',
  '/calendar': 'Content Calendar',
  '/services': 'Services & Pricing',
  '/invoices': 'Invoices',
  '/payments': 'Payments',
  '/reports': 'Reports',
  '/settings': 'Settings',
};

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { state } = useDataStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const metrics = selectDashboardMetrics(state);
  const title =
    ROUTE_TITLES[location.pathname] ??
    (location.pathname.startsWith('/clients/')
      ? 'Client Workspace'
      : location.pathname.startsWith('/videos/')
        ? 'Video Workspace'
        : location.pathname.startsWith('/invoices/')
          ? 'Invoice Preview'
          : 'FrameBill Studio');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[70] focus:rounded-[8px] focus:bg-[var(--accent-primary)] focus:px-3 focus:py-2 focus:text-[13px] focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      <Sidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        overdueCount={metrics.overdueInvoicesCount}
        approvalCount={metrics.videosAwaitingApproval}
      />

      <div className="flex min-h-dvh flex-col lg:pl-[244px]">
        <Topbar
          title={title}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
        />
        <main id="main-content" className="flex-1 px-4 py-5 sm:px-6 sm:py-6 max-w-[1440px] w-full mx-auto">
          <div key={location.pathname} className="page-enter">
            {children}
          </div>
        </main>
      </div>

      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
