import { skipToken, useQuery } from '@tanstack/react-query';
import { queryKeys } from './queryKeys.ts';
import { useRepository } from './RepositoryContext.ts';

/**
 * Both hooks return the TanStack Query result. Use `isLoading`, `isError`
 * and `data` to pick what to render.
 */
export function useSeriesTree() {
  const repository = useRepository();
  return useQuery({
    queryKey: queryKeys.seriesTree(),
    queryFn: () => repository.getSeriesTree(),
  });
}

/**
 * Observations of one series. While `seriesId` is null nothing is requested:
 * `isLoading` is false and `data` is undefined.
 */
export function useObservations(seriesId: number | null) {
  const repository = useRepository();
  return useQuery({
    queryKey: queryKeys.observations(seriesId),
    queryFn:
      seriesId === null
        ? skipToken
        : () => repository.getObservations(seriesId),
  });
}
