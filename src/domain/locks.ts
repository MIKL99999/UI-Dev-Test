import type { LockedPeriod, QuantityColumn } from './types.ts';

export interface LockIndex {
  /** Whether the given column of a monthly bucket is locked for editing. */
  isLocked(seriesId: number, period: string, column: QuantityColumn): boolean;
}

/**
 * Indexes tblLockedPeriods once, so that every check afterwards is an O(1)
 * `Set` lookup by `series|period|column`. `TX_OPINION` is treated as a column
 * name, so a lock on any quantity column works, not only on `QY_SALES`.
 */
export function buildLockIndex(
  lockedPeriods: readonly LockedPeriod[]
): LockIndex {
  const keys = new Set<string>();

  for (const lock of lockedPeriods) {
    keys.add(lockKey(lock.FK_SERIES, lock.TX_PERIOD, lock.TX_OPINION));
  }

  return {
    isLocked: (seriesId, period, column) =>
      keys.has(lockKey(seriesId, period, column)),
  };
}

function lockKey(seriesId: number, period: string, column: string): string {
  return `${seriesId}|${period}|${column}`;
}
