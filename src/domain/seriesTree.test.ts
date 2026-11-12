import { describe, expect, it } from 'vitest';
import { buildSeriesTree } from './seriesTree.ts';
import type { HierarchyLink, Series } from './types.ts';

const series: Series[] = [
  { KY_ID: 1, TX_DESCRIPTION: '[US]' },
  { KY_ID: 2, TX_DESCRIPTION: '[CA]' },
  { KY_ID: 10, TX_DESCRIPTION: '[US] [Walmart]' },
  { KY_ID: 100, TX_DESCRIPTION: '[US] [Walmart] [S1040]' },
  { KY_ID: 101, TX_DESCRIPTION: '[US] [Walmart] [S3]' },
  { KY_ID: 102, TX_DESCRIPTION: '[US] [Walmart] [S200]' },
];

const hierarchy: HierarchyLink[] = [
  { FK_SERIES: 100, FK_PARENT_SERIES: 10 },
  { FK_SERIES: 1, FK_PARENT_SERIES: 0 },
  { FK_SERIES: 10, FK_PARENT_SERIES: 1 },
  { FK_SERIES: 2, FK_PARENT_SERIES: 0 },
  { FK_SERIES: 101, FK_PARENT_SERIES: 10 },
  { FK_SERIES: 102, FK_PARENT_SERIES: 10 },
];

describe('buildSeriesTree', () => {
  it('takes the links with parent 0 as roots, ordered by description', () => {
    const tree = buildSeriesTree(series, hierarchy);

    expect(tree.rootIds).toEqual([2, 1]);
  });

  it('returns children regardless of the order of the links', () => {
    const tree = buildSeriesTree(series, hierarchy);

    expect(tree.getChildIds(1)).toEqual([10]);
    expect(tree.getChildIds(10)).toHaveLength(3);
  });

  it('orders siblings by description with numbers compared numerically', () => {
    const tree = buildSeriesTree(series, hierarchy);

    expect(tree.getChildIds(10)).toEqual([101, 102, 100]);
  });

  it('exposes series, parent and leaf information by id', () => {
    const tree = buildSeriesTree(series, hierarchy);

    expect(tree.getSeries(100)?.TX_DESCRIPTION).toBe('[US] [Walmart] [S1040]');
    expect(tree.getParentId(100)).toBe(10);
    expect(tree.getParentId(1)).toBeUndefined();
    expect(tree.hasChildren(10)).toBe(true);
    expect(tree.hasChildren(100)).toBe(false);
  });

  it('answers for unknown ids without throwing', () => {
    const tree = buildSeriesTree(series, hierarchy);

    expect(tree.getSeries(999)).toBeUndefined();
    expect(tree.getChildIds(999)).toEqual([]);
    expect(tree.getParentId(999)).toBeUndefined();
    expect(tree.hasChildren(999)).toBe(false);
  });

  it('skips links whose series is missing from tblSeries', () => {
    const missingSeries = { FK_SERIES: 555, FK_PARENT_SERIES: 10 };
    const tree = buildSeriesTree(series, [...hierarchy, missingSeries]);

    expect(tree.skippedLinks).toEqual([missingSeries]);
    expect(tree.getChildIds(10)).not.toContain(555);
  });

  it('skips links whose parent is missing from tblSeries', () => {
    const missingParent = { FK_SERIES: 102, FK_PARENT_SERIES: 777 };
    const tree = buildSeriesTree(series, [
      ...hierarchy.filter((link) => link.FK_SERIES !== 102),
      missingParent,
    ]);

    expect(tree.skippedLinks).toEqual([missingParent]);
    expect(tree.getChildIds(777)).toEqual([]);
    expect(tree.rootIds).not.toContain(102);
  });

  it('keeps the first link when a series is linked twice', () => {
    const duplicate = { FK_SERIES: 100, FK_PARENT_SERIES: 1 };
    const tree = buildSeriesTree(series, [...hierarchy, duplicate]);

    expect(tree.skippedLinks).toEqual([duplicate]);
    expect(tree.getParentId(100)).toBe(10);
    expect(tree.getChildIds(1)).toEqual([10]);
  });

  it('reports nothing unreachable for consistent data', () => {
    const tree = buildSeriesTree(series, hierarchy);

    expect(tree.unreachableSeriesIds).toEqual([]);
  });

  it('reports a series that has no hierarchy link', () => {
    const tree = buildSeriesTree(
      [...series, { KY_ID: 300, TX_DESCRIPTION: 'No link' }],
      hierarchy
    );

    expect(tree.unreachableSeriesIds).toEqual([300]);
    expect(tree.skippedLinks).toEqual([]);
  });

  it('reports a series whose link was skipped, with its descendants', () => {
    const tree = buildSeriesTree(
      [...series, { KY_ID: 400, TX_DESCRIPTION: 'Child of 102' }],
      [
        ...hierarchy.filter((link) => link.FK_SERIES !== 102),
        { FK_SERIES: 102, FK_PARENT_SERIES: 777 },
        { FK_SERIES: 400, FK_PARENT_SERIES: 102 },
      ]
    );

    expect(tree.unreachableSeriesIds).toEqual([102, 400]);
  });

  it('reports series that only link to each other in a cycle', () => {
    const tree = buildSeriesTree(
      [
        ...series,
        { KY_ID: 500, TX_DESCRIPTION: 'Cycle A' },
        { KY_ID: 501, TX_DESCRIPTION: 'Cycle B' },
      ],
      [
        ...hierarchy,
        { FK_SERIES: 500, FK_PARENT_SERIES: 501 },
        { FK_SERIES: 501, FK_PARENT_SERIES: 500 },
      ]
    );

    expect(tree.unreachableSeriesIds).toEqual([500, 501]);
    expect(tree.rootIds).toEqual([2, 1]);
  });

  it('does not mutate its input', () => {
    const seriesBefore = structuredClone(series);
    const hierarchyBefore = structuredClone(hierarchy);

    buildSeriesTree(series, hierarchy);

    expect(series).toEqual(seriesBefore);
    expect(hierarchy).toEqual(hierarchyBefore);
  });
});
