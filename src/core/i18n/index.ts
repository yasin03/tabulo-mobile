import type { Country } from '../country';

import enGB from './en-GB.json';
import enUS from './en-US.json';
import tr from './tr.json';

/** Uygulama dili (yalnızca metin; ülkeye özgü kurallar `core/country.ts`). */
export const SUPPORTED_LANGUAGES = ['tr', 'en'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export const DEFAULT_LANGUAGE: Language = 'tr';

/** Çeviri dosyası. İngilizce, işletmenin ülkesine göre ABD veya İngiltere metniyle gösterilir. */
export const TRANSLATION_LOCALES = ['tr', 'en-US', 'en-GB'] as const;
export type TranslationLocale = (typeof TRANSLATION_LOCALES)[number];

export const resources = {
  tr: { translation: tr },
  'en-US': { translation: enUS },
  'en-GB': { translation: enGB },
} as const;

/**
 * Dil + işletme ülkesinden çeviri dosyası: `tr` → `tr`; İngilizcede ABD → `en-US`, diğerleri → `en-GB`.
 * `formatLocale` (tarih biçimi) ile aynı kural.
 */
export function translationLocale(language: Language, country: Country): TranslationLocale {
  if (language === 'tr') return 'tr';
  return country === 'US' ? 'en-US' : 'en-GB';
}

/** Çeviri dosyasının uygulama dili: `en-US` / `en-GB` → `en`. */
export function languageOfLocale(locale: string): Language | null {
  const base = locale.toLowerCase().split('-')[0];
  return isSupportedLanguage(base) ? base : null;
}

export function isSupportedLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

/** Cihaz dil kodlarından (ör. ['en-GB', 'tr-TR']) desteklenen ilk dili seçer. */
export function pickLanguage(
  deviceLanguageCodes: readonly (string | null | undefined)[],
): Language {
  for (const code of deviceLanguageCodes) {
    const language = code ? languageOfLocale(code) : null;
    if (language) return language;
  }
  return DEFAULT_LANGUAGE;
}
