// ─────────────────────────────────────────────────────────────────────────────
// PROJECT ATLAS — FastAPI Response Types
// Every type corresponds to a verified backend endpoint output.
// Source: main.py console output, Steps 2–17.
// ─────────────────────────────────────────────────────────────────────────────

// ─── GET /api/kpi/summary ────────────────────────────────────────────────────
export interface KpiSummary {
  total_spend: number;
  total_revenue: number;
  overall_roas: number;
  total_clicks: number;
  total_conversions: number;
  conversion_rate: number;
}

// ─── GET /api/kpi/health ─────────────────────────────────────────────────────
export interface HealthDimensions {
  efficiency: number;
  growth: number;
  engagement: number;
  budget: number;
  future: number;
}

export interface HealthScore {
  overall: number;
  status: string;
  dimensions: HealthDimensions;
  strengths: string[];
  weaknesses: string[];
}

// ─── GET /api/kpi/business-metrics ───────────────────────────────────────────
export interface BusinessMetrics {
  roas: number;
  cpa: number;
  cac: number;
  ctr: number;
  conversion_rate: number;
  revenue_growth_pct: number;
  customer_growth_pct: number;
  forecast_revenue: number;
  forecast_customers: number;
  forecast_growth_pct: number;
}

// ─── GET /api/channels ───────────────────────────────────────────────────────
export interface ChannelMetric {
  name: string;
  spend: number;
  revenue: number;
  roas: number;
  cpa: number;
  ctr: number;
  conversion_rate: number;
  contribution_pct: number;
  efficiency_score: number;
  clicks: number;
  conversions: number;
  is_best_roas: boolean;
  is_worst_roas: boolean;
}

export interface ChannelsResponse {
  channels: ChannelMetric[];
  best_roas_channel: string;
  worst_roas_channel: string;
}

// ─── GET /api/channels/{channel_name} ────────────────────────────────────────
export interface ChannelMonthlyTrend {
  month: string;
  spend: number;
  revenue: number;
  roas: number;
}

export interface ChannelDetail extends ChannelMetric {
  monthly_trend: ChannelMonthlyTrend[];
}

// ─── GET /api/insights ───────────────────────────────────────────────────────
export interface BestPerformers {
  highest_revenue: string;
  highest_roas: string;
  highest_ctr: string;
  best_conversion_rate: string;
  lowest_cpa: string;
}

export interface WorstPerformers {
  lowest_revenue: string;
  lowest_roas: string;
  highest_cpa: string;
  lowest_ctr: string;
}

export interface ChannelContribution {
  channel: string;
  pct: number;
}

export interface EfficiencyRank {
  channel: string;
  score: number;
}

export interface InsightsResponse {
  best_performers: BestPerformers;
  worst_performers: WorstPerformers;
  revenue_contribution: ChannelContribution[];
  spend_contribution: ChannelContribution[];
  efficiency_ranking: EfficiencyRank[];
  executive_insight: string[];
}

// ─── GET /api/optimizer/recommendations ──────────────────────────────────────
export interface ChannelAllocation {
  channel: string;
  current_pct: number;
  recommended_pct: number;
  change_pct: number;
  recommended_spend: number;
  direction: 'increase' | 'decrease' | 'maintain';
}

export interface OptimizerRecommendations {
  total_budget: number;
  allocations: ChannelAllocation[];
  top_opportunities: string[];
  reduce_channels: string[];
  executive_recommendation: string;
}

// ─── POST /api/optimizer/simulate ────────────────────────────────────────────
export interface SimulateAllocationRequest {
  budget: number;
  allocations: Record<string, number>; // { channel_name: pct }
}

export interface SimulateAllocationResponse {
  projected_revenue: number;
  projected_roas: number;
  projected_new_customers: number;
  delta_revenue_vs_current: number;
  delta_roas_vs_current: number;
}

