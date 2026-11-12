import { describe, expect, it } from 'vitest';
import type { CellRef } from '../domain/index.ts';
import { createEditsStore, sameQuantity } from './editsStore.ts';

const sales: CellRef = { seriesId: 1, period: '2010-03', column: 'QY_SALES' };
const demand: CellRef = { ...sales, column: 'QY_DEMAND' };

describe('createEditsStore', () => {
  it('starts with no edits', () => {
    expect(createEditsStore().getState().edits.size).toBe(0);
  });

  it('records an edit by cell key', () => {
    const store = createEditsStore();

    store.getState().actions.setValue(sales, 5, 10);

    expect(store.getState().edits.get('1|2010-03|QY_SALES')).toBe(5);
  });

  it('records an edit to NULL', () => {
    const store = createEditsStore();

    store.getState().actions.setValue(sales, null, 10);

    expect(store.getState().edits.has('1|2010-03|QY_SALES')).toBe(true);
    expect(store.getState().edits.get('1|2010-03|QY_SALES')).toBeNull();
  });

  it('removes the edit when the value is set back to the original', () => {
    const store = createEditsStore();
    const { setValue } = store.getState().actions;

    setValue(sales, 5, 10);
    setValue(sales, 10, 10);

    expect(store.getState().edits.size).toBe(0);
  });

  it('does not record a value equal to the original', () => {
    const store = createEditsStore();
    const before = store.getState().edits;

    store.getState().actions.setValue(sales, 138387505, 138387505.0000031);

    expect(store.getState().edits).toBe(before);
  });

  it('keeps the edits of other cells', () => {
    const store = createEditsStore();
    const { setValue } = store.getState().actions;

    setValue(sales, 5, 10);
    setValue(demand, 6, 10);
    setValue(sales, 10, 10);

    expect([...store.getState().edits]).toEqual([['1|2010-03|QY_DEMAND', 6]]);
  });

  it('replaces the map instead of changing it, so selectors see the change', () => {
    const store = createEditsStore();
    const before = store.getState().edits;

    store.getState().actions.setValue(sales, 5, 10);

    expect(store.getState().edits).not.toBe(before);
    expect(before.size).toBe(0);
  });

  it('discards every edit on reset', () => {
    const store = createEditsStore();
    const { setValue, reset } = store.getState().actions;
    setValue(sales, 5, 10);
    setValue(demand, 6, 10);

    reset();

    expect(store.getState().edits.size).toBe(0);
  });
});

describe('sameQuantity', () => {
  it('treats null and a missing value as the same', () => {
    expect(sameQuantity(null, undefined)).toBe(true);
  });

  it('tells NULL from zero', () => {
    expect(sameQuantity(null, 0)).toBe(false);
    expect(sameQuantity(0, undefined)).toBe(false);
  });

  it('compares numbers to two decimals', () => {
    expect(sameQuantity(1.004, 1)).toBe(true);
    expect(sameQuantity(1.01, 1)).toBe(false);
  });
});
