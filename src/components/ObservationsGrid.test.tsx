// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Observation } from '../domain/index.ts';
import type { SeriesObservations } from '../repository/index.ts';
import { createEditsStore, EditsContext } from '../edits/index.ts';
import { observationsOf } from '../repository/testing.tsx';
import { mockElementSize } from '../test/layout.ts';
import { OVERSCAN, ROW_HEIGHT } from './gridLayout.ts';
import { ObservationsGrid } from './ObservationsGrid.tsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderGrid(
  observations: Observation[],
  isLocked: SeriesObservations['isLocked'] = () => false
) {
  const store = createEditsStore();
  render(
    <EditsContext value={store}>
      <ObservationsGrid
        data={{ ...observationsOf(1), observations, isLocked }}
      />
    </EditsContext>
  );
  return { store, user: userEvent.setup() };
}

/** Data rows of the grid, without the header row. */
const dataRows = () => screen.getAllByRole('row').slice(1);

/** Text of every cell, row by row, without the header row. */
function cellTexts() {
  return dataRows().map((row) =>
    [
      ...within(row).getAllByRole('rowheader'),
      ...within(row).getAllByRole('gridcell'),
    ].map((cell) => cell.textContent)
  );
}

/** The quantity cell of a data row (0-based) and quantity column (0-based). */
function cellAt(row: number, column: number) {
  const cells = within(dataRows()[row]!).getAllByRole('gridcell');
  return cells[column]!;
}

function months(count: number): Observation[] {
  return Array.from({ length: count }, (_, index) => ({
    FK_SERIES: 1,
    TX_PERIOD: `${2010 + Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`,
    QY_SALES: index,
  }));
}

/** One row with a value in every quantity column, frozen like stored data. */
function oneRow(): Observation[] {
  return Object.freeze([
    Object.freeze({
      FK_SERIES: 1,
      TX_PERIOD: '2010-03',
      QY_SALES: 1234.5,
      QY_DEMAND: 10,
      QY_SUPPLY: null,
    }),
  ]) as Observation[];
}

describe('ObservationsGrid', () => {
  it('shows the Period, Sales, Demand and Supply columns', () => {
    mockElementSize(640, 600);
    renderGrid(months(1));

    const headers = screen
      .getAllByRole('columnheader')
      .map((header) => header.textContent);
    expect(headers).toEqual(['Period', 'Sales', 'Demand', 'Supply']);
  });

  it('shows the rows in the given order with formatted values', () => {
    mockElementSize(640, 600);
    renderGrid([
      {
        FK_SERIES: 1,
        TX_PERIOD: '2010-03',
        QY_SALES: 1234.5,
        QY_DEMAND: 0,
        QY_SUPPLY: 7.25,
      },
      {
        FK_SERIES: 1,
        TX_PERIOD: '2010-04',
        QY_SALES: 2,
        QY_DEMAND: 3,
        QY_SUPPLY: 4,
      },
    ]);

    expect(cellTexts()).toEqual([
      ['Mar 2010', '1,234.50', '0.00', '7.25'],
      ['Apr 2010', '2.00', '3.00', '4.00'],
    ]);
  });

  it('shows NULL for a null quantity and for a missing one', () => {
    mockElementSize(640, 600);
    renderGrid([
      { FK_SERIES: 1, TX_PERIOD: '2010-03', QY_SALES: null, QY_DEMAND: 5 },
    ]);

    expect(cellTexts()).toEqual([['Mar 2010', 'NULL', '5.00', 'NULL']]);
  });

  it('renders all 36 months when they fit', () => {
    mockElementSize(640, 37 * ROW_HEIGHT);
    renderGrid(months(36));

    const rows = cellTexts();
    expect(rows).toHaveLength(36);
    expect(rows[0]?.[0]).toBe('Jan 2010');
    expect(rows[35]?.[0]).toBe('Dec 2012');
  });

  it('renders only the rows in view plus the overscan', () => {
    // The header and four rows fit in the view.
    mockElementSize(640, 5 * ROW_HEIGHT);
    renderGrid(months(36));

    expect(cellTexts()).toHaveLength(4 + OVERSCAN);
  });
});

