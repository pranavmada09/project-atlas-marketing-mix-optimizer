import { useMutation, useQuery } from '@tanstack/react-query';
import { fetchBudgetScenarios, fetchLiveDashboard, fetchLiveEvidence, fetchLiveInsights, simulateBudgetAllocation } from '@/services/live.service';
import type { BudgetSimulationRequest } from '@/types/live';

const staleTime = 1000 * 60 * 5;

export function useLiveDashboard() {
  return useQuery({ queryKey: ['dashboard'], queryFn: fetchLiveDashboard, staleTime });
}

export function useLiveEvidence() {
  return useQuery({ queryKey: ['evidence'], queryFn: fetchLiveEvidence, staleTime });
}

export function useBudgetScenarios() {
  return useQuery({ queryKey: ['budget-scenarios'], queryFn: fetchBudgetScenarios, staleTime });
}

export function useBudgetSimulation() {
  return useMutation({
    mutationFn: (request: BudgetSimulationRequest) => simulateBudgetAllocation(request),
  });
}

export function useLiveInsights() {
  return useQuery({ queryKey: ['insights'], queryFn: fetchLiveInsights, staleTime });
}
