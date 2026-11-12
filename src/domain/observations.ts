import { EMPTY_LIST } from './emptyList.ts';
import { groupBy } from './groupBy.ts';
import type { Observation } from './types.ts';

export interface ObservationIndex {
  /**
   * Observations of one series ordered by period, oldest first.
   * Empty for a series without observations.
   */
  getBySeries(seriesId: number): readonly Observation[];
}

/**
 * Groups tblObservations by series and sorts each group by period, once.
 * Lookups afterwards are O(1). The source rows are not copied or mutated.
 *
 * `TX_PERIOD` must be `YYYY-MM` with a leading zero in the month, as in the
 * assignment data: that is what makes plain string comparison chronological.
 */
export function indexObservations(
  observations: readonly Observation[]
): ObservationIndex {
  const bySeries = groupBy(observations, (row) => row.FK_SERIES);

  for (const group of bySeries.values()) {
    group.sort(comparePeriods);
  }

  return {
    getBySeries: (seriesId) => bySeries.get(seriesId) ?? EMPTY_LIST,
  };
}

function comparePeriods(a: Observation, b: Observation): number {
  if (a.TX_PERIOD < b.TX_PERIOD) return -1;
  if (a.TX_PERIOD > b.TX_PERIOD) return 1;
  return 0;
}
