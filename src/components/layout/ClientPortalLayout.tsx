import { useState, type ReactNode } from 'react';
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
} from 'lucide-react';
import { getFirebaseServices } from '../../lib/firebase';
import { useTheme } from '../../store/themeStore';
import { useClientPortal } from '../../store/clientPortalStore';
import { useAuthRole } from '../../store/authRoleStore';
import { cn } from '../../lib/cn';
import { Button } from '../ui/Button';

const NAV_ITEMS = [
  { to: '/client/dashboard', label: 'Dashboard', icon: Home, end: true },
  { to: '/portal/videos', label: 'My Videos', icon: Film },
  { to: '/portal/submit', label: 'Submit Footage', icon: UploadCloud },
  { to: '/portal/approvals', label: 'Pending Approval', icon: CheckSquare, badge: 'approvals' as const },
  { to: '/portal/calendar', label: 'Content Calendar', icon: CalendarDays },
  { to: '/portal/published', label: 'Published Videos', icon: Youtube },
  { to: '/portal/invoices', label: 'My Invoices', icon: FileText },
  { to: '/portal/payments', label: 'Payment History', icon: CreditCard },
  { to: '/portal/notifications', label: 'Notifications', icon: Bell, badge: 'notifs' as const },
  { to: '/portal/profile', label: 'Profile', icon: User },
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
  const { client, videos, notifications, settings, linkedChannels } = useClientPortal();
  const { account, clientId, setActiveClientId } = useAuthRole();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const approvalCount = videos.filter((v) => v.status === 'awaiting_approval').length;
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const title =
    TITLES[location.pathname] ??
    (location.pathname.startsWith('/portal/videos/') ? 'Video Details' : 'Client Workspace');

  const handleLogout = async () => {
    const { auth } = getFirebaseServices();
    if (auth) await signOut(auth);
  };

  const navContent = (
    <div className="flex h-full flex-col bg-[var(--sidebar-bg)] text-[var(--sidebar-text)] border-r border-[var(--sidebar-border)]">
      <div className="flex h-16 shrink-0 items-center justify-between px-4 border-b border-[var(--sidebar-border)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#2563eb] text-white">
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold text-white leading-tight">
              {settings.businessName || 'Client Portal'}
            </p>
            <p className="truncate text-[11px] text-[var(--sidebar-text-muted)] leading-tight">
              {client?.channelName || 'Creator Workspace'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close menu"
          className="lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-[7px] text-[var(--sidebar-text-muted)] hover:bg-[var(--sidebar-hover)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Channel Switcher — shown ONLY when creator owns 2+ linked YouTube channels */}
      {linkedChannels.length > 1 && (
        <div className="shrink-0 border-b border-[var(--sidebar-border)] px-3 py-3">
          <label
            htmlFor="portal-channel-switcher"
            className="mb-1.5 flex items-center gap-1.5 px-1 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--sidebar-text-muted)]"
          >
            <Layers className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
            Channel ({linkedChannels.length})
          </label>
          <select
            id="portal-channel-switcher"
            aria-label="Switch YouTube channel"
            value={clientId ?? ''}
            onChange={(e) => {
              setActiveClientId(e.target.value);
              setMobileOpen(false);
            }}
            className="h-9 w-full rounded-[7px] border border-white/15 bg-white/[0.06] px-2.5 text-[12.5px] font-medium text-white focus:border-[#3b82f6] focus:outline-none focus:ring-2 focus:ring-[#3b82f6]/35"
          >
            {linkedChannels.map((ch) => (
              <option key={ch.id} value={ch.id} className="bg-[#0f172a] text-white">
                {ch.channelName}
              </option>
            ))}
          </select>
        </div>
      )}

      <nav aria-label="Client portal navigation" className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-0.5">
          {NAV_ITEMS.map((item) => {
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
                      'flex items-center justify-between gap-2 rounded-[7px] px-2.5 py-2 text-[13.5px] font-medium transition-colors',
                      isActive
                        ? 'bg-[#2563eb] text-white'
                        : 'text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover)] hover:text-white',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className={cn('h-[17px] w-[17px] shrink-0', isActive ? 'text-white' : 'text-[var(--sidebar-text-muted)]')} aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {count > 0 && (
                        <span className={cn('inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums', isActive ? 'bg-white/20 text-white' : 'bg-[#d97706]/25 text-[#fcd34d]')}>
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
      </nav>

      <div className="shrink-0 border-t border-[var(--sidebar-border)] p-3">
        <div className="flex items-center gap-2.5 rounded-[8px] bg-white/[0.04] px-2.5 py-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1e293b] text-[12px] font-semibold text-white">
            {(client?.name || account?.displayName || 'C').slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-medium text-white leading-tight">
              {client?.name || account?.displayName}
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

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-[240px]">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setMobileOpen(false)} aria-hidden="true" />
          <aside className="relative z-10 h-full w-[260px] max-w-[85vw]">{navContent}</aside>
        </div>
      )}

      <div className="flex min-h-dvh flex-col lg:pl-[240px]">
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[var(--border-default)] bg-[var(--bg-surface)]/95 px-4 sm:px-6 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-[var(--border-default)]"
            >
              <Menu className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
            <h1 className="truncate text-[17px] font-semibold text-[var(--text-primary)]">{title}</h1>
          </div>
          <Button variant="secondary" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
            {theme === 'light' ? <Moon className="h-4 w-4" aria-hidden="true" /> : <Sun className="h-4 w-4" aria-hidden="true" />}
          </Button>
        </header>

        <main className="flex-1 px-4 py-5 sm:px-6 sm:py-6 max-w-[1280px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
