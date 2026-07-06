import type {
  CustomerProfile,
  RecommendationResult,
  SumAssuredEstimate,
} from '@/types';
import { TOP_INDIAN_POLICIES } from '@/data/policies';
import { formatLakhs } from './sumAssured';
import { tierLabel } from './pincode';

// Used when no Gemini API key is configured: a transparent, offline
// recommendation from the deterministic estimate + curated policy data.
// Premiums are intentionally omitted here because they must be fetched live.
export function buildOfflineRecommendation(
  profile: CustomerProfile,
  estimate: SumAssuredEstimate
): RecommendationResult {
  return {
    kind: 'recommendation',
    rightSumAssured: {
      amount: `${formatLakhs(estimate.recommendedLakhs)} (workable range ${formatLakhs(
        estimate.minLakhs
      )}–${formatLakhs(estimate.maxLakhs)})`,
      reasoning: `${estimate.reasons.join(' ')} This is an offline estimate for a ${tierLabel(
        profile.tier
      )} location; configure ANTHROPIC_API_KEY on the backend to get live premiums and a tailored top-5.`,
    },
    topPolicies: TOP_INDIAN_POLICIES.slice(0, 5).map((p) => ({
      ...p,
      suggestedSumInsuredLakhs: String(estimate.recommendedLakhs),
      approxAnnualPremium: 'Configure the backend for a live premium estimate',
      whyRecommended: p.bestFor,
    })),
    howToChoose: [
      'Prefer plans with no room-rent cap and no disease-wise sub-limits.',
      'Look for automatic restoration/recharge of the sum insured.',
      'Check the pre-existing-disease waiting period (shorter is better).',
      'Pair a base cover with a super top-up to reach high limits cheaply.',
      'Confirm the cashless hospital network near your PIN code.',
    ],
    disclaimer:
      'Offline estimate from curated data. Verify features and premiums on the insurer brochure before buying.',
  };
}
