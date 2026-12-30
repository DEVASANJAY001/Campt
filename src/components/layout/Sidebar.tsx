import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Tags,
  CreditCard,
  BarChart3,
  Settings,
  X,
  LogOut,
  Moon,
  Sun,
  Radio,
  AlertTriangle,
  Loader2,
  FlaskConical,
} from 'lucide-react';
import { signOut } from 'firebase/auth';
import { getFirebaseServices } from '../../lib/firebase';
import { cn } from '../../lib/cn';
import { useDataStore } from '../../store/dataStore';
import { useTheme } from '../../store/themeStore';
import { StudioLogo, StudioLogoMark } from '../brand/StudioLogo';
import {
  VectorClientsGroup,
  VectorFilmCut,
  VectorInvoiceRupee,
  VectorScheduleCal,
} from '../brand/StudioIcons';

interface NavGroup {
  label: string;
  items: { to: string; label: string; icon: typeof LayoutDashboard; badgeKey?: 'overdue' | 'approval' }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Operations',
    items: [
      { to: '/clients', label: 'Clients', icon: VectorClientsGroup as unknown as typeof LayoutDashboard },
      { to: '/videos', label: 'Video Management', icon: VectorFilmCut as unknown as typeof LayoutDashboard, badgeKey: 'approval' },
      { to: '/calendar', label: 'Content Calendar', icon: VectorScheduleCal as unknown as typeof LayoutDashboard },
      { to: '/services', label: 'Services & Pricing', icon: Tags },
    ],
  },
  {
    label: 'Finance',
    items: [
      { to: '/invoices', label: 'Invoices', icon: VectorInvoiceRupee as unknown as typeof LayoutDashboard, badgeKey: 'overdue' },
      { to: '/payments', label: 'Payments', icon: CreditCard },
      { to: '/reports', label: 'Reports', icon: BarChart3 },
    ],
  },
  {
    label: 'System',
    items: [{ to: '/settings', label: 'Settings', icon: Settings }],
  },
];

