import type {
  CityTier,
  CustomerProfile,
  FamilyComposition,
  SumAssuredEstimate,
} from '@/types';
import { FAMILY_OPTIONS } from '@/types';
import { ageFromDob } from './age';

// Deterministic, transparent recommendation used to seed the UI and to anchor
// the AI. Figures reflect Indian family-floater norms for 2025–26 given ~14%
// medical inflation and rising hospitalisation costs in metros. The AI layer
// refines and explains these with live, web-sourced context.

const BASE_BY_TIER: Record<CityTier, number> = {
  metro: 10, // lakhs, baseline for a single healthy adult in a metro
  tier2: 7,
  tier3: 5,
};

// Family floaters are more efficient than summing individual covers, so
// additional members add less than a full base.
const ADULT_ADDON_BY_TIER: Record<CityTier, number> = {
  metro: 8,
  tier2: 5,
  tier3: 4,
};
const CHILD_ADDON_BY_TIER: Record<CityTier, number> = {
  metro: 4,
  tier2: 3,
  tier3: 2,
};

function familyParts(family: FamilyComposition) {
  return (
    FAMILY_OPTIONS.find((o) => o.value === family) ?? FAMILY_OPTIONS[0]
  );
}

// Round to the nearest "clean" cover amount insurers actually sell.
function snapToBand(lakhs: number): number {
  const bands = [5, 7, 10, 15, 20, 25, 30, 50, 75, 100];
  let best = bands[0];
  for (const b of bands) {
    if (Math.abs(b - lakhs) <= Math.abs(best - lakhs)) best = b;
  }
  return best;
}

export function estimateSumAssured(
  profile: Pick<CustomerProfile, 'tier' | 'family' | 'dateOfBirth'>
): SumAssuredEstimate {
  const { tier, family, dateOfBirth } = profile;
  const parts = familyParts(family);
  const reasons: string[] = [];

  let base = BASE_BY_TIER[tier];
  reasons.push(
    `Baseline of ₹${base} lakh for a healthy adult in a ${tier === 'metro' ? 'metro / Tier-1' : tier === 'tier2' ? 'Tier-2' : 'Tier-3'} city, where hospitalisation costs are ${tier === 'metro' ? 'highest' : tier === 'tier2' ? 'moderate' : 'lower'}.`
  );

  const extraAdults = Math.max(0, parts.adults - 1);
  if (extraAdults > 0) {
    base += extraAdults * ADULT_ADDON_BY_TIER[tier];
    reasons.push(
      `+₹${extraAdults * ADULT_ADDON_BY_TIER[tier]} lakh for ${extraAdults} additional adult on a shared family floater.`
    );
  }
  if (parts.children > 0) {
    base += parts.children * CHILD_ADDON_BY_TIER[tier];
    reasons.push(
      `+₹${parts.children * CHILD_ADDON_BY_TIER[tier]} lakh for ${parts.children} ${parts.children > 1 ? 'children' : 'child'}.`
    );
  }

  // Age loading — older primary member => higher expected claims.
  const age = ageFromDob(dateOfBirth);
  if (age != null) {
    if (age >= 60) {
      base *= 1.35;
      reasons.push('Uplift for senior (60+) primary member — higher claim likelihood.');
    } else if (age >= 46) {
      base *= 1.2;
      reasons.push('Uplift because the primary member is 46+; lifestyle-illness risk rises.');
    } else if (age >= 40) {
      base *= 1.1;
      reasons.push('Small uplift for the primary member being in their 40s.');
    }
  }

  const recommended = snapToBand(base);
  const bands = [5, 7, 10, 15, 20, 25, 30, 50, 75, 100];
  const idx = bands.indexOf(recommended);
  const minLakhs = idx > 0 ? bands[idx - 1] : recommended;
  const maxLakhs = idx < bands.length - 1 ? bands[idx + 1] : recommended;

  reasons.push(
    'Consider pairing a base cover with a low-cost super top-up to reach higher limits affordably.'
  );

  return {
    recommendedLakhs: recommended,
    minLakhs,
    maxLakhs,
    reasons,
  };
}

export function formatLakhs(lakhs: number): string {
  if (lakhs >= 100) return `₹${(lakhs / 100).toFixed(lakhs % 100 === 0 ? 0 : 1)} crore`;
  return `₹${lakhs} lakh`;
}
