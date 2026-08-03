import apiClient from './api';
import { ENDPOINTS } from '@/config/api';
import type {
  KpiSummaryResponse,
  HealthScoreResponse,
  BusinessMetricsResponse,
  ChannelSummary,
  ChannelDetailResponse,
  OptimizerRecommendationsResponse,
  OptimizerSimulatePayload,
  OptimizerSimulateResponse,
  ForecastHistoryResponse,
  ForecastProjectionResponse,
  ScenarioSimulatePayload,
  ScenarioSimulateResponse,
  DecisionsRecommendationsResponse,
  EvidenceResponse,
  RisksResponse,
  OpportunitiesResponse,
} from '@/types/api';

// ─────────────────────────────────────────────────────────────────────────────
// PROJECT ATLAS — Centralised API Function Layer
//
// All FastAPI calls funnel through this file.
// Hooks import from here; they never construct URLs directly.
//
// Functions return raw Axios response data (.data) so hooks get typed payloads.
// Endpoint stubs are wired to real paths — backends calls activate when
// VITE_API_BASE_URL points at a live FastAPI server.
// ─────────────────────────────────────────────────────────────────────────────

// ─── KPI & Business Health ────────────────────────────────────────────────────

export async function fetchKpiSummary(): Promise<KpiSummaryResponse> {
  const res = await apiClient.get<KpiSummaryResponse>(ENDPOINTS.kpi.summary);
  return res.data;
}

export async function fetchHealthScore(): Promise<HealthScoreResponse> {
  const res = await apiClient.get<HealthScoreResponse>(ENDPOINTS.kpi.health);
  return res.data;
}

export async function fetchBusinessMetrics(): Promise<BusinessMetricsResponse> {
  const res = await apiClient.get<BusinessMetricsResponse>(
    ENDPOINTS.kpi.businessMetrics,
  );
  return res.data;
}

// ─── Channel Performance ──────────────────────────────────────────────────────

export async function fetchChannels(
  sortBy?: string,
): Promise<ChannelSummary[]> {
  const res = await apiClient.get<ChannelSummary[]>(ENDPOINTS.channels.list, {
    params: sortBy ? { sort_by: sortBy } : undefined,
  });
  return res.data;
}

export async function fetchChannelByName(
  name: string,
): Promise<ChannelDetailResponse> {
  const res = await apiClient.get<ChannelDetailResponse>(
    ENDPOINTS.channels.detail(name),
  );
  return res.data;
}

// ─── Budget Optimizer ─────────────────────────────────────────────────────────

export async function fetchOptimizerRecommendations(
  budget: number,
): Promise<OptimizerRecommendationsResponse> {
  const res = await apiClient.get<OptimizerRecommendationsResponse>(
    ENDPOINTS.optimizer.recommendations,
    { params: { budget } },
  );
  return res.data;
}

export async function simulateAllocation(
  payload: OptimizerSimulatePayload,
): Promise<OptimizerSimulateResponse> {
  const res = await apiClient.post<OptimizerSimulateResponse>(
    ENDPOINTS.optimizer.simulate,
    payload,
  );
  return res.data;
}

// ─── Forecasting ──────────────────────────────────────────────────────────────

export async function fetchForecastHistory(): Promise<ForecastHistoryResponse> {
  const res = await apiClient.get<ForecastHistoryResponse>(
    ENDPOINTS.forecast.history,
  );
  return res.data;
}

export async function fetchForecastProjection(): Promise<ForecastProjectionResponse> {
  const res = await apiClient.get<ForecastProjectionResponse>(
    ENDPOINTS.forecast.projection,
  );
  return res.data;
}

// ─── Scenario Simulation ──────────────────────────────────────────────────────

export async function simulateScenario(
  payload: ScenarioSimulatePayload,
): Promise<ScenarioSimulateResponse> {
  const res = await apiClient.post<ScenarioSimulateResponse>(
    ENDPOINTS.scenarios.simulate,
    payload,
  );
  return res.data;
}

// ─── Decision Intelligence ────────────────────────────────────────────────────

export async function fetchDecisionRecommendations(): Promise<DecisionsRecommendationsResponse> {
  const res = await apiClient.get<DecisionsRecommendationsResponse>(
    ENDPOINTS.decisions.recommendations,
  );
  return res.data;
}

export async function fetchEvidence(): Promise<EvidenceResponse> {
  const res = await apiClient.get<EvidenceResponse>(
    ENDPOINTS.decisions.evidence,
  );
  return res.data;
}

export async function fetchRisks(): Promise<RisksResponse> {
  const res = await apiClient.get<RisksResponse>(ENDPOINTS.decisions.risks);
  return res.data;
}

export async function fetchOpportunities(): Promise<OpportunitiesResponse> {
  const res = await apiClient.get<OpportunitiesResponse>(
    ENDPOINTS.decisions.opportunities,
  );
  return res.data;
}

// ─── Report Export ────────────────────────────────────────────────────────────

/**
 * Triggers a browser file download for the executive report.
 * Returns the blob URL so the caller can revoke it after download.
 */
export async function downloadReport(): Promise<string> {
  const res = await apiClient.get<Blob>(ENDPOINTS.report.export, {
    responseType: 'blob',
  });
  const url = URL.createObjectURL(res.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = `atlas-report-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return url;
}

// ─── Executive Dashboard ─────────────────────────────────────────────────────

export async function fetchDashboard() {
  const res = await apiClient.get(
    ENDPOINTS.dashboard.summary,
  );

  return res.data;
}