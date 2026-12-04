import React, { useEffect, useMemo, useState } from 'react';
import Select from 'react-select';
import { useSelector } from 'react-redux';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import httpService from '../../../../services/httpService';
import styles from './DistributionLaborHours.module.css';

const COLORS = ['#4f8fa8', '#3fa4b8', '#ffab91', '#ffccbb', '#c7c7c7', '#f9f3e3'];

const SWATCH_CLASSES = [
  styles.swatch0,
  styles.swatch1,
  styles.swatch2,
  styles.swatch3,
  styles.swatch4,
  styles.swatch5,
];

const UNSPECIFIED_TASK = 'Unspecified task';
// Slices below this share of the pie get no on-chart label (they would overlap);
// their percentage is still shown in the legend and tooltip.
const MIN_LABEL_PERCENT = 5;

const formatHours = value =>
  Number(value || 0).toLocaleString('en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

const formatPercent = (value, total) => (total > 0 ? ((value / total) * 100).toFixed(1) : '0.0');

const formatChartData = data => {
  const sortedData = [...data].sort((a, b) => b.value - a.value);

  const top5 = sortedData.slice(0, 5).map(({ name, value }) => ({
    name,
    value,
  }));

  const othersTotal = sortedData.slice(5).reduce((sum, item) => sum + item.value, 0);

  if (othersTotal > 0) {
    top5.push({
      name: 'Others',
      value: Number(othersTotal.toFixed(1)),
    });
  }

  return top5;
};

const CustomTooltip = ({ active, payload, total, darkMode }) => {
  if (active && payload && payload.length) {
    const { name, value } = payload[0];
    const percent = formatPercent(value, total);

    return (
      <div className={`${styles.tooltip} ${darkMode ? styles.tooltipDark : styles.tooltipLight}`}>
        <p>{name}</p>
        <p>{`Hours: ${formatHours(value)} hrs`}</p>
        <p>{`Percentage: ${percent}%`}</p>
      </div>
    );
  }

  return null;
};

export default function DistributionLaborHours() {
  const darkMode = useSelector(state => state.theme.darkMode);

  const [rawTasks, setRawTasks] = useState([]);
  const [excludeUnspecified, setExcludeUnspecified] = useState(false);
  const [filterOptions, setFilterOptions] = useState({ projects: [], members: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [dateRange, setDateRange] = useState({
    from: '',
    to: '',
  });

  const [projectFilter, setProjectFilter] = useState('');
  const [memberFilter, setMemberFilter] = useState('');
  const [filtersApplied, setFiltersApplied] = useState(false);

  const fetchData = async filters => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (filters.from && filters.to) {
        params.set('start_date', filters.from);
        params.set('end_date', filters.to);
      }
      if (filters.project) params.set('project', filters.project);
      if (filters.member) params.set('member', filters.member);
      const query = params.toString();
      const endpoint = `${process.env.REACT_APP_APIENDPOINT}/labor-hours/distribution`;
      const requestUrl = query ? `${endpoint}?${query}` : endpoint;
      const response = await httpService.get(requestUrl);
      const tasks = (response.data.distribution || []).map(item => ({
        name: item.task || UNSPECIFIED_TASK,
        value: Number(item.hours) || 0,
      }));
      setRawTasks(tasks);
      setFilterOptions(response.data.filters || { projects: [], members: [] });
    } catch (requestError) {
      setRawTasks([]);
      setError(
        requestError.response?.data?.error || 'Unable to load labor-hour data. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchData({ from: '', to: '', project: '', member: '' });
  }, []);

  const handleSubmit = async () => {
    await fetchData({
      from: dateRange.from,
      to: dateRange.to,
      project: projectFilter,
      member: memberFilter,
    });
    setFiltersApplied(true);
  };

  const filteredData = useMemo(
    () =>
      formatChartData(
        excludeUnspecified ? rawTasks.filter(task => task.name !== UNSPECIFIED_TASK) : rawTasks,
      ),
    [rawTasks, excludeUnspecified],
  );

  const totalHours = useMemo(() => filteredData.reduce((sum, item) => sum + item.value, 0), [
    filteredData,
  ]);

  const projectOptions = [
    { value: '', label: 'ALL' },
    ...filterOptions.projects.map(project => ({ value: project.id, label: project.name })),
  ];

  const memberOptions = [
    { value: '', label: 'ALL' },
    ...filterOptions.members.map(member => ({ value: member.id, label: member.name })),
  ];

  const selectedProject =
    projectOptions.find(option => option.value === projectFilter) || projectOptions[0];

  const selectedMember =
    memberOptions.find(option => option.value === memberFilter) || memberOptions[0];

  const menuPortalTarget = typeof document !== 'undefined' ? document.body : null;

  const selectStyles = {
    menuPortal: base => ({
      ...base,
      zIndex: 9999,
    }),
    menu: base => ({
      ...base,
      zIndex: 9999,
    }),
  };

  return (
    <div className={styles.container}>
      <div className={styles.content}>
        <h3 className={styles.title}>Distribution of Labor Hours</h3>

        <div className={styles.filtersSection}>
          <div className={styles.filterRow}>
            <div className={styles.filterGroup}>
              <label htmlFor="labor-from-date">From</label>
              <input
                id="labor-from-date"
                type="date"
                value={dateRange.from}
                max={dateRange.to || undefined}
                onChange={e => {
                  const newFrom = e.target.value;

                  setDateRange(previous => ({
                    from: newFrom,
                    to: previous.to && newFrom && newFrom > previous.to ? '' : previous.to,
                  }));

                  setFiltersApplied(false);
                }}
              />
            </div>

            <div className={styles.filterGroup}>
              <label htmlFor="labor-to-date">To</label>
              <input
                id="labor-to-date"
                type="date"
                value={dateRange.to}
                min={dateRange.from || undefined}
                onChange={e => {
                  const newTo = e.target.value;

                  setDateRange(previous => ({
                    from: previous.from && newTo && newTo < previous.from ? '' : previous.from,
                    to: newTo,
                  }));

                  setFiltersApplied(false);
                }}
              />
            </div>

            <div className={styles.filterGroup}>
              <label htmlFor="project-filter">Project</label>
              <Select
                inputId="project-filter"
                options={projectOptions}
                value={selectedProject}
                onChange={option => {
                  setProjectFilter(option?.value || '');
                  setFiltersApplied(false);
                }}
                className={styles.selectContainer}
                classNamePrefix="labor-hours-select"
                menuPortalTarget={menuPortalTarget}
                menuPosition="fixed"
                styles={selectStyles}
                isSearchable={false}
              />
            </div>

            <div className={styles.filterGroup}>
              <label htmlFor="member-filter">Member</label>
              <Select
                inputId="member-filter"
                options={memberOptions}
                value={selectedMember}
                onChange={option => {
                  setMemberFilter(option?.value || '');
                  setFiltersApplied(false);
                }}
                className={styles.selectContainer}
                classNamePrefix="labor-hours-select"
                menuPortalTarget={menuPortalTarget}
                menuPosition="fixed"
                styles={selectStyles}
                isSearchable={false}
              />
            </div>
          </div>

          <div className={styles.submitSection}>
            <button
              className={styles.button}
              type="button"
              onClick={handleSubmit}
              disabled={loading}
            >
              {loading ? 'Loading...' : 'Submit'}
            </button>

            {filtersApplied && <span className={styles.appliedMessage}>Filters applied</span>}
          </div>

          <label htmlFor="labor-exclude-unspecified" className={styles.toggle}>
            <input
              id="labor-exclude-unspecified"
              type="checkbox"
              checked={excludeUnspecified}
              onChange={e => setExcludeUnspecified(e.target.checked)}
            />
            Exclude unspecified
          </label>
        </div>

        <div className={styles.visualizationSection}>
          {(error || filteredData.length === 0) && (
            <div className={styles.noData} role={error ? 'alert' : undefined}>
              {error || 'No labor-hour data found for the selected filters.'}
            </div>
          )}
          {!error && filteredData.length > 0 && (
            <div className={styles.visualizationContent}>
              <div className={styles.legend}>
                {filteredData.map((entry, index) => (
                  <div key={entry.name} className={styles.legendItem}>
                    <span
                      className={`${styles.colorBox} ${
                        SWATCH_CLASSES[index % SWATCH_CLASSES.length]
                      }`}
                    />

                    <span
                      className={`${styles.legendText} ${darkMode ? styles.legendTextDark : ''}`}
                    >
                      {`${entry.name}: ${formatHours(entry.value)} hrs (${formatPercent(
                        entry.value,
                        totalHours,
                      )}%)`}
                    </span>
                  </div>
                ))}
              </div>

              <div className={styles.pieChartContainer}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={filteredData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={92}
                      labelLine={false}
                      label={({ x, y, value }) => {
                        if (totalHours <= 0 || (value / totalHours) * 100 < MIN_LABEL_PERCENT) {
                          return null;
                        }
                        return (
                          <text
                            x={x}
                            y={y}
                            fill={darkMode ? '#fff' : '#111827'}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize={13}
                            fontWeight="700"
                            stroke={darkMode ? '#1f2937' : '#fff'}
                            strokeWidth={0.5}
                            paintOrder="stroke"
                          >
                            {`${formatPercent(value, totalHours)}%`}
                          </text>
                        );
                      }}
                    >
                      {filteredData.map((entry, index) => (
                        <Cell
                          key={`cell-${entry.name}`}
                          fill={COLORS[index % COLORS.length]}
                          stroke={darkMode ? '#334155' : '#fff'}
                          strokeWidth={1}
                        />
                      ))}
                    </Pie>

                    <Tooltip content={<CustomTooltip total={totalHours} darkMode={darkMode} />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
