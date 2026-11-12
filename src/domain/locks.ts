import type { LockedPeriod } from './types.ts';

export interface LockIndex {
  /** Whether the given column of a monthly bucket is locked for editing. */
  isLocked(seriesId: number, period: string, column: string): boolean;
  readonly size: number;
}

/**
 * Identifies one grid cell. The same key format is meant to be shared by
 * everything that addresses a cell (locks now, edits later).
 */
export function cellKey(
  seriesId: number,
  period: string,
  column: string
): string {
  return `${seriesId}|${period}|${column}`;
}

/**
 * Indexes tblLockedPeriods in a single pass. `TX_OPINION` is treated as a
 * column name, so a lock on any column works, not only on `QY_SALES`.
 */
export function buildLockIndex(
  lockedPeriods: readonly LockedPeriod[]
): LockIndex {
  const keys = new Set<string>();

  for (const lock of lockedPeriods) {
    keys.add(cellKey(lock.FK_SERIES, lock.TX_PERIOD, lock.TX_OPINION));
  }

  return {
    isLocked: (seriesId, period, column) =>
      keys.has(cellKey(seriesId, period, column)),
    get size() {
      return keys.size;
    },
  };
}
