import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { createSeriesRepository, RepositoryProvider } from './repository/index.ts';

const repository = createSeriesRepository();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RepositoryProvider value={repository}>
      <App />
    </RepositoryProvider>
  </StrictMode>
);
