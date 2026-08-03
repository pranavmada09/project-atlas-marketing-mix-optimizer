export interface LiveKpis {
  total_spend: number;
  total_revenue: number;
  overall_roas: number;
  total_clicks: number;
  total_conversions: number;
  conversion_rate: number;
}

export interface LiveChannel {
  channel: string;
  Spend: number;
  Revenue: number;
  Clicks: number;
  Conversions: number;
  ROAS: number;
  CPA: number;
}

export interface LiveForecast {
  date: string;
  spend: number;
  revenue: number;
  new_customers: number;
  ROAS: number;
  CTR: number;
  'Conversion Rate': number;
  CPA: number;
  CAC: number;
}

export interface LiveHealth {
  Growth: number;
  Efficiency: number;
  Engagement: number;
  Budget: number;
  Future: number;
  Overall: number;
  Status: string;
  Strengths: string[];
  Weaknesses: string[];
}

export interface LiveRisk {
  Risk: string;
  Severity: string;
  Probability: number;
  Impact: string;
  Reason: string;
}

export interface LiveOpportunity {
  Opportunity: string;
  Category: string;
  Priority: string;
  'Expected Impact': string;
  Confidence: number;
  Reason: string;
  Recommendation: string;
  Evidence: string[];
}

export interface LiveRecommendation {
  Recommendation: string;
  Category: string;
  Priority: string;
  'Expected Impact': string;
  Confidence: number;
  'Recommendation Score': number;
  'Business Justification': string;
  Evidence: string[];
  Owner: string;
  Timeline: string;
  Risk: string;
}

export interface LiveBudget {
  channel: string;
  'Current Budget %': number;
  'Recommended Budget %': number;
  'Budget Change %': number;
  'Recommended Spend': number;
}

export interface LiveEvidence {
  Source: string;
  Category: string;
  Metric: string;
  Value: number | string;
  'Display Value': string;
  'Business Meaning': string;
  Impact: string;
  Confidence: number;
}

export interface LiveAllocationScenarioChannel {
  channel: string;
  allocation_percent: number;
  allocated_spend: number;
  spend_delta: number;
  projected_revenue: number;
  projected_customers: number;
  projected_roas: number;
  historical_roas: number;
  performance_rating: string;
  rank: number;
}

export interface LiveAllocationScenario {
  scenario_name: string;
  information_type: 'OBSERVED' | 'SIMULATED';
  total_budget: number;
  projected_revenue: number;
  revenue_delta: number;
  projected_roas: number;
  roas_delta: number;
  projected_customers: number;
  customer_delta: number;
  budget_utilization: number;
  baseline: {
    observed_spend: number;
    observed_revenue: number;
    observed_roas: number;
    observed_customers: number;
  };
  channels: LiveAllocationScenarioChannel[];
  risk_context: { risk: string; severity: string; reason: string }[];
  confidence_context: { level: string; description: string };
  assumptions: string[];
  model: { name: string; version: string; channels_evaluated: number };
}

export interface LiveBudgetScenarios {
  baseline: LiveAllocationScenario;
  optimized: LiveAllocationScenario;
  allocations: {
    current: Record<string, number>;
    recommended: Record<string, number>;
  };
}

export interface BudgetSimulationRequest {
  allocations: Record<string, number>;
  scenario_name?: string;
}

export interface LiveInsights {
  marketing: { Insight: string }[];
  forecast: Array<{
    'Projected Revenue Growth (%)': number;
    'Projected Spend Growth (%)': number;
    'Projected Customer Growth (%)': number;
    'Projected ROAS Change': number;
    'Revenue Insight': string;
    'Efficiency Insight': string;
    'Spend Insight': string;
    Recommendation: string;
  }>;
}

export interface LiveDashboard {
  kpis: LiveKpis;
  channels: LiveChannel[];
  forecast: LiveForecast[];
  history: LiveForecast[];
  budget: LiveBudget[];
  health: LiveHealth;
  risks: LiveRisk[];
  opportunities: LiveOpportunity[];
  recommendations: LiveRecommendation[];
}