describe('ObservationsGrid editing', () => {
  it('opens an editor with the full value on click', async () => {
    mockElementSize(640, 600);
    const { user } = renderGrid([
      { FK_SERIES: 1, TX_PERIOD: '2010-03', QY_SALES: 2552.705985546533 },
    ]);

    await user.click(cellAt(0, 0));

    const input = screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Sales, Mar 2010',
    });
    expect(input.value).toBe('2552.705986');
    expect(document.activeElement).toBe(input);
  });

  it('stores the typed value on Enter and highlights the cell', async () => {
    mockElementSize(640, 600);
    const { store, user } = renderGrid(oneRow());

    await user.click(cellAt(0, 0));
    await user.keyboard('42.5{Enter}');

    expect(cellAt(0, 0).textContent).toBe('42.50');
    expect(cellAt(0, 0).className).toContain('bg-edited');
    expect(cellAt(0, 0).title).toBe('Original: 1,234.50');
    expect(store.getState().edits.get('1|2010-03|QY_SALES')).toEqual({
      value: 42.5,
    });
  });

  it('keeps the value when non-numeric text is typed over the selection', async () => {
    mockElementSize(640, 600);
    const { store, user } = renderGrid(oneRow());

    // The editor opens with the whole value selected.
    await user.click(cellAt(0, 0));
    await user.keyboard('abc-{Enter}');

    expect(store.getState().edits.size).toBe(0);
    expect(cellAt(0, 0).textContent).toBe('1,234.50');
  });

  it('keeps the value when non-numeric text is pasted over the selection', async () => {
    mockElementSize(640, 600);
    const { store, user } = renderGrid(oneRow());

    await user.click(cellAt(0, 0));
    await user.paste('12abc');
    await user.keyboard('{Enter}');

    expect(store.getState().edits.size).toBe(0);
  });

  it('stores a change in the decimals the editor shows', async () => {
    mockElementSize(640, 600);
    const { store, user } = renderGrid(oneRow());

    await user.click(cellAt(0, 0));
    await user.keyboard('1234.504{Enter}');

    expect(store.getState().edits.get('1|2010-03|QY_SALES')).toEqual({
      value: 1234.504,
    });
  });

  it('keeps the value when only non-numeric text is typed over it', async () => {
    mockElementSize(640, 600);
    const { store, user } = renderGrid(oneRow());

    await user.click(cellAt(0, 0));
    await user.keyboard('{End}xyz{Enter}');

    expect(store.getState().edits.size).toBe(0);
    expect(cellAt(0, 0).textContent).toBe('1,234.50');
  });

  it('stores NULL for an empty input', async () => {
    mockElementSize(640, 600);
    const { user } = renderGrid(oneRow());

    await user.click(cellAt(0, 1));
    await user.keyboard('{Backspace}{Enter}');

    expect(cellAt(0, 1).textContent).toBe('NULL');
    expect(cellAt(0, 1).title).toBe('Original: 10.00');
  });

  it('discards the draft on Escape', async () => {
    mockElementSize(640, 600);
    const { store, user } = renderGrid(oneRow());

    await user.click(cellAt(0, 0));
    await user.keyboard('99{Escape}');

    expect(store.getState().edits.size).toBe(0);
    expect(cellAt(0, 0).textContent).toBe('1,234.50');
    expect(document.activeElement).toBe(cellAt(0, 0));
  });

  it('commits when the focus leaves the editor', async () => {
    mockElementSize(640, 600);
    const { store, user } = renderGrid(oneRow());

    await user.click(cellAt(0, 0));
    await user.keyboard('7');
    await user.click(document.body);

    expect(store.getState().edits.get('1|2010-03|QY_SALES')).toEqual({
      value: 7,
    });
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('removes the highlight when the original value is typed back', async () => {
    mockElementSize(640, 600);
    const { store, user } = renderGrid(oneRow());

    await user.click(cellAt(0, 0));
    await user.keyboard('5{Enter}');
    await user.click(cellAt(0, 0));
    await user.keyboard('1234.5{Enter}');

    expect(store.getState().edits.size).toBe(0);
    expect(cellAt(0, 0).className).not.toContain('bg-edited');
  });

  it('never changes the original data objects', async () => {
    mockElementSize(640, 600);
    const observations = oneRow();
    const { user } = renderGrid(observations);

    // The rows are frozen, so writing to them would throw.
    await user.click(cellAt(0, 0));
    await user.keyboard('5{Enter}');

    expect(observations[0]?.QY_SALES).toBe(1234.5);
  });
});

