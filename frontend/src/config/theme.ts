// ─────────────────────────────────────────────────────────────────────────────
// PROJECT ATLAS — Theme & Design Tokens
// Semantic colour maps, chart palette, severity tiers.
// These complement index.css CSS variables — use them in className logic.
// ─────────────────────────────────────────────────────────────────────────────

// ─── Severity / risk ──────────────────────────────────────────────────────────

export const SEVERITY_TEXT: Record<string, string> = {
  High: 'text-rose-400',
  Medium: 'text-amber-400',
  Low: 'text-emerald-400',
};

export const SEVERITY_BG: Record<string, string> = {
  High: 'bg-rose-400/10 border-rose-400/20',
  Medium: 'bg-amber-400/10 border-amber-400/20',
  Low: 'bg-emerald-400/10 border-emerald-400/20',
};

/** @deprecated Use SEVERITY_TEXT */
export const SEVERITY_COLORS = SEVERITY_TEXT;

// ─── Impact / sentiment ───────────────────────────────────────────────────────

export const IMPACT_COLORS: Record<string, string> = {
  Positive: 'text-emerald-400',
  Neutral: 'text-muted-foreground',
  Negative: 'text-rose-400',
};

// ─── Chart palette ────────────────────────────────────────────────────────────
// Resolved against CSS custom properties at runtime.
// Use these in Recharts `stroke` / `fill` props.

export const CHART_COLORS = {
  primary: 'hsl(var(--chart-1))',
  secondary: 'hsl(var(--chart-2))',
  tertiary: 'hsl(var(--chart-3))',
  success: 'hsl(var(--chart-4))',
  danger: 'hsl(var(--chart-5))',
  muted: 'hsl(var(--muted-foreground))',
} as const;

// ─── Typography scale ─────────────────────────────────────────────────────────
// Tailwind class bundles for consistent text hierarchy.

export const TEXT = {
  /** Page-level heading */
  pageTitle: 'text-xl font-semibold tracking-tight text-foreground',
  /** Section heading */
  sectionTitle: 'text-sm font-semibold text-foreground',
  /** Card sub-label */
  label: 'text-xs font-medium text-muted-foreground uppercase tracking-wider',
  /** Body copy */
  body: 'text-sm text-foreground',
  /** Supporting / secondary copy */
  caption: 'text-xs text-muted-foreground',
  /** Large data number */
  metric: 'text-2xl font-bold tabular-nums text-foreground',
} as const;

// ─── Sidebar dimensions ───────────────────────────────────────────────────────

export const SIDEBAR = {
  expandedWidth: 240,
  collapsedWidth: 64,
  topBarHeight: 56,
} as const;
