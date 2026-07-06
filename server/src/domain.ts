import type {
  CityTier,
  CustomerProfile,
  FamilyComposition,
  SumAssuredEstimate,
} from './types.js';
import { FAMILY_LABELS } from './types.js';

// ---------------------------------------------------------------------------
// Right-sum-assured model (India, 2025–26) — mirrors src/lib/sumAssured.ts.
//
// Cover is derived from the cost of a serious hospitalisation in the customer's
// city, scaled for family + age, then cross-checked against income:
//   recommended = round-to-band( max(medicalNeed, incomeNeed) )
// ---------------------------------------------------------------------------

// Typical all-in cost of ONE major hospitalisation for a single adult by tier.
const MAJOR_EVENT_COST: Record<CityTier, number> = { metro: 10, tier2: 7, tier3: 5 };
const YEAR_BUFFER = 1.5; // absorb a bad year + medical inflation
const ADULT_SHARE = 0.6; // extra adult on a shared floater
const CHILD_SHARE = 0.35;
const BANDS = [5, 7, 10, 15, 20, 25, 30, 40, 50, 75, 100];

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

function ageFactor(age: number | null): { factor: number; note?: string } {
  if (age == null) return { factor: 1 };
  if (age >= 60)
    return { factor: 1.4, note: 'senior primary member (60+), so claims tend to be larger and more frequent' };
  if (age >= 46)
    return { factor: 1.2, note: 'primary member is 46+, where lifestyle-illness risk rises' };
  if (age >= 40) return { factor: 1.1, note: 'primary member is in their 40s' };
  return { factor: 1 };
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

function formatMoney(rupees: number): string {
  if (rupees >= 100000) return `${(rupees / 100000).toFixed(2)} lakh`;
  return rupees.toLocaleString('en-IN');
}

export function estimateSumAssured(
  profile: Pick<
    CustomerProfile,
    'tier' | 'family' | 'dateOfBirth' | 'city' | 'monthlyIncome'
  >
): SumAssuredEstimate {
  const { tier, family, dateOfBirth, monthlyIncome } = profile;
  const cityName = profile.city?.trim() || 'your city';
  const parts = FAMILY_LABELS[family as FamilyComposition] ?? FAMILY_LABELS.self;
  const reasons: string[] = [];

  // 1. Medical need
  const eventCost = MAJOR_EVENT_COST[tier];
  const tierWord =
    tier === 'metro' ? 'metro / Tier-1' : tier === 'tier2' ? 'Tier-2' : 'Tier-3';
  reasons.push(
    `A major hospitalisation (major surgery, ICU, or first-line cardiac/cancer care) in ${cityName} — a ${tierWord} city — typically costs around ₹${eventCost} lakh for one adult.`
  );

  let medical = eventCost * YEAR_BUFFER;
  reasons.push(
    `Cover should absorb a bad year plus ~14% medical inflation, so the base cover for one adult is about ₹${Math.round(medical)} lakh (≈${YEAR_BUFFER}× that cost).`
  );

  const extraAdults = Math.max(0, parts.adults - 1);
  if (extraAdults > 0) {
    const add = extraAdults * eventCost * ADULT_SHARE;
    medical += add;
    reasons.push(
      `+₹${Math.round(add)} lakh for ${extraAdults} more adult on a shared family floater.`
    );
  }
  if (parts.children > 0) {
    const add = parts.children * eventCost * CHILD_SHARE;
    medical += add;
    reasons.push(
      `+₹${Math.round(add)} lakh for ${parts.children} ${parts.children > 1 ? 'children' : 'child'}.`
    );
  }

  const { factor, note } = ageFactor(ageFromDob(dateOfBirth));
  if (factor !== 1) {
    medical *= factor;
    reasons.push(`Increased ${Math.round((factor - 1) * 100)}% because the ${note}.`);
  }

  // 2. Income need
  let incomeNeed = 0;
  if (monthlyIncome && monthlyIncome > 0) {
    const annualLakh = (monthlyIncome * 12) / 100000;
    incomeNeed = 0.5 * annualLakh;
    reasons.push(
      `On your income (~₹${formatMoney(monthlyIncome)}/month, ≈₹${annualLakh.toFixed(annualLakh >= 10 ? 0 : 1)} lakh/year), health cover should be at least ~50% of annual income — about ₹${Math.round(incomeNeed)} lakh.`
    );
  }

  const target = Math.max(medical, incomeNeed);
  const recommended = snap(target);
  const idx = BANDS.indexOf(recommended);

  reasons.push(
    incomeNeed > medical && incomeNeed > 0
      ? 'Your income is the deciding factor here — it lifts the recommended cover above the pure medical-cost figure.'
      : 'The city medical cost is the deciding factor here.'
  );
  reasons.push(
    'Tip: pair a base cover with a low-cost super top-up to reach higher limits affordably.'
  );

  return {
    recommendedLakhs: recommended,
    minLakhs: idx > 0 ? BANDS[idx - 1] : recommended,
    maxLakhs: idx < BANDS.length - 1 ? BANDS[idx + 1] : recommended,
    reasons,
  };
}
