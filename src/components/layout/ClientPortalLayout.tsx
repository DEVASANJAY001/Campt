import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import {
  Home,
  Film,
  UploadCloud,
  CheckSquare,
  CalendarDays,
  Youtube,
  FileText,
  CreditCard,
  Bell,
  User,
  Menu,
  X,
  LogOut,
  Moon,
  Sun,
  Play,
  Layers,
  ChevronDown,
  Check,
} from 'lucide-react';
import { getFirebaseServices } from '../../lib/firebase';
import { useTheme } from '../../store/themeStore';
import { useClientPortal } from '../../store/clientPortalStore';
import { useAuthRole } from '../../store/authRoleStore';
import { formatINR } from '../../lib/money';
import { cn } from '../../lib/cn';
import { Button } from '../ui/Button';

interface PortalNavItem {
  to: string;
  label: string;
  icon: typeof Home;
  end?: boolean;
  badge?: 'approvals' | 'notifs';
}

interface PortalNavGroup {
  label: string;
  items: PortalNavItem[];
}

const NAV_GROUPS: PortalNavGroup[] = [
  {
    label: 'Workspace',
    items: [
      { to: '/client/dashboard', label: 'Dashboard', icon: Home, end: true },
      { to: '/portal/videos', label: 'My Videos', icon: Film },
      { to: '/portal/submit', label: 'Submit Footage', icon: UploadCloud },
      { to: '/portal/approvals', label: 'Pending Approval', icon: CheckSquare, badge: 'approvals' },
      { to: '/portal/calendar', label: 'Content Calendar', icon: CalendarDays },
      { to: '/portal/published', label: 'Published Videos', icon: Youtube },
    ],
  },
  {
    label: 'Billing',
    items: [
      { to: '/portal/invoices', label: 'My Invoices', icon: FileText },
      { to: '/portal/payments', label: 'Payment History', icon: CreditCard },
    ],
  },
  {
    label: 'Account',
    items: [
      { to: '/portal/notifications', label: 'Notifications', icon: Bell, badge: 'notifs' },
      { to: '/portal/profile', label: 'Profile', icon: User },
    ],
  },
];

const TITLES: Record<string, string> = {
  '/client/dashboard': 'Client Dashboard',
  '/portal': 'Client Dashboard',
  '/portal/videos': 'My Videos',
  '/portal/submit': 'Submit Footage',
  '/portal/approvals': 'Pending Approval',
  '/portal/calendar': 'Content Calendar',
  '/portal/published': 'Published Videos',
  '/portal/invoices': 'My Invoices',
  '/portal/payments': 'Payment History',
  '/portal/notifications': 'Notifications',
  '/portal/profile': 'Profile & Account',
};

