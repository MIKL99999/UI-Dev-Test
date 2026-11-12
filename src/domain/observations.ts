import type { Observation } from './types.ts';

export interface ObservationIndex {
  /**
   * Observations of one series ordered by period, oldest first.
   * Empty for a series without observations.
   */
  getBySeries(seriesId: number): readonly Observation[];
}

const NO_OBSERVATIONS: readonly Observation[] = Object.freeze([]);

/**
 * Groups tblObservations by series in a single pass and sorts each group by
 * period. `TX_PERIOD` is `YYYY-MM`, so plain string comparison is
 * chronological. The source rows are not copied or mutated.
 */
export function indexObservations(
  observations: readonly Observation[]
): ObservationIndex {
  const bySeries = new Map<number, Observation[]>();

  for (const observation of observations) {
    const group = bySeries.get(observation.FK_SERIES);
    if (group) {
      group.push(observation);
    } else {
      bySeries.set(observation.FK_SERIES, [observation]);
    }
  }

  for (const group of bySeries.values()) {
    group.sort(comparePeriods);
  }

  return {
    getBySeries: (seriesId) => bySeries.get(seriesId) ?? NO_OBSERVATIONS,
  };
}

function comparePeriods(a: Observation, b: Observation): number {
  if (a.TX_PERIOD < b.TX_PERIOD) return -1;
  if (a.TX_PERIOD > b.TX_PERIOD) return 1;
  return 0;
}
