import {
  COUNTRIES,
  legacyCountry,
  pickCountry,
  regionFieldKeys,
  usesTurkishRules,
} from './country';
import enGB from './i18n/en-GB.json';
import enUS from './i18n/en-US.json';
import tr from './i18n/tr.json';

describe('pickCountry', () => {
  it('desteklenen ilk cihaz bölgesini seçer', () => {
    expect(pickCountry(['DE', 'gb', 'TR'], 'TRY')).toBe('GB');
    expect(pickCountry(['US'], 'TRY')).toBe('US');
    expect(pickCountry(['TR'], 'GBP')).toBe('TR');
  });

  it('bölge yoksa veya desteklenmiyorsa para biriminden', () => {
    expect(pickCountry([null, 'DE'], 'GBP')).toBe('GB');
    expect(pickCountry([], 'USD')).toBe('US');
    expect(pickCountry([undefined], 'TRY')).toBe('TR');
  });
});

describe('legacyCountry (ülke ayarından önceki davranış)', () => {
  it('Türkçe → Türkiye; İngilizcede para birimine göre', () => {
    expect(legacyCountry('tr', 'GBP')).toBe('TR');
    expect(legacyCountry('tr', 'USD')).toBe('TR');
    expect(legacyCountry('en', 'TRY')).toBe('TR');
    expect(legacyCountry('en', 'GBP')).toBe('GB');
    expect(legacyCountry('en', 'USD')).toBe('US');
  });
});

describe('ülke kuralları', () => {
  it('Türkiye kuralları yalnızca TR', () => {
    expect(COUNTRIES.filter(usesTurkishRules)).toEqual(['TR']);
  });

  it('alan etiketlerinin anahtarları her çeviri dosyasında var', () => {
    for (const file of [tr, enUS, enGB]) {
      for (const country of COUNTRIES) {
        for (const key of Object.values(regionFieldKeys(country))) {
          const [group, name] = key.split('.') as ['contactForm', string];
          expect(file[group]).toHaveProperty(name);
        }
        expect(file.country.names).toHaveProperty(country);
      }
    }
  });
});
