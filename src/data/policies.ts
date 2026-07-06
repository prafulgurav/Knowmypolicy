import type { PolicyDetail } from '@/types';

// A curated snapshot of major Indian retail health-insurance plans. This is a
// stable fallback/reference used when no API key is configured and to anchor the
// AI. Feature sets are qualitative and broadly stable; exact premiums are always
// fetched live (they vary by age, city and sum insured). Always verify on the
// insurer's brochure / policy wording before buying.
export const TOP_INDIAN_POLICIES: PolicyDetail[] = [
  {
    insurer: 'HDFC ERGO',
    planName: 'Optima Secure',
    suggestedSumInsuredLakhs: '10–50',
    keyStrengths: [
      '2x cover from day one (Secure benefit) and up to 4x over time',
      '100% bonus regardless of claims (Plus benefit)',
      'No sub-limits on room rent, no co-pay',
    ],
    whatsCovered: [
      'In-patient hospitalisation, day-care, pre/post hospitalisation',
      'Restore benefit (refills exhausted cover)',
      'Home healthcare and AYUSH',
    ],
    whatsNotCovered: [
      'First-year waiting for specific illnesses',
      'Non-medical consumables unless topped up',
    ],
    bestFor: 'Buyers wanting a large effective cover for a modest premium.',
  },
  {
    insurer: 'Niva Bupa',
    planName: 'ReAssure 2.0',
    suggestedSumInsuredLakhs: '10–100',
    keyStrengths: [
      'ReAssure forever — unlimited reinstatement of cover',
      'Lock the Clock (premium based on entry age)',
      'Booster+ carry-forward of unused cover',
    ],
    whatsCovered: [
      'Hospitalisation, day-care, live-organ donor',
      'No room-rent capping on higher variants',
    ],
    whatsNotCovered: ['Standard waiting periods; maternity only on select variants'],
    bestFor: 'Young buyers who want lifelong, refillable cover.',
  },
  {
    insurer: 'Care Health',
    planName: 'Care Supreme',
    suggestedSumInsuredLakhs: '7–100',
    keyStrengths: [
      'Up to 100% No-Claim-Bonus super (cover can double)',
      'Unlimited recharge of sum insured',
      'Optional smart selection to cut premium',
    ],
    whatsCovered: [
      'In-patient, day-care, pre/post hospitalisation, AYUSH',
      'Annual health check-up',
    ],
    whatsNotCovered: ['Consumables rider optional', 'Maternity not standard'],
    bestFor: 'Value seekers who want big bonus accrual.',
  },
  {
    insurer: 'Star Health',
    planName: 'Comprehensive / Assure',
    suggestedSumInsuredLakhs: '5–100',
    keyStrengths: [
      'Largest hospital network and own claims processing',
      'Automatic restoration of sum insured',
      'Wide senior-citizen and pre-existing options',
    ],
    whatsCovered: [
      'Hospitalisation, day-care, delivery/maternity on select plans',
      'Health check-ups, air ambulance on higher plans',
    ],
    whatsNotCovered: ['Some plans carry co-pay for seniors', 'Specific-illness waiting'],
    bestFor: 'Those who value a very large cashless hospital network.',
  },
  {
    insurer: 'ICICI Lombard',
    planName: 'Elevate',
    suggestedSumInsuredLakhs: '5–unlimited',
    keyStrengths: [
      'Unlimited sum insured option and Infinite Career mode',
      'Guaranteed super no-claim bonus',
      'Powerful add-ons (claim protector, jump-start PED)',
    ],
    whatsCovered: [
      'Hospitalisation, modern treatments, worldwide cover add-on',
      'Reset benefit unlimited',
    ],
    whatsNotCovered: ['Some benefits are optional add-ons that raise premium'],
    bestFor: 'Buyers who want to customise heavily with riders.',
  },
  {
    insurer: 'Aditya Birla Health',
    planName: 'Activ One',
    suggestedSumInsuredLakhs: '2–200',
    keyStrengths: [
      'HealthReturns — earn back up to 100% of premium for staying active',
      'Chronic-condition management from day one',
      '100%+ super NCB',
    ],
    whatsCovered: [
      'Hospitalisation, day-care, mental-illness cover',
      'Chronic care for diabetes, asthma, BP',
    ],
    whatsNotCovered: ['Wellness benefit requires app engagement'],
    bestFor: 'Fitness-focused buyers and those with early chronic conditions.',
  },
  {
    insurer: 'Tata AIG',
    planName: 'Medicare Premier',
    suggestedSumInsuredLakhs: '5–100',
    keyStrengths: [
      'Global cover option including planned treatment abroad',
      'Consumables and maternity add-ons',
      'Restore + cumulative bonus',
    ],
    whatsCovered: ['Hospitalisation, maternity/newborn on Premier, wellness'],
    whatsNotCovered: ['Global cover raises premium notably'],
    bestFor: 'Buyers wanting international treatment coverage.',
  },
  {
    insurer: 'ManipalCigna',
    planName: 'ProHealth Prime',
    suggestedSumInsuredLakhs: '5–100',
    keyStrengths: [
      'Reduction in waiting period options',
      'Non-medical consumables covered on Advantage/Protect',
      'Worldwide emergency cover',
    ],
    whatsCovered: ['Hospitalisation, restoration, health maintenance benefit'],
    whatsNotCovered: ['Higher variants needed for consumables'],
    bestFor: 'Buyers who want consumables covered as standard.',
  },
];
