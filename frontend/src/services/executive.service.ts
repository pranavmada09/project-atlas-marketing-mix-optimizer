import apiClient from '@/services/api';
import type {
  AggregatesResponse,
  BudgetSimulationRequestV2,
  BudgetSimulationResponseV2,
  BudgetStrategies,
  DataQuality,
  DecisionAuditResponse,
  DecisionSummary,
  Discovery,
  EvidenceWeightedPortfolio,
} from '@/types/executive';

export async function fetchEvidenceWeightedPortfolio(): Promise<EvidenceWeightedPortfolio> {
  const { data } = await apiClient.get<EvidenceWeightedPortfolio>(
    '/api/budget/evidence-weighted-portfolio',
  );
  return data;
}

export async function fetchBudgetStrategies(): Promise<BudgetStrategies> {
  const { data } = await apiClient.get<BudgetStrategies>(
    '/api/budget/strategies',
  );
  return data;
}

export async function fetchDiscoveries(): Promise<Discovery[]> {
  const { data } = await apiClient.get<Discovery[]>('/api/discoveries');
  return data;
}

export async function fetchDecisionSummary(): Promise<DecisionSummary> {
  const { data } = await apiClient.get<DecisionSummary>(
    '/api/decision-summary',
  );
  return data;
}

export async function fetchDataQuality(): Promise<DataQuality> {
  const { data } = await apiClient.get<DataQuality>('/api/data-quality');
  return data;
}

export async function fetchDecisionAudit(): Promise<DecisionAuditResponse> {
  const { data } = await apiClient.get<DecisionAuditResponse>(
    '/api/decision-audit',
  );
  return data;
}

export async function fetchAggregates(): Promise<AggregatesResponse> {
  const { data } = await apiClient.get<AggregatesResponse>('/api/aggregates');
  return data;
}

export async function simulateBudgetV2(
  request: BudgetSimulationRequestV2,
  signal?: AbortSignal,
): Promise<BudgetSimulationResponseV2> {
  const { data } = await apiClient.post<BudgetSimulationResponseV2>(
    '/api/budget/simulate',
    request,
    { signal },
  );
  return data;
}
