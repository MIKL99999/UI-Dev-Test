import { describe, expect, it } from 'vitest';
import hierarchy from '../data/tblHierarchy.json';
import lockedPeriods from '../data/tblLockedPeriods.json';
import observations from '../data/tblObservations.json';
import series from '../data/tblSeries.json';
import { buildLockIndex, buildSeriesTree, indexObservations } from './index.ts';

/** Checks the indexes against the JSON files shipped with the assignment. */
describe('sample data', () => {
  const tree = buildSeriesTree(series, hierarchy);
  const observationIndex = indexObservations(observations);
  const lockIndex = buildLockIndex(lockedPeriods);

  it('places every series in a three-level tree with two roots', () => {
    expect(tree.skippedLinks).toEqual([]);
    expect(tree.unreachableSeriesIds).toEqual([]);
    expect(
      tree.rootIds.map((id) => tree.getSeries(id)?.TX_DESCRIPTION)
    ).toEqual(['[CA]', '[US]']);

    let count = 0;
    let maxDepth = 0;
    const visit = (id: number, depth: number) => {
      count += 1;
      maxDepth = Math.max(maxDepth, depth);
      for (const childId of tree.getChildIds(id)) {
        visit(childId, depth + 1);
      }
    };
    for (const rootId of tree.rootIds) {
      visit(rootId, 1);
    }

    expect(count).toBe(series.length);
    expect(maxDepth).toBe(3);
  });

  it('gives every series its 36 monthly buckets in order', () => {
    for (const item of series) {
      const periods = observationIndex
        .getBySeries(item.KY_ID)
        .map((row) => row.TX_PERIOD);

      expect(periods).toHaveLength(36);
      expect(periods).toEqual(periods.toSorted());
      expect(periods[0]).toBe('2010-03');
      expect(periods.at(-1)).toBe('2013-02');
    }
  });

  it('exports a NULL quantity as a missing key', () => {
    const withoutSupply = observations.filter((row) => row.QY_SUPPLY == null);

    expect(withoutSupply).toHaveLength(1794);
    expect(withoutSupply.every((row) => !('QY_SUPPLY' in row))).toBe(true);
  });

  it('indexes every locked period', () => {
    expect(lockedPeriods.every((lock) => lock.TX_OPINION === 'QY_SALES')).toBe(
      true
    );
    expect(
      lockedPeriods.every((lock) =>
        lockIndex.isLocked(lock.FK_SERIES, lock.TX_PERIOD, 'QY_SALES')
      )
    ).toBe(true);
    expect(lockIndex.isLocked(1007747, '2010-07', 'QY_SALES')).toBe(true);
    expect(lockIndex.isLocked(1007747, '2010-07', 'QY_DEMAND')).toBe(false);
    expect(lockIndex.isLocked(1007747, '2011-06', 'QY_SALES')).toBe(false);
  });
});
