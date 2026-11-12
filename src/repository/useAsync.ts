import { useEffect, useState } from 'react';

export type AsyncState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; error: Error }
  | { status: 'success'; data: T };

type Settled<T> = Extract<AsyncState<T>, { status: 'error' | 'success' }>;

const IDLE = { status: 'idle' } as const;
const LOADING = { status: 'loading' } as const;

/**
 * Runs `load` and reports its state. Pass a memoized function: a new function
 * identity starts a new load, and the result of the previous one is ignored.
 * Pass `null` when there is nothing to load.
 */
export function useAsync<T>(load: (() => Promise<T>) | null): AsyncState<T> {
  const [settled, setSettled] = useState<{
    load: () => Promise<T>;
    state: Settled<T>;
  } | null>(null);

  useEffect(() => {
    if (!load) return;
    let ignore = false;

    load().then(
      (data) => {
        if (!ignore) setSettled({ load, state: { status: 'success', data } });
      },
      (reason: unknown) => {
        if (!ignore) {
          const error =
            reason instanceof Error ? reason : new Error(String(reason));
          setSettled({ load, state: { status: 'error', error } });
        }
      }
    );

    return () => {
      ignore = true;
    };
  }, [load]);

  if (!load) return IDLE;
  return settled?.load === load ? settled.state : LOADING;
}
