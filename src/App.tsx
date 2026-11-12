import clsx from 'clsx';
import { useDeferredValue, useState } from 'react';
import { AppLayout } from './components/AppLayout.tsx';
import { AsyncBoundary } from './components/AsyncBoundary.tsx';
import { EmptyState } from './components/EmptyState.tsx';
import { SeriesTree } from './components/SeriesTree.tsx';
import { useObservations, useSeriesTree } from './repository/index.ts';

function App() {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  // The tree shows the new selection at once, while the content pane renders
  // the deferred one: it keeps the previous series on screen while the next
  // one loads, instead of falling back to the loading message.
  const shownId = useDeferredValue(selectedId);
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
              <ObservationsSummary seriesId={shownId} />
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

/** Placeholder for the observations grid, which replaces it later. */
function ObservationsSummary({ seriesId }: { seriesId: number }) {
  const { data } = useObservations(seriesId);

  return (
    <EmptyState>{data.observations.length} monthly observations</EmptyState>
  );
}

export default App;
