import {
  buildLockIndex,
  buildSeriesTree,
  indexObservations,
  type HierarchyLink,
  type LockedPeriod,
  type LockIndex,
  type Observation,
  type ObservationIndex,
  type Series,
  type SeriesTree,
} from '../domain/index.ts';
import type { SeriesRepository } from './types.ts';

/** Where the raw tables come from. Each loader is called at most once. */
export interface TableLoaders {
  loadSeries(): Promise<readonly Series[]>;
  loadHierarchy(): Promise<readonly HierarchyLink[]>;
  loadObservations(): Promise<readonly Observation[]>;
  loadLockedPeriods(): Promise<readonly LockedPeriod[]>;
}

interface ObservationData {
  observations: ObservationIndex;
  locks: LockIndex;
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

/**
 * Repository over whole tables. The tables are loaded lazily, indexed once
 * and cached; a failed load is not cached, so the next call tries again.
 */
export function createSeriesRepository(
  loaders: TableLoaders = jsonTableLoaders
): SeriesRepository {
  const loadTree = once<SeriesTree>(async () => {
    const [series, hierarchy] = await Promise.all([
      loaders.loadSeries(),
      loaders.loadHierarchy(),
    ]);
    return buildSeriesTree(series, hierarchy);
  });

  const loadObservationData = once<ObservationData>(async () => {
    const [observations, lockedPeriods] = await Promise.all([
      loaders.loadObservations(),
      loaders.loadLockedPeriods(),
    ]);
    return {
      observations: indexObservations(observations),
      locks: buildLockIndex(lockedPeriods),
    };
  });

  return {
    getSeriesTree: loadTree,

    async getObservations(seriesId) {
      const { observations, locks } = await loadObservationData();
      return {
        seriesId,
        observations: observations.getBySeries(seriesId),
        isLocked: (period, column) => locks.isLocked(seriesId, period, column),
      };
    },
  };
}

/** Shares one in-flight or successful call; forgets a failed one. */
function once<T>(load: () => Promise<T>): () => Promise<T> {
  let cached: Promise<T> | undefined;

  return () => {
    if (!cached) {
      const attempt = load();
      cached = attempt;
      attempt.catch(() => {
        if (cached === attempt) {
          cached = undefined;
        }
      });
    }
    return cached;
  };
}
