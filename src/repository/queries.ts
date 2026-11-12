import { useSuspenseQuery } from '@tanstack/react-query';
import { queryKeys } from './queryKeys.ts';
import { useRepository } from './RepositoryContext.ts';

/**
 * Both hooks suspend while the data loads and throw when the load fails, so
 * `data` is always defined. Render the component that calls them below a
 * `Suspense` and an error boundary (see `AsyncBoundary`).
 */
export function useSeriesTree() {
  const repository = useRepository();
  return useSuspenseQuery({
    queryKey: queryKeys.seriesTree(),
    queryFn: () => repository.getSeriesTree(),
  });
}

export function useObservations(seriesId: number) {
  const repository = useRepository();
  return useSuspenseQuery({
    queryKey: queryKeys.observations(seriesId),
    queryFn: () => repository.getObservations(seriesId),
  });
}
