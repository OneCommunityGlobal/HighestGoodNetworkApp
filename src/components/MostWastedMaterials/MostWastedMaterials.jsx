'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  LabelList,
} from 'recharts';
import { useSelector } from 'react-redux';
import httpService from '~/services/httpService';
import { ENDPOINTS } from '~/utils/URL';
import styles from './MostWastedMaterials.module.css';

const ALL_PROJECTS = { id: 'all', name: 'All Projects' };

/** Load authenticated BM data, discarding responses after filters change or unmount. */
function useBMData(url, params) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ data: [], loading: true, error: '', key: '' });
  const key = JSON.stringify([url, params, attempt]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setResult({ data: [], loading: true, error: '', key });
    httpService
      .get(url, { params, signal: controller.signal, skipGlobalErrorToast: true })
      .then(({ data }) => {
        if (!Array.isArray(data)) throw new Error('Invalid response');
        if (active) setResult({ data, loading: false, error: '', key });
      })
      .catch(() => {
        if (active)
          setResult({
            data: [],
            loading: false,
            error: 'Unable to load data. Please try again.',
            key,
          });
      });
    return () => {
      // Cancellation saves work; the guard also handles responses already in flight.
      active = false;
      controller.abort();
    };
  }, [url, params, key]);

  // Never display or export rows belonging to a previous filter selection.
  const current = result.key === key ? result : { data: [], loading: true, error: '' };
  return { ...current, retry: () => setAttempt(value => value + 1) };
}

// ---------------- Small utils ----------------
const fmtPct = n => new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(n);

