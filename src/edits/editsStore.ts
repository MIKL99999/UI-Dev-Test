import { createStore } from 'zustand';
import {
  cellKey,
  sameQuantity,
  type CellRef,
  type Quantity,
} from '../domain/index.ts';

/** The edit of one cell. */
export interface CellEdit {
  readonly value: Quantity;
}

export interface EditsState {
  /**
   * Edits by cell key. A cell without an entry shows its original value. The
   * original data is never touched: this map is an overlay on top of it.
   */
  readonly edits: ReadonlyMap<string, CellEdit>;
  readonly actions: {
    /**
     * Records the value of a cell. A value equal to the original removes the
     * edit, so the cell is no longer marked as changed.
     */
    setValue(cell: CellRef, value: Quantity, original: Quantity): void;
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
            next.set(key, { value });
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
