import { accountToFormValues, createAccountFormSchema, EMPTY_ACCOUNT_FORM } from './account';
import { createBusinessFormSchema } from './business';

const schema = createAccountFormSchema({ language: 'tr' });

describe('hesap form şeması', () => {
  it('ad zorunlu', () => {
    const result = schema.safeParse(EMPTY_ACCOUNT_FORM);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe('validation.required');
  });

  it('banka: IBAN doğrulanır ve normalleştirilir; kasada banka alanları boş', () => {
    const bank = schema.safeParse({
      ...EMPTY_ACCOUNT_FORM,
      type: 'bank',
      name: ' Ziraat ',
      bankName: 'Ziraat Bankası',
      iban: 'tr33 0006 1005 1978 6457 8413 26',
      openingBalance: '1.500,50',
    });
    expect(bank.success && bank.data).toEqual({
      type: 'bank',
      name: 'Ziraat',
      bankName: 'Ziraat Bankası',
      iban: 'TR330006100519786457841326',
      openingBalanceMinor: 150050,
    });

    const badIban = schema.safeParse({
      ...EMPTY_ACCOUNT_FORM,
      type: 'bank',
      name: 'B',
      iban: 'TR00',
    });
    expect(badIban.error?.issues[0]?.message).toBe('validation.ibanInvalid');

    const cash = schema.safeParse({
      ...EMPTY_ACCOUNT_FORM,
      name: 'Kasa',
      iban: 'x',
      bankName: 'y',
    });
    expect(cash.success && cash.data).toEqual(
      expect.objectContaining({ iban: null, bankName: null, openingBalanceMinor: 0 }),
    );
  });

  it('kayıttan form değerleri', () => {
    expect(
      accountToFormValues(
        { type: 'cash', name: 'Kasa', bankName: null, iban: null, openingBalanceMinor: 2500 },
        'tr',
      ).openingBalance,
    ).toBe('25');
  });
});

describe('işletme profili form şeması', () => {
  const business = createBusinessFormSchema({ phoneCountry: 'TR', turkishRules: true });
  const empty = {
    name: '',
    phone: '',
    email: '',
    city: '',
    district: '',
    address: '',
    taxNumber: '',
    taxOffice: '',
  };

  it('her alan isteğe bağlı', () => {
    expect(business.safeParse(empty).success).toBe(true);
  });

  it('telefon, e-posta ve vergi no doğrulanır', () => {
    const result = business.safeParse({
      ...empty,
      phone: '0532 000 00 00',
      email: 'Info@Ornek.com',
      taxNumber: '123',
    });
    expect(result.error?.issues.map((i) => i.message)).toEqual(['validation.taxNumberInvalid']);
    const ok = business.safeParse({ ...empty, phone: '0532 000 00 00', email: 'Info@Ornek.com' });
    expect(ok.success && ok.data).toEqual(
      expect.objectContaining({ phone: '+905320000000', email: 'info@ornek.com' }),
    );
  });
});

describe('banka bilgisi ülkeye göre', () => {
  const bank = { ...EMPTY_ACCOUNT_FORM, type: 'bank' as const, name: 'Bank' };
  const parse = (bankRef: 'iban' | 'gb' | 'us' | 'intl', iban: string) =>
    createAccountFormSchema({ language: 'en', bankRef }).safeParse({ ...bank, iban });

  it('İngiltere: IBAN doğrulanır, sort code + hesap no olduğu gibi saklanır', () => {
    const iban = parse('gb', 'gb29 nwbk 6016 1331 9268 19');
    expect(iban.success && iban.data.iban).toBe('GB29NWBK60161331926819');
    expect(parse('gb', 'GB00 NWBK 6016 1331 9268 19').error?.issues[0]?.message).toBe(
      'validation.ibanInvalid',
    );
    const sortCode = parse('gb', ' 20-00-00   12345678 ');
    expect(sortCode.success && sortCode.data.iban).toBe('20-00-00 12345678');
  });

  it('ABD: routing + hesap no serbest, yalnızca harf/rakam/boşluk/tire', () => {
    const routing = parse('us', '021000021 123456789');
    expect(routing.success && routing.data.iban).toBe('021000021 123456789');
    expect(parse('us', '021000021; DROP').error?.issues[0]?.message).toBe(
      'validation.bankRefInvalid',
    );
  });

  it('IBAN türünde sort code kabul edilmez', () => {
    expect(parse('iban', '20-00-00 12345678').error?.issues[0]?.message).toBe(
      'validation.ibanInvalid',
    );
  });
});

describe('banka bilgisi: Euro bölgesi', () => {
  const schema = createAccountFormSchema({ language: 'en', bankRef: 'intl' });
  const parse = (iban: string) =>
    schema.safeParse({ ...EMPTY_ACCOUNT_FORM, type: 'bank', name: 'Bank', iban });

  it('IBAN doğrulanır, IBAN olmayan hesap no kabul edilir', () => {
    const iban = parse('de89 3704 0044 0532 0130 00');
    expect(iban.success && iban.data.iban).toBe('DE89370400440532013000');
    expect(parse('DE00 3704 0044 0532 0130 00').error?.issues[0]?.message).toBe(
      'validation.ibanInvalid',
    );
    const account = parse('Acct 123-456');
    expect(account.success && account.data.iban).toBe('Acct 123-456');
  });
});
