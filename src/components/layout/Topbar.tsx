import { useEffect, useRef, useState } from 'react';
import {
  Menu,
  Moon,
  Sun,
  Search,
  FlaskConical,
  Radio,
  AlertTriangle,
  Loader2,
  Plus,
  ChevronDown,
  ArrowUpRight,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useTheme } from '../../store/themeStore';
import { useDataStore } from '../../store/dataStore';
import { Button } from '../ui/Button';
import {
  VectorClientsGroup,
  VectorFilmCut,
  VectorScheduleCal,
  VectorInvoiceRupee,
} from '../brand/StudioIcons';
import { cn } from '../../lib/cn';

const QUICK_ACTIONS = [
  {
    label: 'Add Client',
    description: 'New client account',
    to: '/clients?create=1',
    icon: VectorClientsGroup,
    tint: 'bg-[var(--accent-soft)] text-[var(--accent-soft-text)]',
  },
  {
    label: 'Add Video',
    description: 'Queue video edit',
    to: '/videos?create=1',
    icon: VectorFilmCut,
    tint: 'bg-[var(--status-info-bg)] text-[var(--status-info-text)]',
  },
  {
    label: 'Content Calendar',
    description: 'Upload schedule',
    to: '/calendar',
    icon: VectorScheduleCal,
    tint: 'bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]',
  },
  {
    label: 'Create Invoice',
    description: 'New INR invoice',
    to: '/invoices?create=1',
    icon: VectorInvoiceRupee,
    tint: 'bg-[var(--status-success-bg)] text-[var(--status-success-text)]',
  },
] as const;

export function Topbar({
  title,
  onOpenMobileMenu,
  onOpenSearch,
}: {
  title: string;
  onOpenMobileMenu: () => void;
  onOpenSearch: () => void;
}) {
  const { theme, toggleTheme } = useTheme();
  const { syncStatus, syncError } = useDataStore();
  const navigate = useNavigate();
  const [quickOpen, setQuickOpen] = useState(false);
  const quickRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!quickOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (quickRef.current && !quickRef.current.contains(e.target as Node)) {
        setQuickOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setQuickOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [quickOpen]);

  const handleQuickNavigate = (to: string) => {
    setQuickOpen(false);
    navigate(to);
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-2.5 sm:gap-3 border-b border-[var(--border-default)] bg-[var(--bg-surface)]/90 px-4 sm:px-6 backdrop-blur-md">
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] active:bg-[var(--bg-subtle)] transition-colors"
        >
          <Menu className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
        </button>
        <h1 className="truncate text-[16.5px] sm:text-[18.5px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
          {title}
        </h1>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex h-9 items-center gap-2 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-canvas)]/90 px-2.5 sm:px-3 text-[13px] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-secondary)] transition-colors"
          aria-label="Search clients, videos, and invoices"
        >
          <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden md:inline">Search studio...</span>
          <kbd className="hidden md:inline-flex items-center rounded border border-[var(--border-default)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--text-muted)]">
            Ctrl K
          </kbd>
        </button>

        {/* Handy Quick Create / Jump Dropdown */}
        <div className="relative" ref={quickRef}>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setQuickOpen((prev) => !prev)}
            aria-expanded={quickOpen}
            aria-haspopup="menu"
            aria-label="Quick create or jump to workspace"
            className="h-9 px-2.5 sm:px-3 rounded-[9px]"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
            <span className="hidden sm:inline">Quick Create</span>
            <ChevronDown
              className={cn(
                'h-3.5 w-3.5 shrink-0 opacity-85 transition-transform duration-150',
                quickOpen && 'rotate-180',
              )}
              aria-hidden="true"
            />
          </Button>

          {quickOpen && (
            <div
              role="menu"
              aria-label="Quick create and workspace shortcuts"
              className="popover-in absolute right-0 mt-2 w-[264px] rounded-[14px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-1.5 z-40"
            >
              <div className="px-2.5 py-1.5 border-b border-[var(--border-default)]/80 mb-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--text-muted)]">
                  Quick Create &amp; Jump
                </p>
              </div>
              <div className="space-y-0.5">
                {QUICK_ACTIONS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.to}
                      type="button"
                      role="menuitem"
                      onClick={() => handleQuickNavigate(item.to)}
                      className="group flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left transition-colors hover:bg-[var(--bg-warm-tint)] focus-visible:bg-[var(--bg-warm-tint)]"
                    >
                      <span
                        className={cn(
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] transition-transform duration-150 group-hover:scale-105',
                          item.tint,
                        )}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-semibold text-[var(--text-primary)] leading-tight">
                          {item.label}
                        </span>
                        <span className="block text-[11.5px] text-[var(--text-muted)] truncate mt-0.5">
                          {item.description}
                        </span>
                      </span>
                      <ArrowUpRight
                        className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] opacity-0 group-hover:opacity-100 group-hover:text-[var(--accent-primary)] transition-opacity"
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {syncStatus === 'live' ? (
          <Link
            to="/settings"
            title="Real-time Cloud Firestore connection active"
            className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-full border border-[#16a34a]/35 bg-[var(--status-success-bg)] px-2.5 text-[11.5px] font-semibold text-[var(--status-success-text)] whitespace-nowrap hover:opacity-90 transition-opacity"
          >
            <Radio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Live · Real-time
          </Link>
        ) : syncStatus === 'connecting' ? (
          <span className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 text-[11.5px] font-medium text-[var(--text-secondary)] whitespace-nowrap">
            <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
            Syncing...
          </span>
        ) : syncStatus === 'error' ? (
          <Link
            to="/settings"
            title={syncError || 'Firestore connection error'}
            className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-full border border-[#dc2626]/35 bg-[var(--status-danger-bg)] px-2.5 text-[11.5px] font-semibold text-[var(--status-danger-text)] whitespace-nowrap hover:opacity-90 transition-opacity"
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Sync Error
          </Link>
        ) : (
          <Link
            to="/settings"
            title="Running on local Demo Mode sample data — click to manage"
            className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-full border border-[#d97706]/35 bg-[var(--status-warning-bg)] px-2.5 text-[11.5px] font-semibold text-[var(--status-warning-text)] whitespace-nowrap hover:opacity-90 transition-opacity"
          >
            <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Demo Mode
          </Link>
        )}

        <Button
          variant="secondary"
          size="icon"
          onClick={toggleTheme}
          aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
          title={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
        >
          {theme === 'light' ? (
            <Moon className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Sun className="h-4 w-4" aria-hidden="true" />
          )}
        </Button>
      </div>
    </header>
  );
}
