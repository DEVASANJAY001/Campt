import { cn } from '../../lib/cn';

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('skeleton-shimmer rounded-[8px]', className)}
    />
  );
}

export function KpiGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4" aria-busy="true" aria-label="Loading metrics">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="card-surface p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-8 w-8 rounded-[8px]" />
          </div>
          <div className="space-y-1.5">
            <Skeleton className="h-7 w-28" />
            <Skeleton className="h-3 w-36" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CardListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5" aria-busy="true" aria-label="Loading items">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="card-surface p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <Skeleton className="h-4.5 w-44" />
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-2.5 w-full rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="card-surface overflow-hidden" aria-busy="true" aria-label="Loading table">
      <div className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)]/50 px-5 py-3 flex gap-4">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-3 w-24 hidden sm:block" />
        <Skeleton className="h-3 w-20 hidden md:block" />
        <Skeleton className="h-3 w-16 ml-auto" />
      </div>
      <div className="divide-y divide-[var(--border-default)]">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="px-5 py-3.5 flex items-center justify-between gap-4">
            <div className="space-y-1.5 flex-1">
              <Skeleton className="h-4 w-48 max-w-[70%]" />
              <Skeleton className="h-3 w-32 max-w-[50%]" />
            </div>
            <Skeleton className="h-5 w-20 rounded-full shrink-0" />
            <Skeleton className="h-8 w-20 rounded-[7px] shrink-0 hidden sm:block" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading view">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-4 w-56" />
        <div className="flex gap-2">
          <Skeleton className="h-9 w-24 rounded-[8px]" />
          <Skeleton className="h-9 w-28 rounded-[8px]" />
        </div>
      </div>
      <KpiGridSkeleton count={4} />
      <TableSkeleton rows={5} />
    </div>
  );
}
