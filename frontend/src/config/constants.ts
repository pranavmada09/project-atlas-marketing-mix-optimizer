// ─────────────────────────────────────────────────────────────────────────────
// PROJECT ATLAS — Business Constants
// Domain-specific constants: budget, channels, query keys, stale times.
// ─────────────────────────────────────────────────────────────────────────────

/** Monthly marketing budget in INR (₹50 lakh) */
export const MONTHLY_BUDGET_INR = 5_000_000;

/** All 10 marketing channels from the Mosaic dataset (canonical order) */
export const MARKETING_CHANNELS = [
  'Affiliate',
  'Email',
  'Google Display',
  'Google Search',
  'Influencer',
  'Instagram Reels',
  'Meta Ads',
  'Organic Social',
  'SMS',
  'YouTube',
] as const;

export type MarketingChannel = (typeof MARKETING_CHANNELS)[number];

// ─── TanStack Query keys ──────────────────────────────────────────────────────
// Single source of truth. All hooks MUST use these keys — never inline strings.

export const QUERY_KEYS = {
  kpiSummary: ['kpi', 'summary'] as const,
  kpiHealth: ['kpi', 'health'] as const,
  kpiBusinessMetrics: ['kpi', 'business-metrics'] as const,
  channels: ['channels'] as const,
  channelDetail: (name: string) => ['channels', name] as const,
  insights: ['insights'] as const,
  optimizerRecommendations: (budget: number) =>
    ['optimizer', 'recommendations', budget] as const,
  forecastHistory: ['forecast', 'history'] as const,
  forecastProjection: ['forecast', 'projection'] as const,
  decisionsRecommendations: ['decisions', 'recommendations'] as const,
  decisionsEvidence: ['decisions', 'evidence'] as const,
  decisionsRisks: ['decisions', 'risks'] as const,
  decisionsOpportunities: ['decisions', 'opportunities'] as const,
} as const;

// ─── Query stale times ────────────────────────────────────────────────────────

export const QUERY_STALE_TIME = {
  /** Static analytics; change only when backend reruns — 5 minutes */
  ANALYTICS: 5 * 60 * 1000,
  /** Simulations are always fresh */
  SIMULATION: 0,
} as const;
