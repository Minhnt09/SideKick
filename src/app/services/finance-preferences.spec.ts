import { signal } from '@angular/core';
import { FinancePreferences } from './finance-preferences';

describe('Finance preferences', () => {
  const scope = signal('test-alpha');
  afterEach(() => {
    for (const id of ['test-alpha', 'test-beta'])
      localStorage.removeItem('sidekick-finance-v1-' + id);
    scope.set('test-alpha');
  });
  it('isolates the active account and restores saved settings', () => {
    const prefs = new FinancePreferences(scope);
    prefs.set({ hidden: true, byDay: true, monthly: true, category: 'food' });
    scope.set('test-beta');
    expect(prefs.hidden()).toBe(false);
    expect(prefs.category()).toBe('other');
    prefs.set({ category: 'fun' });
    scope.set('test-alpha');
    expect(prefs.hidden()).toBe(true);
    expect(prefs.byDay()).toBe(true);
    expect(prefs.monthly()).toBe(true);
    expect(new FinancePreferences(scope).category()).toBe('food');
  });
  it('ignores invalid category and malformed settings', () => {
    localStorage.setItem(
      'sidekick-finance-v1-test-alpha',
      '{"category":"invalid","byDay":"false"}',
    );
    const prefs = new FinancePreferences(scope);
    expect(prefs.category()).toBe('other');
    expect(prefs.byDay()).toBe(false);
    localStorage.setItem('sidekick-finance-v1-test-beta', '{');
    scope.set('test-beta');
    expect(prefs.monthly()).toBe(false);
  });
});
