import { useQuery, useMutation } from '@tanstack/react-query';
import { optimizerService } from '@/services/optimizer.service';
import { QUERY_KEYS, QUERY_STALE_TIME, MONTHLY_BUDGET_INR } from '@/lib/constants';
import type { SimulateAllocationRequest } from '@/types';

export function useOptimizerRecommendations(
  budget: number = MONTHLY_BUDGET_INR,
) {
  return useQuery({
    queryKey: QUERY_KEYS.optimizerRecommendations(budget),
    queryFn: () => optimizerService.getRecommendations(budget),
    staleTime: QUERY_STALE_TIME.ANALYTICS,
  });
}

/**
 * Mutation hook for live slider simulation.
 * Callers are responsible for debouncing (recommended: 300ms).
 * React state updates optimistically; this mutation updates projected KPIs.
 */
export function useSimulateAllocation() {
  return useMutation({
    mutationFn: (payload: SimulateAllocationRequest) =>
      optimizerService.simulate(payload),
  });
}
