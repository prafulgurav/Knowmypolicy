import type { CityTier, PincodeInfo } from '@/types';

// Metro / Tier-1 cities (higher healthcare cost => higher recommended cover).
const METRO_CITIES = [
  'mumbai',
  'delhi',
  'new delhi',
  'bengaluru',
  'bangalore',
  'chennai',
  'kolkata',
  'hyderabad',
  'pune',
  'ahmedabad',
  'gurgaon',
  'gurugram',
  'noida',
  'thane',
  'navi mumbai',
];

// Larger Tier-2 cities.
const TIER2_CITIES = [
  'jaipur',
  'lucknow',
  'kanpur',
  'nagpur',
  'indore',
  'bhopal',
  'visakhapatnam',
  'patna',
  'vadodara',
  'surat',
  'coimbatore',
  'kochi',
  'ernakulam',
  'chandigarh',
  'nashik',
  'aurangabad',
  'rajkot',
  'ludhiana',
  'agra',
  'varanasi',
  'mysuru',
  'mysore',
  'guwahati',
  'ranchi',
  'raipur',
  'dehradun',
  'jodhpur',
  'madurai',
  'trivandrum',
  'thiruvananthapuram',
  'vijayawada',
];

export function tierForCity(city: string, state: string): CityTier {
  const c = city.trim().toLowerCase();
  const s = state.trim().toLowerCase();
  if (METRO_CITIES.some((m) => c.includes(m))) return 'metro';
  if (s === 'delhi') return 'metro';
  if (TIER2_CITIES.some((t) => c.includes(t))) return 'tier2';
  return 'tier3';
}

export function tierLabel(tier: CityTier): string {
  switch (tier) {
    case 'metro':
      return 'Metro / Tier-1';
    case 'tier2':
      return 'Tier-2';
    case 'tier3':
      return 'Tier-3 / smaller town';
  }
}

interface PostOffice {
  Name: string;
  District: string;
  State: string;
  Block?: string;
}

interface PostalApiResponse {
  Status: string;
  Message: string;
  PostOffice: PostOffice[] | null;
}

/**
 * Resolve an Indian 6-digit PIN code to city/district + state using the free
 * public postalpincode.in API. Throws a friendly error on failure so the UI
 * can let the user type the city manually.
 */
export async function lookupPincode(pincode: string): Promise<PincodeInfo> {
  if (!/^\d{6}$/.test(pincode)) {
    throw new Error('Enter a valid 6-digit PIN code.');
  }

  const res = await fetch(`https://api.postalpincode.in/pincode/${pincode}`);
  if (!res.ok) {
    throw new Error('Could not reach the PIN code service. Enter city manually.');
  }
  const data = (await res.json()) as PostalApiResponse[];
  const entry = data?.[0];
  if (!entry || entry.Status !== 'Success' || !entry.PostOffice?.length) {
    throw new Error('No location found for this PIN code.');
  }

  const po = entry.PostOffice[0];
  const city = po.District || po.Block || po.Name;
  const state = po.State;
  return {
    pincode,
    city,
    state,
    tier: tierForCity(city, state),
  };
}
