import { CuisineRegion } from '../types/nutrition';

export interface CountryOption {
  code: string; // ISO 3166-1 alpha-2
  nameEn: string;
  nameId: string;
  cuisineRegion: CuisineRegion;
  aliases?: string[];
}

export const INTERNATIONAL_COUNTRIES: CountryOption[] = [
  { code: 'ID', nameEn: 'Indonesia', nameId: 'Indonesia', cuisineRegion: 'indonesia', aliases: ['ri', 'indo', 'nusantara'] },
  { code: 'MY', nameEn: 'Malaysia', nameId: 'Malaysia', cuisineRegion: 'southeast_asia', aliases: ['malay'] },
  { code: 'SG', nameEn: 'Singapore', nameId: 'Singapura', cuisineRegion: 'southeast_asia', aliases: ['singapore', 'sg'] },
  { code: 'BN', nameEn: 'Brunei Darussalam', nameId: 'Brunei Darussalam', cuisineRegion: 'southeast_asia' },
  { code: 'TH', nameEn: 'Thailand', nameId: 'Thailand', cuisineRegion: 'southeast_asia' },
  { code: 'VN', nameEn: 'Vietnam', nameId: 'Vietnam', cuisineRegion: 'southeast_asia' },
  { code: 'PH', nameEn: 'Philippines', nameId: 'Filipina', cuisineRegion: 'southeast_asia' },
  { code: 'KH', nameEn: 'Cambodia', nameId: 'Kamboja', cuisineRegion: 'southeast_asia' },
  { code: 'LA', nameEn: 'Laos', nameId: 'Laos', cuisineRegion: 'southeast_asia' },
  { code: 'MM', nameEn: 'Myanmar', nameId: 'Myanmar', cuisineRegion: 'southeast_asia' },
  { code: 'TL', nameEn: 'Timor-Leste', nameId: 'Timor Leste', cuisineRegion: 'southeast_asia' },

  // East Asia
  { code: 'JP', nameEn: 'Japan', nameId: 'Jepang', cuisineRegion: 'east_asia', aliases: ['jepang', 'nihon'] },
  { code: 'KR', nameEn: 'South Korea', nameId: 'Korea Selatan', cuisineRegion: 'east_asia', aliases: ['korea', 'korsel'] },
  { code: 'CN', nameEn: 'China', nameId: 'Tiongkok (China)', cuisineRegion: 'east_asia', aliases: ['prc', 'china'] },
  { code: 'TW', nameEn: 'Taiwan', nameId: 'Taiwan', cuisineRegion: 'east_asia' },
  { code: 'HK', nameEn: 'Hong Kong', nameId: 'Hong Kong', cuisineRegion: 'east_asia' },
  { code: 'MN', nameEn: 'Mongolia', nameId: 'Mongolia', cuisineRegion: 'east_asia' },

  // South Asia
  { code: 'IN', nameEn: 'India', nameId: 'India', cuisineRegion: 'south_asia' },
  { code: 'PK', nameEn: 'Pakistan', nameId: 'Pakistan', cuisineRegion: 'south_asia' },
  { code: 'BD', nameEn: 'Bangladesh', nameId: 'Bangladesh', cuisineRegion: 'south_asia' },
  { code: 'LK', nameEn: 'Sri Lanka', nameId: 'Sri Lanka', cuisineRegion: 'south_asia' },
  { code: 'NP', nameEn: 'Nepal', nameId: 'Nepal', cuisineRegion: 'south_asia' },
  { code: 'MV', nameEn: 'Maldives', nameId: 'Maladewa', cuisineRegion: 'south_asia' },
  { code: 'BT', nameEn: 'Bhutan', nameId: 'Bhutan', cuisineRegion: 'south_asia' },
  { code: 'AF', nameEn: 'Afghanistan', nameId: 'Afganistan', cuisineRegion: 'south_asia' },

  // Middle East & Central Asia
  { code: 'SA', nameEn: 'Saudi Arabia', nameId: 'Arab Saudi', cuisineRegion: 'middle_east', aliases: ['ksa', 'saudi'] },
  { code: 'AE', nameEn: 'United Arab Emirates', nameId: 'Uni Emirat Arab', cuisineRegion: 'middle_east', aliases: ['uae', 'dubai'] },
  { code: 'QA', nameEn: 'Qatar', nameId: 'Qatar', cuisineRegion: 'middle_east' },
  { code: 'KW', nameEn: 'Kuwait', nameId: 'Kuwait', cuisineRegion: 'middle_east' },
  { code: 'OM', nameEn: 'Oman', nameId: 'Oman', cuisineRegion: 'middle_east' },
  { code: 'BH', nameEn: 'Bahrain', nameId: 'Bahrain', cuisineRegion: 'middle_east' },
  { code: 'TR', nameEn: 'Turkey', nameId: 'Turki', cuisineRegion: 'middle_east', aliases: ['turkiye'] },
  { code: 'JO', nameEn: 'Jordan', nameId: 'Yordania', cuisineRegion: 'middle_east' },
  { code: 'LB', nameEn: 'Lebanon', nameId: 'Lebanon', cuisineRegion: 'middle_east' },
  { code: 'IQ', nameEn: 'Iraq', nameId: 'Irak', cuisineRegion: 'middle_east' },
  { code: 'IR', nameEn: 'Iran', nameId: 'Iran', cuisineRegion: 'middle_east' },
  { code: 'SY', nameEn: 'Syria', nameId: 'Suriah', cuisineRegion: 'middle_east' },
  { code: 'YE', nameEn: 'Yemen', nameId: 'Yaman', cuisineRegion: 'middle_east' },
  { code: 'PS', nameEn: 'Palestine', nameId: 'Palestina', cuisineRegion: 'middle_east' },
  { code: 'IL', nameEn: 'Israel', nameId: 'Israel', cuisineRegion: 'middle_east' },
  { code: 'KZ', nameEn: 'Kazakhstan', nameId: 'Kazakhstan', cuisineRegion: 'middle_east' },
  { code: 'UZ', nameEn: 'Uzbekistan', nameId: 'Uzbekistan', cuisineRegion: 'middle_east' },
  { code: 'AZ', nameEn: 'Azerbaijan', nameId: 'Azerbaijan', cuisineRegion: 'middle_east' },
  { code: 'KG', nameEn: 'Kyrgyzstan', nameId: 'Kirgizstan', cuisineRegion: 'middle_east' },
  { code: 'TJ', nameEn: 'Tajikistan', nameId: 'Tajikistan', cuisineRegion: 'middle_east' },
  { code: 'TM', nameEn: 'Turkmenistan', nameId: 'Turkmenistan', cuisineRegion: 'middle_east' },

  // Europe & Mediterranean
  { code: 'GB', nameEn: 'United Kingdom', nameId: 'Inggris (UK)', cuisineRegion: 'europe_med', aliases: ['uk', 'britain', 'england'] },
  { code: 'DE', nameEn: 'Germany', nameId: 'Jerman', cuisineRegion: 'europe_med' },
  { code: 'FR', nameEn: 'France', nameId: 'Prancis', cuisineRegion: 'europe_med' },
  { code: 'IT', nameEn: 'Italy', nameId: 'Italia', cuisineRegion: 'europe_med' },
  { code: 'ES', nameEn: 'Spain', nameId: 'Spanyol', cuisineRegion: 'europe_med' },
  { code: 'PT', nameEn: 'Portugal', nameId: 'Portugal', cuisineRegion: 'europe_med' },
  { code: 'NL', nameEn: 'Netherlands', nameId: 'Belanda', cuisineRegion: 'europe_med', aliases: ['holland'] },
  { code: 'BE', nameEn: 'Belgium', nameId: 'Belgia', cuisineRegion: 'europe_med' },
  { code: 'CH', nameEn: 'Switzerland', nameId: 'Swiss', cuisineRegion: 'europe_med' },
  { code: 'AT', nameEn: 'Austria', nameId: 'Austria', cuisineRegion: 'europe_med' },
  { code: 'SE', nameEn: 'Sweden', nameId: 'Swedia', cuisineRegion: 'europe_med' },
  { code: 'NO', nameEn: 'Norway', nameId: 'Norwegia', cuisineRegion: 'europe_med' },
  { code: 'DK', nameEn: 'Denmark', nameId: 'Denmark', cuisineRegion: 'europe_med' },
  { code: 'FI', nameEn: 'Finland', nameId: 'Finlandia', cuisineRegion: 'europe_med' },
  { code: 'IE', nameEn: 'Ireland', nameId: 'Irlandia', cuisineRegion: 'europe_med' },
  { code: 'IS', nameEn: 'Iceland', nameId: 'Islandia', cuisineRegion: 'europe_med' },
  { code: 'GR', nameEn: 'Greece', nameId: 'Yunani', cuisineRegion: 'europe_med' },
  { code: 'PL', nameEn: 'Poland', nameId: 'Polandia', cuisineRegion: 'europe_med' },
  { code: 'CZ', nameEn: 'Czechia', nameId: 'Ceko', cuisineRegion: 'europe_med', aliases: ['czech republic'] },
  { code: 'HU', nameEn: 'Hungary', nameId: 'Hungaria', cuisineRegion: 'europe_med' },
  { code: 'RO', nameEn: 'Romania', nameId: 'Rumania', cuisineRegion: 'europe_med' },
  { code: 'BG', nameEn: 'Bulgaria', nameId: 'Bulgaria', cuisineRegion: 'europe_med' },
  { code: 'HR', nameEn: 'Croatia', nameId: 'Kroasia', cuisineRegion: 'europe_med' },
  { code: 'RS', nameEn: 'Serbia', nameId: 'Serbia', cuisineRegion: 'europe_med' },
  { code: 'BA', nameEn: 'Bosnia and Herzegovina', nameId: 'Bosnia dan Herzegovina', cuisineRegion: 'europe_med' },
  { code: 'AL', nameEn: 'Albania', nameId: 'Albania', cuisineRegion: 'europe_med' },
  { code: 'SK', nameEn: 'Slovakia', nameId: 'Slovakia', cuisineRegion: 'europe_med' },
  { code: 'SI', nameEn: 'Slovenia', nameId: 'Slovenia', cuisineRegion: 'europe_med' },
  { code: 'UA', nameEn: 'Ukraine', nameId: 'Ukraina', cuisineRegion: 'europe_med' },
  { code: 'RU', nameEn: 'Russia', nameId: 'Rusia', cuisineRegion: 'europe_med' },
  { code: 'BY', nameEn: 'Belarus', nameId: 'Belarus', cuisineRegion: 'europe_med' },
  { code: 'LT', nameEn: 'Lithuania', nameId: 'Lituania', cuisineRegion: 'europe_med' },
  { code: 'LV', nameEn: 'Latvia', nameId: 'Latvia', cuisineRegion: 'europe_med' },
  { code: 'EE', nameEn: 'Estonia', nameId: 'Estonia', cuisineRegion: 'europe_med' },
  { code: 'CY', nameEn: 'Cyprus', nameId: 'Siprus', cuisineRegion: 'europe_med' },
  { code: 'MT', nameEn: 'Malta', nameId: 'Malta', cuisineRegion: 'europe_med' },
  { code: 'LU', nameEn: 'Luxembourg', nameId: 'Luksemburg', cuisineRegion: 'europe_med' },
  { code: 'MK', nameEn: 'North Macedonia', nameId: 'Makedonia Utara', cuisineRegion: 'europe_med' },
  { code: 'ME', nameEn: 'Montenegro', nameId: 'Montenegro', cuisineRegion: 'europe_med' },
  { code: 'MD', nameEn: 'Moldova', nameId: 'Moldova', cuisineRegion: 'europe_med' },
  { code: 'GE', nameEn: 'Georgia', nameId: 'Georgia', cuisineRegion: 'europe_med' },
  { code: 'AM', nameEn: 'Armenia', nameId: 'Armenia', cuisineRegion: 'europe_med' },

  // Americas
  { code: 'US', nameEn: 'United States', nameId: 'Amerika Serikat', cuisineRegion: 'americas', aliases: ['usa', 'america', 'us'] },
  { code: 'CA', nameEn: 'Canada', nameId: 'Kanada', cuisineRegion: 'americas' },
  { code: 'MX', nameEn: 'Mexico', nameId: 'Meksiko', cuisineRegion: 'americas' },
  { code: 'BR', nameEn: 'Brazil', nameId: 'Brasil', cuisineRegion: 'americas' },
  { code: 'AR', nameEn: 'Argentina', nameId: 'Argentina', cuisineRegion: 'americas' },
  { code: 'CO', nameEn: 'Colombia', nameId: 'Kolombia', cuisineRegion: 'americas' },
  { code: 'CL', nameEn: 'Chile', nameId: 'Chili', cuisineRegion: 'americas' },
  { code: 'PE', nameEn: 'Peru', nameId: 'Peru', cuisineRegion: 'americas' },
  { code: 'EC', nameEn: 'Ecuador', nameId: 'Ekuador', cuisineRegion: 'americas' },
  { code: 'VE', nameEn: 'Venezuela', nameId: 'Venezuela', cuisineRegion: 'americas' },
  { code: 'UY', nameEn: 'Uruguay', nameId: 'Uruguay', cuisineRegion: 'americas' },
  { code: 'PY', nameEn: 'Paraguay', nameId: 'Paraguay', cuisineRegion: 'americas' },
  { code: 'BO', nameEn: 'Bolivia', nameId: 'Bolivia', cuisineRegion: 'americas' },
  { code: 'CR', nameEn: 'Costa Rica', nameId: 'Kosta Rika', cuisineRegion: 'americas' },
  { code: 'PA', nameEn: 'Panama', nameId: 'Panama', cuisineRegion: 'americas' },
  { code: 'GT', nameEn: 'Guatemala', nameId: 'Guatemala', cuisineRegion: 'americas' },
  { code: 'HN', nameEn: 'Honduras', nameId: 'Honduras', cuisineRegion: 'americas' },
  { code: 'SV', nameEn: 'El Salvador', nameId: 'El Salvador', cuisineRegion: 'americas' },
  { code: 'NI', nameEn: 'Nicaragua', nameId: 'Nikaragua', cuisineRegion: 'americas' },
  { code: 'CU', nameEn: 'Cuba', nameId: 'Kuba', cuisineRegion: 'americas' },
  { code: 'DO', nameEn: 'Dominican Republic', nameId: 'Republik Dominika', cuisineRegion: 'americas' },
  { code: 'JM', nameEn: 'Jamaica', nameId: 'Jamaika', cuisineRegion: 'americas' },
  { code: 'TT', nameEn: 'Trinidad and Tobago', nameId: 'Trinidad dan Tobago', cuisineRegion: 'americas' },

  // Oceania
  { code: 'AU', nameEn: 'Australia', nameId: 'Australia', cuisineRegion: 'oceania' },
  { code: 'NZ', nameEn: 'New Zealand', nameId: 'Selandia Baru', cuisineRegion: 'oceania' },
  { code: 'PG', nameEn: 'Papua New Guinea', nameId: 'Papua Nugini', cuisineRegion: 'oceania' },
  { code: 'FJ', nameEn: 'Fiji', nameId: 'Fiji', cuisineRegion: 'oceania' },

  // Africa
  { code: 'EG', nameEn: 'Egypt', nameId: 'Mesir', cuisineRegion: 'africa' },
  { code: 'MA', nameEn: 'Morocco', nameId: 'Maroko', cuisineRegion: 'africa' },
  { code: 'DZ', nameEn: 'Algeria', nameId: 'Aljazair', cuisineRegion: 'africa' },
  { code: 'TN', nameEn: 'Tunisia', nameId: 'Tunisia', cuisineRegion: 'africa' },
  { code: 'LY', nameEn: 'Libya', nameId: 'Libya', cuisineRegion: 'africa' },
  { code: 'SD', nameEn: 'Sudan', nameId: 'Sudan', cuisineRegion: 'africa' },
  { code: 'NG', nameEn: 'Nigeria', nameId: 'Nigeria', cuisineRegion: 'africa' },
  { code: 'KE', nameEn: 'Kenya', nameId: 'Kenya', cuisineRegion: 'africa' },
  { code: 'ZA', nameEn: 'South Africa', nameId: 'Afrika Selatan', cuisineRegion: 'africa' },
  { code: 'GH', nameEn: 'Ghana', nameId: 'Ghana', cuisineRegion: 'africa' },
  { code: 'ET', nameEn: 'Ethiopia', nameId: 'Etiopia', cuisineRegion: 'africa' },
  { code: 'TZ', nameEn: 'Tanzania', nameId: 'Tanzania', cuisineRegion: 'africa' },
  { code: 'UG', nameEn: 'Uganda', nameId: 'Uganda', cuisineRegion: 'africa' },
  { code: 'SN', nameEn: 'Senegal', nameId: 'Senegal', cuisineRegion: 'africa' },
  { code: 'CI', nameEn: "Cote d'Ivoire", nameId: 'Pantai Gading', cuisineRegion: 'africa' },
  { code: 'CM', nameEn: 'Cameroon', nameId: 'Kamerun', cuisineRegion: 'africa' },
  { code: 'SO', nameEn: 'Somalia', nameId: 'Somalia', cuisineRegion: 'africa' },
  { code: 'AO', nameEn: 'Angola', nameId: 'Angola', cuisineRegion: 'africa' },
  { code: 'ZM', nameEn: 'Zambia', nameId: 'Zambia', cuisineRegion: 'africa' },
  { code: 'ZW', nameEn: 'Zimbabwe', nameId: 'Zimbabwe', cuisineRegion: 'africa' },
  { code: 'RW', nameEn: 'Rwanda', nameId: 'Rwanda', cuisineRegion: 'africa' },
  { code: 'MU', nameEn: 'Mauritius', nameId: 'Mauritius', cuisineRegion: 'africa' },
  { code: 'NA', nameEn: 'Namibia', nameId: 'Namibia', cuisineRegion: 'africa' },
  { code: 'BW', nameEn: 'Botswana', nameId: 'Botswana', cuisineRegion: 'africa' },
  { code: 'MZ', nameEn: 'Mozambique', nameId: 'Mozambik', cuisineRegion: 'africa' },
  { code: 'MG', nameEn: 'Madagascar', nameId: 'Madagaskar', cuisineRegion: 'africa' },
  { code: 'ML', nameEn: 'Mali', nameId: 'Mali', cuisineRegion: 'africa' },
  { code: 'NE', nameEn: 'Niger', nameId: 'Niger', cuisineRegion: 'africa' },
  { code: 'BF', nameEn: 'Burkina Faso', nameId: 'Burkina Faso', cuisineRegion: 'africa' },
  { code: 'MR', nameEn: 'Mauritania', nameId: 'Mauritania', cuisineRegion: 'africa' },
  { code: 'GM', nameEn: 'Gambia', nameId: 'Gambia', cuisineRegion: 'africa' },
  { code: 'GN', nameEn: 'Guinea', nameId: 'Guinea', cuisineRegion: 'africa' },
  { code: 'SL', nameEn: 'Sierra Leone', nameId: 'Sierra Leone', cuisineRegion: 'africa' },
  { code: 'DJ', nameEn: 'Djibouti', nameId: 'Djibouti', cuisineRegion: 'africa' },
  { code: 'KM', nameEn: 'Comoros', nameId: 'Komoro', cuisineRegion: 'africa' },
];

