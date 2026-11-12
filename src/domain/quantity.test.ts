import { describe, expect, it } from 'vitest';
import { quantityOf, sameQuantity } from './quantity.ts';

describe('quantityOf', () => {
  it('reads a missing key as NULL', () => {
    expect(
      quantityOf({ FK_SERIES: 1, TX_PERIOD: '2010-03' }, 'QY_SUPPLY')
    ).toBeNull();
  });

  it('reads a value, including zero', () => {
    const observation = {
      FK_SERIES: 1,
      TX_PERIOD: '2010-03',
      QY_SALES: 0,
      QY_DEMAND: 5,
    };

    expect(quantityOf(observation, 'QY_SALES')).toBe(0);
    expect(quantityOf(observation, 'QY_DEMAND')).toBe(5);
  });
});

describe('sameQuantity', () => {
  it('tells NULL from zero', () => {
    expect(sameQuantity(null, null)).toBe(true);
    expect(sameQuantity(null, 0)).toBe(false);
    expect(sameQuantity(0, null)).toBe(false);
  });

  it('ignores float noise beyond six decimals', () => {
    expect(sameQuantity(0.1 + 0.2, 0.3)).toBe(true);
  });

  it('sees a change in any of the six decimals', () => {
    expect(sameQuantity(1234.504, 1234.5)).toBe(false);
    expect(sameQuantity(138387505, 138387505.0000031)).toBe(false);
  });
});
