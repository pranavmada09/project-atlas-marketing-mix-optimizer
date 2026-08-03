import { cn } from '@/lib/utils';

// ─────────────────────────────────────────────────────────────────────────────
// InsightCard
//
// Displays a single data-driven discovery from the ATLAS analytics engine.
// All props are optional — when absent the card renders a structured
// placeholder communicating the schema without inventing values.
//
// When the FastAPI backend is connected, pass the typed props and the card
// upgrades automatically to showing real content.
// ─────────────────────────────────────────────────────────────────────────────

export interface InsightCardProps {
  /** Sequential position 1–5 used as the visual anchor */
  index: number;
  /** Short title of the finding — e.g. "Google Search delivers 3× higher ROAS" */
  finding?: string;
  /** One–two sentence explanation of the pattern */
  explanation?: string;
  /** Human-readable business impact label */
  businessImpact?: string;
  /** Whether the impact is positive, negative, or mixed */
  impactType?: 'positive' | 'negative' | 'neutral';
  /** Confidence score from 0 to 1; rendered as 5 dots */
  confidence?: number;
  className?: string;
}

const IMPACT_STYLES = {
  positive: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20',
  negative: 'text-rose-400 bg-rose-400/10 border-rose-400/20',
  neutral: 'text-amber-400 bg-amber-400/10 border-amber-400/20',
} as const;

function ConfidenceDots({ confidence }: { confidence?: number }) {
  const filled = confidence !== undefined ? Math.round(confidence * 5) : 0;
  return (
    <div className="flex items-center gap-1" aria-label={`Confidence: ${filled} of 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <span
          key={i}
          className={cn(
            'h-1.5 w-1.5 rounded-full transition-colors',
            i < filled
              ? 'bg-primary'
              : confidence !== undefined
                ? 'bg-muted'
                : 'bg-muted/40',
          )}
        />
      ))}
    </div>
  );
}

export function InsightCard({
  index,
  finding,
  explanation,
  businessImpact,
  impactType = 'positive',
  confidence,
  className,
}: InsightCardProps) {
  const isPopulated = Boolean(finding);
  const pad = String(index).padStart(2, '0');

  return (
    <article
      className={cn(
        'group relative flex flex-col gap-5 rounded-xl border border-border bg-card p-6',
        'transition-colors duration-200 hover:border-border/80',
        className,
      )}
      aria-label={finding ? `Discovery ${pad}: ${finding}` : `Discovery ${pad}: Awaiting data`}
    >
      {/* ── Header row ─────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-4">
        {/* Number badge */}
        <span
          className="shrink-0 text-[11px] font-bold tracking-widest text-muted-foreground/60 tabular-nums"
          aria-hidden="true"
        >
          {pad}
        </span>

        {/* Impact badge — only rendered when data is present */}
        {businessImpact ? (
          <span
            className={cn(
              'shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-wide',
              IMPACT_STYLES[impactType],
            )}
          >
            {businessImpact}
          </span>
        ) : (
          <span className="h-5 w-20 rounded-full bg-muted/30" aria-hidden="true" />
        )}
      </div>

      {/* ── Finding ─────────────────────────────────────────────────────── */}
      <div className="space-y-1.5">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">
          Finding
        </p>
        {isPopulated ? (
          <p className="text-[15px] font-semibold leading-snug text-foreground">
            {finding}
          </p>
        ) : (
          <div className="space-y-2" aria-hidden="true">
            <div className="h-3.5 w-full rounded-md bg-muted/40" />
            <div className="h-3.5 w-3/4 rounded-md bg-muted/40" />
          </div>
        )}
      </div>

      {/* ── Explanation ─────────────────────────────────────────────────── */}
      <div className="space-y-1.5">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">
          Explanation
        </p>
        {explanation ? (
          <p className="text-sm leading-relaxed text-muted-foreground">
            {explanation}
          </p>
        ) : (
          <div className="space-y-2" aria-hidden="true">
            <div className="h-3 w-full rounded-md bg-muted/30" />
            <div className="h-3 w-4/5 rounded-md bg-muted/30" />
          </div>
        )}
      </div>

      {/* ── Footer: confidence ──────────────────────────────────────────── */}
      <div className="mt-auto flex items-center justify-between gap-4 pt-4 border-t border-border/50">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">
          Confidence
        </p>
        <ConfidenceDots confidence={confidence} />
      </div>
    </article>
  );
}
