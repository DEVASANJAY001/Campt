import { Check } from 'lucide-react';
import { CLIENT_TIMELINE_STEPS, getTimelineStepIndex } from '../../lib/portalRules';
import { formatDateIN } from '../../lib/dates';
import type { VideoStatus } from '../../types/domain';
import { cn } from '../../lib/cn';
import {
  VectorApproveCheck,
  VectorFilmCut,
  VectorScheduleCal,
  VectorUploadTape,
} from '../brand/StudioIcons';

interface ProductionProgressStepperProps {
  status: VideoStatus;
  publishedDate?: string;
  scheduledPublishDate?: string;
  /** Compact inline mode for video cards in PortalVideosPage & PortalApprovalsPage */
  compact?: boolean;
  /** Optional interactive handler (used in Admin VideoDetailPage to update status on click) */
  onSelectStep?: (nextStatus: VideoStatus) => void;
}

const STEP_SHORT_HINTS: Record<string, string> = {
  received: 'Raw footage logged',
  editing: 'Cut in progress',
  editing_completed: 'Ready for QC',
  awaiting_approval: 'Client review',
  approved: 'Sign-off received',
  scheduled: 'Upload slot set',
  published: 'Live on channel',
};

function getStepIcon(status: VideoStatus) {
  switch (status) {
    case 'received':
      return VectorUploadTape;
    case 'editing':
    case 'editing_completed':
      return VectorFilmCut;
    case 'awaiting_approval':
    case 'approved':
      return VectorApproveCheck;
    case 'scheduled':
      return VectorScheduleCal;
    default:
      return Check;
  }
}

