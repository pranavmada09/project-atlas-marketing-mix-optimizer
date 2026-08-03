import { useQuery } from '@tanstack/react-query';
import { decisionsService } from '@/services/decisions.service';
import { QUERY_KEYS, QUERY_STALE_TIME } from '@/lib/constants';

export function useRecommendations() {
  return useQuery({
    queryKey: QUERY_KEYS.decisionsRecommendations,
    queryFn: decisionsService.getRecommendations,
    staleTime: QUERY_STALE_TIME.ANALYTICS,
  });
}

export function useEvidence() {
  return useQuery({
    queryKey: QUERY_KEYS.decisionsEvidence,
    queryFn: decisionsService.getEvidence,
    staleTime: QUERY_STALE_TIME.ANALYTICS,
  });
}

export function useRisks() {
  return useQuery({
    queryKey: QUERY_KEYS.decisionsRisks,
    queryFn: decisionsService.getRisks,
    staleTime: QUERY_STALE_TIME.ANALYTICS,
  });
}

export function useOpportunities() {
  return useQuery({
    queryKey: QUERY_KEYS.decisionsOpportunities,
    queryFn: decisionsService.getOpportunities,
    staleTime: QUERY_STALE_TIME.ANALYTICS,
  });
}
