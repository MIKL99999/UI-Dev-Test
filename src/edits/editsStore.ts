import { createStore } from 'zustand';
import { cellKey, type CellRef } from '../domain/index.ts';

/** A quantity as the data holds it: a missing key and `null` both mean NULL. */
export type Quantity = number | null | undefined;

export interface EditsState {
  /**
   * Edited values by cell key. A cell that is not in the map shows its
   * original value; `null` is an edit to NULL. The original data is never
   * touched: this map is an overlay on top of it.
   */
  readonly edits: ReadonlyMap<string, number | null>;
  readonly actions: {
    /**
     * Records the value of a cell. A value equal to the original (to the two
     * decimals the grid shows) removes the edit, so the cell is no longer
     * marked as changed.
     */
    setValue(cell: CellRef, value: number | null, original: Quantity): void;
    /** Discards every edit. */
    reset(): void;
  };
}

export type EditsStore = ReturnType<typeof createEditsStore>;

/**
 * Creates the in-memory store of cell edits. It lives as long as the page, so
 * edits survive switching series and are lost on reload.
 */
export function createEditsStore() {
  return createStore<EditsState>()((set) => ({
    edits: new Map(),
    actions: {
      setValue(cell, value, original) {
        set(({ edits }) => {
          const key = cellKey(cell);
          const isOriginal = sameQuantity(value, original);
          if (isOriginal && !edits.has(key)) {
            return {};
          }
          const next = new Map(edits);
          if (isOriginal) {
            next.delete(key);
          } else {
            next.set(key, value);
          }
          return { edits: next };
        });
      },
      reset() {
        set(({ edits }) => (edits.size === 0 ? {} : { edits: new Map() }));
      },
    },
  }));
}

/**
 * Whether two quantities look the same in the grid: both NULL, or equal when
 * rounded to the two decimals shown. The data holds values such as
 * `138387505.0000031`, which should not count as changed when typed as
 * `138387505`.
 */
export function sameQuantity(a: Quantity, b: Quantity): boolean {
  if (a == null || b == null) {
    return a == null && b == null;
  }
  return Math.round(a * 100) === Math.round(b * 100);
}