export function ClientPortalLayout({ children }: { children: ReactNode }) {
  const { theme, toggleTheme } = useTheme();
  const { client, videos, notifications, settings, linkedChannels, channelsSummary } = useClientPortal();
  const { account, clientId, setActiveClientId } = useAuthRole();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [channelMenuOpen, setChannelMenuOpen] = useState(false);

  const approvalCount = videos.filter((v) => v.status === 'awaiting_approval').length;
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const title =
    TITLES[location.pathname] ??
    (location.pathname.startsWith('/portal/videos/') ? 'Video Details' : 'Client Workspace');

  const mobileTabs = [
    { to: '/client/dashboard', label: 'Home', icon: Home, end: true, count: 0 },
    { to: '/portal/videos', label: 'Videos', icon: Film, end: false, count: 0 },
    { to: '/portal/submit', label: 'Submit', icon: UploadCloud, end: false, count: 0 },
    { to: '/portal/approvals', label: 'Approve', icon: CheckSquare, end: false, count: approvalCount },
    { to: '/portal/invoices', label: 'Billing', icon: FileText, end: false, count: 0 },
  ];

  // Close drawer on route change
  useEffect(() => {
    setMobileOpen(false);
    setChannelMenuOpen(false);
  }, [location.pathname]);

  // Escape key & scroll lock while mobile drawer is open
  useEffect(() => {
    if (!mobileOpen) {
      setChannelMenuOpen(false);
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  const handleLogout = async () => {
    setMobileOpen(false);
    const { auth } = getFirebaseServices();
    if (auth) await signOut(auth);
  };

  const displayInitial = (client?.name || account?.displayName || 'C').slice(0, 1).toUpperCase();
  const displayName = client?.name || account?.displayName || 'Creator';
  const activeChannelName = client?.channelName || linkedChannels[0]?.channelName || 'Creator Workspace';

  const renderDesktopNav = () => (
    <div className="flex h-full flex-col bg-[var(--sidebar-bg)] text-[var(--sidebar-text)] border-r border-[var(--sidebar-border)]">
      <div className="flex h-14 shrink-0 items-center justify-between px-4 border-b border-[var(--sidebar-border)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#2563eb] text-white">
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13.5px] font-semibold text-white leading-tight">
              {settings.businessName || 'Client Portal'}
            </p>
            <p className="truncate text-[11px] text-[var(--sidebar-text-muted)] leading-tight">
              {activeChannelName}
            </p>
          </div>
        </div>
      </div>

      {/* Channel Switcher — shown ONLY when creator owns 2+ linked YouTube channels */}
      {linkedChannels.length > 1 && (
        <div className="shrink-0 border-b border-[var(--sidebar-border)] px-3 py-2.5">
          <label
            htmlFor="portal-channel-switcher"
            className="mb-1 flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--sidebar-text-muted)]"
          >
            <Layers className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
            Channel ({linkedChannels.length})
          </label>
          <select
            id="portal-channel-switcher"
            aria-label="Switch YouTube channel"
            value={clientId ?? ''}
            onChange={(e) => setActiveClientId(e.target.value)}
            className="h-8 w-full rounded-[7px] border border-white/15 bg-white/[0.06] px-2.5 text-[12px] font-medium text-white focus:border-[#3b82f6] focus:outline-none focus:ring-2 focus:ring-[#3b82f6]/35"
          >
            {linkedChannels.map((ch) => (
              <option key={ch.id} value={ch.id} className="bg-[#0f172a] text-white">
                {ch.channelName}
              </option>
            ))}
          </select>
        </div>
      )}

      <nav aria-label="Client portal navigation" className="no-scrollbar flex-1 overflow-y-auto px-2.5 py-2.5 space-y-3">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-2.5 mb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--sidebar-text-muted)]">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const count =
                  item.badge === 'approvals' ? approvalCount : item.badge === 'notifs' ? unreadCount : 0;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center justify-between gap-2 rounded-[7px] px-2.5 py-1.5 text-[13px] font-medium transition-colors',
                          isActive
                            ? 'bg-[#2563eb] text-white'
                            : 'text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover)] hover:text-white',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={cn(
                                'h-4 w-4 shrink-0',
                                isActive ? 'text-white' : 'text-[var(--sidebar-text-muted)]',
                              )}
                              strokeWidth={isActive ? 1.9 : 1.65}
                              aria-hidden="true"
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {count > 0 && (
                            <span
                              className={cn(
                                'inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1.5 text-[10.5px] font-semibold tabular-nums',
                                isActive
                                  ? 'bg-white/20 text-white'
                                  : 'bg-[#d97706]/25 text-[#fcd34d]',
                              )}
                            >
                              {count}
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

      <div className="shrink-0 border-t border-[var(--sidebar-border)] p-2.5">
        <div className="flex items-center gap-2.5 rounded-[8px] bg-white/[0.04] px-2.5 py-1.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1e293b] text-[12px] font-semibold text-white">
            {displayInitial}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-medium text-white leading-tight">
              {displayName}
            </p>
            <p className="truncate text-[11px] text-[var(--sidebar-text-muted)] leading-tight">
              {account?.email}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            aria-label="Sign out"
            title="Sign out"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-[var(--sidebar-text-muted)] hover:bg-[var(--sidebar-hover)] hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  const renderMobileDrawer = () => (
    <div className="flex h-full flex-col bg-[var(--bg-surface)] text-[var(--text-primary)] border-r border-[var(--border-default)] rounded-r-[16px] shadow-2xl pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      {/* Header */}
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 px-4 border-b border-[var(--border-default)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--accent-primary)] text-white">
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[14.5px] font-semibold text-[var(--text-primary)] leading-tight">
              {settings.businessName || 'Client Portal'}
            </p>
            <p className="truncate text-[11.5px] text-[var(--text-muted)] leading-tight">
              {activeChannelName}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] active:bg-[var(--bg-subtle)]"
        >
          <X className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      {/* Compact multi-channel selector (only when 2+ linked channels) */}
      {linkedChannels.length > 1 && (
        <div className="shrink-0 border-b border-[var(--border-default)] px-3.5 py-3">
          <p className="mb-1.5 px-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Active Channel
          </p>
          <button
            type="button"
            aria-expanded={channelMenuOpen}
            onClick={() => setChannelMenuOpen((o) => !o)}
            className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3 py-2 text-left transition-colors active:bg-[var(--bg-subtle)]"
          >
            <span className="flex items-center gap-2 min-w-0">
              <Layers className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" strokeWidth={1.65} aria-hidden="true" />
              <span className="truncate text-[13px] font-semibold text-[var(--text-primary)]">
                {activeChannelName}
              </span>
            </span>
            <span className="flex items-center gap-1.5 shrink-0">
              <span className="rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10.5px] font-medium tabular-nums text-[var(--text-muted)]">
                {linkedChannels.length}
              </span>
              <ChevronDown
                className={cn(
                  'h-4 w-4 text-[var(--text-muted)] transition-transform duration-150',
                  channelMenuOpen && 'rotate-180',
                )}
                aria-hidden="true"
              />
            </span>
          </button>

          {channelMenuOpen && (
            <ul
              role="listbox"
              aria-label="Select YouTube channel"
              className="mt-2 overflow-hidden rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)] divide-y divide-[var(--border-default)]"
            >
              {linkedChannels.map((ch) => {
                const summary = channelsSummary.find((s) => s.clientId === ch.id);
                const selected = ch.id === clientId;
                return (
                  <li key={ch.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        setActiveClientId(ch.id);
                        setChannelMenuOpen(false);
                        setMobileOpen(false);
                      }}
                      className={cn(
                        'flex min-h-[44px] w-full items-center justify-between gap-2.5 px-3 py-2 text-left transition-colors',
                        selected ? 'bg-[var(--accent-soft)]' : 'active:bg-[var(--bg-subtle)]',
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <p className={cn('truncate text-[13px] font-semibold', selected ? 'text-[var(--accent-soft-text)]' : 'text-[var(--text-primary)]')}>
                          {ch.channelName}
                        </p>
                        {summary && (
                          <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                            {summary.pendingApprovals} to approve · {formatINR(summary.outstandingPaise, { compact: true })} due
                          </p>
                        )}
                      </div>
                      {selected && (
                        <Check className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" strokeWidth={2} aria-hidden="true" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* Grouped thumb-friendly navigation */}
      <nav aria-label="Mobile client portal navigation" className="no-scrollbar flex-1 overflow-y-auto px-3 py-3.5 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const count =
                  item.badge === 'approvals' ? approvalCount : item.badge === 'notifs' ? unreadCount : 0;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      onClick={() => setMobileOpen(false)}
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
                          {count > 0 && (
                            <span
                              className={cn(
                                'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums',
                                isActive
                                  ? 'bg-[var(--accent-primary)] text-white'
                                  : 'bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]',
                              )}
                            >
                              {count}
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
            {displayInitial}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-[var(--text-primary)] leading-tight">
              {displayName}
            </p>
            <p className="truncate text-[11.5px] text-[var(--text-muted)] leading-tight">
              {account?.email}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleLogout()}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-[13.5px] font-medium text-[var(--status-danger-text)] transition-colors active:bg-[var(--status-danger-bg)] hover:bg-[var(--status-danger-bg)]/70"
        >
          <LogOut className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-[240px]">
        {renderDesktopNav()}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="drawer-backdrop-in fixed inset-0 bg-slate-950/45 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="drawer-slide-in relative z-10 h-full w-[292px] max-w-[84vw]">
            {renderMobileDrawer()}
          </aside>
        </div>
      )}

      <div className="flex min-h-dvh flex-col lg:pl-[240px]">
        <header className="sticky top-0 z-20 flex h-14 sm:h-16 shrink-0 items-center justify-between gap-2.5 border-b border-[var(--border-default)] bg-[var(--bg-surface)]/95 px-3.5 sm:px-6 backdrop-blur-sm">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[9px] border border-[var(--border-default)] text-[var(--text-primary)] active:bg-[var(--bg-subtle)]"
            >
              <Menu className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-[16px] sm:text-[17px] font-semibold text-[var(--text-primary)] leading-tight">{title}</h1>
              {client?.channelName && (
                <p className="lg:hidden truncate text-[11px] text-[var(--text-muted)] leading-tight">
                  {client.channelName}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <NavLink
              to="/portal/notifications"
              aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              <Bell className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#d97706]" aria-hidden="true" />
              )}
            </NavLink>
            <Button variant="secondary" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
              {theme === 'light' ? <Moon className="h-4 w-4" aria-hidden="true" /> : <Sun className="h-4 w-4" aria-hidden="true" />}
            </Button>
          </div>
        </header>

        <main className="flex-1 px-3.5 py-4 pb-24 sm:px-6 sm:py-6 lg:pb-6 max-w-[1280px] w-full mx-auto">
          {children}
        </main>

        {/* Thumb-zone mobile bottom navigation bar (5 core creator actions) */}
        <nav
          aria-label="Mobile quick navigation"
          className="fixed bottom-0 inset-x-0 z-30 lg:hidden border-t border-[var(--border-default)] bg-[var(--bg-surface)]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
        >
          <ul className="grid grid-cols-5 h-16">
            {mobileTabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <li key={tab.to} className="flex">
                  <NavLink
                    to={tab.to}
                    end={tab.end}
                    className={({ isActive }) =>
                      cn(
                        'relative flex flex-1 flex-col items-center justify-center gap-1 min-h-[44px] text-[10.5px] font-medium transition-colors',
                        isActive
                          ? 'text-[var(--accent-primary)]'
                          : 'text-[var(--text-muted)] active:text-[var(--text-primary)]',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span
                            className="absolute top-0 inset-x-4 h-[2px] rounded-b-full bg-[var(--accent-primary)]"
                            aria-hidden="true"
                          />
                        )}
                        <span className="relative">
                          <Icon className="h-[19px] w-[19px]" strokeWidth={isActive ? 2 : 1.65} aria-hidden="true" />
                          {tab.count > 0 && (
                            <span className="absolute -top-1.5 -right-2 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d97706] px-1 text-[9.5px] font-semibold text-white tabular-nums">
                              {tab.count}
                            </span>
                          )}
                        </span>
                        <span className="leading-none">{tab.label}</span>
                      </>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>
  );
}
