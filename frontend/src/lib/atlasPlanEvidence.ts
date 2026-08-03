import type { TrustEvidenceV2 } from '@/types/trust';

export const ATLAS_PLAN_PRIMARY_EVIDENCE_IDS: readonly string[] = [
  'F02',
  'F06',
  'M01',
];

export function selectAtlasPlanPrimaryEvidence(
  evidence: TrustEvidenceV2[],
  applicableIds: string[],
) {
  return ATLAS_PLAN_PRIMARY_EVIDENCE_IDS.filter((id) =>
    applicableIds.includes(id),
  )
    .map((id) => evidence.find((item) => item.id === id))
    .filter((item): item is TrustEvidenceV2 => Boolean(item));
}
