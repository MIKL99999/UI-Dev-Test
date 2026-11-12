import {
  createColumnHelper,
  tableFeatures,
  useTable,
  type CellData,
  type Column,
  type RowData,
  type TableFeatures,
} from '@tanstack/react-table';
import { defaultRangeExtractor, useVirtualizer } from '@tanstack/react-virtual';
import clsx from 'clsx';
import {
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import {
  isQuantityColumn,
  QUANTITY_COLUMNS,
  quantityOf,
  type Observation,
  type QuantityColumn,
} from '../domain/index.ts';
import type { SeriesObservations } from '../repository/index.ts';
import { OVERSCAN, ROW_HEIGHT } from './gridLayout.ts';
import {
  moveByKey,
  tabStep,
  type CellPosition,
  type GridSize,
} from './gridNavigation.ts';
import { formatPeriod } from './observationFormat.ts';
import {
  QuantityCell,
  type EditExit,
  type EditStart,
} from './QuantityCell.tsx';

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
// them by period), so it needs no table features such as sorting. The table
// defines the columns and the rows; the grid renders the quantity cells
// itself, because they need its focus and editing state.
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
    })
  ),
]);

interface ObservationsGridProps {
  data: SeriesObservations;
}

/**
 * Monthly observations of one series as an editable grid with a sticky
 * header, following the ARIA grid pattern: one cell is in the tab order, the
 * arrow keys move between the quantity cells, and a click or Enter edits one
 * that is not locked.
 *
 * Only the rows in view are rendered; empty spacer rows keep the scroll
 * height, so the browser still lays out the columns of a real table. The row
 * of the active cell is always rendered, so the tab stop and an open editor
 * stay in the DOM while the grid scrolls.
 */
export function ObservationsGrid({ data }: ObservationsGridProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<CellPosition>({ row: 0, column: 0 });
  // Only the active cell can be edited, so this is all the editing state.
  const [editStart, setEditStart] = useState<EditStart | null>(null);
  // Set when the active cell should take the focus after the next render.
  const focusPending = useRef(false);

  const table = useTable({
    features,
    columns,
    data: data.observations,
    getRowId: (row) => row.TX_PERIOD,
  });
  const rows = table.getRowModel().rows;
  const size: GridSize = {
    rows: rows.length,
    columns: QUANTITY_COLUMNS.length,
  };

  // oxlint-disable-next-line react/incompatible-library -- the project does not use React Compiler.
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: OVERSCAN,
    // The rows start below the header, which takes one row height.
    scrollMargin: ROW_HEIGHT,
    rangeExtractor: (range) => {
      const indexes = defaultRangeExtractor(range);
      return active.row >= range.count || indexes.includes(active.row)
        ? indexes
        : [...indexes, active.row].sort((a, b) => a - b);
    },
  });

  useLayoutEffect(() => {
    if (!focusPending.current) {
      return;
    }
    focusPending.current = false;
    const cell = scrollRef.current?.querySelector<HTMLElement>('[data-active]');
    cell?.focus({ preventScroll: true });
    // The scroll padding of the container keeps it clear of the sticky header.
    cell?.scrollIntoView({ block: 'nearest' });
  });

  function moveTo(position: CellPosition) {
    setActive(position);
    focusPending.current = true;
  }

  function handleNavigate(event: KeyboardEvent): boolean {
    const next = moveByKey(active, event, size);
    if (next) {
      moveTo(next);
    }
    return next !== null;
  }

  function startEdit(position: CellPosition, start: EditStart) {
    setActive(position);
    setEditStart(start);
  }

  function endEdit(exit: EditExit): boolean {
    let next: CellPosition | null = active;
    if (exit.by === 'enter') {
      next = { ...active, row: Math.min(active.row + 1, size.rows - 1) };
    } else if (exit.by === 'tab') {
      next = tabStep(active, exit.direction, size);
      if (!next) {
        // Past the first or the last cell, Tab leaves the grid.
        return false;
      }
    }
    setEditStart(null);
    // A blur means the focus already went elsewhere; leave it there.
    if (exit.by !== 'blur') {
      moveTo(next);
    }
    return true;
  }

  const columnCount = table.getAllLeafColumns().length;
  // Spacer rows fill the gaps around the rendered rows: above and below
  // them, and next to the active row when it is pinned away from the view.
  const body: ReactNode[] = [];
  let offset = ROW_HEIGHT;
  for (const virtualRow of virtualizer.getVirtualItems()) {
    const row = rows[virtualRow.index];
    // Never true: every index, the pinned one too, is below `count`. Narrows
    // the type only.
    if (!row) {
      continue;
    }
    if (virtualRow.start > offset) {
      body.push(
        <SpacerRow
          key={`gap-${virtualRow.index}`}
          height={virtualRow.start - offset}
          span={columnCount}
        />
      );
    }
    offset = virtualRow.end;

    const observation = row.original;
    const periodLabel = formatPeriod(observation.TX_PERIOD);
    body.push(
      <tr
        key={row.id}
        aria-rowindex={virtualRow.index + 2}
        style={{ height: ROW_HEIGHT }}
      >
        {row.getAllCells().map((cell) => {
          const column = cell.column.id;
          if (!isQuantityColumn(column)) {
            return (
              <th
                key={cell.id}
                scope="row"
                className={clsx(
                  'border-b border-border px-3 font-normal whitespace-nowrap',
                  alignClass(cell.column)
                )}
              >
                <table.FlexRender cell={cell} />
              </th>
            );
          }
          const position = {
            row: virtualRow.index,
            column: QUANTITY_COLUMNS.indexOf(column),
          };
          const isActive =
            position.row === active.row && position.column === active.column;
          return (
            <QuantityCell
              key={cell.id}
              cell={{
                seriesId: data.seriesId,
                period: observation.TX_PERIOD,
                column,
              }}
              original={quantityOf(observation, column)}
              label={`${QUANTITY_HEADERS[column]}, ${periodLabel}`}
              alignClassName={alignClass(cell.column)}
              locked={data.isLocked(observation.TX_PERIOD, column)}
              isActive={isActive}
              editStart={isActive ? editStart : null}
              onStartEdit={(start) => startEdit(position, start)}
              onEndEdit={endEdit}
              onNavigate={handleNavigate}
            />
          );
        })}
      </tr>
    );
  }
  const bottomGap = virtualizer.getTotalSize() + ROW_HEIGHT - offset;
  if (bottomGap > 0) {
    body.push(
      <SpacerRow key="gap-end" height={bottomGap} span={columnCount} />
    );
  }

  return (
    <div
      ref={scrollRef}
      className="min-h-0 flex-1 overflow-auto"
      style={{ scrollPaddingTop: ROW_HEIGHT }}
    >
      <table
        role="grid"
        aria-rowcount={rows.length + 1}
        className="w-full max-w-160 border-separate border-spacing-0 text-sm"
      >
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id} aria-rowindex={1}>
              {group.headers.map((header) => (
                <th
                  key={header.id}
                  scope="col"
                  className={clsx(
                    'sticky top-0 z-10 border-b border-border bg-surface-muted px-3 font-medium',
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
        <tbody>{body}</tbody>
      </table>
    </div>
  );
}

/** Empty row that stands in for rows that are not rendered. */
function SpacerRow({ height, span }: { height: number; span: number }) {
  return (
    <tr aria-hidden style={{ height }}>
      <td colSpan={span} className="p-0" />
    </tr>
  );
}
