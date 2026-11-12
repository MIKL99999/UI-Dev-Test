// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react';
import { Suspense, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { useObservations, useSeriesTree } from './queries.ts';
import { fakeRepository, providersFor } from './testing.tsx';
import type { SeriesRepository } from './types.ts';

/** Application providers plus the Suspense boundary the hooks need. */
function wrapperFor(repository: SeriesRepository) {
  const Providers = providersFor(repository);

  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <Providers>
        <Suspense fallback={null}>{children}</Suspense>
      </Providers>
    );
  };
}

describe('useSeriesTree', () => {
  it('suspends and then returns the tree', async () => {
    const { result } = renderHook(() => useSeriesTree(), {
      wrapper: wrapperFor(fakeRepository()),
    });

    expect(result.current).toBeNull();
    await waitFor(() => expect(result.current?.data.rootIds).toEqual([]));
  });

  it('fails clearly when the repository context has no value', () => {
    expect(() => renderHook(() => useSeriesTree())).toThrow(
      'RepositoryContext has no value'
    );
  });
});

describe('useObservations', () => {
  it('suspends and then returns the observations of the series', async () => {
    const repository = fakeRepository();
    const { result } = renderHook(() => useObservations(10), {
      wrapper: wrapperFor(repository),
    });

    expect(result.current).toBeNull();
    await waitFor(() => expect(result.current?.data.seriesId).toBe(10));
    expect(repository.getObservations).toHaveBeenCalledWith(10);
  });

  it('serves a series that was opened before from the cache', async () => {
    const repository = fakeRepository();
    const { result, rerender } = renderHook(
      ({ seriesId }) => useObservations(seriesId),
      { wrapper: wrapperFor(repository), initialProps: { seriesId: 10 } }
    );
    await waitFor(() => expect(result.current?.data.seriesId).toBe(10));
    rerender({ seriesId: 20 });
    await waitFor(() => expect(result.current?.data.seriesId).toBe(20));

    rerender({ seriesId: 10 });

    await waitFor(() => expect(result.current?.data.seriesId).toBe(10));
    expect(repository.getObservations).toHaveBeenCalledTimes(2);
  });
});
