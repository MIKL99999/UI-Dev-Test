import { QueryErrorResetBoundary } from '@tanstack/react-query';
import { Suspense, type ReactNode } from 'react';
import { ErrorBoundary, getErrorMessage } from 'react-error-boundary';

interface AsyncBoundaryProps {
  /** Shown while the content below waits for its data. */
  loadingMessage: string;
  /** Start of the error text, for example "Could not load series". */
  errorMessage: string;
  /** When one of these values changes, a shown error is cleared. */
  resetKeys?: unknown[];
  children: ReactNode;
}

const CENTERED = 'flex h-full flex-col items-center justify-center gap-3 p-6';

/**
 * Loading and error states for components that read data with a suspense
 * query. "Retry" clears the failed query, so the content loads again.
 */
export function AsyncBoundary({
  loadingMessage,
  errorMessage,
  resetKeys,
  children,
}: AsyncBoundaryProps) {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ErrorBoundary
          onReset={reset}
          resetKeys={resetKeys}
          fallbackRender={({ error, resetErrorBoundary }) => (
            <div role="alert" className={CENTERED}>
              <p className="text-danger">
                {errorMessage}: {getErrorMessage(error) ?? 'unknown error'}
              </p>
              <button
                type="button"
                className="rounded border border-border px-3 py-1 hover:bg-surface-muted"
                onClick={resetErrorBoundary}
              >
                Retry
              </button>
            </div>
          )}
        >
          <Suspense
            fallback={
              <div className={CENTERED}>
                <p role="status" className="text-muted">
                  {loadingMessage}
                </p>
              </div>
            }
          >
            {children}
          </Suspense>
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}
