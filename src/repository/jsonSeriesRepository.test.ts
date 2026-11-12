import { describe, expect, it, vi } from 'vitest';
import {
  createSeriesRepository,
  jsonTableLoaders,
  type TableLoaders,
} from './jsonSeriesRepository.ts';

function fakeLoaders(overrides: Partial<TableLoaders> = {}) {
  return {
    loadSeries: vi.fn(async () => [
      { KY_ID: 1, TX_DESCRIPTION: '[US]' },
      { KY_ID: 10, TX_DESCRIPTION: '[US] [Walmart]' },
    ]),
    loadHierarchy: vi.fn(async () => [
      { FK_SERIES: 1, FK_PARENT_SERIES: 0 },
      { FK_SERIES: 10, FK_PARENT_SERIES: 1 },
    ]),
    loadObservations: vi.fn(async () => [
      { FK_SERIES: 10, TX_PERIOD: '2011-02', QY_SALES: 2 },
      { FK_SERIES: 10, TX_PERIOD: '2011-01', QY_SALES: 1 },
      { FK_SERIES: 1, TX_PERIOD: '2011-01', QY_SALES: 9 },
    ]),
    loadLockedPeriods: vi.fn(async () => [
      { FK_SERIES: 10, TX_PERIOD: '2011-01', TX_OPINION: 'QY_SALES' },
    ]),
    ...overrides,
  } satisfies TableLoaders;
}

describe('createSeriesRepository', () => {
  it('builds the series tree without loading observations', async () => {
    const loaders = fakeLoaders();
    const repository = createSeriesRepository(loaders);

    const tree = await repository.getSeriesTree();

    expect(tree.rootIds).toEqual([1]);
    expect(tree.getChildIds(1)).toEqual([10]);
    expect(loaders.loadObservations).not.toHaveBeenCalled();
    expect(loaders.loadLockedPeriods).not.toHaveBeenCalled();
  });

  it('returns the observations of one series ordered by period', async () => {
    const repository = createSeriesRepository(fakeLoaders());

    const result = await repository.getObservations(10);

    expect(result.seriesId).toBe(10);
    expect(result.observations.map((row) => row.TX_PERIOD)).toEqual([
      '2011-01',
      '2011-02',
    ]);
  });

  it('reports locked cells for the requested series only', async () => {
    const repository = createSeriesRepository(fakeLoaders());

    const child = await repository.getObservations(10);
    const parent = await repository.getObservations(1);

    expect(child.isLocked('2011-01', 'QY_SALES')).toBe(true);
    expect(child.isLocked('2011-02', 'QY_SALES')).toBe(false);
    expect(parent.isLocked('2011-01', 'QY_SALES')).toBe(false);
  });

  it('returns an empty list for a series without observations', async () => {
    const repository = createSeriesRepository(fakeLoaders());

    const result = await repository.getObservations(999);

    expect(result.observations).toEqual([]);
  });

  it('loads and indexes each table only once', async () => {
    const loaders = fakeLoaders();
    const repository = createSeriesRepository(loaders);

    await Promise.all([
      repository.getSeriesTree(),
      repository.getSeriesTree(),
      repository.getObservations(10),
      repository.getObservations(1),
    ]);
    await repository.getObservations(10);

    expect(loaders.loadSeries).toHaveBeenCalledTimes(1);
    expect(loaders.loadHierarchy).toHaveBeenCalledTimes(1);
    expect(loaders.loadObservations).toHaveBeenCalledTimes(1);
    expect(loaders.loadLockedPeriods).toHaveBeenCalledTimes(1);
  });

  it('retries after a failed load instead of caching the failure', async () => {
    const loadObservations = vi
      .fn<TableLoaders['loadObservations']>()
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValue([{ FK_SERIES: 10, TX_PERIOD: '2011-01' }]);
    const repository = createSeriesRepository(fakeLoaders({ loadObservations }));

    await expect(repository.getObservations(10)).rejects.toThrow(
      'network down'
    );
    const result = await repository.getObservations(10);

    expect(result.observations).toHaveLength(1);
    expect(loadObservations).toHaveBeenCalledTimes(2);
  });

  it('serves the JSON files of the assignment by default', async () => {
    const repository = createSeriesRepository(jsonTableLoaders);

    const tree = await repository.getSeriesTree();
    const result = await repository.getObservations(1007747);

    expect(tree.rootIds).toHaveLength(2);
    expect(result.observations).toHaveLength(36);
    expect(result.isLocked('2010-07', 'QY_SALES')).toBe(true);
  });
});
