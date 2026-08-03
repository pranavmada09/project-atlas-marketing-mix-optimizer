import { useQuery } from '@tanstack/react-query';
import { kpiService } from '@/services/kpi.service';
import { QUERY_KEYS, QUERY_STALE_TIME } from '@/lib/constants';

export function useKpiSummary() {
  return useQuery({
    queryKey: QUERY_KEYS.kpiSummary,
    queryFn: kpiService.getSummary,
    staleTime: QUERY_STALE_TIME.ANALYTICS,
  });
}

export function useHealthScore() {
  return useQuery({
    queryKey: QUERY_KEYS.kpiHealth,
    queryFn: kpiService.getHealthScore,
    staleTime: QUERY_STALE_TIME.ANALYTICS,
  });
}

export function useBusinessMetrics() {
  return useQuery({
    queryKey: QUERY_KEYS.kpiBusinessMetrics,
    queryFn: kpiService.getBusinessMetrics,
    staleTime: QUERY_STALE_TIME.ANALYTICS,
  });
}
