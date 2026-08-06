// Seed list of IRDAI-registered Indian insurers, used to populate the
// `insurers` table on first run. Sourced from the public IRDAI directories:
//   Health: https://old.irdai.gov.in/ADMINCMS/cms/NormalData_Layout.aspx?page=PageNo264&mid=3.2.10
//   Life:   https://old.irdai.gov.in/ADMINCMS/cms/NormalData_Layout.aspx?page=PageNo129&mid=3.1.9
// The monthly crawl job refreshes each insurer's plan catalogue from its website.
// Admins can add/edit/remove insurers from the Admin console at any time.

export type InsurerType = 'health' | 'life' | 'general';

export interface SeedInsurer {
  name: string;
  type: InsurerType;
  website: string;
}

// Standalone Health Insurers + major general insurers that sell retail health.
export const HEALTH_INSURERS: SeedInsurer[] = [
  { name: 'Aditya Birla Health Insurance', type: 'health', website: 'https://www.adityabirlacapital.com/healthinsurance' },
  { name: 'Care Health Insurance', type: 'health', website: 'https://www.careinsurance.com' },
  { name: 'ManipalCigna Health Insurance', type: 'health', website: 'https://www.manipalcigna.com' },
  { name: 'Niva Bupa Health Insurance', type: 'health', website: 'https://www.nivabupa.com' },
  { name: 'Star Health and Allied Insurance', type: 'health', website: 'https://www.starhealth.in' },
  { name: 'Narayana Health Insurance', type: 'health', website: 'https://www.narayanahealthinsurance.com' },
  { name: 'Galaxy Health Insurance', type: 'health', website: 'https://www.galaxyhealthinsurance.com' },
  // General insurers with large retail-health books
  { name: 'HDFC ERGO General Insurance', type: 'general', website: 'https://www.hdfcergo.com' },
  { name: 'ICICI Lombard General Insurance', type: 'general', website: 'https://www.icicilombard.com' },
  { name: 'Bajaj Allianz General Insurance', type: 'general', website: 'https://www.bajajallianz.com' },
  { name: 'Tata AIG General Insurance', type: 'general', website: 'https://www.tataaig.com' },
  { name: 'The New India Assurance', type: 'general', website: 'https://www.newindia.co.in' },
  { name: 'United India Insurance', type: 'general', website: 'https://uiic.co.in' },
  { name: 'National Insurance', type: 'general', website: 'https://nationalinsurance.nic.co.in' },
  { name: 'The Oriental Insurance', type: 'general', website: 'https://orientalinsurance.org.in' },
  { name: 'SBI General Insurance', type: 'general', website: 'https://www.sbigeneral.in' },
  { name: 'Reliance General Insurance', type: 'general', website: 'https://www.reliancegeneral.co.in' },
  { name: 'Cholamandalam MS General Insurance', type: 'general', website: 'https://www.cholainsurance.com' },
  { name: 'Future Generali India Insurance', type: 'general', website: 'https://general.futuregenerali.in' },
  { name: 'IFFCO Tokio General Insurance', type: 'general', website: 'https://www.iffcotokio.co.in' },
  { name: 'Liberty General Insurance', type: 'general', website: 'https://www.libertyinsurance.in' },
  { name: 'Kotak Mahindra General Insurance', type: 'general', website: 'https://www.kotakgeneral.com' },
  { name: 'Zuno General Insurance', type: 'general', website: 'https://www.hellozuno.com' },
  { name: 'Universal Sompo General Insurance', type: 'general', website: 'https://www.universalsompo.com' },
  { name: 'Raheja QBE General Insurance', type: 'general', website: 'https://www.rahejaqbe.com' },
  { name: 'Go Digit General Insurance', type: 'general', website: 'https://www.godigit.com' },
  { name: 'Acko General Insurance', type: 'general', website: 'https://www.acko.com' },
  { name: 'Navi General Insurance', type: 'general', website: 'https://www.navi.com' },
];

// Life Insurers (retail life / term / ULIP / endowment).
export const LIFE_INSURERS: SeedInsurer[] = [
  { name: 'Life Insurance Corporation of India (LIC)', type: 'life', website: 'https://licindia.in' },
  { name: 'HDFC Life Insurance', type: 'life', website: 'https://www.hdfclife.com' },
  { name: 'ICICI Prudential Life Insurance', type: 'life', website: 'https://www.iciciprulife.com' },
  { name: 'SBI Life Insurance', type: 'life', website: 'https://www.sbilife.co.in' },
  { name: 'Max Life Insurance', type: 'life', website: 'https://www.maxlifeinsurance.com' },
  { name: 'Bajaj Allianz Life Insurance', type: 'life', website: 'https://www.bajajallianzlife.com' },
  { name: 'Tata AIA Life Insurance', type: 'life', website: 'https://www.tataaia.com' },
  { name: 'Kotak Mahindra Life Insurance', type: 'life', website: 'https://www.kotaklife.com' },
  { name: 'Aditya Birla Sun Life Insurance', type: 'life', website: 'https://lifeinsurance.adityabirlacapital.com' },
  { name: 'PNB MetLife India Insurance', type: 'life', website: 'https://www.pnbmetlife.com' },
  { name: 'Canara HSBC Life Insurance', type: 'life', website: 'https://www.canarahsbclife.com' },
  { name: 'Aviva Life Insurance', type: 'life', website: 'https://www.avivaindia.com' },
  { name: 'Bharti AXA Life Insurance', type: 'life', website: 'https://www.bhartiaxa.com' },
  { name: 'Bandhan Life Insurance', type: 'life', website: 'https://www.bandhanlife.com' },
  { name: 'Edelweiss Life Insurance', type: 'life', website: 'https://www.edelweisslife.in' },
  { name: 'Future Generali India Life Insurance', type: 'life', website: 'https://life.futuregenerali.in' },
  { name: 'IndiaFirst Life Insurance', type: 'life', website: 'https://www.indiafirstlife.com' },
  { name: 'Pramerica Life Insurance', type: 'life', website: 'https://www.pramericalife.in' },
  { name: 'Reliance Nippon Life Insurance', type: 'life', website: 'https://www.reliancenipponlife.com' },
  { name: 'Sahara India Life Insurance', type: 'life', website: 'https://www.saharalife.com' },
  { name: 'Shriram Life Insurance', type: 'life', website: 'https://www.shriramlife.com' },
  { name: 'Star Union Dai-ichi Life Insurance', type: 'life', website: 'https://www.sudlife.in' },
  { name: 'Ageas Federal Life Insurance', type: 'life', website: 'https://www.ageasfederal.com' },
  { name: 'Acko Life Insurance', type: 'life', website: 'https://www.acko.com/life-insurance' },
  { name: 'Credit Access Life Insurance', type: 'life', website: 'https://www.creditaccesslife.com' },
];

export const SEED_INSURERS: SeedInsurer[] = [...HEALTH_INSURERS, ...LIFE_INSURERS];
