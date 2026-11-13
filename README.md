# John Galt Solutions - UI-Dev-Test : Mikhail Radziukevich

A React app that shows the series of the assignment data as a parent/child tree and, for the selected series, its monthly observations (Sales, Demand, Supply) in an editable grid. Cells listed in `tblLockedPeriods.json` are read-only. Edits are kept in memory and are not saved.

![The series tree on the left and the observations grid of the selected series on the right, with one edited cell and the locked Sales cells](docs/screenshot.png)

## Getting started

Requirements: Node.js 22.12 or newer (tested on Node 24) and npm 10 or newer.

```bash
npm install
npm run dev
```

Then open the URL that Vite prints, by default http://localhost:5173.

## Scripts

| Script                 | What it does                                            |
| ---------------------- | ------------------------------------------------------- |
| `npm run dev`          | Starts the dev server with hot reload.                  |
| `npm run build`        | Type-checks and builds the production bundle to `dist`. |
| `npm run preview`      | Serves the production build locally.                    |
| `npm test`             | Runs all tests once (Vitest, jsdom).                    |
| `npm run test:watch`   | Runs the tests in watch mode.                           |
| `npm run typecheck`    | Type-checks without building.                           |
| `npm run lint`         | Lints with oxlint; warnings fail the run.               |
| `npm run format`       | Formats the code with Prettier.                         |
| `npm run format:check` | Checks the formatting without changing files.           |

`npm run build` warns that some chunks are larger than 500 kB. Those chunks are the bundled JSON data (the observations chunk is 3 MB, 341 kB gzipped), which a real API would not ship; see [Moving to a real API](#moving-to-a-real-api).

## Using the app

- **Tree.** Click a row or move with the arrow keys to select a series; selection follows the focus. Click the chevron, press Left/Right, or press Enter to collapse or expand a parent. Only the two countries are expanded at start.
- **Grid.** Click a cell, or press Enter or F2, to edit it; typing a digit also starts editing with that digit. Enter saves and moves down, Tab saves and moves right, Escape cancels, and clicking elsewhere saves. Arrow keys, Home/End and Ctrl+Home/End move between cells.
- **Values.** Only non-negative numbers are accepted. An empty cell means no value and is shown as a gray `NULL`.
- **Edits.** Edited cells are highlighted, with the original value in the tooltip. Typing the original value back removes the edit. **Reset changes (N)** in the header discards all edits.
- **Locks.** Locked cells are gray with a lock icon. They can be focused but not edited.
- The panel divider can be dragged; the panel sizes are remembered in `localStorage`.

## Architecture

```mermaid
flowchart LR
  json["JSON files<br/>src/data"] --> repo["SeriesRepository<br/>src/repository"]
  domain["Indexes and types<br/>src/domain"] --> repo
  repo --> query["TanStack Query<br/>(cache, Suspense)"]
  query --> ui["Tree and grid<br/>src/components"]
  edits["Edits overlay<br/>src/edits (Zustand)"] <--> ui
```

- **`src/domain`**: typed models of the four tables and pure functions that index them once: `buildSeriesTree` (children and parent by id, siblings sorted naturally, so S3 comes before S1040), `indexObservations` (rows grouped by series and sorted by period) and `buildLockIndex` (a `Set` of locked cell keys). No React here; covered by unit tests.
- **`src/repository`**: `SeriesRepository` is the only way the UI reads data, with two methods, `getSeriesTree()` and `getObservations(seriesId)`. The JSON implementation builds the indexes once and caches them. The hooks `useSeriesTree` and `useObservations` wrap the repository in TanStack Query `useSuspenseQuery`; loading and errors are handled by `AsyncBoundary` (Suspense plus an error boundary with a Retry button).
- **`src/edits`**: a Zustand store with the edits as an overlay keyed by `series|period|column`. The source data is never changed. Each cell subscribes to its own key, so editing one cell re-renders only that cell.
- **`src/components`**: `SeriesTree` (Headless Tree), `ObservationsGrid` (TanStack Table), `QuantityCell` (display and editor, using `react-number-format`), and the two-panel `AppLayout` (`react-resizable-panels`). Styling is Tailwind CSS with semantic color tokens in `src/index.css`.

Every step was done as a separate commit; `git log` shows the history.

## Scalability and performance

The JSON files are small (598 series, 21,528 observations, 5,980 locks), but the app is built so that larger data and a real backend need little change.

- **Indexes built once.** Each table is indexed in a single pass when it loads. After that, finding the children of a node, the observations of a series, or whether a cell is locked is an O(1) lookup, not a scan of the whole table.
- **Lazy loading.** The series and hierarchy tables, needed for the first render, ship with the app. Observations and locks are loaded with a dynamic `import()`, so they are separate chunks downloaded only when the first series is opened.
- **Virtualized tree and grid.** Both use `@tanstack/react-virtual`, so only the rows in view (plus a small overscan) are in the DOM. A parent with 335 children, or a series with years of monthly data, renders as fast as a small one.
- **Cheap edits.** Edits live in an overlay, not in a copy of the data. Per-cell store selectors keep a keystroke from re-rendering the grid.
- **Smooth selection.** Holding an arrow key in the tree loads only the series where it stops (selection is debounced by 150 ms), and the previous grid stays on screen, dimmed, while the next one loads (`useDeferredValue`).

### Moving to a real API

Components and hooks never touch the JSON files; they only see `SeriesRepository`. Reading from a server means writing an HTTP implementation of its two methods and passing it instead of `createSeriesRepository()` in `src/main.tsx`. TanStack Query already provides caching, request de-duplication and retry. New work would be needed for:

- loading tree children on demand when a level is too large to send at once (Headless Tree has an async data loader);
- saving edits with a `useMutation`, with the server checking locks and handling conflicting changes;
- a refetch policy, since data from a server can change while the app is open.

## Assumptions

- Parent series (countries and customers) show their own observations from the file; they are not totals of their children.
- A missing quantity in `tblObservations.json` is a NULL: it is shown as `NULL` and an emptied cell becomes NULL.
- Values are shown with 2 decimals and thousands separators; the source values carry float noise beyond that.
- `TX_OPINION` in `tblLockedPeriods.json` names the locked column. The data only locks Sales, but a lock on Demand or Supply works too.
- Period is the row key and the key of the locks, so it is read-only.
- Edits are kept in memory for the life of the page: they survive switching series and are lost on reload. Nothing is saved, as the brief allows.

## Limitations and next steps

- **No saving.** Edits are lost on reload. Next: persist them through the repository (see above), or keep a draft in `localStorage`.
- **No totals.** Parents do not aggregate their children. Next: an optional roll-up column or row if the business needs it.
- **No tree search.** Next: a filter box that expands the matching branches.
- **Desktop and light theme only.** Next: a narrow layout and a dark theme; the colors are already semantic tokens, so a dark theme is mostly new token values.
- **No end-to-end tests.** Unit and React Testing Library tests cover the data layer, the store and the components. Next: a few Playwright tests in a real browser, where virtualization and focus behave as in production.
