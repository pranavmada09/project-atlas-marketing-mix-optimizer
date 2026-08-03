import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { simulateBudgetV2 } from '@/services/executive.service';
import type { BudgetSimulationRequestV2 } from '@/types/executive';

export function useBudgetSimulationV2(
  request: BudgetSimulationRequestV2 | null,
) {
  return useQuery({
    queryKey: ['analytics-v2', 'budget-simulation', request],
    queryFn: ({ signal }) => simulateBudgetV2(request!, signal),
    enabled: request !== null,
    placeholderData: keepPreviousData,
    retry: 1,
    staleTime: 0,
  });
}
