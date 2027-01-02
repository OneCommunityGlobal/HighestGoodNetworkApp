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
import DatePicker from 'react-datepicker';
import { format, parse, isValid } from 'date-fns';
import httpService from '~/services/httpService';
import { ENDPOINTS } from '~/utils/URL';
import styles from './MostWastedMaterials.module.css';

const ALL_PROJECTS = { id: 'all', name: 'All Projects' };

/** Load authenticated BM data, discarding responses after filters change or unmount. */
function useBMData(url, params, enabled = true) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ data: [], loading: true, error: '', key: '' });
  const key = JSON.stringify([url, params, attempt, enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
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
  }, [url, params, key, enabled]);

  // Never display or export rows belonging to a previous filter selection.
  const current = result.key === key ? result : { data: [], loading: true, error: '' };
  return {
    ...(enabled ? current : { data: [], loading: false, error: '' }),
    retry: () => setAttempt(value => value + 1),
  };
}

// ---------------- Small utils ----------------
const fmtPct = n => new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(n);

/** Export exactly the visible rows, escaping names using CSV quote rules. */
const downloadCSV = (rows, filename = 'most-wasted-materials.csv') => {
  if (!rows?.length) return;

  /* eslint-disable testing-library/no-node-access */
  const headers = Object.keys(rows[0]);
  const body = rows.map(r =>
    headers.map(h => `"${String(r[h] ?? '').replaceAll('"', '""')}"`).join(','),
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

/** Parse calendar text strictly and format API dates locally, without converting to a UTC instant. */
function readDate(text) {
  // Cleared boundaries are incomplete selections, not requests for unbounded data.
  if (!text) return { date: null, api: '', error: 'Enter a date in MM/DD/YYYY format.' };
  const date = parse(text, 'MM/dd/yyyy', new Date());
  if (
    !/^\d{2}\/\d{2}\/\d{4}$/.test(text) ||
    !isValid(date) ||
    format(date, 'MM/dd/yyyy') !== text
  ) {
    return { date: null, api: '', error: 'Enter a valid date in MM/DD/YYYY format.' };
  }
  return { date, api: format(date, 'yyyy-MM-dd'), error: '' };
}

/** Use a native listbox because v4's scroll dropdown has no keyboard-operable options. */
function DateHeader({ date, changeYear, changeMonth, decreaseMonth, increaseMonth }) {
  const [yearsOpen, setYearsOpen] = useState(false);
  const yearList = useRef(null);
  const yearButton = useRef(null);
  const year = date.getFullYear();
  // Match the previous dropdown range, while retaining years entered manually outside it.
  const firstYear = Math.min(1900, year);
  const lastYear = Math.max(2100, year);

  useEffect(() => {
    if (!yearsOpen) return;
    const list = yearList.current;
    list.focus({ preventScroll: true });
    // Native option offsets vary in Safari; equal-height rows provide a portable center.
    // Scroll only this list, never the calendar or surrounding dashboard.
    const rowHeight = list.scrollHeight / list.options.length;
    list.scrollTop = (list.selectedIndex + 0.5) * rowHeight - list.clientHeight / 2;
  }, [yearsOpen]);

  const closeYears = () => {
    setYearsOpen(false);
    yearButton.current.focus({ preventScroll: true });
  };

  return (
    <div className={styles.dateHeader}>
      <button type="button" aria-label="Previous Month" onClick={decreaseMonth}>
        ‹
      </button>
      <select
        aria-label="Month"
        value={date.getMonth()}
        onChange={event => changeMonth(Number(event.target.value))}
      >
        {Array.from({ length: 12 }, (_, month) => (
          <option key={month} value={month}>
            {format(new Date(2000, month, 1), 'MMMM')}
          </option>
        ))}
      </select>
      <button
        ref={yearButton}
        type="button"
        aria-label="Select year"
        aria-expanded={yearsOpen}
        aria-haspopup="listbox"
        onClick={() => setYearsOpen(open => !open)}
      >
        {year} ▾
      </button>
      <button type="button" aria-label="Next Month" onClick={increaseMonth}>
        ›
      </button>
      {yearsOpen && (
        <select
          ref={yearList}
          className={styles.yearList}
          aria-label="Year"
          size={7}
          value={year}
          onChange={event => changeYear(Number(event.target.value))}
          onBlur={event => {
            if (event.relatedTarget !== yearButton.current) setYearsOpen(false);
          }}
          onKeyDown={event => {
            // Keep listbox arrow keys away from the calendar's day-navigation handler.
            event.stopPropagation();
            if (event.key === 'Escape' || event.key === 'Enter') {
              event.preventDefault();
              closeYears();
            }
          }}
        >
          {Array.from({ length: lastYear - firstYear + 1 }, (_, index) => (
            <option key={firstYear + index} value={firstYear + index}>
              {firstYear + index}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

/** Keep partial manual input visible; only complete, validated dates reach the API. */
function DateFilter({ id, value, onChange, error, darkMode }) {
  return (
    <>
      <DatePicker
        id={id}
        selected={readDate(value).date}
        value={value}
        onChange={date => onChange(date ? format(date, 'MM/dd/yyyy') : '')}
        onChangeRaw={event => {
          if (typeof event?.target?.value !== 'string') return;
          // Bypass the picker's permissive parsing of partial dates and preserve exactly what was typed.
          event.preventDefault();
          onChange(event.target.value);
        }}
        dateFormat="MM/dd/yyyy"
        placeholderText="MM/DD/YYYY"
        strictParsing
        renderCustomHeader={headerProps => <DateHeader {...headerProps} />}
        className={styles.input}
        wrapperClassName={styles.dateWrapper}
        calendarClassName={`${styles.calendar} ${darkMode ? styles.calendarDark : ''}`}
        popperClassName={styles.datePopper}
        popperPlacement="bottom-start"
        showPopperArrow={false}
        ariaInvalid={Boolean(error)}
        ariaDescribedBy={error ? `${id}-error` : undefined}
      />
      {error && (
        <p id={`${id}-error`} className={styles.validation} role="alert">
          {error}
        </p>
      )}
    </>
  );
}

/** A focusable scroll region lets keyboard users inspect every material without page overflow. */
/* eslint-disable jsx-a11y/no-noninteractive-tabindex */
function ChartViewport({ children }) {
  return (
    <section className={styles.chartContainer} aria-label="Material wastage chart" tabIndex={0}>
      {children}
    </section>
  );
}
/* eslint-enable jsx-a11y/no-noninteractive-tabindex */

/** Wrap at word boundaries, splitting oversized tokens rather than truncating material names. */
function wrapMaterialName(name, limit) {
  const lines = [];
  String(name)
    .split(/\s+/)
    .filter(Boolean)
    .forEach(word => {
      const pattern = new RegExp(`.{1,${limit}}`, 'gu');
      let match = pattern.exec(word);
      while (match !== null) {
        const [chunk] = match;
        const last = lines.length - 1;
        if (last >= 0 && lines[last].length + chunk.length + 1 <= limit) lines[last] += ` ${chunk}`;
        else lines.push(chunk);
        match = pattern.exec(word);
      }
    });
  return lines;
}

/** Reserve up to five label lines; grow category width instead of shrinking or clipping text. */
function materialLabelLayout(rows) {
  let characters = 20;
  let lines = rows.map(row => wrapMaterialName(row.materialName, characters));
  while (lines.some(label => label.length > 5)) {
    characters += 4;
    lines = rows.map(row => wrapMaterialName(row.materialName, characters));
  }
  return {
    characters,
    axisHeight: Math.max(1, ...lines.map(label => label.length)) * 18 + 16,
    // A minimum category width keeps all 1–20 bars readable, even on a narrow dashboard.
    minWidth: Math.max(
      320,
      rows.length * Math.max(112, ...lines.flat().map(line => Array.from(line).length * 8 + 24)) +
        80,
    ),
  };
}

/** Render horizontal material labels using Recharts-provided tick coordinates. */
function MaterialAxisTick({ x, y, payload, labelLayout, darkMode }) {
  return (
    <text
      x={x}
      y={y + 12}
      textAnchor="middle"
      fontSize={12}
      fill={darkMode ? '#cbd5e0' : '#374151'}
    >
      {wrapMaterialName(payload.value, labelLayout.characters).map((line, index) => (
        <tspan key={`${index}-${line}`} x={x} dy={index === 0 ? 0 : 18}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

/** Keep project feedback and retry controls beside the project selector. */
function ProjectRequestStatus({ projectRequest }) {
  return (
    <>
      {projectRequest.loading && (
        <p>
          <output>Loading projects...</output>
        </p>
      )}
      {projectRequest.error && (
        <div role="alert">
          Unable to load projects.{' '}
          <button type="button" className={styles.actionButton} onClick={projectRequest.retry}>
            Retry projects
          </button>
        </div>
      )}
    </>
  );
}

/** Present material loading, error, empty, and chart states without changing request behavior. */
function MaterialChart({ materialRequest, datesValid, chartData, labelLayout, darkMode }) {
  if (materialRequest.loading) {
    return <output className={styles.noData}>Loading material data...</output>;
  }
  if (materialRequest.error) {
    return (
      <div className={styles.noData} role="alert">
        {materialRequest.error}
        <button type="button" className={styles.actionButton} onClick={materialRequest.retry}>
          Retry materials
        </button>
      </div>
    );
  }
  if (chartData.length === 0) {
    return (
      <output className={styles.noData}>
        {datesValid
          ? 'No data for the selected filters.'
          : 'Enter a valid date range to view material data.'}
      </output>
    );
  }
  return (
    <ChartViewport>
      <div className={styles.chartCanvas} style={{ minWidth: labelLayout.minWidth }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 28, right: 12, left: 8, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#4a5568' : '#e5e7eb'} />
            <XAxis
              dataKey="materialName"
              height={labelLayout.axisHeight}
              fontSize={12}
              interval={0}
              tick={<MaterialAxisTick labelLayout={labelLayout} darkMode={darkMode} />}
            />
            <YAxis
              width={60}
              label={{
                value: 'Wastage (%)',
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
            <Tooltip
              content={<CustomTooltip />}
              cursor={{ fill: darkMode ? 'rgb(74 85 104 / 40%)' : 'rgb(243 244 246 / 70%)' }}
            />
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
    </ChartViewport>
  );
}

/** Display backend-calculated historical waste with combined project and UTC date filters. */
export default function MostWastedMaterials() {
  const [selectedProject, setSelectedProject] = useState(ALL_PROJECTS);
  const [dateRange, setDateRange] = useState({
    from: '01/01/2024',
    to: format(new Date(), 'MM/dd/yyyy'),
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
  const from = readDate(dateRange.from);
  const to = readDate(dateRange.to);
  const rangeError =
    from.api && to.api && from.api > to.api ? 'To date must be on or after From date.' : '';
  const datesValid = !from.error && !to.error && !rangeError;
  const params = useMemo(
    () => ({
      ...(selectedProject.id !== 'all' && { projectId: selectedProject.id }),
      ...(from.api && { startDate: from.api }),
      ...(to.api && { endDate: to.api }),
    }),
    [selectedProject.id, from.api, to.api],
  );
  const materialRequest = useBMData(ENDPOINTS.BM_MOST_WASTED_MATERIALS, params, datesValid);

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

  const labelLayout = useMemo(() => materialLabelLayout(chartData), [chartData]);

  return (
    <div className={`${styles.container} ${darkMode ? styles.darkMode : ''}`}>
      <div className={styles.header}>
        <h1 className={styles.title}>Most Wasted Materials</h1>
        <p className={styles.subtitle}>
          Wastage (%) = Quantity Wasted / (Quantity Used + Quantity Wasted) × 100
        </p>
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
            <ProjectRequestStatus projectRequest={projectRequest} />
          </div>

          <div>
            <label htmlFor="mw-from" className={styles.filterLabel}>
              From
            </label>
            <DateFilter
              id="mw-from"
              value={dateRange.from}
              onChange={value => setDateRange(r => ({ ...r, from: value }))}
              error={from.error}
              darkMode={darkMode}
            />
          </div>

          <div>
            <label htmlFor="mw-to" className={styles.filterLabel}>
              To
            </label>
            <DateFilter
              id="mw-to"
              value={dateRange.to}
              onChange={value => setDateRange(r => ({ ...r, to: value }))}
              error={to.error || rangeError}
              darkMode={darkMode}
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
              !datesValid ||
              materialRequest.loading ||
              Boolean(materialRequest.error) ||
              !chartData.length
            }
            className={styles.actionButton}
          >
            Export CSV
          </button>
        </div>
      </div>

      {/* Chart */}
      <div className={styles.card}>
        <MaterialChart
          materialRequest={materialRequest}
          datesValid={datesValid}
          chartData={chartData}
          labelLayout={labelLayout}
          darkMode={darkMode}
        />
      </div>
    </div>
  );
}
