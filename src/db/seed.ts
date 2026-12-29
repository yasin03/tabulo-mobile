// İlk açılışta, migration'dan sonra tek sefer eklenen hazır veriler (PROMPT.md 5.2).
// Adlar seçili dile göre çeviri dosyasından gelir; TR adları şemadaki SEED_* listeleriyle aynıdır (test kontrol eder).

import { and, eq, inArray, ne } from 'drizzle-orm';

import { resources, TRANSLATION_LOCALES, translationLocale, type Language } from '@/core/i18n';
import { isCountry, legacyCountry, type Country } from '@/core/country';
import { DEFAULT_CURRENCY, isCurrency, type Currency } from '@/core/money';

import {
  accounts,
  businessProfile,
  SEED_ACCOUNTS,
  SEED_SUBJECTS,
  SEED_TRANSACTION_TYPES,
  subjects,
  transactionTypes,
} from './schema';
import type { Db, DbOrTx } from './types';

type SeedTranslations = (typeof resources)['tr']['translation']['seed'];

/** Çeviri anahtarları, şemadaki SEED_* listeleriyle aynı sırada. */
export const SEED_ACCOUNT_KEYS = [
  'cash',
  'bank',
] as const satisfies readonly (keyof SeedTranslations['accounts'])[];

export const SEED_TRANSACTION_TYPE_KEYS = [
  'sales',
  'serviceFee',
  'contactCollection',
  'rentIncome',
  'interestIncome',
  'otherIncome',
  'naturalGas',
  'electricity',
  'shipping',
  'rent',
  'officeExpense',
  'personnel',
  'socialSecurity',
  'water',
  'tax',
  'fuel',
  'food',
  'otherExpense',
] as const satisfies readonly (keyof SeedTranslations['transactionTypes'])[];

export const SEED_SUBJECT_KEYS = [
  'general',
  'vehicle',
  'office',
  'other',
] as const satisfies readonly (keyof SeedTranslations['subjects'])[];

export const DEFAULT_PROFILE_ID = 'default';

export interface SeedOptions {
  language: Language;
  currency: Currency;
  /** İşletme ülkesi; verilmezse dil + para biriminden (`legacyCountry`). */
  country?: Country;
}

/**
 * Hazır verileri ekler. İşletme profili satırı "hazır veriler eklendi" işaretidir: varsa hiçbir şey yapılmaz.
 * Tek transaction içinde çalışır; yarıda kalırsa hiçbiri eklenmez.
 * @returns Bu çağrıda ekleme yapıldıysa `true`.
 */
export function seedDatabase(db: Db, options: SeedOptions): boolean {
  const { language, currency } = options;
  const country = options.country ?? legacyCountry(language, currency);
  return db.transaction((tx) => {
    const existing = tx
      .select({ id: businessProfile.id })
      .from(businessProfile)
      .where(eq(businessProfile.id, DEFAULT_PROFILE_ID))
      .all()[0];
    if (existing) return false;

    tx.insert(businessProfile).values({ id: DEFAULT_PROFILE_ID, currency, country }).run();
    insertSeedAccounts(tx, { language, currency, country });
    insertSeedDefinitions(tx, { language, currency, country });
    return true;
  });
}

/** Varsayılan hesaplar (Kasa + Banka). Verileri silme ekranı hesaplar silinince de çağırır. */
export function insertSeedAccounts(db: DbOrTx, options: SeedOptions) {
  const { currency } = options;
  const names = seedNames(options);
  db.insert(accounts)
    .values(
      SEED_ACCOUNTS.map((account, i) => ({
        name: names.accounts[SEED_ACCOUNT_KEYS[i]!],
        type: account.type,
        currency,
        sortOrder: i,
      })),
    )
    .run();
}

/** Varsayılan işlem türleri ve konular. Verileri silme ekranı tanımlar silinince de çağırır. */
export function insertSeedDefinitions(db: DbOrTx, options: SeedOptions) {
  const names = seedNames(options);
  const orderByDirection = { income: 0, expense: 0 };
  db.insert(transactionTypes)
    .values(
      SEED_TRANSACTION_TYPES.map((type, i) => ({
        name: names.transactionTypes[SEED_TRANSACTION_TYPE_KEYS[i]!],
        direction: type.direction,
        isSystem: true,
        sortOrder: orderByDirection[type.direction]++,
      })),
    )
    .run();

  db.insert(subjects)
    .values(
      SEED_SUBJECTS.map((_, i) => ({
        name: names.subjects[SEED_SUBJECT_KEYS[i]!],
        isSystem: true,
        sortOrder: i,
      })),
    )
    .run();
}

