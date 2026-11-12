import dataSeries from './data/tblSeries.json';
import dataHierarchy from './data/tblHierarchy.json';

const rootSeriesIds = new Set(
  dataHierarchy
    .filter((link) => link.FK_PARENT_SERIES === 0)
    .map((link) => link.FK_SERIES)
);

const rootSeries = dataSeries.filter((series) =>
  rootSeriesIds.has(series.KY_ID)
);

function App() {
  return (
    <div>
      Series:
      <ul>
        {rootSeries.map((series) => (
          <li key={series.KY_ID}>{series.TX_DESCRIPTION}</li>
        ))}
      </ul>
    </div>
  );
}

export default App;