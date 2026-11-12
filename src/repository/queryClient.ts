import { QueryClient } from '@tanstack/react-query';

/**
 * Query client of the UI. The data does not change while the app is open, so
 * a loaded result never becomes stale and is never refetched. A failed
 * request is repeated once before the error is shown.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: Infinity,
        retry: 1,
      },
    },
  });
}
