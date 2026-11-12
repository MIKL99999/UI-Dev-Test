// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App.tsx';
import { buildSeriesTree } from './domain/index.ts';
import type {
  SeriesObservations,
  SeriesRepository,
} from './repository/index.ts';
import {
  deferred,
  fakeRepository,
  observationsOf,
  providersFor,
} from './repository/testing.tsx';
import { mockElementSize } from './test/layout.ts';

// React reports every error caught by an error boundary on console.error.
beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  mockElementSize(360, 600);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const tree = buildSeriesTree(
  [
    { KY_ID: 1, TX_DESCRIPTION: '[CA]' },
    { KY_ID: 2, TX_DESCRIPTION: '[US]' },
  ],
  [
    { FK_SERIES: 1, FK_PARENT_SERIES: 0 },
    { FK_SERIES: 2, FK_PARENT_SERIES: 0 },
  ]
);

/** Observations with as many monthly rows as the series id, to tell series apart. */
function rowsFor(seriesId: number): SeriesObservations {
  return {
    ...observationsOf(seriesId),
    observations: Array.from({ length: seriesId }, (_, index) => ({
      FK_SERIES: seriesId,
      TX_PERIOD: `2011-0${index + 1}`,
    })),
  };
}

function renderApp(overrides: Partial<SeriesRepository> = {}) {
  const repository = fakeRepository({
    getSeriesTree: async () => tree,
    getObservations: vi.fn(async (seriesId: number) => rowsFor(seriesId)),
    ...overrides,
  });
  render(<App />, { wrapper: providersFor(repository) });
  return { repository, user: userEvent.setup() };
}

describe('App', () => {
  it('shows a loading state and then the top-level series', async () => {
    renderApp();

    expect(screen.getByRole('status').textContent).toBe('Loading series…');
    expect(await screen.findByRole('treeitem', { name: '[CA]' })).toBeTruthy();
    expect(screen.getByRole('treeitem', { name: '[US]' })).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('shows an error when the series cannot be loaded, and retries', async () => {
    const getSeriesTree = vi
      .fn<SeriesRepository['getSeriesTree']>()
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValue(tree);
    const { user } = renderApp({ getSeriesTree });

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Could not load series: network down');

    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('treeitem', { name: '[CA]' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('asks to select a series and requests no observations before that', async () => {
    const { repository } = renderApp();

    await screen.findByRole('treeitem', { name: '[CA]' });

    expect(screen.getByText('Select a series')).toBeTruthy();
    expect(repository.getObservations).not.toHaveBeenCalled();
  });

  it('loads the observations of the series that was clicked', async () => {
    const { repository, user } = renderApp();

    await user.click(await screen.findByRole('treeitem', { name: '[US]' }));

    expect(await screen.findByText('2 monthly observations')).toBeTruthy();
    expect(repository.getObservations).toHaveBeenCalledWith(2);
  });

  it('skips the series the arrow keys pass over quickly', async () => {
    const fourRoots = buildSeriesTree(
      [1, 2, 3, 4].map((id) => ({ KY_ID: id, TX_DESCRIPTION: `[R${id}]` })),
      [1, 2, 3, 4].map((id) => ({ FK_SERIES: id, FK_PARENT_SERIES: 0 }))
    );
    const { repository, user } = renderApp({
      getSeriesTree: async () => fourRoots,
    });
    await screen.findByRole('treeitem', { name: '[R1]' });
    await user.tab();

    // The first step loads at once, the last one after the pause.
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');

    expect(await screen.findByText('4 monthly observations')).toBeTruthy();
    expect(repository.getObservations).toHaveBeenCalledWith(2);
    expect(repository.getObservations).not.toHaveBeenCalledWith(3);
  });

  it('keeps the previous series on screen while the next one loads', async () => {
    const slow = deferred<SeriesObservations>();
    const { user } = renderApp({
      getObservations: (seriesId) =>
        seriesId === 2 ? slow.promise : Promise.resolve(rowsFor(seriesId)),
    });
    await user.click(await screen.findByRole('treeitem', { name: '[CA]' }));
    const shown = await screen.findByText('1 monthly observations');

    await user.click(screen.getByRole('treeitem', { name: '[US]' }));

    expect(screen.getByText('1 monthly observations')).toBe(shown);
    expect(shown.closest('[aria-busy]')?.getAttribute('aria-busy')).toBe(
      'true'
    );
    expect(screen.queryByText('Loading observations…')).toBeNull();

    slow.resolve(rowsFor(2));

    const next = await screen.findByText('2 monthly observations');
    expect(next.closest('[aria-busy]')?.getAttribute('aria-busy')).toBe(
      'false'
    );
  });

  it('shows an error when observations cannot be loaded, and retries', async () => {
    const getObservations = vi
      .fn<SeriesRepository['getObservations']>()
      .mockRejectedValueOnce(new Error('chunk failed'))
      .mockImplementation(async (seriesId) => rowsFor(seriesId));
    const { user } = renderApp({ getObservations });

    await user.click(await screen.findByRole('treeitem', { name: '[US]' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(
      'Could not load observations: chunk failed'
    );
    expect(screen.getByRole('treeitem', { name: '[CA]' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('2 monthly observations')).toBeTruthy();
  });

  it('clears an observations error when another series is selected', async () => {
    const getObservations = vi
      .fn<SeriesRepository['getObservations']>()
      .mockRejectedValueOnce(new Error('chunk failed'))
      .mockImplementation(async (seriesId) => rowsFor(seriesId));
    const { user } = renderApp({ getObservations });
    await user.click(await screen.findByRole('treeitem', { name: '[US]' }));
    await screen.findByRole('alert');

    await user.click(screen.getByRole('treeitem', { name: '[CA]' }));

    expect(await screen.findByText('1 monthly observations')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
