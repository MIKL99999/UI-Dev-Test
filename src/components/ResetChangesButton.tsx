import { useEditActions, useEditCount } from '../edits/index.ts';

/**
 * Discards every cell edit, in all series. It shows how many cells are
 * edited, and is disabled when there are none.
 */
export function ResetChangesButton() {
  const count = useEditCount();
  const { reset } = useEditActions();

  return (
    <button
      type="button"
      disabled={count === 0}
      onClick={reset}
      className="rounded border border-on-header/30 px-3 py-1 hover:bg-on-header/10 disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent"
    >
      {count === 0 ? 'Reset changes' : `Reset changes (${count})`}
    </button>
  );
}
