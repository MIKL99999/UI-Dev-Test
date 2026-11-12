import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {
  createQueryClient,
  createSeriesRepository,
  RepositoryContext,
} from './repository/index.ts';

const queryClient = createQueryClient();
const repository = createSeriesRepository();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RepositoryContext value={repository}>
        <App />
      </RepositoryContext>
    </QueryClientProvider>
  </StrictMode>
);
