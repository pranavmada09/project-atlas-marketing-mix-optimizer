import { useQuery } from '@tanstack/react-query';
import {
  fetchAggregates,
  fetchBudgetStrategies,
  fetchDataQuality,
  fetchDecisionAudit,
  fetchDecisionSummary,
  fetchDiscoveries,
  fetchEvidenceWeightedPortfolio,
} from '@/services/executive.service';

const staleTime = 1000 * 60 * 10;

export function useEvidenceWeightedPortfolio() {
  return useQuery({
    queryKey: ['analytics-v2', 'evidence-weighted-portfolio'],
    queryFn: fetchEvidenceWeightedPortfolio,
    staleTime,
  });
}

export function useBudgetStrategiesV2() {
  return useQuery({
    queryKey: ['analytics-v2', 'budget-strategies'],
    queryFn: fetchBudgetStrategies,
    staleTime,
  });
}

export function useDiscoveriesV2() {
  return useQuery({
    queryKey: ['analytics-v2', 'discoveries'],
    queryFn: fetchDiscoveries,
    staleTime,
  });
}

export function useDecisionSummaryV2() {
  return useQuery({
    queryKey: ['analytics-v2', 'decision-summary'],
    queryFn: fetchDecisionSummary,
    staleTime,
  });
}

export function useDataQualityV2() {
  return useQuery({
    queryKey: ['analytics-v2', 'data-quality'],
    queryFn: fetchDataQuality,
    staleTime,
  });
}

export function useDecisionAuditV2() {
  return useQuery({
    queryKey: ['analytics-v2', 'decision-audit'],
    queryFn: fetchDecisionAudit,
    staleTime,
  });
}

export function useAggregatesV2() {
  return useQuery({
    queryKey: ['analytics-v2', 'aggregates'],
    queryFn: fetchAggregates,
    staleTime,
  });
}
