import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';

// ─── KPI Strip Skeleton ───────────────────────────────────────────────────────
export function KpiStripSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className={`grid grid-cols-${count} gap-4`}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-lg border border-border bg-card p-6">
          <Skeleton className="mb-3 h-3 w-24" />
          <Skeleton className="h-8 w-32" />
        </div>
      ))}
    </div>
  );
}

// ─── Table Skeleton ───────────────────────────────────────────────────────────
export function TableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="space-y-1">
      {/* Header */}
      <div className="flex gap-4 border-b border-border px-4 pb-3">
        {[200, 120, 120, 100, 100, 100].map((w, i) => (
          <Skeleton key={i} className="h-3" style={{ width: w }} />
        ))}
      </div>
      {/* Rows */}
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex gap-4 px-4 py-3">
          {[200, 120, 120, 100, 100, 100].map((w, j) => (
            <Skeleton key={j} className="h-4" style={{ width: w }} />
          ))}
        </div>
      ))}
    </div>
  );
}

// ─── Chart Skeleton ───────────────────────────────────────────────────────────
export function ChartSkeleton({ height = 300 }: { height?: number }) {
  return (
    <div
      className="w-full animate-pulse rounded-lg bg-muted/40"
      style={{ height }}
    />
  );
}

// ─── Card Skeleton ────────────────────────────────────────────────────────────
export function CardSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'rounded-lg border border-border bg-card p-6 space-y-3',
        className,
      )}
    >
      <Skeleton className="h-3 w-32" />
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-3 w-64" />
    </div>
  );
}

// ─── Inline spinner ───────────────────────────────────────────────────────────
export function InlineSpinner({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'h-4 w-4 animate-spin rounded-full border-2 border-border border-t-primary',
        className,
      )}
    />
  );
}
