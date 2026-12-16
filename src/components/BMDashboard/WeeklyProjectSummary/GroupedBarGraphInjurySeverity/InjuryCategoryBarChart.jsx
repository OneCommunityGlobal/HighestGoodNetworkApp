import { useCallback, useEffect, useState, useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  LabelList,
  ResponsiveContainer,
} from 'recharts';
import Select from 'react-select';
import DatePicker from 'react-datepicker';

import styles from './InjuryCategoryBarChart.module.css';
import { useDispatch, useSelector } from 'react-redux';
import {
  fetchInjuryData,
  fetchSeverities,
  fetchInjuryTypes,
  fetchInjuryProjects,
} from '../../../../actions/bmdashboard/injuryActions';
import 'react-datepicker/dist/react-datepicker.css';
// YYYY-MM-DD (no tz shift)
const toYMD = d =>
  d instanceof Date && !isNaN(d)
    ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate(),
      ).padStart(2, '0')}`
    : '';

// Projects are identified by their trimmed, lower-cased name, matching how the API groups them.
// Project IDs can't be used: legacy injury rows reuse one projectId across different project
// names, and the API returns each name's IDs in no fixed order.
const toProjectKey = name =>
  String(name ?? '')
    .trim()
    .toLowerCase();
const UNKNOWN_PROJECT_KEY = 'unknown';

function InjuryCategoryBarChart() {
  const dispatch = useDispatch();

  const {
    data: rawData = [],
    loading,
    error,
    projects: injuryProjects = [],
    severities = [],
    injuryTypes = [],
  } = useSelector(state => state.bmInjury || {});
  const darkMode = useSelector(state => state.theme?.darkMode);

  const [projectNameFilter, setProjectNameFilter] = useState([]);
  const [severityFilter, setSeverityFilter] = useState([]);
  const [injuryTypeFilter, setInjuryTypeFilter] = useState([]);
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);
  const [unfilteredProjectKeys, setUnfilteredProjectKeys] = useState([]);

  // ✅ NEW: key to force Recharts remount when needed (fixes "renders only on hover")
  const [chartKey, setChartKey] = useState(0);

  useEffect(() => {
    dispatch(fetchSeverities());
    dispatch(fetchInjuryTypes());
  }, [dispatch]);

  useEffect(() => {
    const params = {
      startDate: toYMD(startDate),
      endDate: toYMD(endDate),
      severities: severityFilter.map(s => s.value).join(','),
      types: injuryTypeFilter.map(t => t.value).join(','),
    };
    dispatch(fetchInjuryProjects(params));
  }, [dispatch, startDate, endDate, severityFilter, injuryTypeFilter]);

  const data = Array.isArray(rawData) ? rawData : [];
  const projects = Array.isArray(injuryProjects) ? injuryProjects : [];
  const sevList = Array.isArray(severities) ? severities : [];
  const typeList = Array.isArray(injuryTypes) ? injuryTypes : [];
  const hasProjectListFilters =
    severityFilter.length > 0 || injuryTypeFilter.length > 0 || startDate || endDate;

  const projectKeys = useMemo(
    () => Array.from(new Set(projects.map(p => toProjectKey(p?.name)).filter(Boolean))),
    [projects],
  );

  useEffect(() => {
    if (!hasProjectListFilters && projectKeys.length) {
      // Remember the full project set so colors stay the same while filters are applied.
      setUnfilteredProjectKeys(projectKeys);
    }
  }, [hasProjectListFilters, projectKeys]);

  // Display label for each project key, from the project list first, then the chart rows.
  const projectLabelByKey = useMemo(() => {
    const labels = new Map();
    const addLabel = name => {
      const label = String(name ?? '').trim();
      const key = toProjectKey(label);
      if (key && !labels.has(key)) labels.set(key, label);
    };
    for (const p of projects) addLabel(p?.name);
    for (const r of data) addLabel(r?.projectName);
    return labels;
  }, [projects, data]);

  const projectNameOptions = useMemo(
    () =>
      projectKeys
        .map(key => ({ value: key, label: projectLabelByKey.get(key) }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [projectKeys, projectLabelByKey],
  );

  useEffect(() => {
    if (!projectNameFilter.length) return;
    const valid = new Set(projectNameOptions.map(o => o.value));
    const filtered = projectNameFilter.filter(p => valid.has(p.value));
    if (filtered.length !== projectNameFilter.length) setProjectNameFilter(filtered);
  }, [projectNameOptions, projectNameFilter]);

  const severityOptions = useMemo(() => sevList.map(s => ({ value: s, label: s })), [sevList]);
  const typeOptions = useMemo(() => typeList.map(t => ({ value: t, label: t })), [typeList]);

  // The Projects selection is applied in the browser (see visibleData), not sent to the API:
  // filtering by projectId would pull in other projects that share a legacy ID, and filtering by
  // name would drop rows saved without a projectName, so totals would differ from the unfiltered view.
  useEffect(() => {
    const params = {
      startDate: toYMD(startDate),
      endDate: toYMD(endDate),
      severities: severityFilter.map(s => s.value).join(','),
      types: injuryTypeFilter.map(t => t.value).join(','),
    };
    dispatch(fetchInjuryData(params));
  }, [dispatch, severityFilter, injuryTypeFilter, startDate, endDate]);

  // Project key for each projectId that belongs to exactly one project name. Rows saved without a
  // projectName use it to join their project; an ID shared by several names can't tell them apart.
  const projectKeyById = useMemo(() => {
    const keysById = new Map();
    const addId = (id, key) => {
      const idStr = String(id ?? '');
      if (!idStr || !key) return;
      if (!keysById.has(idStr)) keysById.set(idStr, new Set());
      keysById.get(idStr).add(key);
    };
    for (const p of projects) {
      const ids = Array.isArray(p?.projectIds) && p.projectIds.length ? p.projectIds : [p?._id];
      for (const id of ids) addId(id, toProjectKey(p?.name));
    }
    for (const r of data) addId(r?.projectId, toProjectKey(r?.projectName));

    const keyById = new Map();
    for (const [id, keys] of keysById) {
      if (keys.size === 1) keyById.set(id, [...keys][0]);
    }
    return keyById;
  }, [projects, data]);

  const rowProjectKey = useCallback(
    r =>
      toProjectKey(r?.projectName) ||
      projectKeyById.get(String(r?.projectId ?? '')) ||
      UNKNOWN_PROJECT_KEY,
    [projectKeyById],
  );
  const projectLabel = key => projectLabelByKey.get(key) || 'Unknown Project';

  // Rows for the selected projects, or every row when no project is selected
  const visibleData = useMemo(() => {
    if (!projectNameFilter.length) return data;
    const selected = new Set(projectNameFilter.map(p => p.value));
    return data.filter(r => selected.has(rowProjectKey(r)));
  }, [data, projectNameFilter, rowProjectKey]);

  const chartData = useMemo(() => {
    const acc = Object.create(null);
    for (const r of visibleData) {
      const workerCategory = r?.workerCategory ?? 'Unknown';
      const key = rowProjectKey(r);
      const total = Number(r?.totalInjuries) || 0;
      if (!acc[workerCategory]) acc[workerCategory] = { workerCategory };
      acc[workerCategory][key] = (acc[workerCategory][key] || 0) + total;
    }
    return Object.values(acc);
  }, [visibleData, rowProjectKey]);

  const seriesProjectKeys = useMemo(() => Array.from(new Set(visibleData.map(rowProjectKey))), [
    visibleData,
    rowProjectKey,
  ]);
  const allSeriesProjectKeys = useMemo(() => {
    // Include projects that have bars but are missing from the project list, so the legend matches the chart
    return Array.from(new Set([...projectKeys, ...seriesProjectKeys]));
  }, [projectKeys, seriesProjectKeys]);
  // Legend follows the Projects dropdown: only the selected projects, or every project when cleared.
  const legendProjectKeys = useMemo(
    () => (projectNameFilter.length ? projectNameFilter.map(p => p.value) : allSeriesProjectKeys),
    [projectNameFilter, allSeriesProjectKeys],
  );
  // Every project shown (current list or bars) needs a palette color; otherwise it renders black,
  // which is invisible on the dark-mode chart background
  const colorProjectKeys = useMemo(
    () => Array.from(new Set([...unfilteredProjectKeys, ...projectKeys, ...seriesProjectKeys])),
    [unfilteredProjectKeys, projectKeys, seriesProjectKeys],
  );

  const showLabels = seriesProjectKeys.length <= 4;

  const COLOR_PALETTE = [
    '#34D399', // green
    '#2563EB', // blue
    '#F472B6', // pink
    '#FBBF24', // amber
    '#A78BFA', // purple
    '#FB923C', // orange
    '#F87171', // red
    '#38BDF8', // cyan
    '#84CC16', // lime
    '#0D9488', // teal
    '#94A3B8', // slate
    '#E879F9', // fuchsia
  ];

  const projectColorByKey = new Map();
  [...colorProjectKeys]
    .sort((a, b) => a.localeCompare(b))
    .forEach((key, index) => {
      // Sort by project key so colors do not depend on API or filter response order.
      projectColorByKey.set(key, COLOR_PALETTE[index % COLOR_PALETTE.length]);
    });

  // Force a resize/reflow after data/filter changes so chart draws immediately (no hover needed)
  useEffect(() => {
    // Only do this once the chart is supposed to be visible
    if (loading || error) return;

    const raf = requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize')); // triggers ResponsiveContainer measure
      setChartKey(k => k + 1); // extra-safe: forces a clean remount
    });

    return () => cancelAnimationFrame(raf);
  }, [
    loading,
    error,
    darkMode,
    chartData.length,
    seriesProjectKeys.length,
    projectNameFilter,
    severityFilter,
    injuryTypeFilter,
    startDate,
    endDate,
  ]);

  // Theme-aware react-select styles for both modes. Styling lives here instead of global
  // CSS overrides so it cannot leak into other dropdowns in the app.
  const selectStyles = useMemo(() => {
    const textColor = darkMode ? '#ffffff' : '#111827';
    const mutedColor = darkMode ? '#cbd5e1' : '#6b7280';
    const surfaceColor = darkMode ? '#2b3e59' : '#ffffff';
    const borderColor = darkMode ? '#6b7280' : '#d1d5db';

    return {
      control: (base, state) => ({
        ...base,
        backgroundColor: surfaceColor,
        borderColor: state.isFocused ? '#3b82f6' : borderColor,
        boxShadow: state.isFocused ? '0 0 0 1px #3b82f6' : 'none',
        '&:hover': { borderColor: '#3b82f6' },
      }),
      placeholder: base => ({ ...base, color: mutedColor }),
      // Typed search text stays readable in dark mode (was black on dark before)
      input: base => ({ ...base, color: textColor }),
      singleValue: base => ({ ...base, color: textColor }),
      multiValue: base => ({ ...base, backgroundColor: darkMode ? '#375071' : '#e5e7eb' }),
      multiValueLabel: base => ({ ...base, color: textColor }),
      multiValueRemove: base => ({
        ...base,
        color: textColor,
        ':hover': { backgroundColor: '#0d55b3', color: '#ffffff' },
      }),
      indicatorSeparator: base => ({ ...base, backgroundColor: borderColor }),
      dropdownIndicator: base => ({ ...base, color: mutedColor, ':hover': { color: textColor } }),
      clearIndicator: base => ({ ...base, color: mutedColor, ':hover': { color: textColor } }),
      menu: base => ({ ...base, backgroundColor: surfaceColor, zIndex: 5 }),
      option: (base, state) => {
        let backgroundColor = surfaceColor;
        if (state.isFocused) backgroundColor = darkMode ? '#334155' : '#e2e8f0';
        if (state.isSelected) backgroundColor = darkMode ? '#1d4ed8' : '#dbeafe';
        return {
          ...base,
          backgroundColor,
          color: textColor,
          ':active': { backgroundColor: darkMode ? '#0d55b3' : '#bfdbfe' },
        };
      },
      noOptionsMessage: base => ({ ...base, color: mutedColor }),
    };
  }, [darkMode]);

  const containerClassName = `${styles.injuryChartContainer} ${
    darkMode ? styles.injuryChartDark : ''
  }`;
  // Applied to the calendar popup itself so dark styles don't depend on global classes
  const calendarClassName = darkMode ? styles.injuryDarkCalendar : undefined;

  return (
    <div className={containerClassName}>
      <div className={styles.injuryChartHeader}>
        <h3 className={styles.injuryChartTitle}>Injury Severity by Category of Worker Injured</h3>

        <div className={styles.injuryChartFilters}>
          <div className={styles.injuryFilter}>
            <label
              className={styles.injuryFilterLabel}
              style={{ pointerEvents: 'none' }}
              htmlFor="project-names-select"
            >
              Projects
            </label>
            <Select
              inputId="project-names-select"
              classNamePrefix="injurySelect"
              isMulti
              options={projectNameOptions}
              value={projectNameFilter}
              onChange={setProjectNameFilter}
              placeholder="All names"
              styles={selectStyles}
            />
          </div>

          <div className={styles.injuryFilter}>
            <label
              className={styles.injuryFilterLabel}
              style={{ pointerEvents: 'none' }}
              htmlFor="severities-select"
            >
              Severities
            </label>
            <Select
              inputId="severities-select"
              classNamePrefix="injurySelect"
              isMulti
              options={severityOptions}
              value={severityFilter}
              onChange={setSeverityFilter}
              placeholder="All severities"
              styles={selectStyles}
            />
          </div>

          <div className={styles.injuryFilter}>
            <label
              className={styles.injuryFilterLabel}
              style={{ pointerEvents: 'none' }}
              htmlFor="injury-types-select"
            >
              Injury types
            </label>
            <Select
              inputId="injury-types-select"
              classNamePrefix="injurySelect"
              isMulti
              options={typeOptions}
              value={injuryTypeFilter}
              onChange={setInjuryTypeFilter}
              placeholder="All types"
              styles={selectStyles}
            />
          </div>

          <div className={styles.injuryFilter}>
            {/* Unique id: "start-date" is also used by Most Frequent Keywords on the same page */}
            <label
              className={styles.injuryFilterLabel}
              style={{ pointerEvents: 'none' }}
              htmlFor="injury-category-start-date"
            >
              Start date
            </label>
            <DatePicker
              id="injury-category-start-date"
              selected={startDate}
              onChange={setStartDate}
              selectsStart
              startDate={startDate}
              endDate={endDate}
              maxDate={endDate || undefined}
              placeholderText="Start date"
              className={styles.injuryDateInput}
              wrapperClassName={styles.injuryDateWrapper}
              calendarClassName={calendarClassName}
            />
          </div>

          <div className={styles.injuryFilter}>
            <label
              className={styles.injuryFilterLabel}
              style={{ pointerEvents: 'none' }}
              htmlFor="injury-category-end-date"
            >
              End date
            </label>
            <DatePicker
              id="injury-category-end-date"
              selected={endDate}
              onChange={setEndDate}
              selectsEnd
              startDate={startDate}
              endDate={endDate}
              minDate={startDate || undefined}
              placeholderText="End date"
              className={styles.injuryDateInput}
              wrapperClassName={styles.injuryDateWrapper}
              calendarClassName={calendarClassName}
            />
          </div>
        </div>
      </div>

      {loading && <p className={styles.injuryStatusText}>Loading…</p>}
      {!loading && error && <p className={styles.injuryErrorText}>Error: {String(error)}</p>}

      {!loading && !error && chartData.length > 0 && (
        <div className={styles.chartArea}>
          <ResponsiveContainer key={chartKey} width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
              style={{
                backgroundColor: darkMode ? '#1e2a3a' : '#fff',
                borderRadius: '8px',
                padding: '8px',
              }}
            >
              <XAxis
                dataKey="workerCategory"
                interval={0}
                angle={-45}
                textAnchor="end"
                height={80}
                tick={{ fill: darkMode ? '#fff' : '#000' }}
                axisLine={{ stroke: darkMode ? '#888' : '#000' }}
                tickLine={{ stroke: darkMode ? '#888' : '#000' }}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: darkMode ? '#fff' : '#000' }}
                axisLine={{ stroke: darkMode ? '#888' : '#000' }}
                tickLine={{ stroke: darkMode ? '#888' : '#000' }}
              />
              <Tooltip
                //tooltip only; no shaded hover overlay across the chart
                cursor={false}
                content={({ active, payload, label }) => {
                  if (!active || !payload?.length) return null;

                  return (
                    <div
                      style={{
                        backgroundColor: darkMode ? '#2b3e59' : '#fff',
                        border: darkMode ? '1px solid #555' : '1px solid #ccc',
                        padding: 10,
                      }}
                    >
                      <div style={{ color: darkMode ? '#fff' : '#000', margin: 0 }}>{label}</div>
                      {payload.map(entry => {
                        // Each Bar's name is its project key
                        const projectKey = String(entry.name);
                        const projectColor =
                          projectColorByKey.get(projectKey) || entry.color || '#000';

                        return (
                          <div
                            key={projectKey}
                            className={styles.tooltipSeriesRow}
                            style={{ '--tooltip-series-color': projectColor }}
                          >
                            {projectLabel(projectKey)} : {entry.value}
                          </div>
                        );
                      })}
                    </div>
                  );
                }}
              />
              <Legend
                wrapperStyle={{
                  color: darkMode ? '#fff' : '#000',
                  paddingBottom: 10,
                }}
                payload={legendProjectKeys.map(key => ({
                  id: key,
                  type: 'square',
                  color: projectColorByKey.get(key),
                  value: projectLabel(key),
                }))}
              />
              {seriesProjectKeys.map(key => (
                <Bar
                  key={key}
                  name={key}
                  // Function, not a string: recharts treats "." in a string dataKey as a path
                  dataKey={row => row[key]}
                  fill={projectColorByKey.get(key)}
                  stroke={darkMode ? '#E5E7EB' : '#ffffff'}
                  strokeWidth={1}
                >
                  {showLabels && (
                    <LabelList
                      dataKey={row => row[key]}
                      position="top"
                      formatter={v => (v > 0 ? v : '')}
                      // Readable value labels in both themes (were dim gray in dark mode)
                      fill={darkMode ? '#f3f4f6' : '#374151'}
                    />
                  )}
                </Bar>
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {!loading && !error && chartData.length === 0 && (
        <div className={styles.injuryEmptyText}>No data for selected filters.</div>
      )}
    </div>
  );
}

export default InjuryCategoryBarChart;
