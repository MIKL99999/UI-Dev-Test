import { useState } from 'react';
import { useObservations, useSeriesTree } from './repository/index.ts';

function App() {
  const tree = useSeriesTree();
  const [selectedId, setSelectedId] = useState<number | null>(null);

  if (tree.isPending) {
    return <p role="status">Loading series…</p>;
  }
  if (tree.isError) {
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

  if (seriesId === null) {
    return <p>Select a series</p>;
  }
  if (result.isPending) {
    return <p role="status">Loading observations…</p>;
  }
  if (result.isError) {
    return (
      <p role="alert">Could not load observations: {result.error.message}</p>
    );
  }
  return <p>{result.data.observations.length} monthly observations</p>;
}

export default App;
