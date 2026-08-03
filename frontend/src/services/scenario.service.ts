import apiClient from './api';
import type { ScenarioRequest, ScenarioResponse } from '@/types';

export const scenarioService = {
  /**
   * POST /api/scenarios/simulate
   * Models revenue and customer impact of reallocating budget between two channels.
   * All arithmetic is owned by the Python backend.
   */
  simulate: async (payload: ScenarioRequest): Promise<ScenarioResponse> => {
    const { data } = await apiClient.post<ScenarioResponse>(
      '/api/scenarios/simulate',
      payload,
    );
    return data;
  },
};
