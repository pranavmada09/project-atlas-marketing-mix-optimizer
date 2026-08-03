import { useQuery } from '@tanstack/react-query';
import {
  fetchTrustEvidence,
  fetchTrustEvidenceV2,
  fetchTrustModelValidation,
  fetchTrustOpportunities,
  fetchTrustRecommendations,
  fetchTrustRisks,
} from '@/services/trust.service';

const staleTime = 1000 * 60 * 10;

export function useTrustRecommendations() {
  return useQuery({
    queryKey: ['trust-atlas', 'recommendations'],
    queryFn: fetchTrustRecommendations,
    staleTime,
  });
}

export function useTrustEvidence() {
  return useQuery({
    queryKey: ['trust-atlas', 'evidence'],
    queryFn: fetchTrustEvidence,
    staleTime,
  });
}

export function useTrustEvidenceV2() {
  return useQuery({
    queryKey: ['trust-atlas', 'evidence', 'v2'],
    queryFn: fetchTrustEvidenceV2,
    staleTime,
  });
}

export function useTrustModelValidation() {
  return useQuery({
    queryKey: ['trust-atlas', 'model-validation'],
    queryFn: fetchTrustModelValidation,
    staleTime,
  });
}

export function useTrustRisks() {
  return useQuery({
    queryKey: ['trust-atlas', 'risks'],
    queryFn: fetchTrustRisks,
    staleTime,
  });
}

export function useTrustOpportunities() {
  return useQuery({
    queryKey: ['trust-atlas', 'opportunities'],
    queryFn: fetchTrustOpportunities,
    staleTime,
  });
}
