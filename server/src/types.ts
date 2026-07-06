// Shared domain types for the KnowMyPolicy backend.
// Kept in sync with the frontend's src/types.ts result shapes.

export type FamilyComposition =
  | 'self'
  | 'self_spouse'
  | 'self_spouse_1child'
  | 'self_spouse_2child';

export type CityTier = 'metro' | 'tier2' | 'tier3';

export interface CustomerProfile {
  fullName: string;
  dateOfBirth: string; // yyyy-mm-dd
  pincode: string;
  city: string;
  state: string;
  tier: CityTier;
  family: FamilyComposition;
  monthlyIncome?: number; // gross monthly income in ₹ (optional; sizes the cover)
}

export interface UploadedPolicy {
  fileName: string;
  mimeType: string;
  base64Data: string; // no data: prefix
  sizeBytes: number;
}

export interface SumAssuredEstimate {
  recommendedLakhs: number;
  minLakhs: number;
  maxLakhs: number;
  reasons: string[];
}

export interface PolicyDetail {
  insurer: string;
  planName: string;
  suggestedSumInsuredLakhs?: string;
  approxAnnualPremium?: string;
  keyStrengths: string[];
  whatsCovered: string[];
  whatsNotCovered: string[];
  bestFor?: string;
  whyRecommended?: string;
}

export interface RecommendationResult {
  kind: 'recommendation';
  rightSumAssured: { amount: string; reasoning: string };
  topPolicies: PolicyDetail[];
  howToChoose?: string[];
  disclaimer?: string;
}

export interface PolicyReviewResult {
  kind: 'review';
  detectedPolicy: {
    insurer?: string;
    planName?: string;
    currentSumInsured?: string;
    premium?: string;
    membersCovered?: string;
  };
  rightSumAssured: {
    amount: string;
    reasoning: string;
    verdict: 'adequate' | 'underinsured' | 'overinsured' | 'unclear';
  };
  goodAboutPolicy: string[];
  gapsVsMarket: {
    feature: string;
    availableInOtherPolicies: string;
    premiumImpact?: string;
  }[];
  alternatives: PolicyDetail[];
  disclaimer?: string;
}

export type AnalysisResult = RecommendationResult | PolicyReviewResult;

export interface GroundingSource {
  title: string;
  uri: string;
}

export const FAMILY_LABELS: Record<
  FamilyComposition,
  { label: string; adults: number; children: number }
> = {
  self: { label: 'Self', adults: 1, children: 0 },
  self_spouse: { label: 'Self + Spouse', adults: 2, children: 0 },
  self_spouse_1child: { label: 'Self + Spouse + 1 Child', adults: 2, children: 1 },
  self_spouse_2child: {
    label: 'Self + Spouse + 2 Children',
    adults: 2,
    children: 2,
  },
};
