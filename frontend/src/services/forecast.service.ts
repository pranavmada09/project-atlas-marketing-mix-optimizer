import apiClient from './api';
import type { ForecastHistoryResponse, ForecastProjectionResponse } from '@/types';

export const forecastService = {
  /** GET /api/forecast/history — 36-month monthly aggregates */
  getHistory: async (): Promise<ForecastHistoryResponse> => {
    const { data } = await apiClient.get<ForecastHistoryResponse>(
      '/api/forecast/history',
    );
    return data;
  },

  /** GET /api/forecast/projection — 3-month forward forecast */
  getProjection: async (): Promise<ForecastProjectionResponse> => {
    const { data } = await apiClient.get<ForecastProjectionResponse>(
      '/api/forecast/projection',
    );
    return data;
  },
};
