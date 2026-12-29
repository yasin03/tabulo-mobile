import { Check } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { COUNTRIES, type Country } from '@/core/country';
import { cn } from '@/lib/cn';
import { useColors } from '@/lib/theme';

const FLAGS: Record<Country, string> = { TR: '🇹🇷', GB: '🇬🇧', US: '🇺🇸', EU: '🇪🇺' };

/** İşletme ülkesi seçimi (onboarding ve Ayarlar → Ülke). */
export function CountryList({
  value,
  onChange,
}: {
  value: Country;
  onChange: (country: Country) => void;
}) {
  const { t } = useTranslation();
  const colors = useColors();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={t('settings.country')}
      className="overflow-hidden rounded-[18px] border border-border bg-surface"
    >
      {COUNTRIES.map((code, i) => {
        const selected = code === value;
        return (
          <Pressable
            key={code}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={t(`country.names.${code}`)}
            onPress={() => onChange(code)}
            className={cn(
              'min-h-14 flex-row items-center gap-3 px-4 py-3 active:bg-surface-secondary',
              i > 0 && 'border-t border-separator',
            )}
          >
            <AppText className="text-[22px]" importantForAccessibility="no">
              {FLAGS[code]}
            </AppText>
            <AppText weight={selected ? 'bold' : 'semibold'} className="flex-1">
              {t(`country.names.${code}`)}
            </AppText>
            {selected ? <Check size={20} color={colors.accent} strokeWidth={2.5} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
