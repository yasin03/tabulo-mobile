// İşletmenin ülkesi: ülkeye özgü kurallar buradan (kullanıcı kararı, ABD + İngiltere yayını).
// Dil yalnızca metni, para birimi yalnızca tutarı belirler; ülke şunları belirler:
// vergi / kimlik alanları, il-ilçe listesi veya serbest adres, banka bilgisi (IBAN / sort code / routing),
// "+" olmadan yazılan telefonun ülke kodu ve İngilizcede ABD / İngiltere metni ile tarih biçimi.
// `EU` (Euro bölgesi): para birimi EUR; TR/GB/US dışındaki cihazlar da buraya düşer. IBAN, VAT / Vergi No, serbest adres,
// telefon ülke koduyla (`+49…`) girilir; İngilizce metin en-GB.

import type { Language } from './i18n';
import type { Currency } from './money';
import type { PhoneCountry } from './validation';

export const COUNTRIES = ['TR', 'GB', 'US', 'EU'] as const;
export type Country = (typeof COUNTRIES)[number];
export const DEFAULT_COUNTRY: Country = 'TR';

export function isCountry(value: unknown): value is Country {
  return typeof value === 'string' && (COUNTRIES as readonly string[]).includes(value);
}

/** Ülkenin para birimi: onboarding'de ülke seçilince para birimi önerisi. */
export const COUNTRY_CURRENCY: Record<Country, Currency> = {
  TR: 'TRY',
  GB: 'GBP',
  US: 'USD',
  EU: 'EUR',
};

function countryOfCurrency(currency: Currency): Country {
  switch (currency) {
    case 'GBP':
      return 'GB';
    case 'USD':
      return 'US';
    case 'EUR':
      return 'EU';
    default:
      return 'TR';
  }
}

/**
 * Cihazın bölgesi (ilk dolu bölge kodu): TR / GB / US ise o, başka bir ülkeyse `EU`;
 * hiç bölge kodu yoksa para biriminden. Mağaza ülkesi okunamaz; cihaz bölgesi neredeyse her zaman
 * onunla aynıdır.
 */
export function pickCountry(
  regionCodes: readonly (string | null | undefined)[],
  currency: Currency,
): Country {
  const region = regionCodes
    .find((code) => !!code?.trim())
    ?.trim()
    .toUpperCase();
  if (!region) return countryOfCurrency(currency);
  return region !== 'EU' && isCountry(region) ? region : 'EU';
}

/** "+" olmadan yazılan telefonun ülkesi; `EU`'da yok (numara ülke koduyla girilir). */
export function phoneCountryOf(country: Country): PhoneCountry | null {
  return country === 'EU' ? null : country;
}

/**
 * Ülke ayarından önceki davranış (sütun boşken bir kez yazılır): Türkçe → Türkiye,
 * İngilizcede para birimi → USD ABD, GBP İngiltere, TRY Türkiye.
 */
export function legacyCountry(language: Language, currency: Currency): Country {
  return language === 'tr' ? 'TR' : countryOfCurrency(currency);
}

/** Türkiye kuralları: TC / Vergi No doğrulaması, vergi dairesi, il-ilçe listesi. */
export function usesTurkishRules(country: Country): boolean {
  return country === 'TR';
}

/** Ülkeye göre cari / işletme alan etiketlerinin çeviri anahtarları (her dilde her ülkenin etiketi var). */
export function regionFieldKeys(country: Country) {
  switch (country) {
    case 'GB':
      return {
        nationalId: 'contactForm.nationalIdGB',
        taxNumber: 'contactForm.taxNumberGB',
        city: 'contactForm.cityIntl',
        district: 'contactForm.districtGB',
      } as const;
    case 'US':
      return {
        nationalId: 'contactForm.nationalIdUS',
        taxNumber: 'contactForm.taxNumberUS',
        city: 'contactForm.cityIntl',
        district: 'contactForm.districtUS',
      } as const;
    case 'EU':
      return {
        nationalId: 'contactForm.nationalIdEU',
        taxNumber: 'contactForm.taxNumberEU',
        city: 'contactForm.cityIntl',
        district: 'contactForm.districtEU',
      } as const;
    default:
      return {
        nationalId: 'contactForm.nationalId',
        taxNumber: 'contactForm.taxNumber',
        city: 'contactForm.city',
        district: 'contactForm.district',
      } as const;
  }
}
