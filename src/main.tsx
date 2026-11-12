import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import {
  createQueryClient,
  createSeriesRepository,
  RepositoryProvider,
} from './repository/index.ts';

const queryClient = createQueryClient();
const repository = createSeriesRepository(queryClient);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RepositoryProvider value={repository}>
        <App />
      </RepositoryProvider>
    </QueryClientProvider>
  </StrictMode>
);
