import apiClient from './api';
import type { KpiSummary, HealthScore, BusinessMetrics } from '@/types';

export const kpiService = {
  /** GET /api/kpi/summary — portfolio-level totals */
  getSummary: async (): Promise<KpiSummary> => {
    const { data } = await apiClient.get<KpiSummary>('/api/kpi/summary');
    return data;
  },

  /** GET /api/kpi/health — 5-dimension health score */
  getHealthScore: async (): Promise<HealthScore> => {
    const { data } = await apiClient.get<HealthScore>('/api/kpi/health');
    return data;
  },

  /** GET /api/kpi/business-metrics — latest-period metrics + forecast summary */
  getBusinessMetrics: async (): Promise<BusinessMetrics> => {
    const { data } = await apiClient.get<BusinessMetrics>(
      '/api/kpi/business-metrics',
    );
    return data;
  },
};