/** Hazır kayıt adları: Türkçe, ABD veya İngiltere İngilizcesi (işletme ülkesine göre). */
function seedNames({ language, currency, country }: SeedOptions): SeedTranslations {
  const locale = translationLocale(language, country ?? legacyCountry(language, currency));
  return resources[locale].translation.seed;
}

/** Bir hazır kaydın tüm çeviri dosyalarındaki (tr, en-US, en-GB) varsayılan adları. */
export function namesInAllLanguages<G extends keyof SeedTranslations>(
  group: G,
  key: keyof SeedTranslations[G],
): string[] {
  return [
    ...new Set(
      TRANSLATION_LOCALES.map((locale) => resources[locale].translation.seed[group][key] as string),
    ),
  ];
}

/**
 * İşletme profilinin ülkesi. Sütun boşsa (ülke ayarından önce kurulmuş uygulama veya eski yedek)
 * bugünkü davranıştan türetilir ve yazılır: Türkçe → Türkiye, İngilizcede para birimine göre.
 */
export function ensureProfileCountry(db: DbOrTx, language: Language): Country {
  const row = db
    .select({ currency: businessProfile.currency, country: businessProfile.country })
    .from(businessProfile)
    .where(eq(businessProfile.id, DEFAULT_PROFILE_ID))
    .all()[0];
  if (!row) return legacyCountry(language, DEFAULT_CURRENCY);
  if (isCountry(row.country)) return row.country;
  const country = legacyCountry(
    language,
    isCurrency(row.currency) ? row.currency : DEFAULT_CURRENCY,
  );
  db.update(businessProfile)
    .set({ country })
    .where(eq(businessProfile.id, DEFAULT_PROFILE_ID))
    .run();
  return country;
}

/**
 * Hazır kayıtların adlarını verilen dile çevirir (dil veya ülke değişince ve her açılışta).
 * İngilizcede ABD / İngiltere adı işletme ülkesinden seçilir.
 * Yalnızca adı hâlâ herhangi bir dildeki varsayılan ad olan kayıtlar değişir;
 * kullanıcının yeniden adlandırdığı kayıtlara dokunulmaz.
 * @returns Yeniden adlandırılan kayıt sayısı.
 */
export function localizeSeedRecords(db: Db, language: Language): number {
  const names = seedNames({
    language,
    currency: DEFAULT_CURRENCY,
    country: ensureProfileCountry(db, language),
  });
  let changed = 0;

  db.transaction((tx) => {
    SEED_ACCOUNTS.forEach((account, i) => {
      const key = SEED_ACCOUNT_KEYS[i]!;
      const target = names.accounts[key];
      changed += tx
        .update(accounts)
        .set({ name: target })
        .where(
          and(
            eq(accounts.type, account.type),
            inArray(accounts.name, namesInAllLanguages('accounts', key)),
            ne(accounts.name, target),
          ),
        )
        .run().changes as number;
    });

    SEED_TRANSACTION_TYPES.forEach((type, i) => {
      const key = SEED_TRANSACTION_TYPE_KEYS[i]!;
      const target = names.transactionTypes[key];
      changed += tx
        .update(transactionTypes)
        .set({ name: target })
        .where(
          and(
            eq(transactionTypes.isSystem, true),
            eq(transactionTypes.direction, type.direction),
            inArray(transactionTypes.name, namesInAllLanguages('transactionTypes', key)),
            ne(transactionTypes.name, target),
          ),
        )
        .run().changes as number;
    });

    SEED_SUBJECT_KEYS.forEach((key) => {
      const target = names.subjects[key];
      changed += tx
        .update(subjects)
        .set({ name: target })
        .where(
          and(
            eq(subjects.isSystem, true),
            inArray(subjects.name, namesInAllLanguages('subjects', key)),
            ne(subjects.name, target),
          ),
        )
        .run().changes as number;
    });
  });

  return changed;
}
