import { QueryClient } from '@tanstack/react-query';
import hierarchy from '../data/tblHierarchy.json';
import series from '../data/tblSeries.json';
import {
  buildLockIndex,
  buildSeriesTree,
  indexObservations,
  type HierarchyLink,
  type LockedPeriod,
  type Observation,
  type Series,
} from '../domain/index.ts';
import type { SeriesRepository } from './types.ts';

/** Where the raw tables come from. */
export interface TableLoaders {
  loadSeries(): Promise<readonly Series[]>;
  loadHierarchy(): Promise<readonly HierarchyLink[]>;
  loadObservations(): Promise<readonly Observation[]>;
  loadLockedPeriods(): Promise<readonly LockedPeriod[]>;
}

/**
 * The JSON files of the assignment. The two small tables are needed for the
 * first render, so they ship with the application code. The two large ones
 * sit behind a dynamic `import()`: the bundler turns each into its own chunk,
 * which is downloaded only when the first series is opened.
 */
export const jsonTableLoaders: TableLoaders = {
  loadSeries: async () => series,
  loadHierarchy: async () => hierarchy,
  loadObservations: () =>
    import('../data/tblObservations.json').then((m) => m.default),
  loadLockedPeriods: () =>
    import('../data/tblLockedPeriods.json').then((m) => m.default),
};

/**
 * Repository over whole tables, which is all the JSON files allow.
 *
 * Every series is served from the same two tables, so they are loaded and
 * indexed once. That cache belongs to this data source and is private to it:
 * it is separate from the query cache of the UI, so clearing or invalidating
 * UI queries never reloads the tables. Concurrent requests share one load,
 * and a failed load is not kept, so the next request tries again.
 */
export function createSeriesRepository(
  loaders: TableLoaders = jsonTableLoaders
): SeriesRepository {
  const tableCache = new QueryClient();

  const fetchObservationTables = () =>
    tableCache.fetchQuery({
      queryKey: ['observationTables'],
      queryFn: async () => {
        const [observations, lockedPeriods] = await Promise.all([
          loaders.loadObservations(),
          loaders.loadLockedPeriods(),
        ]);
        return {
          observations: indexObservations(observations),
          locks: buildLockIndex(lockedPeriods),
        };
      },
      staleTime: Infinity,
      gcTime: Infinity,
    });

  return {
    async getSeriesTree() {
      const [seriesRows, hierarchyLinks] = await Promise.all([
        loaders.loadSeries(),
        loaders.loadHierarchy(),
      ]);
      return buildSeriesTree(seriesRows, hierarchyLinks);
    },

    async getObservations(seriesId) {
      const { observations, locks } = await fetchObservationTables();
      return {
        seriesId,
        observations: observations.getBySeries(seriesId),
        isLocked: (period, column) => locks.isLocked(seriesId, period, column),
      };
    },
  };
}
