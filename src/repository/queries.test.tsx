// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useObservations, useSeriesTree } from './queries.ts';
import { fakeRepository, providersFor } from './testing.tsx';

describe('useSeriesTree', () => {
  it('is loading first and then returns the tree', async () => {
    const { result } = renderHook(() => useSeriesTree(), {
      wrapper: providersFor(fakeRepository()),
    });

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.rootIds).toEqual([]);
  });

  it('reports a failed load as an error', async () => {
    const repository = fakeRepository({
      getSeriesTree: () => Promise.reject(new Error('boom')),
    });
    const { result } = renderHook(() => useSeriesTree(), {
      wrapper: providersFor(repository),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe('boom');
  });

  it('fails clearly when the repository provider is missing', () => {
    expect(() => renderHook(() => useSeriesTree())).toThrow(
      'RepositoryProvider is missing'
    );
  });
});

describe('useObservations', () => {
  it('requests nothing and is not loading while no series is selected', () => {
    const repository = fakeRepository();
    const { result } = renderHook(() => useObservations(null), {
      wrapper: providersFor(repository),
    });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toBeUndefined();
    expect(repository.getObservations).not.toHaveBeenCalled();
  });

  it('loads the observations of the selected series', async () => {
    const { result } = renderHook(() => useObservations(10), {
      wrapper: providersFor(fakeRepository()),
    });

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.data?.seriesId).toBe(10));
  });

  it('is loading again when another series is selected', async () => {
    const { result, rerender } = renderHook(
      ({ seriesId }) => useObservations(seriesId),
      {
        wrapper: providersFor(fakeRepository()),
        initialProps: { seriesId: 10 },
      }
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    rerender({ seriesId: 20 });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.data).toBeUndefined();
    await waitFor(() => expect(result.current.data?.seriesId).toBe(20));
  });

  it('serves a series that was opened before from the cache', async () => {
    const repository = fakeRepository();
    const { result, rerender } = renderHook(
      ({ seriesId }) => useObservations(seriesId),
      { wrapper: providersFor(repository), initialProps: { seriesId: 10 } }
    );
    await waitFor(() => expect(result.current.data?.seriesId).toBe(10));
    rerender({ seriesId: 20 });
    await waitFor(() => expect(result.current.data?.seriesId).toBe(20));

    rerender({ seriesId: 10 });

    expect(result.current.data?.seriesId).toBe(10);
    expect(repository.getObservations).toHaveBeenCalledTimes(2);
  });
});
