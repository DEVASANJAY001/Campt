import type { ReactNode } from 'react';
import { CalendarDays, CheckCircle2, Film, Play, Receipt } from 'lucide-react';

/**
 * Calm, monochrome studio-themed animated backdrop shared by auth pages.
 * Follows the slate/accent design tokens and disables motion for reduced-motion users.
 */
export function AuthBackdrop({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-dvh w-full overflow-hidden bg-[var(--bg-canvas)] flex items-center justify-center p-4 sm:p-6">
      {/* Subtle same-theme ambient glow */}
      <div
        aria-hidden="true"
        className="auth-orb-a pointer-events-none fixed -top-28 -left-24 h-[420px] w-[420px] rounded-full bg-[var(--accent-primary)]/10 dark:bg-[var(--accent-primary)]/14 blur-[100px]"
      />
      <div
        aria-hidden="true"
        className="auth-orb-b pointer-events-none fixed -bottom-32 -right-24 h-[460px] w-[460px] rounded-full bg-[var(--text-muted)]/10 dark:bg-[var(--accent-primary)]/10 blur-[110px]"
      />

      {/* Soft dot grid */}
      <div aria-hidden="true" className="auth-dot-grid pointer-events-none fixed inset-0 opacity-65" />

      {/* Monochrome floating studio workflow tiles (desktop/tablet only) */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 hidden md:block overflow-hidden">
        <div className="auth-float-1 absolute top-[14%] left-[7%] lg:left-[12%] flex items-center gap-2.5 rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-surface)]/85 px-3.5 py-2.5 shadow-sm backdrop-blur-sm">
          <span className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)]">
            <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
          </span>
          <div>
            <p className="text-[11.5px] font-semibold text-[var(--text-primary)] leading-tight">Edit &amp; Review</p>
            <p className="text-[10.5px] text-[var(--text-muted)] leading-tight">2 revisions included</p>
          </div>
        </div>

        <div className="auth-float-2 absolute bottom-[18%] left-[8%] lg:left-[14%] flex items-center gap-2.5 rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-surface)]/85 px-3.5 py-2.5 shadow-sm backdrop-blur-sm">
          <span className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)]">
            <CheckCircle2 className="h-4 w-4" strokeWidth={1.6} />
          </span>
          <div>
            <p className="text-[11.5px] font-semibold text-[var(--text-primary)] leading-tight">Client Approved</p>
            <p className="text-[10.5px] text-[var(--text-muted)] leading-tight">Ready for upload</p>
          </div>
        </div>

        <div className="auth-float-3 absolute top-[18%] right-[7%] lg:right-[12%] flex items-center gap-2.5 rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-surface)]/85 px-3.5 py-2.5 shadow-sm backdrop-blur-sm">
          <span className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)]">
            <CalendarDays className="h-4 w-4" strokeWidth={1.6} />
          </span>
          <div>
            <p className="text-[11.5px] font-semibold text-[var(--text-primary)] leading-tight">Upload Schedule</p>
            <p className="text-[10.5px] text-[var(--text-muted)] leading-tight">Calendar synced</p>
          </div>
        </div>

        <div className="auth-float-1 absolute bottom-[16%] right-[8%] lg:right-[14%] flex items-center gap-2.5 rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-surface)]/85 px-3.5 py-2.5 shadow-sm backdrop-blur-sm">
          <span className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)]">
            <Receipt className="h-4 w-4" strokeWidth={1.6} />
          </span>
          <div>
            <p className="text-[11.5px] font-semibold text-[var(--text-primary)] leading-tight">INR Billing</p>
            <p className="text-[10.5px] text-[var(--text-muted)] leading-tight">Invoices &amp; receipts</p>
          </div>
        </div>

        <div className="auth-float-2 absolute top-[50%] left-[4%] hidden xl:flex items-center gap-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)]/80 px-3 py-1.5 shadow-xs backdrop-blur-sm">
          <Film className="h-3.5 w-3.5 text-[var(--text-secondary)]" strokeWidth={1.6} />
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">5–10 min edits</span>
        </div>
      </div>

      {/* Main auth card slot */}
      <div className="relative z-10 w-full flex justify-center">{children}</div>
    </div>
  );
}
