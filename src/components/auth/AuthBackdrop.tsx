import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../store/themeStore';
import { StudioLogo } from '../brand/StudioLogo';

interface AuthBackdropProps {
  children: ReactNode;
  headerActions?: ReactNode;
}

/**
 * Clean warm studio shell shared across home, login, registration, and status pages.
 * Keeps header actions (Sign in / Create account / Theme) consistently accessible at top.
 */
export function AuthBackdrop({ children, headerActions }: AuthBackdropProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      <header className="sticky top-0 z-20 w-full border-b border-[var(--border-default)] bg-[var(--bg-surface)]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <Link to="/login" className="min-w-0 rounded-[8px] focus-visible:outline-offset-4">
            <StudioLogo subtitle="Video Studio" />
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            {headerActions}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex h-9 items-center gap-1.5 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 sm:px-3 text-[12.5px] font-medium text-[var(--text-secondary)] transition-all duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] active:scale-[0.98]"
            >
              {isDark ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-[#fbbf24]" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-[var(--accent-primary)]" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="w-full max-w-6xl mx-auto">{children}</div>
      </main>
    </div>
  );
}
