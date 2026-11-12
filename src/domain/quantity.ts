import type { Observation, QuantityColumn } from './types.ts';

/** A quantity of one cell; `null` is NULL. */
export type Quantity = number | null;

/**
 * Decimals a quantity keeps when it is edited and compared. The data holds
 * float noise beyond them, such as `138387505.0000031`.
 */
export const QUANTITY_PRECISION = 6;

/** The quantity of a column; NULL whether the key holds `null` or is missing. */
export function quantityOf(
  observation: Observation,
  column: QuantityColumn
): Quantity {
  return observation[column] ?? null;
}

/**
 * Whether two quantities are the same to `QUANTITY_PRECISION` decimals, the
 * precision the cell editor shows. Both NULL counts as the same.
 */
export function sameQuantity(a: Quantity, b: Quantity): boolean {
  if (a === null || b === null) {
    return a === b;
  }
  const scale = 10 ** QUANTITY_PRECISION;
  return Math.round(a * scale) === Math.round(b * scale);
}
