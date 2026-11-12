/** Row of tblSeries. */
export interface Series {
  KY_ID: number;
  TX_DESCRIPTION: string;
  TX_SKU?: string | null;
  TX_COUNTRY?: string | null;
  TX_CUSTOMER?: string | null;
  TX_CATEGORY?: string | null;
}

/** Row of tblHierarchy. `FK_PARENT_SERIES === 0` marks a top-level series. */
export interface HierarchyLink {
  FK_SERIES: number;
  FK_PARENT_SERIES: number;
}

export const QUANTITY_COLUMNS = ['QY_SALES', 'QY_DEMAND', 'QY_SUPPLY'] as const;

export type QuantityColumn = (typeof QUANTITY_COLUMNS)[number];

export function isQuantityColumn(name: string): name is QuantityColumn {
  return (QUANTITY_COLUMNS as readonly string[]).includes(name);
}

/**
 * Row of tblObservations: one monthly bucket (`TX_PERIOD` is `YYYY-MM`).
 * The quantity columns are nullable in the database. In the JSON export a
 * NULL quantity is a missing key, so both `null` and `undefined` mean "no
 * value"; `quantityOf` reads either as `null`.
 */
export interface Observation {
  FK_SERIES: number;
  TX_PERIOD: string;
  QY_SALES?: number | null;
  QY_DEMAND?: number | null;
  QY_SUPPLY?: number | null;
}

/**
 * Row of tblLockedPeriods. `TX_OPINION` holds the name of the locked
 * observation column, for example `QY_SALES`.
 */
export interface LockedPeriod {
  FK_SERIES: number;
  TX_PERIOD: string;
  TX_OPINION: string;
}

export const ROOT_PARENT_ID = 0;
