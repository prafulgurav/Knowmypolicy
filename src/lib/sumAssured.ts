import type {
  CityTier,
  CustomerProfile,
  FamilyComposition,
  SumAssuredEstimate,
} from '@/types';
import { FAMILY_OPTIONS } from '@/types';
import { ageFromDob } from './age';

// ---------------------------------------------------------------------------
// Right-sum-assured model (India, 2025–26)
//
// The cover is derived from what a serious hospitalisation actually COSTS in the
// customer's city, then cross-checked against income. Two independent needs are
// computed and we recommend the higher of them:
//
//   1. MEDICAL need — enough to fully absorb a major treatment (and a bad year)
//      in that city, scaled for family size and the primary member's age.
//   2. INCOME need  — health cover should be at least ~50% of annual income so a
//      long illness doesn't wipe out savings; high earners need proportionally
//      more. (Standard financial-planning rule of thumb.)
//
//   recommended = round-to-band( max(medicalNeed, incomeNeed) )
// ---------------------------------------------------------------------------

// Typical all-in cost of ONE major hospitalisation for a single adult — a major
// surgery / ICU stay / first-line cardiac or cancer treatment — by city tier.
// Metros (top private hospitals) are the most expensive; smaller towns less so.
const MAJOR_EVENT_COST: Record<CityTier, number> = { metro: 10, tier2: 7, tier3: 5 };

// A cover must absorb a bad YEAR, not a single bill: complications, a second
// event, or months of treatment, plus ~14% annual medical inflation. So the
// base cover for one adult = the major-event cost × this buffer.
const YEAR_BUFFER = 1.5;

// On a family floater the cover is shared, so additional members add a fraction
// of a full event cost (the odds of two large simultaneous claims are lower).
const ADULT_SHARE = 0.6;
const CHILD_SHARE = 0.35;

// Insurers sell these clean cover amounts (₹ lakh).
const BANDS = [5, 7, 10, 15, 20, 25, 30, 40, 50, 75, 100];

function familyParts(family: FamilyComposition) {
  return FAMILY_OPTIONS.find((o) => o.value === family) ?? FAMILY_OPTIONS[0];
}

function ageFactor(age: number | null): { factor: number; note?: string } {
  if (age == null) return { factor: 1 };
  if (age >= 60)
    return { factor: 1.4, note: 'senior primary member (60+), so claims tend to be larger and more frequent' };
  if (age >= 46)
    return { factor: 1.2, note: 'primary member is 46+, where lifestyle-illness risk rises' };
  if (age >= 40)
    return { factor: 1.1, note: 'primary member is in their 40s' };
  return { factor: 1 };
}

// Round to the nearest cover amount insurers actually sell.
function snapToBand(lakhs: number): number {
  let best = BANDS[0];
  for (const b of BANDS) {
    if (Math.abs(b - lakhs) <= Math.abs(best - lakhs)) best = b;
  }
  return best;
}

function bandNeighbours(recommended: number): { min: number; max: number } {
  const idx = BANDS.indexOf(recommended);
  return {
    min: idx > 0 ? BANDS[idx - 1] : recommended,
    max: idx < BANDS.length - 1 ? BANDS[idx + 1] : recommended,
  };
}

export function estimateSumAssured(
  profile: Pick<
    CustomerProfile,
    'tier' | 'family' | 'dateOfBirth' | 'city' | 'monthlyIncome'
  >
): SumAssuredEstimate {
  const { tier, family, dateOfBirth, monthlyIncome } = profile;
  const cityName = profile.city?.trim() || 'your city';
  const parts = familyParts(family);
  const reasons: string[] = [];

  // ---- 1. Medical need (city cost of a serious hospitalisation) ----
  const eventCost = MAJOR_EVENT_COST[tier];
  const tierWord =
    tier === 'metro' ? 'metro / Tier-1' : tier === 'tier2' ? 'Tier-2' : 'Tier-3';
  reasons.push(
    `A major hospitalisation (major surgery, ICU, or first-line cardiac/cancer care) in ${cityName} — a ${tierWord} city — typically costs around ₹${eventCost} lakh for one adult.`
  );

  let medical = eventCost * YEAR_BUFFER;
  reasons.push(
    `Cover should absorb a bad year (complications, a second event, months of treatment) plus ~14% medical inflation, so the base cover for one adult is about ₹${Math.round(
      medical
    )} lakh (≈${YEAR_BUFFER}× that cost).`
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

  // ---- 2. Income need (protect income / lifestyle) ----
  let incomeNeed = 0;
  if (monthlyIncome && monthlyIncome > 0) {
    const annualLakh = (monthlyIncome * 12) / 100000;
    incomeNeed = 0.5 * annualLakh;
    reasons.push(
      `On your income (~₹${formatMoney(monthlyIncome)}/month, ≈₹${annualLakh.toFixed(
        annualLakh >= 10 ? 0 : 1
      )} lakh/year), health cover should be at least ~50% of annual income — about ₹${Math.round(
        incomeNeed
      )} lakh — so a long illness doesn't erode your savings.`
    );
  }

  // ---- Combine: the higher of the two needs ----
  const target = Math.max(medical, incomeNeed);
  const recommended = snapToBand(target);
  const { min, max } = bandNeighbours(recommended);

  if (incomeNeed > medical && incomeNeed > 0) {
    reasons.push('Your income is the deciding factor here — it lifts the recommended cover above the pure medical-cost figure.');
  } else {
    reasons.push('The city medical cost is the deciding factor here.');
  }

  reasons.push(
    'Tip: pair a base cover with a low-cost super top-up to reach higher limits affordably.'
  );

  return { recommendedLakhs: recommended, minLakhs: min, maxLakhs: max, reasons };
}

function formatMoney(rupees: number): string {
  if (rupees >= 100000) return `${(rupees / 100000).toFixed(2)} lakh`;
  return rupees.toLocaleString('en-IN');
}

export function formatLakhs(lakhs: number): string {
  if (lakhs >= 100) return `₹${(lakhs / 100).toFixed(lakhs % 100 === 0 ? 0 : 1)} crore`;
  return `₹${lakhs} lakh`;
}
