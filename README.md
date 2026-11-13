# John Galt Solutions - UI-Dev-Test : Mikhail Radziukevich

A React app that shows the series of the assignment data as a parent/child tree and, for the selected series, its monthly observations (Sales, Demand, Supply) in an editable grid. Cells listed in `tblLockedPeriods.json` are read-only.

![The series tree on the left and the observations grid of the selected series on the right, with one edited cell and the locked Sales cells](docs/screenshot.png)

## Getting started

Requirements: Node.js 20.19+ or 22.12+, the minimum for Vite 8 (tested on Node 24).

```bash
npm install
npm run dev
```

Then open the URL that Vite prints, by default http://localhost:5173.

## Scripts

| Script              | What it does                                                   |
| ------------------- | -------------------------------------------------------------- |
| `npm run dev`       | Starts the dev server with hot reload.                         |
| `npm run build`     | Type-checks and builds the production bundle to `dist`.        |
| `npm run preview`   | Serves the production build locally.                           |
| `npm test`          | Runs all tests once (Vitest); `test:watch` keeps them running. |
| `npm run typecheck` | Type-checks without building.                                  |
| `npm run lint`      | Lints with oxlint; `format` and `format:check` run Prettier.   |

The build warns about two chunks over 500 kB: the observations data (3.1 MB, 341 kB gzipped), which is loaded lazily, and the main bundle with the app, its libraries and the two small tables (537 kB, 142 kB gzipped).

## Using the app

- **Tree.** Click a row or move with the arrow keys to select a series; selection follows the focus. Click the chevron, press Left/Right, or press Enter to collapse or expand a parent.
- **Grid.** Click a cell, or press Enter or F2, to edit it; typing a digit also starts editing. Enter saves and moves down, Tab saves and moves right, Escape cancels, and clicking elsewhere saves. Arrow keys, Home/End and Ctrl+Home/End move between cells.
- **Edits.** Only non-negative numbers are accepted. Edited cells are highlighted, with the original value in the tooltip; typing the original back removes the edit. **Reset changes (N)** discards all edits.
- **Locks.** Locked cells are gray with a lock icon. They can be focused but not edited.

## Architecture

```mermaid
flowchart LR
  json["JSON files<br/>src/data"] --> repo["SeriesRepository<br/>src/repository"]
  domain["Indexes and types<br/>src/domain"] --> repo
  repo --> query["TanStack Query<br/>(cache, Suspense)"]
  query --> ui["Tree and grid<br/>src/components"]
  edits["Edits overlay<br/>src/edits (Zustand)"] <--> ui
```

- **`src/domain`**: typed models of the four tables and pure, unit-tested functions that index them: the tree, observations by series, and locks.
- **`src/repository`**: `SeriesRepository`, the only way the UI reads data, and the hooks `useSeriesTree` and `useObservations` (TanStack Query with Suspense; `AsyncBoundary` shows loading, errors and a Retry button).
- **`src/edits`**: a Zustand store with the edits as an overlay keyed by series, period and column. The source data is never changed.
- **`src/components`**: `SeriesTree` (Headless Tree), `ObservationsGrid` (TanStack Table), `QuantityCell` (display and editor) and the resizable two-panel `AppLayout`, styled with Tailwind CSS.

Every step was done as a separate commit; `git log` shows the history.

## Scalability and performance

The JSON files are small (598 series, 21,528 observations, 5,980 locks), but the app is built so that larger data and a real backend need little change.

- **Indexes built once.** Each table is indexed in a single pass when it loads. After that, finding the children of a node, the observations of a series, or whether a cell is locked is an O(1) lookup, not a scan of the whole table.
- **Lazy loading.** The series and hierarchy tables, needed for the first render, ship with the app. Observations and locks are loaded with a dynamic `import()`, so they are separate chunks downloaded only when the first series is opened.
- **Virtualized tree and grid.** Both use `@tanstack/react-virtual`, so only the rows in view (plus a small overscan) are in the DOM. A parent with 335 children, or a series with years of monthly data, renders as fast as a small one.
- **Cheap edits.** Edits live in an overlay, not in a copy of the data. Each cell subscribes to its own edit, so a keystroke re-renders one cell, not the grid.
- **Smooth selection.** Selection is debounced by 150 ms: while an arrow key is held in the tree, the first series and the one where it stops load, and those in between are skipped. The previous grid stays on screen, dimmed, while the next one loads (`useDeferredValue`).

### Moving to a real API

Components and hooks never touch the JSON files; they only see `SeriesRepository`. Reading from a server means writing an HTTP implementation of its two methods and passing it instead of `createSeriesRepository()` in `src/main.tsx`. TanStack Query already provides caching, request de-duplication and retry. New work would be needed for:

- loading tree children on demand when a level is too large to send at once (Headless Tree has an async data loader);
- saving edits with a `useMutation`, with the server checking locks and handling conflicting changes;
- a refetch policy, since data from a server can change while the app is open.

## Assumptions

- Parent series (countries and customers) show their own observations from the file; they are not totals of their children.
- A missing quantity in `tblObservations.json` is a NULL: it is shown as a gray `NULL`, and an emptied cell becomes NULL.
- Values are shown with 2 decimals and thousands separators; the source values carry float noise beyond that.
- `TX_OPINION` in `tblLockedPeriods.json` names the locked column. The data only locks Sales, but a lock on Demand or Supply works too.
- Period is the row key and the key of the locks, so it is read-only.
- Edits are kept in memory for the life of the page: they survive switching series and are lost on reload. Nothing is saved, as the brief allows.

## Limitations and next steps

- **Saving edits:** through the repository (see [Moving to a real API](#moving-to-a-real-api)), or as a draft in `localStorage`.
- **Totals:** an optional roll-up of children into parents, if the business needs it.
- **Tree search:** a filter box that expands the matching branches.
- **Mobile and dark theme:** the app is desktop-only with a light theme; the colors are semantic tokens, so a dark theme is mostly new token values.
- **End-to-end tests:** unit and React Testing Library tests cover the data layer, the store and the components; a few Playwright tests would check virtualization and focus in a real browser.
