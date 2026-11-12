import { createContext, use } from 'react';
import type { SeriesRepository } from './types.ts';

/**
 * Hands a repository to the query hooks. Render it as a provider:
 * `<RepositoryContext value={repository}>`.
 */
export const RepositoryContext = createContext<SeriesRepository | null>(null);

export function useRepository(): SeriesRepository {
  const repository = use(RepositoryContext);
  if (!repository) {
    throw new Error('RepositoryContext has no value above this component');
  }
  return repository;
}