export function Sidebar({
  mobileOpen,
  onCloseMobile,
  overdueCount,
  approvalCount,
}: {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  overdueCount: number;
  approvalCount: number;
}) {
  const { state, firebaseConfigured, isAuthenticated, syncStatus } = useDataStore();
  const { theme, toggleTheme } = useTheme();
  const [drawerRendered, setDrawerRendered] = useState(mobileOpen);
  const [drawerClosing, setDrawerClosing] = useState(false);

  useEffect(() => {
    if (mobileOpen) {
      setDrawerRendered(true);
      setDrawerClosing(false);
      return;
    }
    if (!drawerRendered) return;
    setDrawerClosing(true);
    const timer = window.setTimeout(() => {
      setDrawerRendered(false);
      setDrawerClosing(false);
    }, 160);
    return () => window.clearTimeout(timer);
  }, [mobileOpen, drawerRendered]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen, onCloseMobile]);

  const handleLogout = async () => {
    onCloseMobile();
    const { auth } = getFirebaseServices();
    if (auth) await signOut(auth);
  };

  const adminInitial = (state.settings.adminName || 'A').slice(0, 1).toUpperCase();
  const adminName = state.settings.adminName || 'Admin';
  const trimmedBizName = state.settings.businessName?.trim() || '';
  const customBusinessName =
    trimmedBizName && trimmedBizName !== 'FrameBill Studio' ? trimmedBizName : '';

  const desktopContent = (
    <div className="flex h-full flex-col bg-[var(--sidebar-bg)] text-[var(--sidebar-text)] border-r border-[var(--sidebar-border)]">
      {/* Brand */}
      <div className="flex h-16 shrink-0 items-center justify-between px-4 border-b border-[var(--sidebar-border)]">
        {customBusinessName ? (
          <div className="flex items-center gap-2.5 min-w-0">
            <StudioLogoMark size="sm" />
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold tracking-[-0.02em] leading-tight text-white">
                {customBusinessName}
              </p>
              <p className="truncate text-[11px] text-[var(--sidebar-text-muted)] leading-tight mt-0.5">
                Admin
              </p>
            </div>
          </div>
        ) : (
          <StudioLogo tone="light" size="sm" subtitle="Admin" />
        )}
      </div>

      {/* Navigation */}
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-2.5 mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--sidebar-text-muted)]/85">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const badgeCount =
                  item.badgeKey === 'overdue'
                    ? overdueCount
                    : item.badgeKey === 'approval'
                      ? approvalCount
                      : 0;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.to === '/admin/dashboard'}
                      className={({ isActive }) =>
                        cn(
                          'relative flex items-center justify-between gap-2.5 rounded-[9px] px-3 py-2 text-[13.5px] font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]',
                          isActive
                            ? 'bg-white/[0.1] text-white'
                            : 'text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover)] hover:text-white',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <span
                              className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[#ea580c]"
                              aria-hidden="true"
                            />
                          )}
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={cn(
                                'h-[17px] w-[17px] shrink-0 transition-colors',
                                isActive ? 'text-[#fb923c]' : 'text-[var(--sidebar-text-muted)]',
                              )}
                              strokeWidth={isActive ? 2 : 1.65}
                              aria-hidden="true"
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {badgeCount > 0 && (
                            <span
                              className={cn(
                                'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums',
                                isActive
                                  ? 'bg-[#ea580c]/25 text-[#fed7aa]'
                                  : item.badgeKey === 'overdue'
                                    ? 'bg-[#dc2626]/25 text-[#fca5a5]'
                                    : 'bg-[#d97706]/25 text-[#fcd34d]',
                              )}
                            >
                              {badgeCount}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Admin footer */}
      <div className="shrink-0 border-t border-[var(--sidebar-border)] p-3">
        <div className="flex items-center gap-2.5 rounded-[10px] border border-white/[0.06] bg-white/[0.04] px-2.5 py-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/20 text-[12px] font-semibold text-[#fed7aa]">
            {adminInitial}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-medium text-[#faf8f5] leading-tight">
              {adminName}
            </p>
            <p className="truncate text-[11px] text-[var(--sidebar-text-muted)] leading-tight">
              {state.settings.adminEmail}
            </p>
          </div>
          {firebaseConfigured && isAuthenticated && (
            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] text-[var(--sidebar-text-muted)] transition-colors hover:bg-[var(--sidebar-hover)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  const mobileContent = (
    <div className="flex h-full flex-col bg-[var(--bg-surface)] text-[var(--text-primary)] border-r border-[var(--border-default)] rounded-r-[16px] shadow-2xl pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      {/* Header */}
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 px-4 border-b border-[var(--border-default)]">
        {customBusinessName ? (
          <div className="flex items-center gap-2.5 min-w-0">
            <StudioLogoMark size="sm" />
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold tracking-[-0.02em] leading-tight text-[var(--text-primary)]">
                {customBusinessName}
              </p>
              <p className="truncate text-[11px] text-[var(--text-muted)] leading-tight mt-0.5">
                Admin
              </p>
            </div>
          </div>
        ) : (
          <StudioLogo size="sm" subtitle="Admin" />
        )}
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] active:bg-[var(--bg-subtle)]"
        >
          <X className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      {/* Sync status chip (shown on mobile where Topbar hides it) */}
      <div className="shrink-0 px-3.5 pt-3 pb-1">
        {syncStatus === 'live' ? (
          <div className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#16a34a]/30 bg-[var(--status-success-bg)] px-2.5 text-[11px] font-semibold text-[var(--status-success-text)]">
            <Radio className="h-3 w-3 shrink-0" aria-hidden="true" />
            Live · Real-time
          </div>
        ) : syncStatus === 'connecting' ? (
          <div className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 text-[11px] font-medium text-[var(--text-secondary)]">
            <Loader2 className="h-3 w-3 animate-spin shrink-0" aria-hidden="true" />
            Syncing...
          </div>
        ) : syncStatus === 'error' ? (
          <div className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#dc2626]/30 bg-[var(--status-danger-bg)] px-2.5 text-[11px] font-semibold text-[var(--status-danger-text)]">
            <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
            Sync Error
          </div>
        ) : (
          <div className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#d97706]/30 bg-[var(--status-warning-bg)] px-2.5 text-[11px] font-semibold text-[var(--status-warning-text)]">
            <FlaskConical className="h-3 w-3 shrink-0" aria-hidden="true" />
            Demo Mode
          </div>
        )}
      </div>

      {/* Grouped navigation */}
      <nav aria-label="Mobile admin navigation" className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const badgeCount =
                  item.badgeKey === 'overdue'
                    ? overdueCount
                    : item.badgeKey === 'approval'
                      ? approvalCount
                      : 0;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.to === '/admin/dashboard'}
                      onClick={onCloseMobile}
                      className={({ isActive }) =>
                        cn(
                          'relative flex min-h-[44px] items-center justify-between gap-2.5 rounded-[9px] px-3 text-[14px] font-medium transition-colors',
                          isActive
                            ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                            : 'text-[var(--text-secondary)] active:bg-[var(--bg-subtle)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <span
                              className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full bg-[var(--accent-primary)]"
                              aria-hidden="true"
                            />
                          )}
                          <span className="flex items-center gap-3 min-w-0">
                            <Icon
                              className={cn(
                                'h-[18px] w-[18px] shrink-0',
                                isActive ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]',
                              )}
                              strokeWidth={isActive ? 2 : 1.65}
                              aria-hidden="true"
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {badgeCount > 0 && (
                            <span
                              className={cn(
                                'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums',
                                isActive
                                  ? 'bg-[var(--accent-primary)] text-white'
                                  : item.badgeKey === 'overdue'
                                    ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]'
                                    : 'bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]',
                              )}
                            >
                              {badgeCount}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Sticky mobile footer */}
      <div className="shrink-0 border-t border-[var(--border-default)] bg-[var(--bg-canvas)]/60 p-3.5 space-y-2.5 rounded-br-[16px]">
        <button
          type="button"
          onClick={toggleTheme}
          className="flex min-h-[42px] w-full items-center justify-between rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-[13px] font-medium text-[var(--text-secondary)] active:bg-[var(--bg-subtle)]"
        >
          <span className="flex items-center gap-2.5">
            {theme === 'light' ? (
              <Moon className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.65} aria-hidden="true" />
            ) : (
              <Sun className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.65} aria-hidden="true" />
            )}
            <span>Appearance</span>
          </span>
          <span className="text-[11.5px] font-medium text-[var(--text-muted)] capitalize">
            {theme}
          </span>
        </button>

        <div className="flex items-center gap-2.5 px-1 py-0.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12.5px] font-semibold text-[var(--text-primary)]">
            {adminInitial}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-[var(--text-primary)] leading-tight">
              {adminName}
            </p>
            <p className="truncate text-[11.5px] text-[var(--text-muted)] leading-tight">
              {state.settings.adminEmail}
            </p>
          </div>
        </div>

        {firebaseConfigured && isAuthenticated && (
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-[13.5px] font-medium text-[var(--status-danger-text)] transition-colors active:bg-[var(--status-danger-bg)] hover:bg-[var(--status-danger-bg)]/70"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
            Sign Out
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-[244px]">
        {desktopContent}
      </aside>

      {/* Mobile drawer */}
      {drawerRendered && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className={cn(
              'fixed inset-0 bg-[#0c0a09]/55 backdrop-blur-[2px]',
              drawerClosing ? 'drawer-backdrop-out' : 'drawer-backdrop-in',
            )}
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            className={cn(
              'relative z-10 h-full w-[292px] max-w-[84vw]',
              drawerClosing ? 'drawer-slide-out' : 'drawer-slide-in',
            )}
          >
            {mobileContent}
          </aside>
        </div>
      )}
    </>
  );
}
