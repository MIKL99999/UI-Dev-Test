import {
  createColumnHelper,
  tableFeatures,
  useTable,
  type CellData,
  type Column,
  type RowData,
  type TableFeatures,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import clsx from 'clsx';
import { useRef } from 'react';
import {
  QUANTITY_COLUMNS,
  type Observation,
  type QuantityColumn,
} from '../domain/index.ts';
import type { SeriesObservations } from '../repository/index.ts';
import { formatPeriod, formatQuantity } from './observationFormat.ts';

/** Height in pixels of the header and of every row; cells hold one line. */
export const ROW_HEIGHT = 32;
/** Rows rendered beyond each edge of the view, so scrolling shows no gaps. */
export const OVERSCAN = 10;

// Adds `align` to the column `meta` of every table; the type parameters
// must repeat those of the declaration being merged.
declare module '@tanstack/react-table' {
  interface ColumnMeta<
    in out TFeatures extends TableFeatures,
    in out TData extends RowData,
    TValue extends CellData = CellData,
  > {
    /** Text alignment of the header and the cells; left when not set. */
    align?: 'left' | 'right';
  }
}

const ALIGN_CLASSES = {
  left: 'text-left',
  right: 'text-right tabular-nums',
} as const;

function alignClass(column: Column<typeof features, Observation, unknown>) {
  return ALIGN_CLASSES[column.columnDef.meta?.align ?? 'left'];
}

const QUANTITY_HEADERS: Record<QuantityColumn, string> = {
  QY_SALES: 'Sales',
  QY_DEMAND: 'Demand',
  QY_SUPPLY: 'Supply',
};

// The grid only shows rows in the order it gets them (the repository sorts
// them by period), so it needs no table features such as sorting.
const features = tableFeatures({});
const columnHelper = createColumnHelper<typeof features, Observation>();

const columns = columnHelper.columns([
  columnHelper.accessor('TX_PERIOD', {
    header: 'Period',
    cell: (info) => formatPeriod(info.getValue()),
  }),
  ...QUANTITY_COLUMNS.map((column) =>
    columnHelper.accessor(column, {
      header: QUANTITY_HEADERS[column],
      meta: { align: 'right' },
      cell: (info) => <QuantityCell value={info.getValue()} />,
    })
  ),
]);

interface ObservationsGridProps {
  data: SeriesObservations;
}

/**
 * Monthly observations of one series as a table with a sticky header. Only
 * the rows in view are rendered; empty spacer rows above and below keep the
 * scroll height, so the browser still lays out the columns of a real table.
 */
export function ObservationsGrid({ data }: ObservationsGridProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const table = useTable({
    features,
    columns,
    data: data.observations,
    getRowId: (row) => row.TX_PERIOD,
  });
  const rows = table.getRowModel().rows;

  // oxlint-disable-next-line react/incompatible-library -- the project does not use React Compiler.
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: OVERSCAN,
    // The rows start below the header, which takes one row height.
    scrollMargin: ROW_HEIGHT,
  });
  const virtualRows = virtualizer.getVirtualItems();
  const firstRow = virtualRows[0];
  const lastRow = virtualRows.at(-1);
  const paddingTop = firstRow ? firstRow.start - ROW_HEIGHT : 0;
  const paddingBottom = lastRow
    ? virtualizer.getTotalSize() - (lastRow.end - ROW_HEIGHT)
    : 0;
  const columnCount = table.getAllLeafColumns().length;

  return (
    <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto">
      <table className="w-full max-w-160 border-separate border-spacing-0 text-sm">
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => (
                <th
                  key={header.id}
                  scope="col"
                  className={clsx(
                    'sticky top-0 border-b border-border bg-surface-muted px-3 font-medium',
                    alignClass(header.column)
                  )}
                  style={{ height: ROW_HEIGHT }}
                >
                  <table.FlexRender header={header} />
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {paddingTop > 0 && (
            <SpacerRow height={paddingTop} span={columnCount} />
          )}
          {virtualRows.map((virtualRow) => {
            const row = rows[virtualRow.index];
            // Never true: the index is below `count`. Narrows the type only.
            if (!row) {
              return null;
            }
            return (
              <tr key={row.id} style={{ height: ROW_HEIGHT }}>
                {row.getAllCells().map((cell) => (
                  <td
                    key={cell.id}
                    className={clsx(
                      'border-b border-border px-3 whitespace-nowrap',
                      alignClass(cell.column)
                    )}
                  >
                    <table.FlexRender cell={cell} />
                  </td>
                ))}
              </tr>
            );
          })}
          {paddingBottom > 0 && (
            <SpacerRow height={paddingBottom} span={columnCount} />
          )}
        </tbody>
      </table>
    </div>
  );
}

/** A quantity, or a gray "NULL" when the value is null or missing. */
function QuantityCell({ value }: { value: number | null | undefined }) {
  if (value == null) {
    return <span className="text-placeholder">NULL</span>;
  }
  return formatQuantity(value);
}

/** Empty row that stands in for the rows scrolled out of view. */
function SpacerRow({ height, span }: { height: number; span: number }) {
  return (
    <tr aria-hidden style={{ height }}>
      <td colSpan={span} className="p-0" />
    </tr>
  );
}
