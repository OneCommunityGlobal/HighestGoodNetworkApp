import { useState, useEffect, useMemo } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import axios from 'axios';
import moment from 'moment';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { ENDPOINTS } from '~/utils/URL';
import styles from './CostBreakdownChart.module.css';

const CATEGORIES = [
  { key: 'plumbing', name: 'Plumbing', color: '#0088FE' },
  { key: 'electrical', name: 'Electrical', color: '#00C49F' },
  { key: 'structural', name: 'Structural', color: '#FFBB28' },
  { key: 'mechanical', name: 'Mechanical', color: '#FF8042' },
];

const API_DATE_FORMAT = 'YYYY-MM-DD';

const formatCurrency = value =>
  `$${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

const formatChange = change => {
  if (change === null || change === undefined) return 'No prior data';
  return `${change >= 0 ? '+' : ''}${change.toFixed(1)}%`;
};

const changeClass = change => {
  if (change === null || change === undefined) return styles.neutral;
  return change >= 0 ? styles.positive : styles.negative;
};

function CostTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;
  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipTitle}>{item.name}</p>
      <p>{formatCurrency(item.value)}</p>
      <p>{item.percentage}% of total</p>
      <p className={changeClass(item.change)}>{formatChange(item.change)} vs prev period</p>
    </div>
  );
}

CostTooltip.propTypes = {
  active: PropTypes.bool,
  payload: PropTypes.arrayOf(PropTypes.object),
};

CostTooltip.defaultProps = {
  active: false,
  payload: [],
};

function CostBreakdownChart() {
  const darkMode = useSelector(state => state.theme.darkMode);

  const [projects, setProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [fromDate, setFromDate] = useState(null);
  const [toDate, setToDate] = useState(null);
  const [costData, setCostData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    axios
      .get(ENDPOINTS.BM_EXPENDITURE_COST_BREAKDOWN_PROJECTS)
      .then(({ data }) => {
        if (!cancelled) setProjects(Array.isArray(data?.data) ? data.data : []);
      })
      .catch(() => {
        if (!cancelled) setError('Failed to load projects. Please try again later.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedProject || !fromDate || !toDate) {
      setCostData(null);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    axios
      .get(ENDPOINTS.BM_EXPENDITURE_COST_BREAKDOWN(selectedProject), {
        params: {
          fromDate: moment(fromDate).format(API_DATE_FORMAT),
          toDate: moment(toDate).format(API_DATE_FORMAT),
        },
      })
      .then(({ data }) => {
        if (!cancelled) setCostData(data);
      })
      .catch(err => {
        if (cancelled) return;
        setCostData(null);
        setError(err.response?.data?.error || 'Failed to load cost data. Please try again later.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedProject, fromDate, toDate]);

  const chartData = useMemo(() => {
    if (!costData?.current) return [];
    const total = costData.currentTotal || 0;
    return CATEGORIES.map(({ key, name, color }) => ({
      name,
      color,
      value: costData.current[key] || 0,
      change: costData.categoryChanges?.[key] ?? null,
      percentage: total > 0 ? (((costData.current[key] || 0) / total) * 100).toFixed(1) : '0.0',
    })).filter(item => item.value > 0);
  }, [costData]);

  const handleFromDateChange = date => {
    setFromDate(date);
    // Keep the range valid if the new start is after the current end
    if (date && toDate && date > toDate) setToDate(null);
  };

  const selectedProjectName = projects.find(p => p.projectId === selectedProject)?.projectName;
  const textColor = darkMode ? '#ffffff' : '#333333';
  const today = new Date();

  const renderBody = () => {
    if (error) return <div className={styles.errorMessage}>{error}</div>;
    if (!selectedProject || !fromDate || !toDate) {
      return (
        <div className={styles.message}>
          Please select a project and date range to view cost breakdown data.
        </div>
      );
    }
    if (loading) return <div className={styles.message}>Loading cost breakdown data...</div>;
    if (chartData.length === 0) {
      return (
        <div className={styles.message}>
          No cost data available for the selected project and date range.
        </div>
      );
    }

    return (
      <>
        <ResponsiveContainer width="100%" height={420}>
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              innerRadius={90}
              outerRadius={135}
              paddingAngle={2}
              dataKey="value"
              nameKey="name"
              label={({ name, percentage }) => `${name}: ${percentage}%`}
              labelLine={{ stroke: textColor }}
              stroke={darkMode ? '#1b2a41' : '#ffffff'}
            >
              {chartData.map(entry => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip content={<CostTooltip />} />
            <Legend wrapperStyle={{ color: textColor }} />
            <text
              x="50%"
              y="50%"
              dy={-18}
              textAnchor="middle"
              dominantBaseline="middle"
              className={styles.centerTotal}
            >
              {formatCurrency(costData.currentTotal)}
            </text>
            <text
              x="50%"
              y="50%"
              dy={8}
              textAnchor="middle"
              dominantBaseline="middle"
              className={`${styles.centerChange} ${changeClass(costData.percentageChange)}`}
            >
              {formatChange(costData.percentageChange)}
            </text>
            <text
              x="50%"
              y="50%"
              dy={28}
              textAnchor="middle"
              dominantBaseline="middle"
              className={styles.centerCaption}
            >
              vs prev period
            </text>
          </PieChart>
        </ResponsiveContainer>

        <ul className={styles.categoryChanges}>
          {chartData.map(item => (
            <li key={item.name}>
              <span className={styles.swatch} style={{ backgroundColor: item.color }} />
              {item.name}: {formatCurrency(item.value)}{' '}
              <span className={changeClass(item.change)}>({formatChange(item.change)})</span>
            </li>
          ))}
        </ul>
        {costData.previousDateRange && (
          <p className={styles.caption}>
            Compared with {costData.previousDateRange.from} to {costData.previousDateRange.to}
          </p>
        )}
      </>
    );
  };

  return (
    <div className={`${styles.page} ${darkMode ? styles.dark : ''}`}>
      <div className={styles.container}>
        <h2 className={styles.title}>
          Actual Cost Breakdown {selectedProjectName && `for ${selectedProjectName}`} by Type of
          Expenditure
        </h2>

        <div className={styles.filters}>
          <div className={styles.filterGroup}>
            <label htmlFor="cost-breakdown-project">Project:</label>
            <select
              id="cost-breakdown-project"
              className={styles.input}
              value={selectedProject}
              onChange={e => setSelectedProject(e.target.value)}
            >
              <option value="">Select a project</option>
              {projects.map(project => (
                <option key={project.projectId} value={project.projectId}>
                  {project.projectName}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.filterGroup}>
            <label htmlFor="cost-breakdown-from">Date range:</label>
            <div className={styles.dateRange}>
              <DatePicker
                id="cost-breakdown-from"
                selected={fromDate}
                onChange={handleFromDateChange}
                selectsStart
                startDate={fromDate}
                endDate={toDate}
                maxDate={toDate || today}
                placeholderText="From"
                dateFormat="MM/dd/yyyy"
                isClearable
                className={styles.input}
                calendarClassName={darkMode ? 'cost-breakdown-dark-calendar' : ''}
              />
              <span className={styles.dateSeparator}>to</span>
              <DatePicker
                id="cost-breakdown-to"
                aria-label="To date"
                selected={toDate}
                onChange={setToDate}
                selectsEnd
                startDate={fromDate}
                endDate={toDate}
                minDate={fromDate}
                maxDate={today}
                placeholderText="To"
                dateFormat="MM/dd/yyyy"
                isClearable
                className={styles.input}
                calendarClassName={darkMode ? 'cost-breakdown-dark-calendar' : ''}
              />
            </div>
          </div>
        </div>

        <div className={styles.chartArea}>{renderBody()}</div>
      </div>
    </div>
  );
}

export default CostBreakdownChart;
