import { VectorApproveCheck, VectorFilmCut, VectorInvoiceRupee, VectorScheduleCal, VectorUploadTape } from './StudioIcons';

/**
 * Clean, bespoke visual diagram for the studio login desk —
 * shows the real creator-to-studio pipeline visually without extra marketing copy.
 */
export function StudioPreviewGraphic() {
  const stages = [
    { label: 'Footage', Icon: VectorUploadTape, tone: 'text-[var(--text-primary)] bg-[var(--bg-subtle)]' },
    { label: 'Editing', Icon: VectorFilmCut, tone: 'text-[var(--accent-primary)] bg-[var(--accent-soft)]' },
    { label: 'Approval', Icon: VectorApproveCheck, tone: 'text-[var(--status-warning-text)] bg-[var(--status-warning-bg)]' },
    { label: 'Schedule', Icon: VectorScheduleCal, tone: 'text-[var(--accent-secondary)] bg-[var(--status-info-bg)]' },
    { label: 'Billing', Icon: VectorInvoiceRupee, tone: 'text-[var(--status-success-text)] bg-[var(--status-success-bg)]' },
  ];

  return (
    <div className="card-surface p-5 sm:p-6 space-y-5 max-w-xl" aria-hidden="true">
      {/* Studio desk window bar */}
      <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3.5">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-strong)]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-strong)]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-strong)]" />
        </div>
        <span className="text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
          Studio Pipeline · INR
        </span>
      </div>

      {/* Bespoke vector studio timeline illustration */}
      <div className="rounded-[11px] border border-[var(--border-default)] bg-[var(--bg-canvas)] p-4">
        <svg viewBox="0 0 420 112" fill="none" className="w-full h-auto">
          {/* Timeline track */}
          <rect x="12" y="14" width="396" height="44" rx="8" fill="var(--bg-surface)" stroke="var(--border-default)" />
          <rect x="22" y="23" width="96" height="26" rx="5" fill="var(--accent-soft)" stroke="var(--accent-primary)" strokeOpacity="0.4" />
          <rect x="126" y="23" width="132" height="26" rx="5" fill="var(--status-info-bg)" stroke="var(--accent-secondary)" strokeOpacity="0.35" />
          <rect x="266" y="23" width="130" height="26" rx="5" fill="var(--bg-subtle)" stroke="var(--border-strong)" />

          {/* Clip waveform ticks */}
          <path
            d="M34 36H48M56 36H88M140 36H178M188 36H234M282 36H342"
            stroke="var(--text-muted)"
            strokeOpacity="0.45"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Playhead */}
          <line x1="196" y1="8" x2="196" y2="66" stroke="var(--accent-primary)" strokeWidth="2" />
          <polygon points="191,8 201,8 196,15" fill="var(--accent-primary)" />

          {/* Bottom invoice + calendar mini blocks */}
          <rect x="12" y="72" width="192" height="30" rx="7" fill="var(--bg-surface)" stroke="var(--border-default)" />
          <circle cx="28" cy="87" r="5" fill="var(--status-success-dot)" />
          <rect x="40" y="83" width="76" height="8" rx="4" fill="var(--bg-subtle)" />
          <rect x="148" y="82" width="44" height="10" rx="5" fill="var(--status-success-bg)" />

          <rect x="216" y="72" width="192" height="30" rx="7" fill="var(--bg-surface)" stroke="var(--border-default)" />
          <circle cx="232" cy="87" r="5" fill="var(--accent-primary)" />
          <rect x="244" y="83" width="90" height="8" rx="4" fill="var(--bg-subtle)" />
          <rect x="352" y="82" width="44" height="10" rx="5" fill="var(--accent-soft)" />
        </svg>
      </div>

      {/* 5 same-themed vector stage chips */}
      <div className="grid grid-cols-5 gap-2">
        {stages.map((s) => {
          const Icon = s.Icon;
          return (
            <div
              key={s.label}
              className="flex flex-col items-center gap-1.5 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] py-2.5 px-1.5 text-center"
            >
              <span className={`flex h-7 w-7 items-center justify-center rounded-[8px] ${s.tone}`}>
                <Icon className="h-4 w-4" />
              </span>
              <span className="text-[11px] font-medium text-[var(--text-secondary)] leading-none">
                {s.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
