import { EMPTY_LIST } from './emptyList.ts';
import { ROOT_PARENT_ID, type HierarchyLink, type Series } from './types.ts';

export interface SeriesTree {
  /** Top-level series ids, in display order. */
  readonly rootIds: readonly number[];
  /**
   * Hierarchy links that cannot be used: the series or its parent is missing
   * from tblSeries, or the series already has a link (the first one wins).
   */
  readonly skippedLinks: readonly HierarchyLink[];
  /**
   * Series that exist in tblSeries but cannot be reached from a root, so the
   * tree does not show them: no hierarchy link, a skipped link, a cycle, or
   * an ancestor with one of these problems. Empty for consistent data.
   */
  readonly unreachableSeriesIds: readonly number[];
  getSeries(id: number): Series | undefined;
  /** Child ids in display order. Empty for a leaf or an unknown id. */
  getChildIds(id: number): readonly number[];
  /** Parent id, or `undefined` for a top-level or unknown series. */
  getParentId(id: number): number | undefined;
  hasChildren(id: number): boolean;
}

const collator = new Intl.Collator('en', {
  numeric: true,
  sensitivity: 'base',
});

/**
 * Indexes tblSeries and tblHierarchy once, so that every tree lookup
 * afterwards is O(1). Siblings are ordered by description, with numbers
 * compared numerically (S3 before S1040).
 */
export function buildSeriesTree(
  series: readonly Series[],
  hierarchy: readonly HierarchyLink[]
): SeriesTree {
  const seriesById = new Map<number, Series>();
  for (const item of series) {
    seriesById.set(item.KY_ID, item);
  }

  const childIdsByParent = new Map<number, number[]>();
  const parentById = new Map<number, number>();
  const rootIds: number[] = [];
  const skippedLinks: HierarchyLink[] = [];
  const linkedSeriesIds = new Set<number>();

  for (const link of hierarchy) {
    const { FK_SERIES: id, FK_PARENT_SERIES: parentId } = link;
    const isRoot = parentId === ROOT_PARENT_ID;

    if (
      !seriesById.has(id) ||
      linkedSeriesIds.has(id) ||
      (!isRoot && !seriesById.has(parentId))
    ) {
      skippedLinks.push(link);
      continue;
    }
    linkedSeriesIds.add(id);

    if (isRoot) {
      rootIds.push(id);
      continue;
    }
    parentById.set(id, parentId);
    const siblings = childIdsByParent.get(parentId);
    if (siblings) {
      siblings.push(id);
    } else {
      childIdsByParent.set(parentId, [id]);
    }
  }

  const byDescription = (a: number, b: number) =>
    collator.compare(
      seriesById.get(a)?.TX_DESCRIPTION ?? '',
      seriesById.get(b)?.TX_DESCRIPTION ?? ''
    );

  rootIds.sort(byDescription);
  for (const childIds of childIdsByParent.values()) {
    childIds.sort(byDescription);
  }

  return {
    rootIds,
    skippedLinks,
    unreachableSeriesIds: findUnreachable(
      seriesById,
      rootIds,
      childIdsByParent
    ),
    getSeries: (id) => seriesById.get(id),
    getChildIds: (id) => childIdsByParent.get(id) ?? EMPTY_LIST,
    getParentId: (id) => parentById.get(id),
    hasChildren: (id) => childIdsByParent.has(id),
  };
}

function findUnreachable(
  seriesById: ReadonlyMap<number, Series>,
  rootIds: readonly number[],
  childIdsByParent: ReadonlyMap<number, readonly number[]>
): number[] {
  const reachable = new Set<number>();
  const pending = [...rootIds];

  for (let id = pending.pop(); id !== undefined; id = pending.pop()) {
    reachable.add(id);
    pending.push(...(childIdsByParent.get(id) ?? EMPTY_LIST));
  }

  const unreachable: number[] = [];
  for (const id of seriesById.keys()) {
    if (!reachable.has(id)) {
      unreachable.push(id);
    }
  }
  return unreachable;
}
