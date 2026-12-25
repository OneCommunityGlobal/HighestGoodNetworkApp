// Version 1.0.0
import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';
import { Bar } from 'react-chartjs-2';
import DatePicker from 'react-datepicker';
import { MultiSelect } from 'react-multi-select-component';
import 'react-datepicker/dist/react-datepicker.css';
import styles from './ReturnedLateChart.module.css';
import datePickerStyles from './RentalDatePicker.module.css';
import { getCurrentYearRange, stripProjectPrefix } from './rentalChartUtils';
import { Select } from 'antd';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { useSelector } from 'react-redux';
import ChartDataLabels from 'chartjs-plugin-datalabels';

// Register chart components but do NOT register ChartDataLabels globally here.
// ChartDataLabels will be passed per-chart via the `plugins` prop so other charts
// are not affected by the datalabels plugin by default.
ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const PROJECT_COLORS = [
  { background: 'rgba(37, 99, 235, 0.82)', border: '#1d4ed8' },
  { background: 'rgba(5, 150, 105, 0.82)', border: '#047857' },
  { background: 'rgba(217, 119, 6, 0.82)', border: '#b45309' },
  { background: 'rgba(220, 38, 38, 0.82)', border: '#b91c1c' },
  { background: 'rgba(124, 58, 237, 0.82)', border: '#7c3aed' },
  { background: 'rgba(8, 145, 178, 0.82)', border: '#0e7490' },
  { background: 'rgba(190, 24, 93, 0.82)', border: '#be185d' },
  { background: 'rgba(101, 163, 13, 0.82)', border: '#4d7c0f' },
];

const DARK_PROJECT_COLORS = [
  { background: 'rgba(96, 165, 250, 0.88)', border: '#bfdbfe' },
  { background: 'rgba(52, 211, 153, 0.88)', border: '#a7f3d0' },
  { background: 'rgba(251, 191, 36, 0.88)', border: '#fde68a' },
  { background: 'rgba(248, 113, 113, 0.88)', border: '#fecaca' },
  { background: 'rgba(167, 139, 250, 0.88)', border: '#ddd6fe' },
  { background: 'rgba(34, 211, 238, 0.88)', border: '#a5f3fc' },
  { background: 'rgba(244, 114, 182, 0.88)', border: '#fbcfe8' },
  { background: 'rgba(163, 230, 53, 0.88)', border: '#d9f99d' },
];

function getProjectColor(index, darkMode) {
  const palette = darkMode ? DARK_PROJECT_COLORS : PROJECT_COLORS;
  return palette[index % palette.length];
}

function getArrayPayload(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.results)) return payload.results;
  return [];
}

function getRequestErrorMessage(error, fallbackMessage) {
  return (
    error?.response?.data?.error ||
    error?.response?.data?.message ||
    error?.message ||
    fallbackMessage
  );
}

// Below this width the chart switches to smaller fonts and shorter axis titles
const COMPACT_CHART_WIDTH = 576;

