import { createContext, use } from 'react';
import { useStore } from 'zustand';
import { cellKey, type CellRef } from '../domain/index.ts';
import type { CellEdit, EditsState, EditsStore } from './editsStore.ts';

/**
 * Hands the edits store to the grid and the header. Render it as a provider:
 * `<EditsContext value={store}>`. A store per provider, rather than a module
 * level one, keeps tests and app instances apart.
 */
export const EditsContext = createContext<EditsStore | null>(null);

function useEdits<T>(selector: (state: EditsState) => T): T {
  const store = use(EditsContext);
  if (!store) {
    throw new Error('EditsContext has no value above this component');
  }
  return useStore(store, selector);
}

/**
 * The edit of one cell, if it has one. A component re-renders only when this
 * cell's edit changes.
 */
export function useCellEdit(cell: CellRef): CellEdit | undefined {
  const key = cellKey(cell);
  return useEdits((state) => state.edits.get(key));
}

/** How many cells are edited, in all series. */
export function useEditCount(): number {
  return useEdits((state) => state.edits.size);
}

/** The store actions; the object never changes. */
export function useEditActions(): EditsState['actions'] {
  return useEdits((state) => state.actions);
}