describe('ObservationsGrid keyboard', () => {
  it('keeps one cell in the tab order and moves it with the arrow keys', async () => {
    mockElementSize(640, 600);
    const { user } = renderGrid(months(3));

    await user.tab();
    expect(document.activeElement).toBe(cellAt(0, 0));

    await user.keyboard('{ArrowDown}{ArrowRight}');

    expect(document.activeElement).toBe(cellAt(1, 1));
    expect(cellAt(1, 1).tabIndex).toBe(0);
    expect(cellAt(0, 0).tabIndex).toBe(-1);
  });

  it('opens the editor with Enter and with F2', async () => {
    mockElementSize(640, 600);
    const { user } = renderGrid(oneRow());

    await user.tab();
    await user.keyboard('{Enter}');
    expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('1234.5');

    await user.keyboard('{Escape}{F2}');
    expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('1234.5');
  });

  it('starts a new value with the digit typed on a cell', async () => {
    mockElementSize(640, 600);
    const { user } = renderGrid(oneRow());

    await user.tab();
    await user.keyboard('8');
    await user.keyboard('9');

    expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('89');
  });

  it('moves the focus down after Enter, without editing', async () => {
    mockElementSize(640, 600);
    const { user } = renderGrid(months(3));

    await user.click(cellAt(0, 0));
    await user.keyboard('5{Enter}');

    expect(screen.queryByRole('textbox')).toBeNull();
    expect(document.activeElement).toBe(cellAt(1, 0));
  });

  it('moves the focus to the next cell after Tab', async () => {
    mockElementSize(640, 600);
    const { user } = renderGrid(months(3));

    await user.click(cellAt(0, 2));
    await user.keyboard('5{Tab}');

    expect(cellAt(0, 2).textContent).toBe('5.00');
    expect(document.activeElement).toBe(cellAt(1, 0));
  });

  it('renders the active row even when it is out of view', async () => {
    // The header and four rows fit in the view.
    mockElementSize(640, 5 * ROW_HEIGHT);
    const { user } = renderGrid(months(36));
    await user.tab();

    await user.keyboard('{Control>}{End}{/Control}{Enter}');

    expect(
      screen.getByRole('textbox', { name: 'Supply, Dec 2012' })
    ).toBeTruthy();
  });
});

describe('ObservationsGrid locked cells', () => {
  // A lock on Demand, not Sales, shows that any quantity column can be locked.
  const demandLocked: SeriesObservations['isLocked'] = (period, column) =>
    period === '2010-03' && column === 'QY_DEMAND';

  it('marks a locked cell as read-only, and only that cell', () => {
    mockElementSize(640, 600);
    renderGrid(oneRow(), demandLocked);

    expect(cellAt(0, 1).getAttribute('aria-readonly')).toBe('true');
    expect(cellAt(0, 1).className).toContain('bg-locked');
    expect(cellAt(0, 1).title).toBe('Locked');
    expect(cellAt(0, 0).hasAttribute('aria-readonly')).toBe(false);
    expect(cellAt(0, 2).hasAttribute('aria-readonly')).toBe(false);
  });

  it('does not open the editor of a locked cell on click', async () => {
    mockElementSize(640, 600);
    const { user } = renderGrid(oneRow(), demandLocked);

    await user.click(cellAt(0, 1));

    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('does not open the editor of a locked cell from the keyboard', async () => {
    mockElementSize(640, 600);
    const { store, user } = renderGrid(oneRow(), demandLocked);
    await user.tab();

    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(cellAt(0, 1));

    await user.keyboard('{Enter}{F2}7');

    expect(screen.queryByRole('textbox')).toBeNull();
    expect(cellAt(0, 1).textContent).toBe('10.00');
    expect(store.getState().edits.size).toBe(0);
  });

  it('still edits the cells next to a locked one', async () => {
    mockElementSize(640, 600);
    const { user } = renderGrid(oneRow(), demandLocked);

    await user.click(cellAt(0, 2));
    await user.keyboard('5{Enter}');

    expect(cellAt(0, 2).textContent).toBe('5.00');
  });

  it('moves the focus onto a locked cell after Tab, without editing it', async () => {
    mockElementSize(640, 600);
    const { user } = renderGrid(oneRow(), demandLocked);

    await user.click(cellAt(0, 0));
    await user.keyboard('5{Tab}');

    expect(screen.queryByRole('textbox')).toBeNull();
    expect(document.activeElement).toBe(cellAt(0, 1));
  });
});
