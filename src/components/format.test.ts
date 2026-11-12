import { describe, expect, it } from 'vitest';
import { formatPeriod, formatQuantity } from './format.ts';

describe('formatQuantity', () => {
  it('shows two decimals and groups thousands', () => {
    expect(formatQuantity(1234.5)).toBe('1,234.50');
    expect(formatQuantity(0)).toBe('0.00');
    expect(formatQuantity(-7.125)).toBe('-7.13');
  });
});

describe('formatPeriod', () => {
  it('shows a YYYY-MM period as a short month and year', () => {
    expect(formatPeriod('2010-03')).toBe('Mar 2010');
    expect(formatPeriod('2013-02')).toBe('Feb 2013');
    expect(formatPeriod('2012-12')).toBe('Dec 2012');
  });

  it('shows any other text as it is', () => {
    expect(formatPeriod('Q1 2010')).toBe('Q1 2010');
  });
});