/** Export exactly the visible rows, escaping names using CSV quote rules. */
const downloadCSV = (rows, filename = 'most-wasted-materials.csv') => {
  if (!rows?.length) return;

  /* eslint-disable testing-library/no-node-access */
  const headers = Object.keys(rows[0]);
  const body = rows.map(r =>
    headers.map(h => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(','),
  );
  const csv = [headers.join(','), ...body].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  /* eslint-enable testing-library/no-node-access */
};

// ---------------- Reusable Dropdown ----------------
// `buttonId` links the label's htmlFor to this button for a11y.
function CustomDropdown({ options, selected, onSelect, buttonId = undefined }) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const darkMode = useSelector(state => state.theme.darkMode);

  return (
    <div style={{ position: 'relative' }} ref={dropdownRef}>
      {/* id ties this button to the <label htmlFor> */}
      <button
        id={buttonId}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={styles.dropdownButton}
      >
        <span>{selected.name}</span>
        <span style={{ transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}>▼</span>
      </button>

      {isOpen && (
        <div role="listbox" aria-labelledby={buttonId} className={styles.dropdownMenu}>
          {options.map(option => (
            <button
              type="button"
              key={option.id}
              role="option"
              aria-selected={selected.id === option.id}
              onClick={() => {
                onSelect(option);
                setIsOpen(false);
              }}
              className={styles.dropdownItem}
              onMouseEnter={e => {
                e.target.style.backgroundColor = darkMode ? '#5a6578' : '#f3f4f6';
              }}
              onMouseLeave={e => {
                e.target.style.backgroundColor = 'transparent';
              }}
            >
              {option.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------- Tooltip ----------------
function CustomTooltip({ active, payload, label }) {
  const darkMode = useSelector(state => state.theme.darkMode);

  if (active && payload?.length) {
    const v = payload[0].value;
    return (
      <div
        className={styles.tooltip}
        style={{
          backgroundColor: darkMode ? '#2d3748' : '#ffffff',
          border: `1px solid ${darkMode ? '#4a5568' : '#e5e7eb'}`,
          borderRadius: '8px',
          boxShadow: darkMode ? '0 4px 6px rgba(0, 0, 0, 0.3)' : '0 4px 6px rgba(0, 0, 0, 0.1)',
          padding: '12px',
        }}
      >
        <p
          style={{
            fontWeight: '500',
            color: darkMode ? '#e2e8f0' : '#111827',
            margin: '0 0 4px 0',
          }}
        >
          {label}
        </p>
        <p
          style={{
            fontSize: '14px',
            color: darkMode ? '#cbd5e0' : '#6b7280',
            margin: 0,
          }}
        >
          Waste: {fmtPct(v)}%
        </p>
      </div>
    );
  }
  return null;
}

/** Display backend-calculated historical waste with combined project and UTC date filters. */
export default function MostWastedMaterials() {
  const [selectedProject, setSelectedProject] = useState(ALL_PROJECTS);
  const [dateRange, setDateRange] = useState({
    from: '2024-01-01',
    to: new Date().toISOString().split('T')[0],
  });

  const projectRequest = useBMData(ENDPOINTS.BM_PROJECTS);
  const projects = useMemo(
    () => [
      ALL_PROJECTS,
      ...projectRequest.data.map(project => ({
        id: project._id,
        name: project.name,
      })),
    ],
    [projectRequest.data],
  );
  const params = useMemo(
    () => ({
      ...(selectedProject.id !== 'all' && { projectId: selectedProject.id }),
      ...(dateRange.from && { startDate: dateRange.from }),
      ...(dateRange.to && { endDate: dateRange.to }),
    }),
    [selectedProject.id, dateRange.from, dateRange.to],
  );
  const materialRequest = useBMData(ENDPOINTS.BM_MOST_WASTED_MATERIALS, params);

  // Sorting and Top N affect presentation only; percentages remain server-calculated.
  const [topN, setTopN] = useState(8);
  const [sortDir, setSortDir] = useState('desc'); // 'desc' = most→least; 'asc' = least→most
  const darkMode = useSelector(state => state.theme.darkMode);

  const chartData = useMemo(() => {
    const raw = materialRequest.data;
    const sorted = [...raw].sort((a, b) =>
      sortDir === 'desc'
        ? b.wastagePercentage - a.wastagePercentage
        : a.wastagePercentage - b.wastagePercentage,
    );
    return sorted.slice(0, Math.max(1, Math.min(20, topN || 1)));
  }, [materialRequest.data, sortDir, topN]);

  return (
    <div className={`${styles.container} ${darkMode ? styles.darkMode : ''}`}>
      <div className={styles.header}>
        <h1 className={styles.title}>Most Wasted Materials</h1>
        <p className={styles.subtitle}>Y-axis: % of material wasted · X-axis: material name</p>
      </div>

      {/* Filters */}
      <div className={styles.card}>
        <div className={styles.filterGrid}>
          <div>
            <label htmlFor="project-filter" className={styles.filterLabel}>
              Project Filter
            </label>
            <CustomDropdown
              options={projects}
              selected={selectedProject}
              onSelect={setSelectedProject}
              buttonId="project-filter"
            />
            {projectRequest.loading && <p role="status">Loading projects...</p>}
            {projectRequest.error && (
              <div role="alert">
                Unable to load projects.
                <button
                  type="button"
                  className={styles.actionButton}
                  onClick={projectRequest.retry}
                >
                  Retry projects
                </button>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="mw-from" className={styles.filterLabel}>
              From
            </label>
            <input
              id="mw-from"
              type="date"
              value={dateRange.from}
              max={dateRange.to}
              onChange={e => setDateRange(r => ({ ...r, from: e.target.value }))}
              className={styles.input}
            />
          </div>

          <div>
            <label htmlFor="mw-to" className={styles.filterLabel}>
              To
            </label>
            <input
              id="mw-to"
              type="date"
              value={dateRange.to}
              min={dateRange.from}
              onChange={e => setDateRange(r => ({ ...r, to: e.target.value }))}
              className={styles.input}
            />
          </div>

          <div>
            <label htmlFor="mw-topn" className={styles.filterLabel}>
              Top N
            </label>
            <input
              id="mw-topn"
              type="number"
              min={1}
              max={20}
              value={topN}
              onFocus={e => e.target.select()}
              onChange={e => {
                const val = e.target.value;

                // Allow empty input while typing
                if (val === '') {
                  setTopN('');
                  return;
                }

                const num = Number(val);
                if (!Number.isNaN(num)) {
                  setTopN(num);
                }
              }}
              onBlur={() => {
                // Clamp value only when leaving the field
                setTopN(prev => {
                  const n = Number(prev);
                  if (Number.isNaN(n)) return 1;
                  return Math.max(1, Math.min(20, n));
                });
              }}
              className={styles.input}
            />
          </div>
        </div>

        <div className={styles.actionButtons}>
          <button
            type="button"
            onClick={() => setSortDir(d => (d === 'desc' ? 'asc' : 'desc'))}
            className={styles.actionButton}
            title="Toggle sort order"
          >
            Sort: {sortDir === 'desc' ? 'Most → Least' : 'Least → Most'}
          </button>

          <button
            type="button"
            onClick={() => downloadCSV(chartData)}
            disabled={
              materialRequest.loading || Boolean(materialRequest.error) || !chartData.length
            }
            className={styles.actionButton}
          >
            Export CSV
          </button>
        </div>
      </div>

      {/* Chart */}
      <div className={styles.card}>
        {materialRequest.loading && (
          <div className={styles.noData} role="status">
            Loading material data...
          </div>
        )}
        {materialRequest.error && (
          <div className={styles.noData} role="alert">
            {materialRequest.error}
            <button type="button" className={styles.actionButton} onClick={materialRequest.retry}>
              Retry materials
            </button>
          </div>
        )}
        {!materialRequest.loading &&
          !materialRequest.error &&
          (chartData.length === 0 ? (
            <div className={styles.noData}>No data for the selected filters.</div>
          ) : (
            <div className={styles.chartContainer}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 30, right: 30, left: 20, bottom: 60 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#4a5568' : '#e5e7eb'} />
                  <XAxis
                    dataKey="materialName"
                    angle={-45}
                    textAnchor="end"
                    height={80}
                    fontSize={12}
                    interval={0}
                    tick={{ fill: darkMode ? '#cbd5e0' : '#374151' }}
                  />
                  <YAxis
                    label={{
                      value: 'Percentage of Material Wasted (%)',
                      angle: -90,
                      position: 'insideLeft',
                      style: {
                        textAnchor: 'middle',
                        fill: darkMode ? '#cbd5e0' : '#374151',
                      },
                    }}
                    fontSize={12}
                    tick={{ fill: darkMode ? '#cbd5e0' : '#374151' }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar
                    dataKey="wastagePercentage"
                    fill={darkMode ? '#4299e1' : '#3b82f6'}
                    radius={[4, 4, 0, 0]}
                  >
                    <LabelList
                      dataKey="wastagePercentage"
                      position="top"
                      formatter={v => `${fmtPct(v)}%`}
                      style={{ fill: darkMode ? '#e2e8f0' : '#374151' }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ))}
      </div>
    </div>
  );
}
