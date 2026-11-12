import clsx from 'clsx';
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { NumericFormat } from 'react-number-format';
import type { CellRef } from '../domain/index.ts';
import { useCellEdit, useEditActions, type Quantity } from '../edits/index.ts';
import { ROW_HEIGHT } from './gridLayout.ts';
import {
  formatEditableQuantity,
  formatQuantity,
  parseEditableQuantity,
} from './observationFormat.ts';

/** How the editor of a cell opens. */
export interface EditStart {
  /** Text the editor starts with. */
  text: string;
  /** Select the text, so typing replaces it; otherwise the caret is at the end. */
  selectAll: boolean;
}

/** Why the editor of a cell closes. */
export type EditExit = 'enter' | 'tab' | 'shiftTab' | 'escape' | 'blur';

interface QuantityCellProps {
  cell: CellRef;
  /** The value in the data, before any edit. */
  original: Quantity;
  /** Accessible name of the editor, such as "Sales, Mar 2010". */
  label: string;
  /** Whether the cell is the one the grid keeps in the tab order. */
  isActive: boolean;
  /** How the editor opened, while the cell is edited; otherwise `null`. */
  editStart: EditStart | null;
  onStartEdit: (start: EditStart) => void;
  /**
   * Called when the editor is about to close. Returns `false` to keep it
   * open, which the grid does for a Tab past its first or last cell: the
   * focus then leaves the grid, and the blur closes the editor.
   */
  onEndEdit: (exit: EditExit) => boolean;
  /** Moves the focus for a navigation key; returns whether the key moved it. */
  onNavigate: (event: KeyboardEvent) => boolean;
}

/**
 * A grid cell with an editable quantity. It shows the value as text: the
 * edited value when there is one, otherwise the original. A click, Enter, F2
 * or typing a digit opens the editor. An edited cell is highlighted, and its
 * tooltip shows the original value.
 */
export function QuantityCell({
  cell,
  original,
  label,
  isActive,
  editStart,
  onStartEdit,
  onEndEdit,
  onNavigate,
}: QuantityCellProps) {
  const edit = useCellEdit(cell);
  const { setValue } = useEditActions();
  const isEdited = edit !== undefined;
  const value = isEdited ? edit : original;
  const valueText = formatEditableQuantity(value);

  function commit(draft: string) {
    if (draft === valueText) {
      return;
    }
    const next = parseEditableQuantity(draft);
    if (next !== undefined) {
      setValue(cell, next, original);
    }
  }

  // Keys typed in the editor stop there, so these are keys on the cell.
  function handleKeyDown(event: KeyboardEvent<HTMLTableCellElement>) {
    const isPlainKey = !event.altKey && !event.ctrlKey && !event.metaKey;
    if (isPlainKey && (event.key === 'Enter' || event.key === 'F2')) {
      event.preventDefault();
      onStartEdit({ text: valueText, selectAll: true });
    } else if (isPlainKey && /^[0-9.]$/.test(event.key)) {
      // The typed character starts the new value, as in a spreadsheet.
      event.preventDefault();
      onStartEdit({ text: event.key, selectAll: false });
    } else if (onNavigate(event)) {
      event.preventDefault();
    }
  }

  return (
    <td
      role="gridcell"
      tabIndex={isActive && !editStart ? 0 : -1}
      data-active={isActive || undefined}
      title={
        isEdited
          ? `Original: ${original == null ? 'NULL' : formatQuantity(original)}`
          : undefined
      }
      className={clsx(
        'cursor-text border-b border-border text-right whitespace-nowrap tabular-nums',
        'focus:outline-2 focus:-outline-offset-2 focus:outline-accent',
        editStart ? 'p-0' : 'px-3',
        isEdited && 'bg-edited'
      )}
      onClick={() => {
        if (!editStart) {
          onStartEdit({ text: valueText, selectAll: true });
        }
      }}
      onKeyDown={handleKeyDown}
    >
      {editStart ? (
        <QuantityEditor
          start={editStart}
          label={label}
          onCommit={commit}
          onEnd={onEndEdit}
        />
      ) : value == null ? (
        <span className="text-placeholder">NULL</span>
      ) : (
        formatQuantity(value)
      )}
    </td>
  );
}

interface QuantityEditorProps {
  start: EditStart;
  label: string;
  onCommit: (draft: string) => void;
  onEnd: (exit: EditExit) => boolean;
}

/**
 * Input of a cell being edited. It accepts only a non-negative number with a
 * decimal point and no grouping; an empty input means NULL. The draft is kept
 * here and committed when the editor closes, except by Escape.
 */
function QuantityEditor({
  start,
  label,
  onCommit,
  onEnd,
}: QuantityEditorProps) {
  const [draft, setDraft] = useState(start.text);
  const inputRef = useRef<HTMLInputElement>(null);
  // Closing commits once, even if a blur follows a key that closed it.
  const closed = useRef(false);

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) {
      return;
    }
    input.focus();
    if (start.selectAll) {
      input.select();
    } else {
      input.setSelectionRange(input.value.length, input.value.length);
    }
    // `start` stays the same while the editor is open, so this runs once,
    // when it opens.
  }, [start.selectAll]);

  /** Returns whether the editor closed. */
  function close(exit: EditExit): boolean {
    if (closed.current) {
      return true;
    }
    if (!onEnd(exit)) {
      return false;
    }
    closed.current = true;
    if (exit !== 'escape') {
      onCommit(draft);
    }
    return true;
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // Keys typed here must not reach the cell's navigation.
    event.stopPropagation();
    if (event.key === 'Enter' || event.key === 'Escape') {
      event.preventDefault();
      close(event.key === 'Enter' ? 'enter' : 'escape');
    } else if (event.key === 'Tab') {
      if (close(event.shiftKey ? 'shiftTab' : 'tab')) {
        event.preventDefault();
      }
    }
  }

  return (
    <NumericFormat
      getInputRef={inputRef}
      aria-label={label}
      value={draft}
      valueIsNumericString
      allowNegative={false}
      onValueChange={({ value }) => setDraft(value)}
      onKeyDown={handleKeyDown}
      onBlur={() => close('blur')}
      size={1}
      autoComplete="off"
      className="block w-full bg-surface px-3 text-right tabular-nums outline-2 -outline-offset-2 outline-accent"
      style={{ height: ROW_HEIGHT - 1 }}
    />
  );
}
