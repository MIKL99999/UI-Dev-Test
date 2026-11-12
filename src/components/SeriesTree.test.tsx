// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildSeriesTree,
  ROOT_PARENT_ID,
  type HierarchyLink,
  type Series,
} from '../domain/index.ts';
import { mockElementSize } from '../test/layout.ts';
import { ROW_HEIGHT, SeriesTree } from './SeriesTree.tsx';

/** 20 rows fit into the scroll container. */
const VISIBLE_ROWS = 20;
const VIEWPORT_HEIGHT = VISIBLE_ROWS * ROW_HEIGHT;
const SKU_COUNT = 335;

beforeEach(() => {
  mockElementSize(360, VIEWPORT_HEIGHT);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/**
 * [CA] > [CA] [BIG] > 335 SKUs, and [US] > [US] [SHOP] > one SKU, the same
 * three levels as the real data.
 */
function buildFixture() {
  const series: Series[] = [
    { KY_ID: 1, TX_DESCRIPTION: '[CA]' },
    { KY_ID: 2, TX_DESCRIPTION: '[US]' },
    { KY_ID: 10, TX_DESCRIPTION: '[CA] [BIG]' },
    { KY_ID: 20, TX_DESCRIPTION: '[US] [SHOP]' },
    { KY_ID: 21, TX_DESCRIPTION: '[US] [SHOP] [S1]' },
  ];
  const hierarchy: HierarchyLink[] = [
    { FK_SERIES: 1, FK_PARENT_SERIES: ROOT_PARENT_ID },
    { FK_SERIES: 2, FK_PARENT_SERIES: ROOT_PARENT_ID },
    { FK_SERIES: 10, FK_PARENT_SERIES: 1 },
    { FK_SERIES: 20, FK_PARENT_SERIES: 2 },
    { FK_SERIES: 21, FK_PARENT_SERIES: 20 },
  ];
  for (let index = 1; index <= SKU_COUNT; index++) {
    const id = 1000 + index;
    series.push({ KY_ID: id, TX_DESCRIPTION: `[CA] [BIG] [S${index}]` });
    hierarchy.push({ FK_SERIES: id, FK_PARENT_SERIES: 10 });
  }
  return buildSeriesTree(series, hierarchy);
}

/** Keeps the selection in state, the way `App` does. */
function Harness({ onSelect }: { onSelect: (seriesId: number) => void }) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  return (
    <SeriesTree
      tree={buildFixture()}
      selectedId={selectedId}
      onSelect={(id) => {
        onSelect(id);
        setSelectedId(id);
      }}
    />
  );
}

function renderTree() {
  const onSelect = vi.fn();
  render(<Harness onSelect={onSelect} />);
  return { onSelect, user: userEvent.setup() };
}

const row = (name: string) => screen.getByRole('treeitem', { name });
const rowNames = () =>
  screen
    .getAllByRole('treeitem')
    .map((item) => item.getAttribute('aria-label'));
const selectedRows = () =>
  screen
    .queryAllByRole('treeitem')
    .filter((item) => item.getAttribute('aria-selected') === 'true');

/** The chevron is hidden from assistive technology, which uses the keyboard. */
function chevronOf(name: string) {
  const chevron = row(name).firstElementChild;
  if (!(chevron instanceof HTMLElement)) {
    throw new Error(`No chevron in ${name}`);
  }
  return chevron;
}

describe('SeriesTree', () => {
  it('starts with only the top-level series expanded and nothing selected', () => {
    renderTree();

    expect(rowNames()).toEqual(['[CA]', '[CA] [BIG]', '[US]', '[US] [SHOP]']);
    expect(row('[CA]').getAttribute('aria-expanded')).toBe('true');
    expect(row('[CA] [BIG]').getAttribute('aria-expanded')).toBe('false');
    expect(row('[CA] [BIG]').getAttribute('aria-level')).toBe('2');
    expect(selectedRows()).toEqual([]);
  });

  it('renders only the visible rows of a node with 335 children', async () => {
    const { user } = renderTree();

    await user.click(chevronOf('[CA] [BIG]'));

    const rendered = screen.getAllByRole('treeitem');
    expect(rendered.length).toBeGreaterThan(VISIBLE_ROWS);
    expect(rendered.length).toBeLessThan(50);
    expect(row('[CA] [BIG] [S1]')).toBeTruthy();
    expect(screen.queryByRole('treeitem', { name: '[US]' })).toBeNull();
  });

  it('selects a parent on click without expanding it', async () => {
    const { onSelect, user } = renderTree();

    await user.click(row('[US] [SHOP]'));

    expect(onSelect).toHaveBeenCalledExactlyOnceWith(20);
    expect(selectedRows()).toEqual([row('[US] [SHOP]')]);
    expect(row('[US] [SHOP]').getAttribute('aria-expanded')).toBe('false');
  });

  it('expands and collapses with the chevron without selecting', async () => {
    const { onSelect, user } = renderTree();

    await user.click(chevronOf('[US] [SHOP]'));
    expect(row('[US] [SHOP] [S1]')).toBeTruthy();

    await user.click(chevronOf('[US] [SHOP]'));
    expect(
      screen.queryByRole('treeitem', { name: '[US] [SHOP] [S1]' })
    ).toBeNull();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('selects the parent when the chevron hides the selected row', async () => {
    const { onSelect, user } = renderTree();
    await user.click(chevronOf('[US] [SHOP]'));
    await user.click(row('[US] [SHOP] [S1]'));

    await user.click(chevronOf('[US]'));

    expect(onSelect).toHaveBeenLastCalledWith(2);
    expect(selectedRows()).toEqual([row('[US]')]);
  });

  it('selects nothing when Tab moves focus into the tree', async () => {
    const { onSelect, user } = renderTree();

    await user.tab();

    expect(document.activeElement).toBe(row('[CA]'));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('selects the series that the arrow keys, Home and End move to', async () => {
    const { onSelect, user } = renderTree();
    await user.tab();

    await user.keyboard('{ArrowDown}');
    await waitFor(() => expect(document.activeElement).toBe(row('[CA] [BIG]')));
    expect(onSelect).toHaveBeenLastCalledWith(10);
    expect(selectedRows()).toEqual([row('[CA] [BIG]')]);

    await user.keyboard('{End}');
    await waitFor(() =>
      expect(document.activeElement).toBe(row('[US] [SHOP]'))
    );
    expect(onSelect).toHaveBeenLastCalledWith(20);

    await user.keyboard('{Home}');
    await waitFor(() => expect(document.activeElement).toBe(row('[CA]')));
    expect(onSelect).toHaveBeenLastCalledWith(1);
  });

  it('expands with ArrowRight and Enter, and collapses with ArrowLeft and Enter', async () => {
    const { user } = renderTree();
    await user.click(row('[US] [SHOP]'));

    await user.keyboard('{ArrowRight}');
    expect(row('[US] [SHOP]').getAttribute('aria-expanded')).toBe('true');
    await user.keyboard('{ArrowLeft}');
    expect(row('[US] [SHOP]').getAttribute('aria-expanded')).toBe('false');

    await user.keyboard('{Enter}');
    expect(row('[US] [SHOP]').getAttribute('aria-expanded')).toBe('true');
    await user.keyboard('{Enter}');
    expect(row('[US] [SHOP]').getAttribute('aria-expanded')).toBe('false');
  });

  it('keeps the selected row focused when it is scrolled out of view', async () => {
    const { user } = renderTree();
    await user.click(row('[US]'));
    await user.click(chevronOf('[CA] [BIG]'));

    expect(row('[US]')).toBe(document.activeElement);
    expect(row('[US]').getAttribute('aria-selected')).toBe('true');
  });
});
