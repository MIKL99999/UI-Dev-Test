// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { buildSeriesTree } from '../domain/index.ts';
import {
  RepositoryProvider,
  useObservations,
  useSeriesTree,
} from './RepositoryContext.ts';
import type { SeriesObservations, SeriesRepository } from './types.ts';

function observationsOf(seriesId: number): SeriesObservations {
  return { seriesId, observations: [], isLocked: () => false };
}

function fakeRepository(overrides: Partial<SeriesRepository> = {}) {
  return {
    getSeriesTree: vi.fn(async () => buildSeriesTree([], [])),
    getObservations: vi.fn(async (seriesId: number) =>
      observationsOf(seriesId)
    ),
    ...overrides,
  } satisfies SeriesRepository;
}

function wrapperFor(repository: SeriesRepository) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <RepositoryProvider value={repository}>{children}</RepositoryProvider>
      </QueryClientProvider>
    );
  };
}

describe('useSeriesTree', () => {
  it('is pending first and then returns the tree', async () => {
    const { result } = renderHook(() => useSeriesTree(), {
      wrapper: wrapperFor(fakeRepository()),
    });

    expect(result.current.isPending).toBe(true);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.rootIds).toEqual([]);
  });

  it('reports a failed load as an error', async () => {
    const repository = fakeRepository({
      getSeriesTree: () => Promise.reject(new Error('boom')),
    });
    const { result } = renderHook(() => useSeriesTree(), {
      wrapper: wrapperFor(repository),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe('boom');
  });
});

describe('useObservations', () => {
  it('requests nothing while no series is selected', () => {
    const repository = fakeRepository();
    const { result } = renderHook(() => useObservations(null), {
      wrapper: wrapperFor(repository),
    });

    expect(result.current.fetchStatus).toBe('idle');
    expect(repository.getObservations).not.toHaveBeenCalled();
  });

  it('loads the observations of the selected series', async () => {
    const { result } = renderHook(() => useObservations(10), {
      wrapper: wrapperFor(fakeRepository()),
    });

    expect(result.current.isPending).toBe(true);
    await waitFor(() => expect(result.current.data?.seriesId).toBe(10));
  });

  it('is pending again when another series is selected', async () => {
    const { result, rerender } = renderHook(
      ({ seriesId }) => useObservations(seriesId),
      {
        wrapper: wrapperFor(fakeRepository()),
        initialProps: { seriesId: 10 },
      }
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    rerender({ seriesId: 20 });

    expect(result.current.isPending).toBe(true);
    await waitFor(() => expect(result.current.data?.seriesId).toBe(20));
  });

  it('serves a series that was opened before from the cache', async () => {
    const repository = fakeRepository();
    const { result, rerender } = renderHook(
      ({ seriesId }) => useObservations(seriesId),
      { wrapper: wrapperFor(repository), initialProps: { seriesId: 10 } }
    );
    await waitFor(() => expect(result.current.data?.seriesId).toBe(10));
    rerender({ seriesId: 20 });
    await waitFor(() => expect(result.current.data?.seriesId).toBe(20));

    rerender({ seriesId: 10 });

    expect(result.current.data?.seriesId).toBe(10);
    expect(repository.getObservations).toHaveBeenCalledTimes(2);
  });
});
