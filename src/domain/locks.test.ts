import { describe, expect, it } from 'vitest';
import { buildLockIndex } from './locks.ts';
import type { LockedPeriod } from './types.ts';

const locks: LockedPeriod[] = [
  { FK_SERIES: 1, TX_PERIOD: '2010-07', TX_OPINION: 'QY_SALES' },
  { FK_SERIES: 1, TX_PERIOD: '2010-08', TX_OPINION: 'QY_DEMAND' },
  { FK_SERIES: 2, TX_PERIOD: '2010-07', TX_OPINION: 'QY_SUPPLY' },
];

describe('buildLockIndex', () => {
  it('reports a listed cell as locked', () => {
    const index = buildLockIndex(locks);

    expect(index.isLocked(1, '2010-07', 'QY_SALES')).toBe(true);
  });

  it('does not lock other periods, series or columns', () => {
    const index = buildLockIndex(locks);

    expect(index.isLocked(1, '2010-09', 'QY_SALES')).toBe(false);
    expect(index.isLocked(3, '2010-07', 'QY_SALES')).toBe(false);
    expect(index.isLocked(1, '2010-07', 'QY_DEMAND')).toBe(false);
  });

  it('handles a lock on any column named in TX_OPINION', () => {
    const index = buildLockIndex(locks);

    expect(index.isLocked(1, '2010-08', 'QY_DEMAND')).toBe(true);
    expect(index.isLocked(2, '2010-07', 'QY_SUPPLY')).toBe(true);
  });

  it('ignores a lock on a column the grid does not have', () => {
    const index = buildLockIndex([
      { FK_SERIES: 1, TX_PERIOD: '2010-07', TX_OPINION: 'QY_UNKNOWN' },
    ]);

    expect(index.isLocked(1, '2010-07', 'QY_SALES')).toBe(false);
  });

  it('locks nothing when the table is empty', () => {
    const index = buildLockIndex([]);

    expect(index.isLocked(1, '2010-07', 'QY_SALES')).toBe(false);
  });
});
