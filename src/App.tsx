import clsx from 'clsx';
import { useState, useTransition } from 'react';
import { AppLayout } from './components/AppLayout.tsx';
import { AsyncBoundary } from './components/AsyncBoundary.tsx';
import { EmptyState } from './components/EmptyState.tsx';
import { useObservations, useSeriesTree } from './repository/index.ts';

function App() {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  // Selecting inside a transition keeps the previous series on screen while
  // the next one loads, instead of falling back to the loading message.
  const [isSwitching, startTransition] = useTransition();

  return (
    <AppLayout
      navigator={
        <AsyncBoundary
          loadingMessage="Loading series…"
          errorMessage="Could not load series"
        >
          <SeriesList
            selectedId={selectedId}
            onSelect={(id) => startTransition(() => setSelectedId(id))}
          />
        </AsyncBoundary>
      }
      content={
        selectedId === null ? (
          <EmptyState>Select a series</EmptyState>
        ) : (
          <AsyncBoundary
            loadingMessage="Loading observations…"
            errorMessage="Could not load observations"
            resetKeys={[selectedId]}
          >
            <div
              aria-busy={isSwitching}
              className={clsx(
                'h-full transition-opacity',
                isSwitching && 'opacity-50'
              )}
            >
              <ObservationsSummary seriesId={selectedId} />
            </div>
          </AsyncBoundary>
        )
      }
    />
  );
}

interface SeriesListProps {
  selectedId: number | null;
  onSelect: (seriesId: number) => void;
}

/** Placeholder for the series tree, which replaces it later. */
function SeriesList({ selectedId, onSelect }: SeriesListProps) {
  const { data: tree } = useSeriesTree();

  return (
    <ul className="p-2">
      {tree.rootIds.map((id) => (
        <li key={id}>
          <button
            type="button"
            aria-pressed={id === selectedId}
            className="w-full rounded px-2 py-1 text-left hover:bg-surface-muted aria-pressed:bg-accent-soft"
            onClick={() => onSelect(id)}
          >
            {tree.getSeries(id)?.TX_DESCRIPTION}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Placeholder for the observations grid, which replaces it later. */
function ObservationsSummary({ seriesId }: { seriesId: number }) {
  const { data } = useObservations(seriesId);

  return (
    <EmptyState>{data.observations.length} monthly observations</EmptyState>
  );
}

export default App;
