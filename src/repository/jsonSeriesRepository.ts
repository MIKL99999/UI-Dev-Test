import type { QueryClient } from '@tanstack/react-query';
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
 * The JSON files of the assignment, each behind a dynamic `import()`. The
 * bundler turns every file into its own chunk, so the two large tables are
 * downloaded only when the first series is opened.
 */
export const jsonTableLoaders: TableLoaders = {
  loadSeries: () => import('../data/tblSeries.json').then((m) => m.default),
  loadHierarchy: () =>
    import('../data/tblHierarchy.json').then((m) => m.default),
  loadObservations: () =>
    import('../data/tblObservations.json').then((m) => m.default),
  loadLockedPeriods: () =>
    import('../data/tblLockedPeriods.json').then((m) => m.default),
};

const OBSERVATION_TABLES_KEY = ['tables', 'observations'] as const;

/**
 * Repository over whole tables, which is all the JSON files allow.
 *
 * Every series is served from the same two tables, so they are loaded and
 * indexed once and kept in the query cache. Concurrent requests share one
 * load, and a failed load is not cached, so the next request tries again.
 */
export function createSeriesRepository(
  queryClient: QueryClient,
  loaders: TableLoaders = jsonTableLoaders
): SeriesRepository {
  const fetchObservationTables = () =>
    queryClient.fetchQuery({
      queryKey: OBSERVATION_TABLES_KEY,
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
      const [series, hierarchy] = await Promise.all([
        loaders.loadSeries(),
        loaders.loadHierarchy(),
      ]);
      return buildSeriesTree(series, hierarchy);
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
