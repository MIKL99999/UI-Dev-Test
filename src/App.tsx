import { useState } from 'react';
import { useObservations, useSeriesTree } from './repository/index.ts';

function App() {
  const tree = useSeriesTree();
  const [selectedId, setSelectedId] = useState<number | null>(null);

  if (tree.isError) {
    return <p role="alert">Could not load series: {tree.error.message}</p>;
  }
  if (!tree.data) {
    return <p role="status">Loading series…</p>;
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
  const observations = useObservations(seriesId);

  if (observations.isLoading) {
    return <p role="status">Loading observations…</p>;
  }
  if (observations.isError) {
    return (
      <p role="alert">
        Could not load observations: {observations.error.message}
      </p>
    );
  }
  if (!observations.data) {
    return <p>Select a series</p>;
  }
  return <p>{observations.data.observations.length} monthly observations</p>;
}

export default App;
