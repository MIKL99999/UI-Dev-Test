import clsx from 'clsx';
import { Lock } from 'lucide-react';
import {
  useLayoutEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
} from 'react';
import { NumericFormat } from 'react-number-format';
import type { CellRef, Quantity } from '../domain/index.ts';
import { useCellEdit, useEditActions } from '../edits/index.ts';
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

/** How the editor of a cell closes. */
export type EditExit =
  | { by: 'enter' | 'escape' | 'blur' }
  /** Tab moves forward (`1`), Shift+Tab backward (`-1`). */
  | { by: 'tab'; direction: 1 | -1 };

/** A key the editor accepts: a digit or the decimal point. */
const NUMBER_KEY = /^[0-9.]$/;
/** Pasted text the editor accepts: digits with at most one decimal point. */
const NUMBER_TEXT = /^\d*\.?\d*$/;

interface QuantityCellProps {
  cell: CellRef;
  /** The value in the data, before any edit. */
  original: Quantity;
  /** Accessible name of the editor, such as "Sales, Mar 2010". */
  label: string;
  /** Alignment classes of the column (`meta.align`); the editor inherits them. */
  alignClassName: string;
  /** Whether the cell is locked: it can be focused but never edited. */
  locked: boolean;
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
 *
 * A locked cell is read-only: it is gray with a lock icon, and nothing opens
 * its editor, but the arrow keys still move the focus to it.
 */
export function QuantityCell({
  cell,
  original,
  label,
  alignClassName,
  locked,
  isActive,
  editStart,
  onStartEdit,
  onEndEdit,
  onNavigate,
}: QuantityCellProps) {
  const edit = useCellEdit(cell);
  const { setValue } = useEditActions();
  const value = edit ? edit.value : original;
  const valueText = formatEditableQuantity(value);

  function commit(draft: string) {
    if (draft === valueText) {
      return;
    }
    const parsed = parseEditableQuantity(draft);
    if (parsed.valid) {
      setValue(cell, parsed.value, original);
    }
  }

  function startEdit(start: EditStart) {
    if (!locked && !editStart) {
      onStartEdit(start);
    }
  }

  // Keys typed in the editor stop there, so these are keys on the cell.
  function handleKeyDown(event: KeyboardEvent<HTMLTableCellElement>) {
    const isPlainKey = !event.altKey && !event.ctrlKey && !event.metaKey;
    if (isPlainKey && (event.key === 'Enter' || event.key === 'F2')) {
      event.preventDefault();
      startEdit({ text: valueText, selectAll: true });
    } else if (isPlainKey && NUMBER_KEY.test(event.key)) {
      // The typed character starts the new value, as in a spreadsheet.
      event.preventDefault();
      startEdit({ text: event.key, selectAll: false });
    } else if (onNavigate(event)) {
      event.preventDefault();
    }
  }

  return (
    <td
      role="gridcell"
      tabIndex={isActive && !editStart ? 0 : -1}
      data-active={isActive || undefined}
      aria-readonly={locked || undefined}
      title={
        edit
          ? `Original: ${formatQuantityOrNull(original)}`
          : locked
            ? 'Locked'
            : undefined
      }
      className={clsx(
        'relative border-b border-border whitespace-nowrap',
        'focus:outline-2 focus:-outline-offset-2 focus:outline-accent',
        locked ? 'cursor-not-allowed' : 'cursor-text',
        alignClassName,
        editStart ? 'p-0' : 'px-3',
        edit ? 'bg-edited' : locked && 'bg-locked'
      )}
      onClick={() => startEdit({ text: valueText, selectAll: true })}
      onKeyDown={handleKeyDown}
    >
      {locked && (
        <Lock
          aria-hidden
          size={12}
          className="absolute top-1/2 left-2 -translate-y-1/2 text-muted"
        />
      )}
      {editStart ? (
        <QuantityEditor
          start={editStart}
          label={label}
          onCommit={commit}
          onEnd={onEndEdit}
        />
      ) : value === null ? (
        <span className="text-placeholder">NULL</span>
      ) : (
        formatQuantity(value)
      )}
    </td>
  );
}

function formatQuantityOrNull(value: Quantity): string {
  return value === null ? 'NULL' : formatQuantity(value);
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
    if (exit.by !== 'escape') {
      onCommit(draft);
    }
    return true;
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // Keys typed here must not reach the cell's navigation.
    event.stopPropagation();
    const isPlainKey = !event.altKey && !event.ctrlKey && !event.metaKey;
    if (event.key === 'Enter' || event.key === 'Escape') {
      event.preventDefault();
      close({ by: event.key === 'Enter' ? 'enter' : 'escape' });
    } else if (event.key === 'Tab') {
      if (close({ by: 'tab', direction: event.shiftKey ? -1 : 1 })) {
        event.preventDefault();
      }
    } else if (
      isPlainKey &&
      event.key.length === 1 &&
      !NUMBER_KEY.test(event.key)
    ) {
      // NumericFormat drops such a character, but only after the selected
      // text was replaced by it, which would empty the value.
      event.preventDefault();
    }
  }

  // Same for pasted text that is not a number.
  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    if (!NUMBER_TEXT.test(event.clipboardData.getData('text').trim())) {
      event.preventDefault();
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
      onPaste={handlePaste}
      onBlur={() => close({ by: 'blur' })}
      size={1}
      autoComplete="off"
      // The alignment is inherited from the cell, which takes it from the
      // column; the font (with tabular numbers) is inherited by Tailwind's
      // reset of form controls.
      className="block w-full bg-surface px-3 [text-align:inherit] outline-2 -outline-offset-2 outline-accent"
      style={{ height: ROW_HEIGHT - 1 }}
    />
  );
}
