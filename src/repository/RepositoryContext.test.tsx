// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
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

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function fakeRepository(
  overrides: Partial<SeriesRepository> = {}
): SeriesRepository {
  return {
    getSeriesTree: async () => buildSeriesTree([], []),
    getObservations: async (seriesId) => observationsOf(seriesId),
    ...overrides,
  };
}

function wrapperFor(repository: SeriesRepository) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <RepositoryProvider value={repository}>{children}</RepositoryProvider>;
  };
}

describe('useSeriesTree', () => {
  it('is loading first and then returns the tree', async () => {
    const { result } = renderHook(() => useSeriesTree(), {
      wrapper: wrapperFor(fakeRepository()),
    });

    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('success'));
  });

  it('reports a failed load as an error', async () => {
    const repository = fakeRepository({
      getSeriesTree: () => Promise.reject(new Error('boom')),
    });
    const { result } = renderHook(() => useSeriesTree(), {
      wrapper: wrapperFor(repository),
    });

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current).toMatchObject({ error: { message: 'boom' } });
  });

  it('fails clearly when the provider is missing', () => {
    expect(() => renderHook(() => useSeriesTree())).toThrow(
      'RepositoryProvider is missing'
    );
  });
});

describe('useObservations', () => {
  it('is idle while no series is selected', () => {
    const { result } = renderHook(() => useObservations(null), {
      wrapper: wrapperFor(fakeRepository()),
    });

    expect(result.current.status).toBe('idle');
  });

  it('loads the observations of the selected series', async () => {
    const { result } = renderHook(() => useObservations(10), {
      wrapper: wrapperFor(fakeRepository()),
    });

    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(result.current).toMatchObject({ data: { seriesId: 10 } });
  });

  it('goes back to loading when another series is selected', async () => {
    const { result, rerender } = renderHook(
      ({ seriesId }) => useObservations(seriesId),
      {
        wrapper: wrapperFor(fakeRepository()),
        initialProps: { seriesId: 10 },
      }
    );
    await waitFor(() => expect(result.current.status).toBe('success'));

    rerender({ seriesId: 20 });

    expect(result.current.status).toBe('loading');
    await waitFor(() =>
      expect(result.current).toMatchObject({ data: { seriesId: 20 } })
    );
  });

  it('ignores a slow response for a series that is no longer selected', async () => {
    const slow = deferred<SeriesObservations>();
    const repository = fakeRepository({
      getObservations: (seriesId) =>
        seriesId === 10 ? slow.promise : Promise.resolve(observationsOf(seriesId)),
    });
    const { result, rerender } = renderHook(
      ({ seriesId }) => useObservations(seriesId),
      { wrapper: wrapperFor(repository), initialProps: { seriesId: 10 } }
    );

    rerender({ seriesId: 20 });
    await waitFor(() =>
      expect(result.current).toMatchObject({ data: { seriesId: 20 } })
    );
    slow.resolve(observationsOf(10));
    await slow.promise;

    expect(result.current).toMatchObject({ data: { seriesId: 20 } });
  });
});
