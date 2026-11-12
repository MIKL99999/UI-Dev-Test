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
            <div role="alert">
              <p>
                {errorMessage}: {getErrorMessage(error) ?? 'unknown error'}
              </p>
              <button type="button" onClick={resetErrorBoundary}>
                Retry
              </button>
            </div>
          )}
        >
          <Suspense fallback={<p role="status">{loadingMessage}</p>}>
            {children}
          </Suspense>
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}
