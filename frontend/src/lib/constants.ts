// ─────────────────────────────────────────────────────────────────────────────
// Re-export barrel — kept for backward compatibility with existing hooks.
// All values now live in their canonical config/ files.
// ─────────────────────────────────────────────────────────────────────────────

export {
  MONTHLY_BUDGET_INR,
  MARKETING_CHANNELS,
  QUERY_KEYS,
  QUERY_STALE_TIME,
} from '@/config/constants';

export type { MarketingChannel } from '@/config/constants';

export {
  SEVERITY_COLORS,
  SEVERITY_TEXT,
  SEVERITY_BG,
  IMPACT_COLORS,
  CHART_COLORS,
} from '@/config/theme';