// ─── GET /api/forecast/history ───────────────────────────────────────────────
export interface MonthlyHistoryRow {
  month: string;
  spend: number;
  revenue: number;
  roas: number;
  ctr: number;
  conversion_rate: number;
  cpa: number;
  cac: number;
  conversions: number;
  new_customers: number;
}

export interface ForecastHistoryResponse {
  history: MonthlyHistoryRow[];
}

// ─── GET /api/forecast/projection ────────────────────────────────────────────
export interface ForecastRow {
  month: string;
  spend: number;
  revenue: number;
  roas: number;
  cpa: number;
  cac: number;
  conversions: number;
  new_customers: number;
}

export interface ForecastGrowthSummary {
  revenue_growth_pct: number;
  spend_growth_pct: number;
  customer_growth_pct: number;
  roas_change: number;
}

export interface ForecastProjectionResponse {
  projection: ForecastRow[];
  growth_summary: ForecastGrowthSummary;
  interpretation: string[];
}

// ─── POST /api/scenarios/simulate ────────────────────────────────────────────
export interface ScenarioRequest {
  from_channel: string;
  to_channel: string;
  shift_pct: number;
  budget: number;
}

export interface ScenarioResponse {
  budget_shifted: number;
  estimated_revenue_gain: number;
  estimated_new_customers: number;
  recommendation: string;
  summary: string;
}

// ─── GET /api/decisions/recommendations ──────────────────────────────────────
export interface ExecutiveRecommendation {
  rank: number;
  text: string;
  category: string;
  priority: 'High' | 'Medium' | 'Low';
  score: number;
  confidence_pct: number;
  expected_impact: string;
  owner: string;
  timeline: string;
  business_risk: string;
  justification: string;
  supporting_evidence: string[];
}

export interface RecommendationsResponse {
  recommendations: ExecutiveRecommendation[];
}

// ─── GET /api/decisions/evidence ─────────────────────────────────────────────
export interface EvidenceRow {
  source: string;
  category: string;
  metric: string;
  value: string;
  insight: string;
  impact: 'Positive' | 'Neutral' | 'Negative';
  confidence_pct: number;
}

export interface EvidenceResponse {
  evidence: EvidenceRow[];
}

// ─── GET /api/decisions/risks ────────────────────────────────────────────────
export interface RiskItem {
  name: string;
  severity: 'High' | 'Medium' | 'Low';
  probability_pct: number;
  business_impact: string;
  reason: string;
}

export interface RisksResponse {
  risks: RiskItem[];
}

// ─── GET /api/decisions/opportunities ────────────────────────────────────────
export interface OpportunityItem {
  name: string;
  category: string;
  priority: 'High' | 'Medium' | 'Low';
  expected_impact: string;
  confidence_pct: number;
  reason: string;
  recommendation: string;
  supporting_evidence: string[];
}

export interface OpportunitiesResponse {
  opportunities: OpportunityItem[];
}

// ─── Shared utility types ─────────────────────────────────────────────────────
export type Priority = 'High' | 'Medium' | 'Low';
export type Severity = 'High' | 'Medium' | 'Low';
export type Impact = 'Positive' | 'Neutral' | 'Negative';

// -----------------------------------------------------------------------------
// Compatibility aliases for atlasApi.ts
// -----------------------------------------------------------------------------

export type KpiSummaryResponse = KpiSummary;
export type HealthScoreResponse = HealthScore;
export type BusinessMetricsResponse = BusinessMetrics;

export type ChannelSummary = ChannelMetric;
export type ChannelDetailResponse = ChannelDetail;

export type OptimizerRecommendationsResponse = OptimizerRecommendations;
export type OptimizerSimulatePayload = SimulateAllocationRequest;
export type OptimizerSimulateResponse = SimulateAllocationResponse;

export type ScenarioSimulatePayload = ScenarioRequest;
export type ScenarioSimulateResponse = ScenarioResponse;

export type DecisionsRecommendationsResponse = RecommendationsResponse;