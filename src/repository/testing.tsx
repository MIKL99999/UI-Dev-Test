import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { vi } from 'vitest';
import { buildSeriesTree } from '../domain/index.ts';
import { createQueryClient } from './queryClient.ts';
import { RepositoryProvider } from './RepositoryContext.ts';
import type { SeriesObservations, SeriesRepository } from './types.ts';

/** Test helpers for code that reads data through the repository hooks. */

export function observationsOf(seriesId: number): SeriesObservations {
  return { seriesId, observations: [], isLocked: () => false };
}

/** Repository with an empty tree and no observations; override what a test needs. */
export function fakeRepository(overrides: Partial<SeriesRepository> = {}) {
  return {
    getSeriesTree: vi.fn(async () => buildSeriesTree([], [])),
    getObservations: vi.fn(async (seriesId: number) =>
      observationsOf(seriesId)
    ),
    ...overrides,
  } satisfies SeriesRepository;
}

/**
 * Wrapper with the same providers as the application. It uses the real query
 * client settings, except that a failed request is not repeated, so error
 * states show at once.
 */
export function providersFor(repository: SeriesRepository) {
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({
    queries: { ...queryClient.getDefaultOptions().queries, retry: false },
  });

  return function Providers({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <RepositoryProvider value={repository}>{children}</RepositoryProvider>
      </QueryClientProvider>
    );
  };
}
