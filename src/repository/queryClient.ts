import { QueryClient } from '@tanstack/react-query';

/**
 * Query client for the application. The data does not change while the app is
 * open, so a loaded result never becomes stale and is never refetched.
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
