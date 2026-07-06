// Shared domain types for KnowMyPolicy.

export type FamilyComposition =
  | 'self'
  | 'self_spouse'
  | 'self_spouse_1child'
  | 'self_spouse_2child';

export interface FamilyOption {
  value: FamilyComposition;
  label: string;
  adults: number;
  children: number;
}

export const FAMILY_OPTIONS: FamilyOption[] = [
  { value: 'self', label: 'Self', adults: 1, children: 0 },
  { value: 'self_spouse', label: 'Self + Spouse', adults: 2, children: 0 },
  {
    value: 'self_spouse_1child',
    label: 'Self + Spouse + 1 Child',
    adults: 2,
    children: 1,
  },
  {
    value: 'self_spouse_2child',
    label: 'Self + Spouse + 2 Children',
    adults: 2,
    children: 2,
  },
];

export type CityTier = 'metro' | 'tier2' | 'tier3';

export interface PincodeInfo {
  pincode: string;
  city: string; // district / city
  state: string;
  tier: CityTier;
}

// What the user fills in on the form.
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

// The optional uploaded policy document.
export interface UploadedPolicy {
  fileName: string;
  mimeType: string;
  base64Data: string; // without the data: prefix
  sizeBytes: number;
}

// Deterministic, offline sum-assured recommendation.
export interface SumAssuredEstimate {
  recommendedLakhs: number;
  minLakhs: number;
  maxLakhs: number;
  reasons: string[];
}

// ---- AI analysis result shapes ---------------------------------------------

export interface PolicyDetail {
  insurer: string;
  planName: string;
  suggestedSumInsuredLakhs?: string;
  approxAnnualPremium?: string; // e.g. "₹18,000 – ₹24,000"
  keyStrengths: string[];
  whatsCovered: string[];
  whatsNotCovered: string[];
  bestFor?: string;
  whyRecommended?: string;
}

// Result when the customer did NOT upload a policy.
export interface RecommendationResult {
  kind: 'recommendation';
  rightSumAssured: {
    amount: string; // e.g. "₹20 lakh"
    reasoning: string;
  };
  topPolicies: PolicyDetail[];
  howToChoose?: string[];
  disclaimer?: string;
}

// Result when the customer DID upload a policy.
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
    availableInOtherPolicies: string; // which insurers/plans offer it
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
