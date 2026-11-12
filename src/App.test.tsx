// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App.tsx';
import { buildSeriesTree } from './domain/index.ts';
import {
  createSeriesRepository,
  type SeriesObservations,
  type SeriesRepository,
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

/** The heading of the series shown in the content pane. */
const seriesHeading = (name: string) =>
  screen.findByRole('heading', { level: 2, name });

/** Data rows of the observations grid, without the header row. */
const gridRows = () =>
  within(screen.getByRole('grid')).getAllByRole('row').slice(1);

/** Text of the period and the quantities of a grid row. */
const rowTexts = (row: HTMLElement) =>
  [
    ...within(row).getAllByRole('rowheader'),
    ...within(row).getAllByRole('gridcell'),
  ].map((cell) => cell.textContent);

/** Renders the app on the JSON files, tall enough for all 36 rows. */
function renderAppOnJson() {
  mockElementSize(640, 2000);
  render(<App />, { wrapper: providersFor(createSeriesRepository()) });
  return userEvent.setup();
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

    expect(await seriesHeading('[US]')).toBeTruthy();
    expect(gridRows()).toHaveLength(2);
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

    expect(await seriesHeading('[R4]')).toBeTruthy();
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
    const shown = await seriesHeading('[CA]');

    await user.click(screen.getByRole('treeitem', { name: '[US]' }));

    expect(screen.getByRole('heading', { level: 2, name: '[CA]' })).toBe(shown);
    expect(shown.closest('[aria-busy]')?.getAttribute('aria-busy')).toBe(
      'true'
    );
    expect(screen.queryByText('Loading observations…')).toBeNull();

    slow.resolve(rowsFor(2));

    const next = await seriesHeading('[US]');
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

    expect(await seriesHeading('[US]')).toBeTruthy();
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

    expect(await seriesHeading('[CA]')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the 36 months of a series from the JSON files as stored', async () => {
    const user = renderAppOnJson();

    await user.click(await screen.findByRole('treeitem', { name: '[US]' }));
    await seriesHeading('[US]');

    const shown = gridRows().map(rowTexts);

    // Literal values from tblObservations.json; the export omits QY_SUPPLY
    // in the first months of this series.
    expect(shown).toHaveLength(36);
    expect(shown[0]).toEqual([
      'Mar 2010',
      '10,606,477.38',
      '6,390,700.00',
      'NULL',
    ]);
    expect(shown[1]).toEqual([
      'Apr 2010',
      '8,226,479.30',
      '12,781,400.00',
      'NULL',
    ]);
    expect(shown[35]).toEqual([
      'Feb 2013',
      '6,026,497.67',
      '0.00',
      '138,387,505.00',
    ]);
  });

  it('keeps an edit after switching to another series and back', async () => {
    const user = renderAppOnJson();
    await user.click(await screen.findByRole('treeitem', { name: '[US]' }));
    await seriesHeading('[US]');

    // Sales of Mar 2010 is locked in the data, so this edits Demand.
    await user.click(within(gridRows()[0]!).getAllByRole('gridcell')[1]!);
    await user.keyboard('42{Enter}');
    await user.click(screen.getByRole('treeitem', { name: '[CA]' }));
    await seriesHeading('[CA]');

    // The other series shows its own data, not the edit.
    expect(rowTexts(gridRows()[0]!)[2]).not.toBe('42.00');

    await user.click(screen.getByRole('treeitem', { name: '[US]' }));
    await seriesHeading('[US]');

    expect(rowTexts(gridRows()[0]!)).toEqual([
      'Mar 2010',
      '10,606,477.38',
      '42.00',
      'NULL',
    ]);
  });

  it('discards every edit with Reset changes', async () => {
    const user = renderAppOnJson();
    const reset = screen.getByRole<HTMLButtonElement>('button', {
      name: 'Reset changes',
    });
    expect(reset.disabled).toBe(true);
    await user.click(await screen.findByRole('treeitem', { name: '[US]' }));
    await seriesHeading('[US]');

    // Demand and Supply; Sales of Mar 2010 is locked in the data.
    await user.click(within(gridRows()[0]!).getAllByRole('gridcell')[1]!);
    await user.keyboard('1{Tab}2{Enter}');

    expect(reset.textContent).toBe('Reset changes (2)');

    await user.click(reset);

    expect(reset.disabled).toBe(true);
    expect(rowTexts(gridRows()[0]!).slice(2)).toEqual(['6,390,700.00', 'NULL']);
  });

  it('locks the Sales periods listed in the JSON files', async () => {
    const user = renderAppOnJson();
    const customer = await screen.findByRole('treeitem', {
      name: '[CA] [ZELLERS INC. - CANADA]',
    });
    // The first child of a tree row is its chevron, which expands it.
    await user.click(customer.firstElementChild!);
    await user.click(
      await screen.findByRole('treeitem', {
        name: '[CA] [ZELLERS INC. - CANADA] [S3]',
      })
    );
    await seriesHeading('[CA] [ZELLERS INC. - CANADA] [S3]');

    // tblLockedPeriods.json locks Sales from Mar to Dec 2010 in this series.
    const lockedPeriods = gridRows()
      .filter(
        (row) =>
          within(row)
            .getAllByRole('gridcell')[0]!
            .getAttribute('aria-readonly') === 'true'
      )
      .map((row) => within(row).getByRole('rowheader').textContent);
    expect(lockedPeriods).toEqual([
      'Mar 2010',
      'Apr 2010',
      'May 2010',
      'Jun 2010',
      'Jul 2010',
      'Aug 2010',
      'Sep 2010',
      'Oct 2010',
      'Nov 2010',
      'Dec 2010',
    ]);
    // Demand and Supply of the same months are not locked.
    expect(
      gridRows()
        .flatMap((row) => within(row).getAllByRole('gridcell').slice(1))
        .some((cell) => cell.hasAttribute('aria-readonly'))
    ).toBe(false);
  });
});