export function ProductionProgressStepper({
  status,
  publishedDate,
  scheduledPublishDate,
  compact = false,
  onSelectStep,
}: ProductionProgressStepperProps) {
  const isPublished = status === 'published';
  const isRevision = status === 'revision_requested';
  const totalSteps = CLIENT_TIMELINE_STEPS.length; // 7
  const activeIdx = getTimelineStepIndex(status);
  const currentStepNumber = isPublished ? totalSteps : activeIdx + 1;
  const fillSteps = isPublished ? totalSteps - 1 : activeIdx;
  const lineFillPercent = (fillSteps / (totalSteps - 1)) * 100;
  const currentStepLabel = isPublished
    ? 'Published'
    : isRevision
      ? 'Revision Requested'
      : CLIENT_TIMELINE_STEPS[activeIdx]?.label;

  if (compact) {
    return (
      <div
        className="space-y-2"
        aria-label={`Production progress: step ${currentStepNumber} of ${totalSteps} (${currentStepLabel})`}
      >
        <div className="flex items-center justify-between gap-2 text-[11.5px]">
          <span className="font-medium text-[var(--text-secondary)] truncate">
            {currentStepLabel}
          </span>
          <span className="tabular-nums text-[var(--text-muted)] shrink-0">
            Step <strong className="text-[var(--text-primary)]">{currentStepNumber}</strong>/{totalSteps}
          </span>
        </div>

        {/* Continuous connected line + 7 nodes */}
        <div className="relative flex items-center justify-between">
          {/* Background track spanning center of step 1 to center of step 7 */}
          <div
            aria-hidden="true"
            className="absolute left-[10px] right-[10px] top-1/2 -translate-y-1/2 h-[3px] rounded-full bg-[var(--border-default)] overflow-hidden"
          >
            <div
              className={cn(
                'h-full rounded-full transition-all duration-500 ease-out',
                isPublished
                  ? 'bg-[var(--status-success-dot)]'
                  : 'bg-gradient-to-r from-[var(--accent-secondary)] to-[var(--accent-primary)]',
              )}
              style={{ width: `${lineFillPercent}%` }}
            />
          </div>

          {CLIENT_TIMELINE_STEPS.map((step, idx) => {
            const done = idx < activeIdx || isPublished;
            const current = idx === activeIdx && !isPublished;
            return (
              <span
                key={step.status}
                title={`${idx + 1}. ${step.label}`}
                className={cn(
                  'relative z-10 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold tabular-nums transition-all',
                  done
                    ? isPublished
                      ? 'border-[var(--status-success-dot)] bg-[var(--status-success-dot)] text-white'
                      : 'border-[var(--accent-secondary)] bg-[var(--accent-secondary)] text-white'
                    : current
                      ? 'border-2 border-[var(--accent-primary)] bg-[var(--bg-surface)] text-[var(--accent-primary)] ring-3 ring-[var(--accent-primary)]/18'
                      : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-muted)]',
                )}
              >
                {done ? (
                  <Check className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />
                ) : (
                  idx + 1
                )}
              </span>
            );
          })}
        </div>
      </div>
    );
  }

  const progressPercent = isPublished
    ? 100
    : Math.round((activeIdx / (totalSteps - 1)) * 100);

  return (
    <section
      aria-label="Production progress"
      className="card-surface overflow-hidden"
    >
      {/* Top Header */}
      <div className="border-b border-[var(--border-default)] bg-[var(--bg-warm-tint)]/60 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
            Production Progress
          </h3>
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
              isPublished
                ? 'bg-[var(--status-success-bg)] text-[var(--status-success-text)]'
                : isRevision
                  ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]'
                  : 'bg-[var(--accent-soft)] text-[var(--accent-soft-text)]',
            )}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor: isPublished
                  ? 'var(--status-success-dot)'
                  : isRevision
                    ? 'var(--status-danger-dot)'
                    : 'var(--accent-primary)',
              }}
              aria-hidden="true"
            />
            {isPublished ? 'Complete' : currentStepLabel}
          </span>
        </div>

        <div className="flex items-center gap-2 text-[12px] tabular-nums">
          <span className="font-medium text-[var(--text-muted)]">
            Step <strong className="text-[var(--text-primary)]">{currentStepNumber}</strong> of{' '}
            {totalSteps}
          </span>
          <span className="rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
            {progressPercent}%
          </span>
        </div>
      </div>

      <div className="p-5">
        {/* Desktop Horizontal Connected Rail with Continuous Filled Line (md+) */}
        <div className="hidden md:block relative">
          {/* Continuous track from center of col 1 (1/14) to center of col 7 (1/14) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[22px] left-[calc(100%/14)] right-[calc(100%/14)] h-[4px] -translate-y-1/2 rounded-full bg-[var(--border-default)] overflow-hidden"
          >
            <div
              className={cn(
                'h-full rounded-full transition-all duration-500 ease-out',
                isPublished
                  ? 'bg-[var(--status-success-dot)]'
                  : 'bg-gradient-to-r from-[var(--accent-secondary)] to-[var(--accent-primary)]',
              )}
              style={{ width: `${lineFillPercent}%` }}
            />
          </div>

          <ol className="relative z-10 grid grid-cols-7">
            {CLIENT_TIMELINE_STEPS.map((step, idx) => {
              const done = idx < activeIdx || isPublished;
              const current = idx === activeIdx && !isPublished;
              const StepIcon = getStepIcon(step.status);
              const interactive = Boolean(onSelectStep);

              const stepBody = (
                <div className="flex flex-col items-center text-center px-1.5">
                  <span
                    className={cn(
                      'mb-2.5 flex h-9 w-9 items-center justify-center rounded-full border text-[12px] font-semibold transition-all duration-200',
                      done
                        ? isPublished
                          ? 'border-[var(--status-success-dot)] bg-[var(--status-success-dot)] text-white shadow-xs'
                          : 'border-[var(--accent-secondary)] bg-[var(--accent-secondary)] text-white shadow-xs'
                        : current
                          ? 'border-2 border-[var(--accent-primary)] bg-[var(--bg-surface)] text-[var(--accent-primary)] shadow-[0_0_0_4px_rgba(194,65,12,0.14)]'
                          : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-muted)]',
                      interactive && 'group-hover:scale-105 group-active:scale-95',
                    )}
                  >
                    {done ? (
                      <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                    ) : current ? (
                      <StepIcon className="h-4 w-4" />
                    ) : (
                      <span className="tabular-nums">{idx + 1}</span>
                    )}
                  </span>

                  <span
                    className={cn(
                      'text-[12px] leading-snug',
                      current
                        ? 'font-semibold text-[var(--accent-soft-text)]'
                        : done
                          ? 'font-semibold text-[var(--text-primary)]'
                          : 'font-medium text-[var(--text-muted)]',
                    )}
                  >
                    {step.label}
                  </span>

                  <span className="mt-0.5 text-[10.5px] text-[var(--text-muted)] leading-tight">
                    {step.status === 'published' && isPublished && publishedDate
                      ? formatDateIN(publishedDate)
                      : step.status === 'scheduled' && scheduledPublishDate && (done || current)
                        ? formatDateIN(scheduledPublishDate)
                        : STEP_SHORT_HINTS[step.status]}
                  </span>
                </div>
              );

              return (
                <li key={step.status} className="min-w-0">
                  {onSelectStep ? (
                    <button
                      type="button"
                      onClick={() => onSelectStep(step.status)}
                      title={`Set status to ${step.label}`}
                      className="group w-full rounded-[10px] py-1 transition-colors hover:bg-[var(--bg-warm-tint)]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                    >
                      {stepBody}
                    </button>
                  ) : (
                    <div className="py-1">{stepBody}</div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>

        {/* Mobile Vertical Connected Timeline (< md) */}
        <ol className="md:hidden space-y-0">
          {CLIENT_TIMELINE_STEPS.map((step, idx) => {
            const done = idx < activeIdx || isPublished;
            const current = idx === activeIdx && !isPublished;
            const isLast = idx === totalSteps - 1;
            const StepIcon = getStepIcon(step.status);

            const content = (
              <div className="flex items-start gap-3.5">
                <div className="flex flex-col items-center shrink-0">
                  <span
                    className={cn(
                      'flex h-7 w-7 items-center justify-center rounded-full border text-[11.5px] font-semibold transition-colors',
                      done
                        ? isPublished
                          ? 'border-[var(--status-success-dot)] bg-[var(--status-success-dot)] text-white'
                          : 'border-[var(--accent-secondary)] bg-[var(--accent-secondary)] text-white'
                        : current
                          ? 'border-2 border-[var(--accent-primary)] bg-[var(--bg-surface)] text-[var(--accent-primary)] shadow-[0_0_0_3px_rgba(194,65,12,0.14)]'
                          : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-muted)]',
                    )}
                  >
                    {done ? (
                      <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                    ) : current ? (
                      <StepIcon className="h-3.5 w-3.5" />
                    ) : (
                      <span className="tabular-nums">{idx + 1}</span>
                    )}
                  </span>
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'my-1 w-[3px] h-5 rounded-full transition-colors',
                        done
                          ? isPublished
                            ? 'bg-[var(--status-success-dot)]'
                            : 'bg-[var(--accent-secondary)]'
                          : 'bg-[var(--border-default)]',
                      )}
                    />
                  )}
                </div>

                <div className={cn('min-w-0 flex-1 pt-0.5', !isLast && 'pb-3')}>
                  <div className="flex items-center justify-between gap-2">
                    <p
                      className={cn(
                        'text-[13px] leading-snug',
                        current
                          ? 'font-semibold text-[var(--accent-soft-text)]'
                          : done
                            ? 'font-semibold text-[var(--text-primary)]'
                            : 'font-medium text-[var(--text-muted)]',
                      )}
                    >
                      {step.label}
                    </p>
                    <span className="text-[11px] text-[var(--text-muted)] tabular-nums shrink-0">
                      {step.status === 'published' && isPublished && publishedDate
                        ? formatDateIN(publishedDate)
                        : step.status === 'scheduled' && scheduledPublishDate && (done || current)
                          ? formatDateIN(scheduledPublishDate)
                          : done
                            ? 'Done'
                            : current
                              ? 'Now'
                              : ''}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[var(--text-muted)] leading-tight mt-0.5">
                    {STEP_SHORT_HINTS[step.status]}
                  </p>
                </div>
              </div>
            );

            return (
              <li key={step.status}>
                {onSelectStep ? (
                  <button
                    type="button"
                    onClick={() => onSelectStep(step.status)}
                    className="w-full text-left rounded-[9px] px-1.5 py-0.5 hover:bg-[var(--bg-warm-tint)]/60 transition-colors"
                  >
                    {content}
                  </button>
                ) : (
                  content
                )}
              </li>
            );
          })}
        </ol>

        {isRevision && (
          <div className="mt-4 rounded-[10px] border border-[#dc2626]/30 bg-[var(--status-danger-bg)]/75 px-3.5 py-2.5 text-[12.5px] font-medium text-[var(--status-danger-text)]">
            Revision requested — currently back with the editing team.
          </div>
        )}
      </div>
    </section>
  );
}
