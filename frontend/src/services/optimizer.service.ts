import apiClient from './api';
import type {
  OptimizerRecommendations,
  SimulateAllocationRequest,
  SimulateAllocationResponse,
} from '@/types';

export const optimizerService = {
  /**
   * GET /api/optimizer/recommendations?budget=N
   * Returns ROAS-weighted recommended allocation for the given monthly budget.
   */
  getRecommendations: async (
    budget: number,
  ): Promise<OptimizerRecommendations> => {
    const { data } = await apiClient.get<OptimizerRecommendations>(
      '/api/optimizer/recommendations',
      { params: { budget } },
    );
    return data;
  },

  /**
   * POST /api/optimizer/simulate
   * Projects revenue, ROAS, and customers for a custom allocation.
   * Called on every slider interaction (debounced on the caller side).
   */
  simulate: async (
    payload: SimulateAllocationRequest,
  ): Promise<SimulateAllocationResponse> => {
    const { data } = await apiClient.post<SimulateAllocationResponse>(
      '/api/optimizer/simulate',
      payload,
    );
    return data;
  },
};
