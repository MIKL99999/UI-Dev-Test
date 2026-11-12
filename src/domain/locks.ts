import { cellKey } from './cellRef.ts';
import {
  isQuantityColumn,
  type LockedPeriod,
  type QuantityColumn,
} from './types.ts';

export interface LockIndex {
  /** Whether the given column of a monthly bucket is locked for editing. */
  isLocked(seriesId: number, period: string, column: QuantityColumn): boolean;
}

/**
 * Indexes tblLockedPeriods once, so that every check afterwards is an O(1)
 * `Set` lookup by cell key. `TX_OPINION` is treated as a column name, so a
 * lock on any quantity column works, not only on `QY_SALES`; a lock on a
 * column the grid does not have is ignored.
 */
export function buildLockIndex(
  lockedPeriods: readonly LockedPeriod[]
): LockIndex {
  const keys = new Set<string>();

  for (const lock of lockedPeriods) {
    if (isQuantityColumn(lock.TX_OPINION)) {
      keys.add(
        cellKey({
          seriesId: lock.FK_SERIES,
          period: lock.TX_PERIOD,
          column: lock.TX_OPINION,
        })
      );
    }
  }

  return {
    isLocked: (seriesId, period, column) =>
      keys.has(cellKey({ seriesId, period, column })),
  };
}
