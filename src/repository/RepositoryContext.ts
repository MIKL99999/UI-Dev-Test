import { skipToken, useQuery } from '@tanstack/react-query';
import { createContext, useContext } from 'react';
import type { SeriesRepository } from './types.ts';

const RepositoryContext = createContext<SeriesRepository | null>(null);

export const RepositoryProvider = RepositoryContext.Provider;

function useRepository(): SeriesRepository {
  const repository = useContext(RepositoryContext);
  if (!repository) {
    throw new Error('RepositoryProvider is missing above this component');
  }
  return repository;
}

export function useSeriesTree() {
  const repository = useRepository();
  return useQuery({
    queryKey: ['seriesTree'],
    queryFn: () => repository.getSeriesTree(),
  });
}

/** Observations of one series. Nothing is requested while `seriesId` is null. */
export function useObservations(seriesId: number | null) {
  const repository = useRepository();
  return useQuery({
    queryKey: ['observations', seriesId],
    queryFn:
      seriesId === null
        ? skipToken
        : () => repository.getObservations(seriesId),
  });
}
