import apiClient from '@/services/api';
import type {
  TrustEvidence,
  TrustOpportunity,
  TrustRecommendation,
  TrustRisk,
  TrustEvidenceV2,
  TrustModelValidation,
} from '@/types/trust';

export async function fetchTrustRecommendations(): Promise<
  TrustRecommendation[]
> {
  const { data } =
    await apiClient.get<TrustRecommendation[]>('/api/recommendations');
  return data;
}

export async function fetchTrustEvidence(): Promise<TrustEvidence[]> {
  const { data } = await apiClient.get<TrustEvidence[]>('/api/evidence');
  return data;
}

export async function fetchTrustEvidenceV2(): Promise<TrustEvidenceV2[]> {
  const { data } = await apiClient.get<TrustEvidenceV2[]>('/api/evidence', {
    params: { version: 'v2' },
  });
  return data;
}

export async function fetchTrustModelValidation(): Promise<TrustModelValidation> {
  const { data } = await apiClient.get<TrustModelValidation>(
    '/api/model-validation',
  );
  return data;
}

export async function fetchTrustRisks(): Promise<TrustRisk[]> {
  const { data } = await apiClient.get<TrustRisk[]>('/api/risks');
  return data;
}

export async function fetchTrustOpportunities(): Promise<TrustOpportunity[]> {
  const { data } =
    await apiClient.get<TrustOpportunity[]>('/api/opportunities');
  return data;
}
