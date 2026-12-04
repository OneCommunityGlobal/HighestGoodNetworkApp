import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useHistory } from 'react-router-dom';
import {
  DEFAULT_KPI_TREND_DAYS,
  KPI_END_PARAM,
  KPI_START_PARAM,
  KPI_TREND_PARAM,
  updateDashboardQuery,
  validateKpiFilters,
} from '../dashboardQuery';

function KpiFilters({ applied, darkMode, reportApplied }) {
  const history = useHistory();
  const [startDate, setStartDate] = useState(applied.startDate);
  const [endDate, setEndDate] = useState(applied.endDate);
  const [trendDays, setTrendDays] = useState(applied.trendDays);
  const [error, setError] = useState('');

  useEffect(() => {
    setStartDate(applied.startDate);
    setEndDate(applied.endDate);
    setTrendDays(applied.trendDays);
    setError('');
  }, [applied.startDate, applied.endDate, applied.trendDays, applied.error]);

  const apply = event => {
    event.preventDefault();
    const problem = validateKpiFilters({ startDate, endDate, trendDays });
    if (problem) {
      setError(problem);
      return;
    }
    setError('');
    updateDashboardQuery(history, {
      [KPI_START_PARAM]: startDate ? [startDate] : [],
      [KPI_END_PARAM]: endDate ? [endDate] : [],
      [KPI_TREND_PARAM]: trendDays === DEFAULT_KPI_TREND_DAYS ? [] : [String(trendDays)],
    });
  };

  const reset = () => {
    setStartDate('');
    setEndDate('');
    setTrendDays(DEFAULT_KPI_TREND_DAYS);
    setError('');
    updateDashboardQuery(history, {
      [KPI_START_PARAM]: [],
      [KPI_END_PARAM]: [],
      [KPI_TREND_PARAM]: [],
    });
  };

  const inputStyle = darkMode
    ? { backgroundColor: '#2a3f5f', color: '#fff', colorScheme: 'dark' }
    : undefined;
  return (
    <form onSubmit={apply} className={darkMode ? 'text-light' : ''}>
      <fieldset>
        <legend className="h6">KPI reporting filters</legend>
        <div className="d-flex flex-wrap justify-content-center align-items-end">
          <label className="mx-2 mb-2">
            Start date
            <input
              className="form-control"
              type="date"
              value={startDate}
              onChange={event => setStartDate(event.target.value)}
              style={inputStyle}
            />
          </label>
          <label className="mx-2 mb-2">
            End date
            <input
              className="form-control"
              type="date"
              value={endDate}
              onChange={event => setEndDate(event.target.value)}
              style={inputStyle}
            />
          </label>
          <label className="mx-2 mb-2">
            Trend window
            <select
              className="form-control"
              value={trendDays}
              onChange={event => setTrendDays(Number(event.target.value))}
              style={inputStyle}
            >
              <option value={7}>7 days</option>
              <option value={30}>30 days</option>
              <option value={90}>90 days</option>
            </select>
          </label>
          <button type="submit" className="btn btn-secondary mx-1 mb-2">
            Apply KPI filters
          </button>
          <button type="button" className="btn btn-secondary mx-1 mb-2" onClick={reset}>
            Reset KPI filters
          </button>
        </div>
      </fieldset>
      {(error || applied.error) && <p role="alert">{error || applied.error}</p>}
      <p>
        The default trend window is 30 days.{' '}
        {reportApplied
          ? 'Available KPI reports use the applied reporting period.'
          : 'KPI filters are saved in the URL but are not yet applied to the displayed snapshot.'}
      </p>
    </form>
  );
}

KpiFilters.propTypes = {
  applied: PropTypes.shape({
    startDate: PropTypes.string.isRequired,
    endDate: PropTypes.string.isRequired,
    trendDays: PropTypes.oneOf([7, 30, 90]).isRequired,
    error: PropTypes.string.isRequired,
  }).isRequired,
  darkMode: PropTypes.bool.isRequired,
  reportApplied: PropTypes.bool,
};

export default KpiFilters;