const COUNTRY_BY_CODE = new Map<string, CountryOption>(
  INTERNATIONAL_COUNTRIES.map((c) => [c.code.toUpperCase(), c])
);

export function findCountryByCodeOrName(input?: string): CountryOption | undefined {
  if (!input || !input.trim()) return undefined;
  const cleaned = input.trim();
  const byCode = COUNTRY_BY_CODE.get(cleaned.toUpperCase());
  if (byCode) return byCode;
  const lower = cleaned.toLowerCase();
  return INTERNATIONAL_COUNTRIES.find(
    (c) =>
      c.nameEn.toLowerCase() === lower ||
      c.nameId.toLowerCase() === lower ||
      c.aliases?.some((a) => a.toLowerCase() === lower)
  );
}

export function resolveCuisineRegionForCountry(countryCodeOrName?: string): CuisineRegion {
  const found = findCountryByCodeOrName(countryCodeOrName);
  return found ? found.cuisineRegion : 'international';
}

export function getCountryDisplayName(countryCodeOrName?: string, lang: 'en' | 'id' = 'id'): string | undefined {
  const found = findCountryByCodeOrName(countryCodeOrName);
  if (!found) return undefined;
  return lang === 'en' ? found.nameEn : found.nameId;
}

/**
 * Resolves user's explicit Country of Origin without guessing from locale/IP
 * and without resurrecting an old assessment value when top-level countryOfOrigin was explicitly cleared ('').
 */
