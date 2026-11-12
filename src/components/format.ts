/**
 * Display formats of the grid. The locale is fixed, so the grid looks the
 * same in every browser. The formatters are created once, because creating an
 * `Intl` formatter is far slower than calling one.
 */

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

/** `2010-03` → `Mar 2010`. Text that is not `YYYY-MM` is shown as it is. */
export function formatPeriod(period: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(period);
  if (!match) {
    return period;
  }
  return periodFormat.format(Date.UTC(Number(match[1]), Number(match[2]) - 1));
}
