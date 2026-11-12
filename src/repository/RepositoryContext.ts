import { createContext, useContext } from 'react';
import type { SeriesRepository } from './types.ts';

const RepositoryContext = createContext<SeriesRepository | null>(null);

/** Makes a repository available to the query hooks below it. */
export const RepositoryProvider = RepositoryContext.Provider;

export function useRepository(): SeriesRepository {
  const repository = useContext(RepositoryContext);
  if (!repository) {
    throw new Error('RepositoryProvider is missing above this component');
  }
  return repository;
}
