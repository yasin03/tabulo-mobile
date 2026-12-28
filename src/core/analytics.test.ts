import { analyticsPackage, countsAsEntry, isPaywallSource, screenName } from './analytics';

describe('screenName', () => {
  it('drops route groups and index', () => {
    expect(screenName([])).toBe('/');
    expect(screenName(['(tabs)'])).toBe('/');
    expect(screenName(['(tabs)', 'contacts'])).toBe('/contacts');
    expect(screenName(['recurring', 'index'])).toBe('/recurring');
  });

  it('keeps dynamic segments as patterns, never real ids', () => {
    expect(screenName(['contact', '[id]'])).toBe('/contact/[id]');
    expect(screenName(['recurring', '[id]', 'pay'])).toBe('/recurring/[id]/pay');
  });
});

describe('analyticsPackage', () => {
  it('maps RevenueCat periods to event values', () => {
    expect(analyticsPackage('monthly')).toBe('monthly');
    expect(analyticsPackage('annual')).toBe('yearly');
  });
});

describe('countsAsEntry', () => {
  it('counts every movement except the opening balance', () => {
    expect(countsAsEntry('collection')).toBe(true);
    expect(countsAsEntry('payment')).toBe(true);
    expect(countsAsEntry('credit_sale')).toBe(true);
    expect(countsAsEntry('credit_purchase')).toBe(true);
    expect(countsAsEntry('opening')).toBe(false);
  });
});

describe('isPaywallSource', () => {
  it('accepts only known sources', () => {
    expect(isPaywallSource('settings')).toBe(true);
    expect(isPaywallSource('limit_reached')).toBe(true);
    expect(isPaywallSource('onboarding')).toBe(false);
    expect(isPaywallSource(undefined)).toBe(false);
  });
});
