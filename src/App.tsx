import { useDebouncedValue } from '@tanstack/react-pacer';
import clsx from 'clsx';
import { useDeferredValue, useState } from 'react';
import { AppLayout } from './components/AppLayout.tsx';
import { AsyncBoundary } from './components/AsyncBoundary.tsx';
import { EmptyState } from './components/EmptyState.tsx';
import { ObservationsGrid } from './components/ObservationsGrid.tsx';
import { ResetChangesButton } from './components/ResetChangesButton.tsx';
import { SeriesTree } from './components/SeriesTree.tsx';
import type { Series } from './domain/index.ts';
import { createEditsStore, EditsContext } from './edits/index.ts';
import { useObservations, useSeriesTree } from './repository/index.ts';

/**
 * How long the selection must rest before its observations load. Holding an
 * arrow key in the tree then loads only the series it stops on.
 */
const SELECTION_DEBOUNCE_MS = 150;

function App() {
  const [selected, setSelected] = useState<Series | null>(null);
  // The first change after a pause applies at once, so a click is not delayed.
  const [settled] = useDebouncedValue(selected, {
    wait: SELECTION_DEBOUNCE_MS,
    leading: true,
  });
  // The tree shows the new selection at once, while the content pane renders
  // the settled one, deferred: it keeps the previous series on screen while
  // the next one loads, instead of falling back to the loading message.
  const shown = useDeferredValue(settled);
  const isSwitching = shown !== selected;
  // Cell edits live as long as the app, so they survive switching series.
  const [editsStore] = useState(createEditsStore);

  return (
    <EditsContext value={editsStore}>
      <AppLayout
        actions={<ResetChangesButton />}
        navigator={
          <AsyncBoundary
            loadingMessage="Loading series…"
            errorMessage="Could not load series"
          >
            <SeriesNavigator
              selectedId={selected?.KY_ID ?? null}
              onSelect={setSelected}
            />
          </AsyncBoundary>
        }
        content={
          shown === null ? (
            <EmptyState>Select a series</EmptyState>
          ) : (
            <AsyncBoundary
              loadingMessage="Loading observations…"
              errorMessage="Could not load observations"
              resetKeys={[shown.KY_ID]}
            >
              <div
                aria-busy={isSwitching}
                className={clsx(
                  'h-full transition-opacity',
                  isSwitching && 'opacity-50'
                )}
              >
                <SeriesDetails series={shown} />
              </div>
            </AsyncBoundary>
          )
        }
      />
    </EditsContext>
  );
}

interface SeriesNavigatorProps {
  selectedId: number | null;
  onSelect: (series: Series) => void;
}

/** Loads the series tree and reports the selected series as a whole row. */
function SeriesNavigator({ selectedId, onSelect }: SeriesNavigatorProps) {
  const { data: tree } = useSeriesTree();

  function handleSelect(seriesId: number) {
    const series = tree.getSeries(seriesId);
    if (series) {
      onSelect(series);
    }
  }

  return (
    <SeriesTree tree={tree} selectedId={selectedId} onSelect={handleSelect} />
  );
}

/** Description of the series above the grid of its monthly observations. */
function SeriesDetails({ series }: { series: Series }) {
  const { data } = useObservations(series.KY_ID);

  return (
    <section className="flex h-full flex-col">
      <h2 className="border-b border-border px-4 py-3 font-semibold">
        {series.TX_DESCRIPTION}
      </h2>
      {data.observations.length === 0 ? (
        <EmptyState>No observations</EmptyState>
      ) : (
        // A new key per series starts the grid scrolled to the top.
        <ObservationsGrid key={series.KY_ID} data={data} />
      )}
    </section>
  );
}

export default App;
