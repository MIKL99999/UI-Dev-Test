import { useState, useTransition } from 'react';
import { AsyncBoundary } from './components/AsyncBoundary.tsx';
import { useObservations, useSeriesTree } from './repository/index.ts';

function App() {
  return (
    <AsyncBoundary
      loadingMessage="Loading series…"
      errorMessage="Could not load series"
    >
      <SeriesBrowser />
    </AsyncBoundary>
  );
}

function SeriesBrowser() {
  const { data: tree } = useSeriesTree();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  // Selecting inside a transition keeps the previous series on screen while
  // the next one loads, instead of falling back to the loading message.
  const [isSwitching, startTransition] = useTransition();

  return (
    <div>
      Series:
      <ul>
        {tree.rootIds.map((id) => (
          <li key={id}>
            <button
              type="button"
              onClick={() => startTransition(() => setSelectedId(id))}
            >
              {tree.getSeries(id)?.TX_DESCRIPTION}
            </button>
          </li>
        ))}
      </ul>
      {selectedId === null ? (
        <p>Select a series</p>
      ) : (
        <AsyncBoundary
          loadingMessage="Loading observations…"
          errorMessage="Could not load observations"
          resetKeys={[selectedId]}
        >
          <div aria-busy={isSwitching} style={{ opacity: isSwitching ? 0.5 : 1 }}>
            <ObservationsSummary seriesId={selectedId} />
          </div>
        </AsyncBoundary>
      )}
    </div>
  );
}

/** Placeholder for the observations grid, which replaces it later. */
function ObservationsSummary({ seriesId }: { seriesId: number }) {
  const { data } = useObservations(seriesId);

  return <p>{data.observations.length} monthly observations</p>;
}

export default App;
