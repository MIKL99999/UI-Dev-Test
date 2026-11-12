import { useState } from 'react';
import { useObservations, useSeriesTree } from './repository/index.ts';

function App() {
  const tree = useSeriesTree();
  const [selectedId, setSelectedId] = useState<number | null>(null);

  if (tree.status === 'loading' || tree.status === 'idle') {
    return <p role="status">Loading series…</p>;
  }
  if (tree.status === 'error') {
    return <p role="alert">Could not load series: {tree.error.message}</p>;
  }

  return (
    <div>
      Series:
      <ul>
        {tree.data.rootIds.map((id) => (
          <li key={id}>
            <button type="button" onClick={() => setSelectedId(id)}>
              {tree.data.getSeries(id)?.TX_DESCRIPTION}
            </button>
          </li>
        ))}
      </ul>
      <ObservationsSummary seriesId={selectedId} />
    </div>
  );
}

/** Placeholder for the observations grid, which replaces it later. */
function ObservationsSummary({ seriesId }: { seriesId: number | null }) {
  const result = useObservations(seriesId);

  switch (result.status) {
    case 'idle':
      return <p>Select a series</p>;
    case 'loading':
      return <p role="status">Loading observations…</p>;
    case 'error':
      return (
        <p role="alert">Could not load observations: {result.error.message}</p>
      );
    case 'success':
      return <p>{result.data.observations.length} monthly observations</p>;
  }
}

export default App;
