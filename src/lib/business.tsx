import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';

import { DEFAULT_COUNTRY, isCountry, phoneCountryOf, type Country } from '@/core/country';
import { formatMoney, formatSignedMoney, type Currency } from '@/core/money';
import { businessProfileRepo, type BusinessProfile } from '@/db';
import { useLiveQuery } from '@/db/useLiveQuery';
import { syncTranslationCountry, useLanguage } from '@/lib/i18n';

const BusinessContext = createContext<BusinessProfile | null>(null);

const getProfile = () => businessProfileRepo.get();

/** Profildeki ülke (açılışta boşsa doldurulur; yine de geçersiz değere karşı varsayılan). */
function profileCountry(profile: BusinessProfile): Country {
  return isCountry(profile.country) ? profile.country : DEFAULT_COUNTRY;
}

/** İşletme profilini (para birimi, ülke vb.) tüm ekranlara sağlar; profil değişince güncellenir. */
export function BusinessProvider({ children }: { children: ReactNode }) {
  const { data } = useLiveQuery(getProfile);
  const country = data ? profileCountry(data) : undefined;
  // İngilizcede ülke ABD / İngiltere metnini seçer (ülke değişince de).
  useEffect(() => {
    if (country) syncTranslationCountry(country);
  }, [country]);
  if (!data) return null;
  return <BusinessContext.Provider value={data}>{children}</BusinessContext.Provider>;
}

export function useBusinessProfile(): BusinessProfile {
  const profile = useContext(BusinessContext);
  if (!profile) throw new Error('useBusinessProfile, BusinessProvider içinde kullanılmalı');
  return profile;
}

/** İşletmenin ülkesi: ülkeye özgü kurallar (src/core/country.ts). */
export function useCountry(): Country {
  return profileCountry(useBusinessProfile());
}

/**
 * Tutar biçimlendirme: işletmenin para birimi + uygulama dili (6.1). `country` ülke kuralları için;
 * `phoneCountry` "+" olmadan yazılan telefonun ülkesi (= işletme ülkesi; Euro bölgesinde `null`).
 */
export function useMoney() {
  const language = useLanguage();
  const profile = useBusinessProfile();
  const currency = profile.currency as Currency;
  const country = profileCountry(profile);
  return useMemo(
    () => ({
      language,
      currency,
      country,
      phoneCountry: phoneCountryOf(country),
      format: (minor: number) => formatMoney(minor, { currency, language }),
      formatSigned: (minor: number) => formatSignedMoney(minor, { currency, language }),
    }),
    [language, currency, country],
  );
}
