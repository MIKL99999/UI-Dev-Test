import { describe, expect, it } from 'vitest';
import {
  formatEditableQuantity,
  formatPeriod,
  formatQuantity,
  parseEditableQuantity,
} from './observationFormat.ts';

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
});

describe('formatEditableQuantity', () => {
  it('shows the full value without grouping or trailing zeros', () => {
    expect(formatEditableQuantity(1234.5)).toBe('1234.5');
    expect(formatEditableQuantity(2552.705985546533)).toBe('2552.705986');
    expect(formatEditableQuantity(6390700)).toBe('6390700');
  });

  it('drops float noise beyond six decimals', () => {
    expect(formatEditableQuantity(138387505.0000031)).toBe('138387505.000003');
    expect(formatEditableQuantity(0.1 + 0.2)).toBe('0.3');
  });

  it('shows NULL as empty text', () => {
    expect(formatEditableQuantity(null)).toBe('');
  });
});

describe('parseEditableQuantity', () => {
  it('reads a number', () => {
    expect(parseEditableQuantity('1234.5')).toEqual({
      valid: true,
      value: 1234.5,
    });
    expect(parseEditableQuantity('.5')).toEqual({ valid: true, value: 0.5 });
  });

  it('reads empty text as NULL', () => {
    expect(parseEditableQuantity('')).toEqual({ valid: true, value: null });
  });

  it('rejects text that is not a number', () => {
    expect(parseEditableQuantity('.')).toEqual({ valid: false });
    expect(parseEditableQuantity('abc')).toEqual({ valid: false });
  });
});
