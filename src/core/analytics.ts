// Kullanım analitiği (PostHog): olay adları ve özellikleri. Hiçbir olay tutar, ad, telefon, not veya
// kayıt kimliği taşımaz; yalnızca ne yapıldığını ve hangi tür kayıtla yapıldığını söyler.

import type { CONTACT_ROLES } from '@/db/schema';

import type { MovementType } from './ledger';

type ContactRole = (typeof CONTACT_ROLES)[number];

/** Paywall'un açıldığı yer (`/paywall?source=`). */
export const PAYWALL_SOURCES = [
  'settings',
  'limit_reached',
  'export_pdf',
  'export_excel',
  'export_report',
  'charts',
  'backup',
  'attachments',
  'deep_link',
] as const;
export type PaywallSource = (typeof PAYWALL_SOURCES)[number];

export function isPaywallSource(value: string | undefined): value is PaywallSource {
  return !!value && (PAYWALL_SOURCES as readonly string[]).includes(value);
}

export type AnalyticsPackage = 'monthly' | 'yearly';

type PurchaseProps = { package: AnalyticsPackage };

export interface AnalyticsEvents {
  app_open: { cold_start: boolean };
  onboarding_completed: { language: string; country: string; chose_restore: boolean };
  first_entry_added: { movement_type: MovementType };
  first_client_added: { contact_type: ContactRole };
  reminder_created: Record<string, never>;
  report_viewed: Record<string, never>;
  paywall_shown: { source: PaywallSource; feature: string | null };
  purchase_started: PurchaseProps;
  purchase_completed: PurchaseProps;
  purchase_cancelled: PurchaseProps;
  purchase_pending: PurchaseProps;
  purchase_failed: PurchaseProps;
}
export type AnalyticsEvent = keyof AnalyticsEvents;

/** Yalnızca bir kez gönderilen olaylar (kalıcı bayrakla). */
export type OnceEvent = 'first_entry_added' | 'first_client_added';

/** RevenueCat paket dönemi → olaydaki `package` değeri. */
export function analyticsPackage(period: 'monthly' | 'annual'): AnalyticsPackage {
  return period === 'annual' ? 'yearly' : 'monthly';
}

/**
 * İlk gelir/gider kaydı sayılır mı? Devir carinin eski bakiyesidir (açılış), kullanıcının
 * uygulamada yaptığı ilk iş sayılmaz.
 */
export function countsAsEntry(type: MovementType): boolean {
  return type !== 'opening';
}

/**
 * expo-router rota parçalarından ekran adı: gruplar (`(tabs)`) ve `index` atılır, dinamik parça
 * kalıp olarak kalır (`/contact/[id]`). Gerçek kayıt kimliği hiçbir zaman ekran adına girmez.
 */
export function screenName(segments: readonly string[]): string {
  const parts = segments.filter(
    (part) => part !== 'index' && !(part.startsWith('(') && part.endsWith(')')),
  );
  return `/${parts.join('/')}`;
}
