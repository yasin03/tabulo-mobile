import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { useEffect, useState } from 'react';

import { languageOfLocale } from '@/core/i18n';
import i18n, {
  deviceCountry,
  deviceCurrency,
  resolveLanguage,
  syncTranslationCountry,
} from '@/lib/i18n';

import { db } from './client';
import migrations from './migrations/migrations';
import { ensureProfileCountry, localizeSeedRecords, seedDatabase } from './seed';

export type DatabaseSetupState =
  { status: 'pending' } | { status: 'ready' } | { status: 'error'; error: Error };

/**
 * Açılışta migration'ları uygular, ardından hazır verileri (yalnızca ilk sefer) ekler (8.4).
 * Hazır kayıtların adları uygulama diline uydurulur; dil veya ülke değişince de yeniden adlandırılır.
 * Splash bu hook `pending` dışına çıkana kadar açık kalır.
 */
export function useDatabaseSetup(): DatabaseSetupState {
  // drizzle-kit'in ürettiği migrations.js, tipteki `journal` alanını içermiyor; Expo migrator onu kullanmıyor.
  const migration = useMigrations(db, migrations as unknown as Parameters<typeof useMigrations>[1]);
  const [seed, setSeed] = useState<{ done: boolean; error?: Error }>({ done: false });

  useEffect(() => {
    if (!migration.success) return;
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        const language = resolveLanguage();
        const country = deviceCountry();
        // Euro bölgesi (TR/GB/US dışı cihazlar dahil) euro ile başlar.
        const currency = country === 'EU' ? 'EUR' : deviceCurrency();
        seedDatabase(db, { language, currency, country });
        // Ülkesi olmayan eski kurulum bir kez türetilir; İngilizce metnin ABD / İngiltere sürümü
        // işletme ülkesinden (ilk ekran çizilmeden).
        syncTranslationCountry(ensureProfileCountry(db, language));
        localizeSeedRecords(db, language);
      })
      .then(
        () => !cancelled && setSeed({ done: true }),
        (error: unknown) => !cancelled && setSeed({ done: true, error: error as Error }),
      );
    return () => {
      cancelled = true;
    };
  }, [migration.success]);

  const ready = migration.success && seed.done && !seed.error;
  useEffect(() => {
    if (!ready) return;
    // Dil veya (İngilizcede) ülke değişince çeviri dosyası değişir: tr / en-US / en-GB.
    const onLanguageChanged = (locale: string) => {
      const language = languageOfLocale(locale);
      if (language) localizeSeedRecords(db, language);
    };
    i18n.on('languageChanged', onLanguageChanged);
    return () => i18n.off('languageChanged', onLanguageChanged);
  }, [ready]);

  const error = migration.error ?? seed.error;
  if (error) return { status: 'error', error };
  if (migration.success && seed.done) return { status: 'ready' };
  return { status: 'pending' };
}
