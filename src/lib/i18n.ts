import { getLocales } from 'expo-localization';
import i18n, { changeLanguage } from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';

import { pickCountry, type Country } from '@/core/country';
import {
  DEFAULT_LANGUAGE,
  languageOfLocale,
  pickLanguage,
  resources,
  translationLocale,
  type Language,
} from '@/core/i18n';
import { pickCurrency, type Currency } from '@/core/money';
import { usePreferences } from '@/stores/preferences';

export function deviceLanguage(): Language {
  return pickLanguage(getLocales().map((l) => l.languageCode));
}

/** Cihaz bölgesinin para birimi (TRY/GBP/USD değilse TRY). Onboarding'de kullanıcı değiştirebilir. */
export function deviceCurrency(): Currency {
  return pickCurrency(getLocales().map((l) => l.currencyCode));
}

/** Cihaz bölgesinin ülkesi (TR/GB/US değilse para biriminden). Onboarding'de kullanıcı değiştirebilir. */
export function deviceCountry(): Country {
  const locales = getLocales();
  return pickCountry(
    locales.map((l) => l.regionCode),
    deviceCurrency(),
  );
}

export function resolveLanguage(): Language {
  return usePreferences.getState().language ?? deviceLanguage();
}

/**
 * İngilizce metnin ABD / İngiltere sürümünü seçen ülke. Veritabanı açılana kadar cihaz bölgesinden;
 * sonra işletme profilinden (`syncTranslationCountry`).
 */
let translationCountry: Country = deviceCountry();

const currentLocale = () => translationLocale(resolveLanguage(), translationCountry);

// MMKV senkron olduğu için kayıtlı dil ilk render'dan önce hazırdır.
// eslint-disable-next-line import/no-named-as-default-member
void i18n.use(initReactI18next).init({
  resources,
  lng: currentLocale(),
  fallbackLng: { 'en-GB': ['en-US'], default: ['tr'] },
  interpolation: { escapeValue: false },
  returnNull: false,
});

function applyLocale() {
  const locale = currentLocale();
  if (i18n.language !== locale) void changeLanguage(locale);
}

usePreferences.subscribe((state, prev) => {
  if (state.language !== prev.language) applyLocale();
});

/** İşletme ülkesi yüklenince / değişince çağrılır: İngilizcede ABD ↔ İngiltere metni. */
export function syncTranslationCountry(country: Country) {
  translationCountry = country;
  applyLocale();
}

export default i18n;

/** Uygulamanın o anki dili (değişince bileşen yeniden çizilir). */
export function useLanguage(): Language {
  const { i18n: instance } = useTranslation();
  return languageOfLocale(instance.language) ?? DEFAULT_LANGUAGE;
}
