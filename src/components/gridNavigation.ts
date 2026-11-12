/**
 * Keyboard movement between the editable cells of the observations grid,
 * following the ARIA grid pattern. Positions are indexes, because the keys
 * move by rows and columns.
 */

export interface CellPosition {
  row: number;
  /** Index among the editable (quantity) columns. */
  column: number;
}

export interface GridSize {
  rows: number;
  columns: number;
}

interface NavigationKey {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
}

/**
 * Where a key moves the focus from `from`, or `null` when the key is not a
 * navigation key. Moves stop at the edges of the grid.
 */
export function moveByKey(
  from: CellPosition,
  { key, ctrlKey, metaKey }: NavigationKey,
  size: GridSize
): CellPosition | null {
  const lastRow = size.rows - 1;
  const lastColumn = size.columns - 1;
  const toGridEdge = ctrlKey || metaKey;

  switch (key) {
    case 'ArrowUp':
      return { ...from, row: Math.max(from.row - 1, 0) };
    case 'ArrowDown':
      return { ...from, row: Math.min(from.row + 1, lastRow) };
    case 'ArrowLeft':
      return { ...from, column: Math.max(from.column - 1, 0) };
    case 'ArrowRight':
      return { ...from, column: Math.min(from.column + 1, lastColumn) };
    case 'Home':
      return toGridEdge ? { row: 0, column: 0 } : { ...from, column: 0 };
    case 'End':
      return toGridEdge
        ? { row: lastRow, column: lastColumn }
        : { ...from, column: lastColumn };
    default:
      return null;
  }
}

/**
 * The next cell in reading order (Tab), or the previous one (Shift+Tab);
 * `null` past the first or the last cell, where the focus leaves the grid.
 */
export function tabStep(
  from: CellPosition,
  direction: 1 | -1,
  size: GridSize
): CellPosition | null {
  const index = from.row * size.columns + from.column + direction;
  if (index < 0 || index >= size.rows * size.columns) {
    return null;
  }
  return {
    row: Math.floor(index / size.columns),
    column: index % size.columns,
  };
}
