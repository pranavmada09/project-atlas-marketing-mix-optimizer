import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';

type Trend = 'up' | 'down' | 'neutral';

interface KpiCardProps {
  label: string;
  value: string;
  /** Formatted change string, e.g. "+12%" or "₹4.2M" */
  change?: string;
  trend?: Trend;
  /** Contextual subtext below the value */
  context?: string;
  className?: string;
  /** Highlight the card with a primary colour wash */
  featured?: boolean;
}

const trendConfig: Record<
  Trend,
  { icon: typeof TrendingUp; colour: string; positive: boolean }
> = {
  up: { icon: TrendingUp, colour: 'text-emerald-400', positive: true },
  down: { icon: TrendingDown, colour: 'text-rose-400', positive: false },
  neutral: { icon: Minus, colour: 'text-muted-foreground', positive: false },
};

/**
 * Single-metric display card used in KPI strips across the application.
 * Purely presentational — receives all values pre-formatted from the parent.
 */
export function KpiCard({
  label,
  value,
  change,
  trend = 'neutral',
  context,
  className,
  featured = false,
}: KpiCardProps) {
  const { icon: TrendIcon, colour } = trendConfig[trend];

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-lg border border-border bg-card p-6 transition-shadow hover:shadow-sm',
        featured && 'border-primary/20 bg-primary/5',
        className,
      )}
    >
      {featured && (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent" />
      )}

      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>

      <p
        className={cn(
          'mt-2 text-3xl font-bold tabular-nums tracking-tight',
          featured ? 'text-primary' : 'text-foreground',
        )}
      >
        {value}
      </p>

      {(change || context) && (
        <div className="mt-2 flex items-center gap-1.5">
          {change && (
            <>
              <TrendIcon className={cn('h-3 w-3', colour)} />
              <span className={cn('text-xs font-medium tabular-nums', colour)}>
                {change}
              </span>
            </>
          )}
          {context && (
            <span className="text-xs text-muted-foreground">{context}</span>
          )}
        </div>
      )}
    </div>
  );
}
