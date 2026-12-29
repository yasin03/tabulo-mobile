import { router, Stack } from 'expo-router';
import { useToast } from 'heroui-native';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import type { Country } from '@/core/country';
import { businessProfileRepo } from '@/db';
import { CountryList } from '@/features/settings/CountryList';
import { useCountry, useMoney } from '@/lib/business';
import { errorMessage } from '@/lib/errors';
import { haptics } from '@/lib/haptics';

/**
 * İşletme ülkesi: vergi / kimlik alanları, adres, banka bilgisi, telefon ülke kodu ve İngilizcede
 * ABD / İngiltere metni. Kayıtlı veriye dokunmaz; seçilince hemen kaydedilir.
 */
export default function CountryScreen() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const insets = useSafeAreaInsets();
  const current = useCountry();
  const { currency } = useMoney();

  const select = async (country: Country) => {
    if (country === current) {
      router.back();
      return;
    }
    try {
      await businessProfileRepo.setCountry(country);
      haptics.success();
      toast.show({ variant: 'success', label: t('country.saved') });
      // Euro bölgesi her zaman euro: kayıtlı tutar yoksa hemen, varsa kurla dönüştürmek için
      // para birimi ekranı EUR seçili açılır (Faz 4 kuralı: tutarlar tek kurla çevrilir).
      if (country === 'EU' && currency !== 'EUR') {
        if (await businessProfileRepo.needsConversion()) {
          router.replace('/settings/currency?target=EUR');
          return;
        }
        await businessProfileRepo.changeCurrency('EUR', null);
      }
      router.back();
    } catch (error) {
      haptics.error();
      toast.show({ variant: 'danger', label: errorMessage(t, error) });
    }
  };

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: t('settings.country') }} />
      <ScrollView
        contentContainerClassName="gap-4 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <CountryList value={current} onChange={(country) => void select(country)} />
        <AppText className="text-[13px] leading-[19px] text-muted">{t('country.hint')}</AppText>
      </ScrollView>
    </View>
  );
}
