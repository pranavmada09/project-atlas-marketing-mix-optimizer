import apiClient from '@/services/api';
import type {
  BudgetSimulationRequest,
  LiveAllocationScenario,
  LiveBudgetScenarios,
  LiveDashboard,
  LiveEvidence,
  LiveInsights,
} from '@/types/live';
import { mapDashboardData } from '@/mappers/dashboardMapper';

export async function fetchLiveDashboard(): Promise<LiveDashboard> {
  const { data } = await apiClient.get<LiveDashboard>('/api/dashboard');
  return mapDashboardData(data);
}

export async function fetchLiveEvidence(): Promise<LiveEvidence[]> {
  const { data } = await apiClient.get<LiveEvidence[]>('/api/evidence');
  return data;
}

export async function fetchBudgetScenarios(): Promise<LiveBudgetScenarios> {
  const { data } = await apiClient.get<LiveBudgetScenarios>('/api/budget/scenarios');
  return data;
}

export async function simulateBudgetAllocation(request: BudgetSimulationRequest): Promise<LiveAllocationScenario> {
  const { data } = await apiClient.post<LiveAllocationScenario>('/api/budget/simulate', request);
  return data;
}

export async function fetchLiveInsights(): Promise<LiveInsights> {
  const { data } = await apiClient.get<LiveInsights>('/api/insights');
  return data;
}
