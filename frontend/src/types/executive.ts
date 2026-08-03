export type JsonPrimitive = string | number | boolean | null;
export type JsonValue =
  | JsonPrimitive
  | JsonValue[]
  | { [key: string]: JsonValue };

export interface HistoricalDailySpend {
  min: number;
  p05: number;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  p95: number;
  max: number;
}

export interface HistoricalSupport {
  status:
    | 'within_observed'
    | 'near_observed_edge'
    | 'extrapolation_low'
    | 'extrapolation_high'
    | 'not_allocated'
    | string;
  implied_daily_spend: number;
  historical_daily_spend: HistoricalDailySpend;
}

export interface BudgetChannelOutcome {
  channel: string;
  spend: number;
  allocation_percent: number;
  expected_revenue: number;
  expected_roas: number;
  expected_conversions: number;
  expected_customers: number;
  marginal_value: number | null;
  historical_support: HistoricalSupport;
  business_capacity_status: string;
  applicable_evidence_ids: string[];
  warnings: string[];
  marginal_economic_value_per_rupee?: number;
}

export interface ModelSupportSummary {
  within_observed: number;
  near_observed_edge: number;
  not_allocated: number;
  extrapolations: number;
}

export interface OutcomeRange {
  p10_historical_model_range: number;
  p90_historical_model_range: number;
}

export interface PlanningModel {
  name: string;
  validated_against_simple_baseline: boolean;
  candidate_effects: {
    search_weekend: boolean;
    meta_spend_regime: boolean;
  };
  planning_calendar: {
    calendar_days: number;
    weekday_days: number;
    weekend_days: number;
  };
  search_calendar_method: string;
  meta_regime_method: string;
}

export interface BudgetStrategy {
  scenario_name: string;
  information_type: string;
  planning_month: string;
  total_budget: number;
  projected_attributed_revenue: number;
  projected_roas: number;
  projected_conversions: number;
  projected_new_customers: number;
  projected_cpa: number;
  projected_cac: number;
  revenue_delta_vs_recent_mix: number;
  customer_delta_vs_recent_mix: number;
  model_support: ModelSupportSummary;
  outcome_range: OutcomeRange;
  marketing_roi: number | null;
  roi_classification: string;
  warnings: string[];
  channels: BudgetChannelOutcome[];
  model: PlanningModel;
  applicable_evidence_ids: string[];
  strategy?: string;
  decision_label?: string;
  objective?: string;
}

export interface PortfolioAllocation {
  channel: string;
  recommended_monthly_spend: number;
  allocation_percent: number;
  model_support: string;
}

export interface PortfolioMetrics {
  all_channels_funded: boolean;
  funded_channel_count: number;
  email_sms_share_percent: number;
  top_1_share_percent: number;
  top_3_share_percent: number;
  hhi: number;
  allocations: PortfolioAllocation[];
}

export interface HistoricalBudgetContext {
  historical_average_monthly_portfolio_spend: number;
  official_monthly_budget: number;
  official_budget_as_percent_of_historical_average_monthly_spend: number;
}

export interface ChannelRole {
  channel: string;
  allocation: number;
  allocation_percent: number;
  role: string;
  reason: string;
  marginal_economic_value_per_rupee: number;
  model_support: HistoricalSupport;
  evidence_ids: string[];
  warnings: string[];
}

export interface EvidenceWeightedPortfolio extends BudgetStrategy {
  strategy: 'EVIDENCE_WEIGHTED_PORTFOLIO';
  decision_label: string;
  evidence_weighted_policy: {
    classification: string;
    objective: string;
    marginal_measurement: string;
    historical_support_is_not_business_capacity: boolean;
    excluded_channels: string[];
    channel_capacity_inputs: Record<string, number>;
  };
  portfolio_metrics: PortfolioMetrics;
  channel_roles: ChannelRole[];
  historical_budget_context: HistoricalBudgetContext;
  comparison: {
    revenue_uplift_vs_recent_mix: number;
    revenue_opportunity_cost_vs_pure_efficiency: number;
    roas_opportunity_cost_vs_pure_efficiency: number;
    recent_mix: BudgetStrategy;
    pure_efficiency: BudgetStrategy;
  };
}

export interface BudgetStrategies {
  planning_month: string;
  RECENT_MIX_BASELINE: BudgetStrategy;
  PURE_EFFICIENCY_FRONTIER: BudgetStrategy;
  EVIDENCE_WEIGHTED_PORTFOLIO: EvidenceWeightedPortfolio;
  CUSTOM: {
    label: string;
    description: string;
  };
}

export interface Discovery {
  id: string;
  claim: string;
  classification: string;
  scope: string;
  evidence: Record<string, JsonValue>;
  method: string;
  validation: Record<string, JsonValue>;
  evidence_strength: string;
  business_implication: string;
  suggested_action: string;
  assumptions: string[];
  limitations: string[];
  would_change_if: string[];
}

export interface DecisionSummary {
  pure_efficiency_frontier: {
    label: string;
    action: string;
    why: string;
    evidence_ids: string[];
    classification: string;
    executability: string;
    missing_business_inputs: string[];
    limitations: string[];
  };
  evidence_registry_size: number;
  cmo_facing_strategy: {
    label: string;
    classification: string;
    action: string;
    limitations: string[];
  };
}

export interface DataQuality {
  status: string;
  rows: number;
  date_range: {
    start: string;
    end: string;
  };
  channels: string[];
}

export interface AggregateMetricRow {
  channel?: string;
  year?: number;
  period?: string;
  spend: number;
  revenue: number;
  impressions: number;
  clicks: number;
  conversions: number;
  new_customers: number;
  ROAS: number;
  CPA: number;
  CAC: number;
  CPC: number;
  CTR: number;
  CVR: number;
  AOV: number;
}

export interface AggregatesResponse {
  portfolio: AggregateMetricRow[];
  channel: AggregateMetricRow[];
  yearly: AggregateMetricRow[];
  monthly: AggregateMetricRow[];
  channel_monthly: AggregateMetricRow[];
}

export interface DiscoveryAudit extends Discovery {
  audit_evidence?: Record<string, JsonValue>;
}

export interface DecisionAuditResponse {
  full_discovery_evidence: Record<string, DiscoveryAudit>;
}

export interface BudgetConstraints {
  minimum?: Record<string, number>;
  maximum?: Record<string, number>;
  locked?: Record<string, number>;
  excluded?: string[];
}

export interface BudgetBusinessInputs {
  channel_capacity?: Record<string, number>;
  contribution_margin?: number;
}

export interface BudgetSimulationRequestV2 {
  allocations: Record<string, number>;
  scenario_name: string;
  total_budget: number;
  planning_month: string;
  objective: 'custom';
  constraints: BudgetConstraints;
  business_inputs: BudgetBusinessInputs;
}

export interface BudgetSimulationResponseV2 extends BudgetStrategy {
  objective: string;
  constraints_applied: BudgetConstraints;
}
