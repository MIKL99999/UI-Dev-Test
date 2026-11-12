/**
 * Display formats of observation periods and quantities. The locale is fixed, so the grid looks the
 * same in every browser. The formatters are created once, because creating an
 * `Intl` formatter is far slower than calling one.
 */

import { QUANTITY_PRECISION, type Quantity } from '../domain/index.ts';

const quantityFormat = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

// UTC on both sides, so the month never shifts with the local time zone.
const periodFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** `1234.5` → `1,234.50` */
export function formatQuantity(value: number): string {
  return quantityFormat.format(value);
}

/** `2010-03` → `Mar 2010`. Periods are `YYYY-MM`, as in the data. */
export function formatPeriod(period: string): string {
  return periodFormat.format(new Date(`${period}-01T00:00:00Z`));
}

// No grouping, so the text can be edited and parsed back as a number.
const editableQuantityFormat = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: QUANTITY_PRECISION,
  useGrouping: false,
});

/**
 * Text of a quantity in the cell editor: the full value to
 * `QUANTITY_PRECISION` decimals, without trailing zeros or grouping; empty
 * for NULL. `138387505.0000031` → `138387505.000003`, `1234.5` → `1234.5`.
 */
export function formatEditableQuantity(value: Quantity): string {
  return value === null ? '' : editableQuantityFormat.format(value);
}

/** Editor text read as a quantity, unless it is not a number (a lone `.`). */
export type ParsedQuantity =
  { valid: true; value: Quantity } | { valid: false };

/** Reads the editor text; empty text is NULL. */
export function parseEditableQuantity(text: string): ParsedQuantity {
  if (text.trim() === '') {
    return { valid: true, value: null };
  }
  const value = Number(text);
  return Number.isFinite(value) ? { valid: true, value } : { valid: false };
}