export default function ReturnedLateChart() {
  const chartRef = useRef(null);
  const chartContainerRef = useRef(null);
  const [chartWidth, setChartWidth] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [availableProjects, setAvailableProjects] = useState([]);
  const [allToolsData, setAllToolsData] = useState([]);
  const [selectedProject, setSelectedProject] = useState('All');
  const [selectedTools, setSelectedTools] = useState([]);
  const [dateRange, setDateRange] = useState(getCurrentYearRange);
  const [chartData, setChartData] = useState({ labels: [], datasets: [] });
  const [rawToolsData, setRawToolsData] = useState([]);
  const [selectedToolDetail, setSelectedToolDetail] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [hiddenProjects, setHiddenProjects] = useState([]);
  const darkMode = useSelector(state => state.theme.darkMode);
  const [sortOption, setSortOption] = useState('DESC');
  const isMultiProjectView = selectedProject === 'All';
  // Group saved project-prefixed names under one tool choice across projects.
  const availableTools = useMemo(() => {
    const toolOptions = new Set();
    allToolsData
      .filter(item => (isMultiProjectView || item.projectId === selectedProject) && item.toolName)
      .forEach(item => {
        const name = stripProjectPrefix(item.toolName, item.projectName);
        toolOptions.add(name);
      });
    return [...toolOptions]
      .map(value => ({ label: value, value }))
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
  }, [allToolsData, isMultiProjectView, selectedProject]);
  const visibleDatasets = useMemo(
    () =>
      chartData.datasets.map(dataset => ({
        ...dataset,
        hidden: Boolean(dataset.projectId) && hiddenProjects.includes(dataset.projectId),
      })),
    [chartData.datasets, hiddenProjects],
  );
  const maxChartValue = Math.max(
    0,
    ...visibleDatasets
      .filter(dataset => !dataset.hidden)
      .flatMap(dataset => dataset.data.filter(value => value != null)),
  );
  const legendItems = useMemo(
    () =>
      chartData.datasets.map(dataset => ({
        projectId: dataset.projectId || dataset.label,
        label: dataset.label,
        backgroundColor: dataset.backgroundColor,
        borderColor: dataset.borderColor,
        hidden: Boolean(dataset.projectId) && hiddenProjects.includes(dataset.projectId),
      })),
    [chartData.datasets, hiddenProjects],
  );

  const sortToolsData = data => {
    const sorted = [...data];

    switch (sortOption) {
      case 'ASC':
        sorted.sort((a, b) => a.percentLate - b.percentLate);
        break;
      case 'ALPHA':
        sorted.sort((a, b) => a.toolName.localeCompare(b.toolName));
        break;
      case 'DESC':
      default:
        sorted.sort((a, b) => b.percentLate - a.percentLate);
        break;
    }

    return sorted;
  };

  useEffect(() => {
    const fetchInitial = async () => {
      try {
        setLoading(true);
        const headers = {
          Authorization: localStorage.getItem('token'),
        };
        const [projectsResult, toolsResult] = await Promise.allSettled([
          axios.get(ENDPOINTS.BM_TOOLS_RETURNED_LATE_PROJECTS, { headers }),
          axios.get(ENDPOINTS.BM_TOOLS_RETURNED_LATE, { headers }),
        ]);

        let didLoadAnyData = false;

        if (projectsResult.status === 'fulfilled') {
          const projects = getArrayPayload(projectsResult.value.data);
          setAvailableProjects(projects);
          didLoadAnyData = didLoadAnyData || projects.length > 0;
        }

        if (toolsResult.status === 'fulfilled') {
          const data = getArrayPayload(toolsResult.value.data);
          setAllToolsData(data);
          didLoadAnyData = didLoadAnyData || data.length > 0;
        }

        if (!didLoadAnyData) {
          const projectError =
            projectsResult.status === 'rejected'
              ? getRequestErrorMessage(projectsResult.reason, 'Failed to load projects')
              : null;
          const toolsError =
            toolsResult.status === 'rejected'
              ? getRequestErrorMessage(toolsResult.reason, 'Failed to load chart data')
              : null;

          setError(projectError || toolsError || 'Failed to fetch initial data');
        }
      } catch (e) {
        setError(getRequestErrorMessage(e, 'Error loading dashboard data'));
      } finally {
        setLoading(false);
      }
    };

    // Errors are handled inside fetchInitial
    fetchInitial().catch(() => {});
  }, []);

  const buildUrl = () => {
    const params = [];
    if (selectedProject && selectedProject !== 'All') params.push(`projectId=${selectedProject}`);
    if (dateRange.startDate) params.push(`startDate=${dateRange.startDate.toISOString()}`);
    if (dateRange.endDate) params.push(`endDate=${dateRange.endDate.toISOString()}`);
    if (selectedTools.length > 0) {
      const names = allToolsData
        .filter(item => isMultiProjectView || item.projectId === selectedProject)
        .filter(item =>
          selectedTools.some(
            tool => tool.value === stripProjectPrefix(item.toolName, item.projectName),
          ),
        )
        .map(item => item.toolName);
      params.push(`tools=${encodeURIComponent([...new Set(names)].join(','))}`);
    }

    return `${ENDPOINTS.BM_TOOLS_RETURNED_LATE}${params.length ? `?${params.join('&')}` : ''}`;
  };

  useEffect(() => {
    let cancelled = false;
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);
        const url = buildUrl();
        const res = await axios.get(url, {
          headers: {
            Authorization: localStorage.getItem('token'),
          },
        });
        // A slower previous filter request must not overwrite the current selection.
        if (cancelled) return;
        const data = getArrayPayload(res.data);
        const normalized = data.map(item => ({
          toolName: stripProjectPrefix(
            item.toolName || item.toolNameName || item.name || '',
            item.projectName,
          ),
          percentLate: Number(item.percentLate || item.percent || item.value || 0),
          projectId: item.projectId || '',
          projectName: item.projectName || '',
          totalReturns: Number(item.totalReturns || 0),
          lateReturns: Number(item.lateReturns || 0),
        }));
        setRawToolsData(normalized);

        const sortedData = sortToolsData(normalized);
        const uniqueToolNames = [...new Set(sortedData.map(item => item.toolName))];
        const projectNameById = availableProjects.reduce((acc, project) => {
          acc[project.projectId] = project.projectName;
          return acc;
        }, {});

        if (selectedProject === 'All') {
          const projectNames = [
            ...new Map(
              sortedData
                .filter(item => item.projectId)
                .map(item => [
                  item.projectId,
                  item.projectName || projectNameById[item.projectId] || 'Unknown Project',
                ]),
            ).entries(),
          ].sort(([, nameA], [, nameB]) => nameA.localeCompare(nameB));

          const datasets = projectNames.length
            ? projectNames.map(([projectId, projectName], index) => {
                const projectColor = getProjectColor(index, darkMode);
                const projectDataMap = sortedData
                  .filter(item => item.projectId === projectId)
                  .reduce((acc, item) => {
                    acc[item.toolName] = item.percentLate;
                    return acc;
                  }, {});

                return {
                  label: projectName,
                  projectId,
                  data: uniqueToolNames.map(toolName => projectDataMap[toolName] ?? null),
                  backgroundColor: projectColor.background,
                  borderColor: projectColor.border,
                  borderWidth: 1,
                  // Without this, each project keeps an empty slot under every tool,
                  // so a tool's bar sits off to one side of its label
                  skipNull: true,
                };
              })
            : [
                {
                  label: '% Returned Late',
                  projectId: '',
                  data: uniqueToolNames.map(
                    toolName =>
                      sortedData.find(item => item.toolName === toolName)?.percentLate ?? 0,
                  ),
                  backgroundColor: getProjectColor(0, darkMode).background,
                  borderColor: getProjectColor(0, darkMode).border,
                  borderWidth: 1,
                },
              ];

          setChartData({
            labels: uniqueToolNames,
            datasets,
          });
        } else {
          setChartData({
            labels: uniqueToolNames,
            datasets: [
              {
                label:
                  availableProjects.find(project => project.projectId === selectedProject)
                    ?.projectName || '% Returned Late',
                projectId: selectedProject,
                data: uniqueToolNames.map(
                  toolName => sortedData.find(item => item.toolName === toolName)?.percentLate ?? 0,
                ),
                backgroundColor: getProjectColor(0, darkMode).background,
                borderColor: getProjectColor(0, darkMode).border,
                borderWidth: 1,
              },
            ],
          });
        }
      } catch (err) {
        if (cancelled) return;
        const errorMessage =
          err.response?.data?.error ||
          err.response?.data?.message ||
          err.message ||
          'Failed to fetch returned-late data';
        setError(errorMessage);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    // Errors are handled inside fetchData
    fetchData().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [
    availableProjects,
    allToolsData,
    darkMode,
    selectedProject,
    dateRange,
    selectedTools,
    sortOption,
  ]);

  useEffect(() => {
    if (!isMultiProjectView) {
      setHiddenProjects([]);
      return;
    }

    const validProjectIds = new Set(
      chartData.datasets.map(dataset => dataset.projectId).filter(Boolean),
    );
    setHiddenProjects(prev => prev.filter(projectId => validProjectIds.has(projectId)));
  }, [chartData.datasets, isMultiProjectView]);

  const handleBarClick = useCallback(
    (event, elements) => {
      if (!elements || !elements.length) return;

      const { index, datasetIndex } = elements[0];
      const toolName = chartData.labels[index];
      const dataset = chartData.datasets[datasetIndex];
      const projectId = dataset?.projectId || '';
      const toolDetail = rawToolsData.find(
        t => t.toolName === toolName && (!projectId || t.projectId === projectId),
      );

      setSelectedToolDetail(toolDetail || null);
      setDetailOpen(true);
    },
    [chartData.datasets, chartData.labels, rawToolsData],
  );

  // Track the chart area's width so fonts and labels can shrink on small screens
  useEffect(() => {
    const container = chartContainerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(([entry]) => setChartWidth(entry.contentRect.width));
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const isCompact = chartWidth > 0 && chartWidth < COMPACT_CHART_WIDTH;

  const options = useMemo(() => {
    const textColor = darkMode ? '#fff' : '#333';
    const datalabelColor = darkMode ? '#fff' : '#111';
    // Same grid/axis line colors as the Rental Cost chart; Chart.js' default is invisible on dark
    const gridColor = darkMode ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)';
    const axisBorderColor = darkMode ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.25)';
    return {
      responsive: true,
      maintainAspectRatio: false,
      onClick: handleBarClick,
      interaction: {
        mode: 'nearest',
        intersect: true,
      },
      // Keeps a tool with a single bar from stretching across its whole slot
      datasets: {
        bar: {
          // Tools without data for a project leave no empty slot (skipNull is not applied per dataset)
          skipNull: true,
          maxBarThickness: 64,
        },
      },
      plugins: {
        legend: {
          display: false,
        },
        title: {
          display: false,
        },
        datalabels: {
          anchor: 'end',
          align: 'top',
          offset: 4,
          formatter: value => `${Number(value).toFixed(0)}%`,
          // Skip empty bars so "0%" labels don't crowd the axis
          display: ctx => ctx.dataset.data[ctx.dataIndex] > 0,
          clamp: true,
          color: datalabelColor,
          font: { weight: 'bold', size: isCompact ? 10 : 12 },
        },
        tooltip: {
          callbacks: {
            title(tooltipItems) {
              return tooltipItems[0]?.label || '';
            },
            label(context) {
              const v = context.parsed.y;
              const label = context.dataset.label;
              return `${label}: ${Number(Number(v).toFixed(1))}%`;
            },
            afterLabel(context) {
              const toolDetail = rawToolsData.find(
                item =>
                  item.toolName === context.label &&
                  (!context.dataset.projectId || item.projectId === context.dataset.projectId),
              );

              if (!toolDetail) return '';

              return `Late ${toolDetail.lateReturns} / ${toolDetail.totalReturns} returns`;
            },
          },
        },
      },
      scales: {
        x: {
          title: {
            display: true,
            text: 'Tool Name',
            font: { size: isCompact ? 12 : 16, weight: 'bold' },
            color: textColor,
          },
          ticks: {
            color: textColor,
            font: { size: isCompact ? 10 : 12 },
            maxRotation: isCompact ? 60 : 50,
            autoSkip: true,
          },
          grid: { color: gridColor },
          border: { color: axisBorderColor },
        },
        y: {
          beginAtZero: true,
          title: {
            display: true,
            text: isCompact ? '% returned late' : 'Percent of tools returned late',
            font: { size: isCompact ? 12 : 16, weight: 'bold' },
            color: textColor,
          },
          ticks: {
            color: textColor,
            font: { size: isCompact ? 10 : 12 },
            callback: v => `${v}%`,
          },
          grid: { color: gridColor },
          border: { color: axisBorderColor },
          // Round the top up to the next 10% (leaving room for labels) so the last tick is clean
          max: maxChartValue > 0 ? Math.min(100, Math.ceil((maxChartValue * 1.15) / 10) * 10) : 100,
        },
      },
    };
  }, [darkMode, handleBarClick, maxChartValue, rawToolsData, isCompact]);

  const toggleProjectVisibility = projectId => {
    if (!projectId || !isMultiProjectView) return;

    setHiddenProjects(prev =>
      prev.includes(projectId) ? prev.filter(id => id !== projectId) : [...prev, projectId],
    );
  };

  const multiProjectLegendVisible = isMultiProjectView && legendItems.length > 1;

  const handleStartDateChange = date =>
    setDateRange(prev => ({ startDate: date, endDate: prev.endDate < date ? date : prev.endDate }));
  const handleEndDateChange = date =>
    setDateRange(prev => ({
      startDate: prev.startDate > date ? date : prev.startDate,
      endDate: date,
    }));

  const isOxfordBlue = darkMode ? styles['bg-oxford-blue'] : '';

  const getLegendItemClass = hidden => {
    if (hidden) return styles['returned-late-legend-item-hidden'];
    return darkMode ? 'dark-mode-legend' : '';
  };

  return (
    <div className={`${styles['returned-late-chart']} ${isOxfordBlue}`}>
      <div className={styles['returned-late-header-row']}>
        <h1 className={darkMode ? 'text-white' : ''}>Percent of Tools Returned Late</h1>
        {multiProjectLegendVisible && (
          <div className={styles['returned-late-legend-block']}>
            <p className={`${styles['returned-late-legend-hint']} ${darkMode ? 'text-white' : ''}`}>
              Click legend items to show or hide project bars.
            </p>
            <div
              className={styles['returned-late-legend']}
              role="group"
              aria-label="Project color legend"
            >
              {legendItems.map(item => (
                <button
                  key={item.projectId}
                  type="button"
                  className={`${styles['returned-late-legend-item']} ${getLegendItemClass(
                    item.hidden,
                  )}`}
                  onClick={() => toggleProjectVisibility(item.projectId)}
                  aria-pressed={!item.hidden}
                  title={`${item.hidden ? 'Show' : 'Hide'} ${item.label}`}
                >
                  <span
                    className={styles['returned-late-legend-swatch']}
                    style={{
                      backgroundColor: item.backgroundColor,
                      borderColor: item.borderColor,
                    }}
                    aria-hidden="true"
                  />
                  <span className={styles['returned-late-legend-label']}>{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className={styles['returned-late-filters']}>
        <div className={styles['returned-late-filter-group']}>
          {/* FIX: Added htmlFor to pacify the linter! */}
          <label htmlFor="project-select" className={styles['returned-late-filter-label']}>
            Project:
          </label>
          <Select
            id="project-select" /* <-- Added ID to match the label */
            value={selectedProject}
            onChange={value => {
              setSelectedProject(value);
              setSelectedTools([]);
            }}
            className={`${styles['returned-late-project-select']} ${
              darkMode ? styles['background-dark'] : ''
            }`}
            popupClassName={darkMode ? styles['dark-dropdown-menu'] : ''}
          >
            <Select.Option value="All">All Projects</Select.Option>
            {availableProjects.map(p => (
              <Select.Option key={p.projectId} value={p.projectId}>
                {p.projectName}
              </Select.Option>
            ))}
          </Select>
        </div>

        <div className={styles['returned-late-filter-group']}>
          {/* Added the darkMode text-white logic to the label! */}
          <label
            htmlFor="tools-select"
            className={`${styles['returned-late-filter-label']} ${darkMode ? 'text-white' : ''}`}
          >
            Tools:
          </label>
          <div>
            <MultiSelect
              options={availableTools}
              value={selectedTools}
              onChange={setSelectedTools}
              labelledBy="tools-select"
              overrideStrings={{
                selectSomeItems: 'All Tools',
                allItemsAreSelected: 'All Tools',
                search: 'Search tools',
              }}
              className={styles['returned-late-tools-select']}
            />
          </div>
        </div>

        <div className={styles['returned-late-filter-group']}>
          {/* FIX: Added htmlFor to pacify the linter! */}
          <label
            htmlFor="returned-late-sort"
            className={`${styles['returned-late-filter-label']} ${darkMode ? 'text-white' : ''}`}
          >
            Sort By:
          </label>
          <Select
            id="returned-late-sort" /* <-- Added ID to match the label */
            value={sortOption}
            onChange={value => setSortOption(value)}
            className={styles['returned-late-project-select']}
            popupClassName={darkMode ? styles['dark-dropdown-menu'] : ''}
          >
            <Select.Option value="DESC">Highest % Late</Select.Option>
            <Select.Option value="ASC">Lowest % Late</Select.Option>
            <Select.Option value="ALPHA">Alphabetical (A–Z)</Select.Option>
          </Select>
        </div>

        <div className={styles['returned-late-filter-group']}>
          <label htmlFor="start-date-picker" className={styles['returned-late-filter-label']}>
            From:
          </label>
          <DatePicker
            id="start-date-picker"
            selected={dateRange.startDate}
            onChange={handleStartDateChange}
            selectsStart
            startDate={dateRange.startDate}
            endDate={dateRange.endDate}
            dateFormat="MM/dd/yyyy"
            showMonthDropdown
            showYearDropdown
            dropdownMode="select"
            calendarClassName={`${datePickerStyles.calendar} ${
              darkMode ? datePickerStyles.dark : ''
            }`}
            className={`${styles['returned-late-date-picker']}  ${
              darkMode ? styles['background-dark'] : ''
            } `}
          />
        </div>

        <div className={styles['returned-late-filter-group']}>
          <label htmlFor="end-date-picker" className={styles['returned-late-filter-label']}>
            To:
          </label>
          <DatePicker
            id="end-date-picker"
            selected={dateRange.endDate}
            minDate={dateRange.startDate}
            onChange={handleEndDateChange}
            selectsEnd
            startDate={dateRange.startDate}
            endDate={dateRange.endDate}
            dateFormat="MM/dd/yyyy"
            showMonthDropdown
            showYearDropdown
            dropdownMode="select"
            calendarClassName={`${datePickerStyles.calendar} ${
              darkMode ? datePickerStyles.dark : ''
            }`}
            className={`${styles['returned-late-date-picker']} ${
              darkMode ? styles['background-dark'] : ''
            }`}
          />
        </div>
      </div>
      <div
        ref={chartContainerRef}
        className={`${styles['returned-late-chart-container']} text-white`}
      >
        {loading && (
          <div
            className={`${styles['returned-late-loading']} ${
              darkMode ? styles['background-dark'] : ''
            }`}
          >
            Loading...
          </div>
        )}
        {error && (
          <div
            className={`${styles['returned-late-error']} ${
              darkMode ? styles['background-red'] : ''
            }`}
          >
            {/* {error} */}
            Unable to load the chart at this moment. Please try again later
          </div>
        )}
        {!loading && !error && chartData.labels.length === 0 && (
          <div
            className={`${styles['returned-late-no-data']} ${
              darkMode ? styles['background-dark'] : ''
            }`}
          >
            No data for selected filters
          </div>
        )}
        {!loading && !error && chartData.labels.length > 0 && (
          <Bar
            ref={chartRef}
            data={{ ...chartData, datasets: visibleDatasets }}
            options={options}
            plugins={[ChartDataLabels]}
          />
        )}
      </div>
      {detailOpen && (
        <>
          {/* Backdrop */}
          <div
            className={styles['returned-late-detail-backdrop']}
            role="button"
            tabIndex={0}
            aria-label="Close tool detail panel"
            onClick={() => setDetailOpen(false)}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                setDetailOpen(false);
              }
            }}
          />

          {/* Slide-out Panel */}
          <div
            className={`${styles['returned-late-detail-panel']} ${
              darkMode ? styles['dark-panel'] : ''
            }`}
          >
            <button
              className={styles['returned-late-detail-close']}
              onClick={() => setDetailOpen(false)}
            >
              ✕
            </button>

            {detailLoading && <p>Loading details...</p>}

            {!detailLoading && selectedToolDetail && !selectedToolDetail.error && (
              <>
                <h3>{selectedToolDetail.toolName}</h3>
                {selectedToolDetail.projectName && <p>Project: {selectedToolDetail.projectName}</p>}
                <p>Total Returns: {selectedToolDetail.totalReturns ?? '—'}</p>
                <p>Late Returns: {selectedToolDetail.percentLate}%</p>
                <p>
                  Return Summary: {selectedToolDetail.lateReturns ?? 0} /{' '}
                  {selectedToolDetail.totalReturns ?? 0}
                </p>
                <p>
                  Average Delay:{' '}
                  {selectedToolDetail.avgDelayDays != null
                    ? `${selectedToolDetail.avgDelayDays} days`
                    : '—'}
                </p>
              </>
            )}

            {!detailLoading && selectedToolDetail?.error && <p>{selectedToolDetail.error}</p>}
          </div>
        </>
      )}
    </div>
  );
}
