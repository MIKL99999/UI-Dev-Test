import type { QuantityColumn } from './types.ts';

/** One quantity cell: a column of a monthly bucket of a series. */
export interface CellRef {
  seriesId: number;
  /** `YYYY-MM`, as in the data. */
  period: string;
  column: QuantityColumn;
}

/** `series|period|column`: the key of a cell in maps and sets. */
export function cellKey({ seriesId, period, column }: CellRef): string {
  return `${seriesId}|${period}|${column}`;
}
