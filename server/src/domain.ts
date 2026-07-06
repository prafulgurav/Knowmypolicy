import type {
  CityTier,
  CustomerProfile,
  FamilyComposition,
  SumAssuredEstimate,
} from './types.js';
import { FAMILY_LABELS } from './types.js';

// Deterministic sum-assured heuristic (mirrors the frontend) used to anchor the
// AI. Figures reflect Indian family-floater norms for 2025–26.

const BASE_BY_TIER: Record<CityTier, number> = { metro: 10, tier2: 7, tier3: 5 };
const ADULT_ADDON: Record<CityTier, number> = { metro: 8, tier2: 5, tier3: 4 };
const CHILD_ADDON: Record<CityTier, number> = { metro: 4, tier2: 3, tier3: 2 };
const BANDS = [5, 7, 10, 15, 20, 25, 30, 50, 75, 100];

export function ageFromDob(dob: string): number | null {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age--;
  return age;
}

function snap(lakhs: number): number {
  let best = BANDS[0];
  for (const b of BANDS) {
    if (Math.abs(b - lakhs) <= Math.abs(best - lakhs)) best = b;
  }
  return best;
}

export function tierLabel(tier: CityTier): string {
  return tier === 'metro'
    ? 'Metro / Tier-1'
    : tier === 'tier2'
      ? 'Tier-2'
      : 'Tier-3 / smaller town';
}

export function formatLakhs(lakhs: number): string {
  if (lakhs >= 100)
    return `₹${(lakhs / 100).toFixed(lakhs % 100 === 0 ? 0 : 1)} crore`;
  return `₹${lakhs} lakh`;
}

export function estimateSumAssured(
  profile: Pick<CustomerProfile, 'tier' | 'family' | 'dateOfBirth'>
): SumAssuredEstimate {
  const { tier, family, dateOfBirth } = profile;
  const parts = FAMILY_LABELS[family as FamilyComposition] ?? FAMILY_LABELS.self;
  const reasons: string[] = [];

  let base = BASE_BY_TIER[tier];
  reasons.push(
    `Baseline of ₹${base} lakh for a healthy adult in a ${tierLabel(tier)} city.`
  );

  const extraAdults = Math.max(0, parts.adults - 1);
  if (extraAdults > 0) {
    base += extraAdults * ADULT_ADDON[tier];
    reasons.push(
      `+₹${extraAdults * ADULT_ADDON[tier]} lakh for an additional adult on a shared floater.`
    );
  }
  if (parts.children > 0) {
    base += parts.children * CHILD_ADDON[tier];
    reasons.push(
      `+₹${parts.children * CHILD_ADDON[tier]} lakh for ${parts.children} ${parts.children > 1 ? 'children' : 'child'}.`
    );
  }

  const age = ageFromDob(dateOfBirth);
  if (age != null) {
    if (age >= 60) {
      base *= 1.35;
      reasons.push('Uplift for a senior (60+) primary member.');
    } else if (age >= 46) {
      base *= 1.2;
      reasons.push('Uplift for the primary member being 46+.');
    } else if (age >= 40) {
      base *= 1.1;
      reasons.push('Small uplift for the primary member being in their 40s.');
    }
  }

  const recommended = snap(base);
  const idx = BANDS.indexOf(recommended);
  return {
    recommendedLakhs: recommended,
    minLakhs: idx > 0 ? BANDS[idx - 1] : recommended,
    maxLakhs: idx < BANDS.length - 1 ? BANDS[idx + 1] : recommended,
    reasons,
  };
}
