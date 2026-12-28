// Kullanım analitiği (PostHog). Anahtar ve sunucu `.env`'den (EXPO_PUBLIC_POSTHOG_KEY / _HOST);
// ikisinden biri yoksa analitik tamamen kapalıdır ve buradaki her çağrı hiçbir şey yapmaz.
// Olaylar ve özellikleri `@/core/analytics`'te: tutar, ad, telefon, not veya kayıt kimliği gönderilmez.

import PostHog from 'posthog-react-native';
import { createMMKV } from 'react-native-mmkv';

import type { AnalyticsEvent, AnalyticsEvents, OnceEvent } from '@/core/analytics';
import { storage } from '@/lib/storage';
import { setAnalyticsUserId } from '@/platform/purchases';
import { usePreferences } from '@/stores/preferences';

function createClient(): PostHog | null {
  const projectToken = process.env.EXPO_PUBLIC_POSTHOG_KEY;
  const host = process.env.EXPO_PUBLIC_POSTHOG_HOST;
  if (!projectToken || !host) return null;
  // Geliştirmede gerçek verilere karışmasın; denemek için EXPO_PUBLIC_POSTHOG_DEV=true.
  if (__DEV__ && process.env.EXPO_PUBLIC_POSTHOG_DEV !== 'true') return null;

  // PostHog'un kimlik, kuyruk ve opt-out kaydı ayrı bir MMKV örneğinde (ayarlarla karışmaz).
  const posthogStorage = createMMKV({ id: 'tabulo-posthog' });
  const client = new PostHog(projectToken, {
    host,
    customStorage: {
      getItem: (key) => posthogStorage.getString(key) ?? null,
      setItem: (key, value) => posthogStorage.set(key, value),
      removeItem: (key) => {
        posthogStorage.remove(key);
      },
    },
    // `app_open` bunun yerine geçer; ekran olayları elle (expo-router, `AnalyticsSync`).
    captureAppLifecycleEvents: false,
    enableSessionReplay: false,
    // `identify` hiç çağrılmaz: kişi profili oluşmaz, olaylar anonim cihaz kimliğiyle gider.
    personProfiles: 'identified_only',
  });
  registerSuperProperties(client);
  return client;
}

/**
 * Her olaya eklenen özellikler. PostHog bunları kalıcı saklar; `optOut` / `optIn` silmez, yine de
 * açılışta ve paylaşım yeniden açılınca tekrar yazılır (yalnızca `reset()` silerdi, o çağrılmaz).
 */
function registerSuperProperties(client: PostHog): void {
  void client.register({ environment: __DEV__ ? 'development' : 'production' });
}

/** PostHog istemcisi; analitik yapılandırılmadıysa `null`. */
export const posthog = createClient();

type EventProperties = Parameters<PostHog['capture']>[1];
type EventArgs<E extends AnalyticsEvent> =
  AnalyticsEvents[E] extends Record<string, never> ? [] : [properties: AnalyticsEvents[E]];

/** Olay gönderir. Kullanıcı paylaşımı kapattıysa PostHog olayı bırakır. */
export function track<E extends AnalyticsEvent>(event: E, ...args: EventArgs<E>): void {
  posthog?.capture(event, args[0] as EventProperties);
}

/** Bir kez gönderilen olayların kalıcı bayrakları (ayarlar MMKV'sinde; "Verileri sil" dokunmaz). */
const ONCE_KEYS: Record<OnceEvent, string> = {
  first_entry_added: 'analytics.firstEntryAdded',
  first_client_added: 'analytics.firstClientAdded',
};

export function isOnceDone(event: OnceEvent): boolean {
  return storage.getBoolean(ONCE_KEYS[event]) ?? false;
}

/** Olayı göndermeden "yapıldı" işaretler (ör. zaten kaydı olan, analitikten önce kurulmuş uygulama). */
export function markOnceDone(event: OnceEvent): void {
  storage.set(ONCE_KEYS[event], true);
}

/** Olayı bu kurulumda yalnızca ilk seferinde gönderir. Paylaşım kapalıyken olsa da bir daha gönderilmez. */
export function trackOnce<E extends OnceEvent>(event: E, properties: AnalyticsEvents[E]): void {
  if (isOnceDone(event)) return;
  markOnceDone(event);
  posthog?.capture(event, properties as EventProperties);
}

/**
 * PostHog kimliğini RevenueCat'e yazar (`$posthogUserId`); paylaşım kapalıysa eşlemeyi kaldırır.
 * RevenueCat yapılandırıldıktan sonra çağrılmalı (`PremiumSync`); öncesinde bir şey yapmaz.
 */
export async function linkAnalyticsToPurchases(): Promise<void> {
  if (!posthog) return;
  await posthog.ready();
  const enabled = usePreferences.getState().analyticsEnabled;
  setAnalyticsUserId(enabled ? posthog.getDistinctId() : null);
}

/** "Kullanım verisi paylaş" tercihini PostHog'a ve RevenueCat eşlemesine uygular. */
export async function applyAnalyticsConsent(enabled: boolean): Promise<void> {
  if (!posthog) return;
  await posthog.ready();
  if (enabled && posthog.optedOut) await posthog.optIn();
  else if (!enabled && !posthog.optedOut) await posthog.optOut();
  if (enabled) registerSuperProperties(posthog);
  await linkAnalyticsToPurchases();
}
