import apiClient from './api';
import type {
  RecommendationsResponse,
  EvidenceResponse,
  RisksResponse,
  OpportunitiesResponse,
} from '@/types';

export const decisionsService = {
  /** GET /api/decisions/recommendations — ranked executive recommendations */
  getRecommendations: async (): Promise<RecommendationsResponse> => {
    const { data } = await apiClient.get<RecommendationsResponse>(
      '/api/decisions/recommendations',
    );
    return data;
  },

  /** GET /api/decisions/evidence — full decision evidence ledger */
  getEvidence: async (): Promise<EvidenceResponse> => {
    const { data } = await apiClient.get<EvidenceResponse>(
      '/api/decisions/evidence',
    );
    return data;
  },

  /** GET /api/decisions/risks — business risk assessment */
  getRisks: async (): Promise<RisksResponse> => {
    const { data } = await apiClient.get<RisksResponse>('/api/decisions/risks');
    return data;
  },

  /** GET /api/decisions/opportunities — scored growth opportunities */
  getOpportunities: async (): Promise<OpportunitiesResponse> => {
    const { data } = await apiClient.get<OpportunitiesResponse>(
      '/api/decisions/opportunities',
    );
    return data;
  },
};
