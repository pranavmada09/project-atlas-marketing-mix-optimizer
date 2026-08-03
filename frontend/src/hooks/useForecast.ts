import { useQuery } from '@tanstack/react-query';
import { forecastService } from '@/services/forecast.service';
import { QUERY_KEYS, QUERY_STALE_TIME } from '@/lib/constants';

export function useForecastHistory() {
  return useQuery({
    queryKey: QUERY_KEYS.forecastHistory,
    queryFn: forecastService.getHistory,
    staleTime: QUERY_STALE_TIME.ANALYTICS,
  });
}

export function useForecastProjection() {
  return useQuery({
    queryKey: QUERY_KEYS.forecastProjection,
    queryFn: forecastService.getProjection,
    staleTime: QUERY_STALE_TIME.ANALYTICS,
  });
}
