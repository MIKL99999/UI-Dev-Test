import { useDebouncedValue } from '@tanstack/react-pacer';
import clsx from 'clsx';
import { useDeferredValue, useState } from 'react';
import { AppLayout } from './components/AppLayout.tsx';
import { AsyncBoundary } from './components/AsyncBoundary.tsx';
import { EmptyState } from './components/EmptyState.tsx';
import { ObservationsGrid } from './components/ObservationsGrid.tsx';
import { SeriesTree } from './components/SeriesTree.tsx';
import { useObservations, useSeriesTree } from './repository/index.ts';

/**
 * How long the selection must rest before its observations load. Holding an
 * arrow key in the tree then loads only the series it stops on.
 */
const SELECTION_DEBOUNCE_MS = 150;

function App() {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  // The first change after a pause applies at once, so a click is not delayed.
  const [settledId] = useDebouncedValue(selectedId, {
    wait: SELECTION_DEBOUNCE_MS,
    leading: true,
  });
  // The tree shows the new selection at once, while the content pane renders
  // the settled one, deferred: it keeps the previous series on screen while
  // the next one loads, instead of falling back to the loading message.
  const shownId = useDeferredValue(settledId);
  const isSwitching = shownId !== selectedId;

  return (
    <AppLayout
      navigator={
        <AsyncBoundary
          loadingMessage="Loading series…"
          errorMessage="Could not load series"
        >
          <SeriesNavigator selectedId={selectedId} onSelect={setSelectedId} />
        </AsyncBoundary>
      }
      content={
        shownId === null ? (
          <EmptyState>Select a series</EmptyState>
        ) : (
          <AsyncBoundary
            loadingMessage="Loading observations…"
            errorMessage="Could not load observations"
            resetKeys={[shownId]}
          >
            <div
              aria-busy={isSwitching}
              className={clsx(
                'h-full transition-opacity',
                isSwitching && 'opacity-50'
              )}
            >
              <SeriesDetails seriesId={shownId} />
            </div>
          </AsyncBoundary>
        )
      }
    />
  );
}

interface SeriesNavigatorProps {
  selectedId: number | null;
  onSelect: (seriesId: number) => void;
}

function SeriesNavigator(props: SeriesNavigatorProps) {
  const { data: tree } = useSeriesTree();
  return <SeriesTree tree={tree} {...props} />;
}

/** Description of the series above the grid of its monthly observations. */
function SeriesDetails({ seriesId }: { seriesId: number }) {
  // The navigator has already loaded the tree, so this reads the cache.
  const { data: tree } = useSeriesTree();
  const { data } = useObservations(seriesId);

  return (
    <section className="flex h-full flex-col">
      <h2 className="border-b border-border px-4 py-3 font-semibold">
        {tree.getSeries(seriesId)?.TX_DESCRIPTION}
      </h2>
      {data.observations.length === 0 ? (
        <EmptyState>No observations</EmptyState>
      ) : (
        // A new key per series starts the grid scrolled to the top.
        <ObservationsGrid key={seriesId} data={data} />
      )}
    </section>
  );
}

export default App;
