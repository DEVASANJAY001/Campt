import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Film,
  CalendarDays,
  Tags,
  FileText,
  CreditCard,
  BarChart3,
  Settings,
  X,
  Play,
  LogOut,
} from 'lucide-react';
import { signOut } from 'firebase/auth';
import { getFirebaseServices } from '../../lib/firebase';
import { cn } from '../../lib/cn';
import { useDataStore } from '../../store/dataStore';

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
      { to: '/clients', label: 'Clients', icon: Users },
      { to: '/videos', label: 'Video Management', icon: Film, badgeKey: 'approval' },
      { to: '/calendar', label: 'Content Calendar', icon: CalendarDays },
      { to: '/services', label: 'Services & Pricing', icon: Tags },
    ],
  },
  {
    label: 'Finance',
    items: [
      { to: '/invoices', label: 'Invoices', icon: FileText, badgeKey: 'overdue' },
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
  const { state, firebaseConfigured, isAuthenticated } = useDataStore();

  const handleLogout = async () => {
    const { auth } = getFirebaseServices();
    if (auth) await signOut(auth);
  };

  const content = (
    <div className="flex h-full flex-col bg-[var(--sidebar-bg)] text-[var(--sidebar-text)] border-r border-[var(--sidebar-border)]">
      {/* Brand */}
      <div className="flex h-16 shrink-0 items-center justify-between px-4 border-b border-[var(--sidebar-border)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#2563eb] text-white">
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold text-white leading-tight">
              {state.settings.businessName || 'Studio Admin'}
            </p>
            <p className="truncate text-[11px] text-[var(--sidebar-text-muted)] leading-tight">
              Admin Console
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-[7px] text-[var(--sidebar-text-muted)] hover:bg-[var(--sidebar-hover)] hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-2.5 mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--sidebar-text-muted)]">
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
                          'flex items-center justify-between gap-2.5 rounded-[7px] px-2.5 py-2 text-[13.5px] font-medium transition-colors duration-150',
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
                                'h-[17px] w-[17px] shrink-0',
                                isActive ? 'text-white' : 'text-[var(--sidebar-text-muted)]',
                              )}
                              aria-hidden="true"
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {badgeCount > 0 && (
                            <span
                              className={cn(
                                'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums',
                                isActive
                                  ? 'bg-white/20 text-white'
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
        <div className="flex items-center gap-2.5 rounded-[8px] bg-white/[0.04] px-2.5 py-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1e293b] text-[12px] font-semibold text-white">
            {(state.settings.adminName || 'A').slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-medium text-white leading-tight">
              {state.settings.adminName || 'Admin'}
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
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-[var(--sidebar-text-muted)] hover:bg-[var(--sidebar-hover)] hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-[244px]">
        {content}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[264px] max-w-[85vw]">{content}</aside>
        </div>
      )}
    </>
  );
}
