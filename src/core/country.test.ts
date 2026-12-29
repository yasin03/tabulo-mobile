import {
  COUNTRIES,
  legacyCountry,
  phoneCountryOf,
  pickCountry,
  regionFieldKeys,
  usesTurkishRules,
} from './country';
import enGB from './i18n/en-GB.json';
import enUS from './i18n/en-US.json';
import tr from './i18n/tr.json';

describe('pickCountry', () => {
  it('cihazın bölgesi (ilk dolu bölge kodu) belirler', () => {
    expect(pickCountry(['gb', 'TR'], 'TRY')).toBe('GB');
    expect(pickCountry(['US'], 'TRY')).toBe('US');
    expect(pickCountry([null, 'TR'], 'GBP')).toBe('TR');
  });

  it('desteklenmeyen bölge Euro bölgesine, para biriminden bağımsız', () => {
    expect(pickCountry(['DE', 'TR'], 'EUR')).toBe('EU');
    expect(pickCountry(['CH'], 'TRY')).toBe('EU');
  });

  it('bölge kodu yoksa para biriminden', () => {
    expect(pickCountry([], 'USD')).toBe('US');
    expect(pickCountry([undefined, ''], 'GBP')).toBe('GB');
    expect(pickCountry([null], 'EUR')).toBe('EU');
    expect(pickCountry([null], 'TRY')).toBe('TR');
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
  it('Euro bölgesinde telefon için varsayılan ülke yok', () => {
    expect(phoneCountryOf('EU')).toBeNull();
    expect(phoneCountryOf('GB')).toBe('GB');
  });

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
