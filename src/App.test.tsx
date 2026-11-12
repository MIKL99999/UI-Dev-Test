// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App.tsx';
import { buildSeriesTree } from './domain/index.ts';
import {
  fakeRepository,
  observationsOf,
  providersFor,
} from './repository/testing.tsx';
import type { SeriesRepository } from './repository/index.ts';

afterEach(cleanup);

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

function renderApp(overrides: Partial<SeriesRepository> = {}) {
  const repository = fakeRepository({
    getSeriesTree: async () => tree,
    ...overrides,
  });
  render(<App />, { wrapper: providersFor(repository) });
  return repository;
}

describe('App', () => {
  it('shows a loading state and then the top-level series', async () => {
    renderApp();

    expect(screen.getByRole('status').textContent).toBe('Loading series…');
    expect(await screen.findByRole('button', { name: '[CA]' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '[US]' })).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('shows an error state when the series cannot be loaded', async () => {
    renderApp({
      getSeriesTree: () => Promise.reject(new Error('network down')),
    });

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Could not load series: network down');
  });

  it('asks to select a series and requests no observations before that', async () => {
    const repository = renderApp();

    await screen.findByRole('button', { name: '[CA]' });

    expect(screen.getByText('Select a series')).toBeTruthy();
    expect(repository.getObservations).not.toHaveBeenCalled();
  });

  it('loads the observations of the series that was clicked', async () => {
    const user = userEvent.setup();
    const getObservations = vi.fn(async (seriesId: number) => ({
      ...observationsOf(seriesId),
      observations: [
        { FK_SERIES: seriesId, TX_PERIOD: '2011-01' },
        { FK_SERIES: seriesId, TX_PERIOD: '2011-02' },
      ],
    }));
    renderApp({ getObservations });

    await user.click(await screen.findByRole('button', { name: '[US]' }));

    expect(await screen.findByText('2 monthly observations')).toBeTruthy();
    expect(getObservations).toHaveBeenCalledWith(2);
  });

  it('shows an error state when the observations cannot be loaded', async () => {
    const user = userEvent.setup();
    renderApp({
      getObservations: () => Promise.reject(new Error('chunk failed')),
    });

    await user.click(await screen.findByRole('button', { name: '[US]' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Could not load observations: chunk failed');
  });
});
