// İşletmenin ülkesi: ülkeye özgü kurallar buradan (kullanıcı kararı, ABD + İngiltere yayını).
// Dil yalnızca metni, para birimi yalnızca tutarı belirler; ülke şunları belirler:
// vergi / kimlik alanları, il-ilçe listesi veya serbest adres, banka bilgisi (IBAN / sort code / routing),
// "+" olmadan yazılan telefonun ülke kodu ve İngilizcede ABD / İngiltere metni ile tarih biçimi.

import type { Language } from './i18n';
import type { Currency } from './money';

export const COUNTRIES = ['TR', 'GB', 'US'] as const;
export type Country = (typeof COUNTRIES)[number];
export const DEFAULT_COUNTRY: Country = 'TR';

export function isCountry(value: unknown): value is Country {
  return typeof value === 'string' && (COUNTRIES as readonly string[]).includes(value);
}

/** Ülkenin para birimi: onboarding'de ülke seçilince para birimi önerisi. */
export const COUNTRY_CURRENCY: Record<Country, Currency> = { TR: 'TRY', GB: 'GBP', US: 'USD' };

function countryOfCurrency(currency: Currency): Country {
  switch (currency) {
    case 'GBP':
      return 'GB';
    case 'USD':
      return 'US';
    default:
      return 'TR';
  }
}

/**
 * Cihaz bölge kodlarından (ör. ['GB', 'TR']) desteklenen ilk ülke; yoksa para biriminden.
 * Mağaza ülkesi okunamaz; cihaz bölgesi neredeyse her zaman onunla aynıdır.
 */
export function pickCountry(
  regionCodes: readonly (string | null | undefined)[],
  currency: Currency,
): Country {
  for (const code of regionCodes) {
    const upper = code?.toUpperCase();
    if (isCountry(upper)) return upper;
  }
  return countryOfCurrency(currency);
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

/** Ülkeye göre cari / işletme alan etiketlerinin çeviri anahtarları (her dilde üç ülkenin etiketi var). */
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
    default:
      return {
        nationalId: 'contactForm.nationalId',
        taxNumber: 'contactForm.taxNumber',
        city: 'contactForm.city',
        district: 'contactForm.district',
      } as const;
  }
}
