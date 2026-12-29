import enGB from './en-GB.json';
import enUS from './en-US.json';
import { languageOfLocale, pickLanguage, translationLocale } from './index';
import tr from './tr.json';

const ENGLISH = { 'en-US': enUS, 'en-GB': enGB };

function keys(obj: object, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v !== null && typeof v === 'object' ? keys(v as object, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

function placeholders(obj: object): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const walk = (o: object, prefix: string) => {
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === 'string')
        out[prefix + k] = [...v.matchAll(/{{\s*(\w+)\s*}}/g)].map((m) => m[1]!).sort();
      else if (v && typeof v === 'object') walk(v as object, `${prefix}${k}.`);
    }
  };
  walk(obj, '');
  return out;
}

describe('çeviri dosyaları', () => {
  it.each(Object.entries(ENGLISH))('tr ve %s aynı anahtarlara sahip', (_, en) => {
    expect(keys(en).sort()).toEqual(keys(tr).sort());
  });

  it('boş çeviri yok', () => {
    const values = (o: object): string[] =>
      Object.values(o).flatMap((v) => (typeof v === 'string' ? [v] : values(v as object)));
    for (const file of [tr, enUS, enGB]) {
      expect(values(file).filter((v) => v.trim() === '')).toEqual([]);
    }
  });

  it('değişken yer tutucuları tüm dosyalarda aynı', () => {
    expect(placeholders(enUS)).toEqual(placeholders(tr));
    expect(placeholders(enGB)).toEqual(placeholders(tr));
  });

  it('hazır kayıt adı başka bir kaydın herhangi bir dildeki adıyla çakışmaz', () => {
    // localizeSeedRecords adı "herhangi bir dildeki varsayılan" olan kaydı çevirir; çakışma yanlış kayda yazar.
    for (const group of ['accounts', 'transactionTypes', 'subjects'] as const) {
      const owner = new Map<string, string>();
      for (const file of [tr, enUS, enGB]) {
        for (const [key, name] of Object.entries(file.seed[group])) {
          expect(owner.get(name) ?? key).toBe(key);
          owner.set(name, key);
        }
      }
    }
  });
});

describe('pickLanguage', () => {
  it('desteklenen ilk cihaz dilini seçer', () => {
    expect(pickLanguage(['de-DE', 'en-GB', 'tr-TR'])).toBe('en');
    expect(pickLanguage(['tr-TR'])).toBe('tr');
    expect(pickLanguage(['EN-us'])).toBe('en');
  });

  it('desteklenmeyen veya boş dilde Türkçeye düşer', () => {
    expect(pickLanguage(['de-DE', null, undefined])).toBe('tr');
    expect(pickLanguage([])).toBe('tr');
  });
});

describe('translationLocale', () => {
  it('Türkçede her zaman tr, İngilizcede işletme ülkesine göre', () => {
    expect(translationLocale('tr', 'TR')).toBe('tr');
    expect(translationLocale('tr', 'US')).toBe('tr');
    expect(translationLocale('en', 'US')).toBe('en-US');
    expect(translationLocale('en', 'GB')).toBe('en-GB');
    expect(translationLocale('en', 'TR')).toBe('en-GB');
  });

  it('çeviri dosyasından uygulama diline döner', () => {
    expect(languageOfLocale('en-US')).toBe('en');
    expect(languageOfLocale('en-GB')).toBe('en');
    expect(languageOfLocale('tr')).toBe('tr');
    expect(languageOfLocale('de')).toBeNull();
  });
});
