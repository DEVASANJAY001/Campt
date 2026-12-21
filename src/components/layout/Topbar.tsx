import { Menu, Moon, Sun, Search, FlaskConical, Radio, AlertTriangle, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTheme } from '../../store/themeStore';
import { useDataStore } from '../../store/dataStore';
import { Button } from '../ui/Button';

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

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[var(--border-default)] bg-[var(--bg-surface)]/95 px-4 sm:px-6 backdrop-blur-sm">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[9px] border border-[var(--border-default)] text-[var(--text-primary)] active:bg-[var(--bg-subtle)]"
        >
          <Menu className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
        </button>
        <h1 className="truncate text-[17px] sm:text-[18px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
          {title}
        </h1>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex h-9 items-center gap-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2.5 sm:px-3 text-[13px] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-secondary)] transition-colors"
          aria-label="Search clients, videos, and invoices"
        >
          <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden md:inline">Search studio...</span>
          <kbd className="hidden md:inline-flex items-center rounded border border-[var(--border-default)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--text-muted)]">
            Ctrl K
          </kbd>
        </button>

        {syncStatus === 'live' ? (
          <Link
            to="/settings"
            title="Real-time Cloud Firestore connection active"
            className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-full border border-[#16a34a]/35 bg-[var(--status-success-bg)] px-2.5 text-[11.5px] font-semibold text-[var(--status-success-text)] whitespace-nowrap"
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
            className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-full border border-[#dc2626]/35 bg-[var(--status-danger-bg)] px-2.5 text-[11.5px] font-semibold text-[var(--status-danger-text)] whitespace-nowrap"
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
