import { createContext, useCallback, useContext } from 'react';
import type { SeriesTree } from '../domain/index.ts';
import type { SeriesObservations, SeriesRepository } from './types.ts';
import { useAsync, type AsyncState } from './useAsync.ts';

const RepositoryContext = createContext<SeriesRepository | null>(null);

export const RepositoryProvider = RepositoryContext.Provider;

function useRepository(): SeriesRepository {
  const repository = useContext(RepositoryContext);
  if (!repository) {
    throw new Error('RepositoryProvider is missing above this component');
  }
  return repository;
}

export function useSeriesTree(): AsyncState<SeriesTree> {
  const repository = useRepository();
  const load = useCallback(() => repository.getSeriesTree(), [repository]);
  return useAsync(load);
}

/** Observations of one series, or `idle` while no series is selected. */
export function useObservations(
  seriesId: number | null
): AsyncState<SeriesObservations> {
  const repository = useRepository();
  const load = useCallback(
    () => repository.getObservations(seriesId ?? 0),
    [repository, seriesId]
  );
  return useAsync(seriesId === null ? null : load);
}