export function resolveUserCountryOfOrigin(
  user?: {
    countryOfOrigin?: string;
    assessment?: { countryOfOrigin?: string };
  } | null
): string | undefined {
  if (!user) return undefined;
  const raw =
    user.countryOfOrigin !== undefined
      ? user.countryOfOrigin
      : user.assessment?.countryOfOrigin;
  if (!raw || !raw.trim()) return undefined;
  const found = findCountryByCodeOrName(raw);
  return found ? found.code : raw.trim().toUpperCase();
}

export function getCuisineRegionLabel(region: CuisineRegion, lang: 'en' | 'id' = 'id'): string {
  const labels: Record<CuisineRegion, { id: string; en: string }> = {
    indonesia: { id: 'Masakan Nusantara / Indonesia', en: 'Indonesian Cuisine' },
    southeast_asia: { id: 'Masakan Asia Tenggara', en: 'Southeast Asian Cuisine' },
    east_asia: { id: 'Masakan Asia Timur', en: 'East Asian Cuisine' },
    south_asia: { id: 'Masakan Asia Selatan', en: 'South Asian Cuisine' },
    middle_east: { id: 'Masakan Timur Tengah & MENA', en: 'Middle Eastern & MENA Cuisine' },
    europe_med: { id: 'Masakan Eropa & Mediterania', en: 'European & Mediterranean Cuisine' },
    americas: { id: 'Masakan Amerika', en: 'Americas Cuisine' },
    africa: { id: 'Masakan Afrika', en: 'African Cuisine' },
    oceania: { id: 'Masakan Oseania', en: 'Oceania Cuisine' },
    international: { id: 'Standar Internasional', en: 'International Balanced' },
  };
  return lang === 'en' ? labels[region].en : labels[region].id;
}
