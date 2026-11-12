import { describe, expect, it } from 'vitest';
import { moveByKey, tabStep } from './gridNavigation.ts';

const size = { rows: 36, columns: 3 };
const key = (name: string, ctrlKey = false) => ({
  key: name,
  ctrlKey,
  metaKey: false,
});

describe('moveByKey', () => {
  it('moves one cell with the arrow keys', () => {
    const from = { row: 5, column: 1 };

    expect(moveByKey(from, key('ArrowUp'), size)).toEqual({
      row: 4,
      column: 1,
    });
    expect(moveByKey(from, key('ArrowDown'), size)).toEqual({
      row: 6,
      column: 1,
    });
    expect(moveByKey(from, key('ArrowLeft'), size)).toEqual({
      row: 5,
      column: 0,
    });
    expect(moveByKey(from, key('ArrowRight'), size)).toEqual({
      row: 5,
      column: 2,
    });
  });

  it('stops at the edges', () => {
    expect(moveByKey({ row: 0, column: 0 }, key('ArrowUp'), size)).toEqual({
      row: 0,
      column: 0,
    });
    expect(moveByKey({ row: 35, column: 2 }, key('ArrowDown'), size)).toEqual({
      row: 35,
      column: 2,
    });
    expect(moveByKey({ row: 3, column: 2 }, key('ArrowRight'), size)).toEqual({
      row: 3,
      column: 2,
    });
  });

  it('moves to the ends of the row with Home and End', () => {
    const from = { row: 5, column: 1 };

    expect(moveByKey(from, key('Home'), size)).toEqual({ row: 5, column: 0 });
    expect(moveByKey(from, key('End'), size)).toEqual({ row: 5, column: 2 });
  });

  it('moves to the corners of the grid with Ctrl+Home and Ctrl+End', () => {
    const from = { row: 5, column: 1 };

    expect(moveByKey(from, key('Home', true), size)).toEqual({
      row: 0,
      column: 0,
    });
    expect(moveByKey(from, key('End', true), size)).toEqual({
      row: 35,
      column: 2,
    });
  });

  it('ignores other keys', () => {
    expect(moveByKey({ row: 0, column: 0 }, key('a'), size)).toBeNull();
  });
});

describe('tabStep', () => {
  it('moves along the row and wraps to the next one', () => {
    expect(tabStep({ row: 0, column: 1 }, 1, size)).toEqual({
      row: 0,
      column: 2,
    });
    expect(tabStep({ row: 0, column: 2 }, 1, size)).toEqual({
      row: 1,
      column: 0,
    });
    expect(tabStep({ row: 1, column: 0 }, -1, size)).toEqual({
      row: 0,
      column: 2,
    });
  });

  it('returns null past the first and the last cell', () => {
    expect(tabStep({ row: 0, column: 0 }, -1, size)).toBeNull();
    expect(tabStep({ row: 35, column: 2 }, 1, size)).toBeNull();
  });
});
