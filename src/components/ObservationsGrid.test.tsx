// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Observation } from '../domain/index.ts';
import { observationsOf } from '../repository/testing.tsx';
import { mockElementSize } from '../test/layout.ts';
import { ObservationsGrid, ROW_HEIGHT } from './ObservationsGrid.tsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderGrid(observations: Observation[]) {
  render(<ObservationsGrid data={{ ...observationsOf(1), observations }} />);
}

/** Text of every cell, row by row, without the header row. */
function cellTexts() {
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent)
    );
}

function months(count: number): Observation[] {
  return Array.from({ length: count }, (_, index) => ({
    FK_SERIES: 1,
    TX_PERIOD: `${2010 + Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`,
    QY_SALES: index,
  }));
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

  it('renders only the rows in view and reports the full row count', () => {
    mockElementSize(640, 5 * ROW_HEIGHT);
    renderGrid(months(36));

    expect(cellTexts().length).toBeLessThan(36);
    expect(screen.getByRole('table').getAttribute('aria-rowcount')).toBe('37');
  });
});
