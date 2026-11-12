import { describe, expect, it } from 'vitest';
import { indexObservations } from './observations.ts';
import type { Observation } from './types.ts';

function observation(
  seriesId: number,
  period: string,
  overrides: Partial<Observation> = {}
): Observation {
  return {
    FK_SERIES: seriesId,
    TX_PERIOD: period,
    QY_SALES: 1,
    QY_DEMAND: 2,
    QY_SUPPLY: 3,
    ...overrides,
  };
}

describe('indexObservations', () => {
  it('groups observations by series', () => {
    const index = indexObservations([
      observation(1, '2011-01'),
      observation(2, '2011-01'),
      observation(1, '2011-02'),
    ]);

    expect(index.getBySeries(1)).toHaveLength(2);
    expect(index.getBySeries(2)).toHaveLength(1);
  });

  it('orders each series by period, oldest first, from unsorted input', () => {
    const index = indexObservations([
      observation(1, '2011-06'),
      observation(1, '2010-12'),
      observation(1, '2011-04'),
      observation(1, '2010-03'),
    ]);

    expect(index.getBySeries(1).map((row) => row.TX_PERIOD)).toEqual([
      '2010-03',
      '2010-12',
      '2011-04',
      '2011-06',
    ]);
  });

  it('keeps rows whose quantity is null or missing', () => {
    const withMissingSupply: Observation = {
      FK_SERIES: 1,
      TX_PERIOD: '2011-02',
      QY_SALES: 1,
      QY_DEMAND: 2,
    };
    const index = indexObservations([
      withMissingSupply,
      observation(1, '2011-01', { QY_SUPPLY: null }),
    ]);

    const [first, second] = index.getBySeries(1);
    expect(first?.QY_SUPPLY).toBeNull();
    expect(second).toBe(withMissingSupply);
    expect(second?.QY_SUPPLY).toBeUndefined();
  });

  it('returns an empty list for a series without observations', () => {
    const index = indexObservations([observation(1, '2011-01')]);

    expect(index.getBySeries(999)).toEqual([]);
  });

  it('reuses the source rows and leaves the source array untouched', () => {
    const later = observation(1, '2011-02');
    const earlier = observation(1, '2011-01');
    const source = [later, earlier];

    const index = indexObservations(source);

    expect(index.getBySeries(1)[0]).toBe(earlier);
    expect(source).toEqual([later, earlier]);
  });
});
