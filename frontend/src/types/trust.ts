export interface TrustRecommendation {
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

export interface TrustEvidence {
  Source: string;
  Category: string;
  Metric: string;
  Value: string | number;
  'Display Value': string;
  'Business Meaning': string;
  Impact: string;
  Confidence: number;
}

export interface TrustRisk {
  Risk: string;
  Severity: string;
  Probability: number;
  Impact: string;
  Reason: string;
}

export interface TrustOpportunity {
  Opportunity: string;
  Category: string;
  Priority: string;
  'Expected Impact': string;
  Confidence: number;
  Reason: string;
  Recommendation: string;
  Evidence: string[];
}

export interface TrustEvidenceV2 {
  id: string;
  classification: string;
  evidence_strength: string;
  claim: string;
  scope: string;
  method: string;
  validation: unknown;
  limitations: string[];
}

export interface TrustValidationMetrics {
  MAPE: number;
  MAE: number;
  RMSE: number;
}

export interface TrustModelValidation {
  method: string;
  folds: Array<{
    train_through_year: number;
    validation_year: number;
    outcomes: Record<
      string,
      {
        baseline: TrustValidationMetrics;
        model: TrustValidationMetrics;
        mape_improvement_percentage_points: number;
      }
    >;
    candidate_effects: Record<string, boolean>;
  }>;
  average_mape_improvement_percentage_points: Record<string, number>;
  model_validated: boolean;
  validation_status: string;
  limitations: string[];
}
