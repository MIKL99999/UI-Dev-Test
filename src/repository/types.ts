import type {
  Observation,
  QuantityColumn,
  SeriesTree,
} from '../domain/index.ts';

/** Everything the grid needs to show one series. */
export interface SeriesObservations {
  readonly seriesId: number;
  /** Monthly buckets ordered by period, oldest first. */
  readonly observations: readonly Observation[];
  /** Whether a column of one of the monthly buckets is locked for editing. */
  isLocked(period: string, column: QuantityColumn): boolean;
}

/**
 * The only way the UI reads data. The current implementation serves the JSON
 * files of the assignment; an HTTP implementation can replace it without
 * changes to the components.
 */
export interface SeriesRepository {
  getSeriesTree(): Promise<SeriesTree>;
  getObservations(seriesId: number): Promise<SeriesObservations>;
}
