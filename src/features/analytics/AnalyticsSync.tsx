import { useSegments } from 'expo-router';
import { PostHogProvider } from 'posthog-react-native';
import { useEffect, useLayoutEffect, type ReactNode } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { screenName } from '@/core/analytics';
import { backupRepo } from '@/db';
import { applyAnalyticsConsent, isOnceDone, markOnceDone, posthog, track } from '@/lib/analytics';
import { usePreferences } from '@/stores/preferences';

/**
 * PostHog bağlamı (`usePostHog`). Otomatik ekran ve dokunma kaydı kapalı: ekranlar `AnalyticsSync`'te
 * rota kalıbıyla gönderilir. Analitik yapılandırılmadıysa yalnızca çocukları çizer.
 */
export function AnalyticsProvider({ children }: { children: ReactNode }) {
  if (!posthog) return children;
  return (
    <PostHogProvider
      client={posthog}
      autocapture={{ captureScreens: false, captureTouches: false }}
    >
      {children}
    </PostHogProvider>
  );
}

/** Analitikten önce kurulmuş uygulamada "ilk" olaylar bir sonraki kayıtta yanlışlıkla gönderilmesin. */
async function markExistingRecords() {
  if (isOnceDone('first_entry_added') && isOnceDone('first_client_added')) return;
  const present = await backupRepo.hasRecords();
  if (present.entries) markOnceDone('first_entry_added');
  if (present.contacts) markOnceDone('first_client_added');
}

/**
 * Kullanım verisi tercihi, `app_open` (soğuk açılış ve arka plandan dönüş) ve ekran olayları.
 * Veritabanı hazır olduktan sonra render edilir (`DatabaseGate` içinde). Ekrana bir şey çizmez.
 */
export function AnalyticsSync() {
  const screen = screenName(useSegments());

  useEffect(() => {
    void markExistingRecords().catch((error: unknown) => {
      if (__DEV__) console.warn('[analytics]', error);
    });
    if (!posthog) return;

    void applyAnalyticsConsent(usePreferences.getState().analyticsEnabled)
      .catch((error: unknown) => {
        if (__DEV__) console.warn('[analytics]', error);
      })
      .finally(() => track('app_open', { cold_start: true }));

    let previous: AppStateStatus = AppState.currentState;
    const subscription = AppState.addEventListener('change', (next) => {
      // iOS'taki `inactive` (Denetim Merkezi, Face ID) arka plan sayılmaz.
      if (previous === 'background' && next === 'active') track('app_open', { cold_start: false });
      previous = next;
    });
    return () => subscription.remove();
  }, []);

  // Layout effect: aynı güncellemedeki ekran olaylarından (paywall_shown, report_viewed; `useEffect` /
  // `useFocusEffect`) önce çalışır, böylece o olaylar yeni ekranın adını (`$screen_name`) taşır.
  useLayoutEffect(() => {
    void posthog?.screen(screen);
  }, [screen]);

  return null;
}
