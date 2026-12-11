import { useState, useEffect, useMemo, useRef } from 'react';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import moment from 'moment';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import Select, { components } from 'react-select';
import { toast } from 'react-toastify';
import { useSelector } from 'react-redux';
import styles from './PaidLaborCost.module.css';
import logger from '../../../../services/logService';
import config from '../../../../config.json';
import { ENDPOINTS } from '../../../../utils/URL';
import { MOCK_DB } from './mockLaborCostData';
import { buildLaborCostTooltip, getCostPercentage, formatCost } from './laborCostTooltip';
import { summarizeLaborHours, formatHours } from './laborHours';
import PropTypes from 'prop-types';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const formatCompactCurrency = value => {
  const magnitude = Math.abs(value);
  if (magnitude >= 1e6) return `$${Number((value / 1e6).toFixed(1))}M`;
  if (magnitude >= 1e3) return `$${Number((value / 1e3).toFixed(1))}k`;
  return `$${value.toLocaleString()}`;
};

const updateTaskLabelRotation = (chart, width) => {
  const spacePerTask = (width - 70) / Math.max(chart.data.labels.length, 1);
  const longestLabel = Math.max(0, ...chart.data.labels.map(label => String(label).length * 7));
  let rotation = 0;
  if (spacePerTask < 65) {
    rotation = 90;
  } else if (spacePerTask < longestLabel + 12) {
    rotation = 45;
  }
  chart.options.scales.x.ticks.minRotation = rotation;
  chart.options.scales.x.ticks.maxRotation = rotation;
};

const barValueLabelPlugin = {
  id: 'barValueLabelPlugin',
  beforeUpdate(chart) {
    updateTaskLabelRotation(chart, chart.width);
  },
  afterDatasetsDraw(chart, _args, pluginOptions) {
    const { ctx, chartArea } = chart;
    if (!chartArea) return;
    ctx.save();
    ctx.font = '600 11px Arial';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const entries = chart.data.labels.flatMap((_task, index) =>
      chart.data.datasets.flatMap((dataset, datasetIndex) => {
        const meta = chart.getDatasetMeta(datasetIndex);
        if (meta.hidden || !meta.data[index]) return [];
        const value = dataset.data[index];
        if (!Number.isFinite(value)) return [];
        const label = formatCompactCurrency(value);
        const { x, y } = meta.data[index].getProps(['x', 'y'], true);
        return [
          {
            label,
            x,
            y: y - 10,
            length: ctx.measureText(label).width + 12,
            color: Array.isArray(dataset.backgroundColor)
              ? dataset.backgroundColor[index]
              : dataset.backgroundColor,
            outline: Array.isArray(dataset.borderColor)
              ? dataset.borderColor[index]
              : dataset.borderColor,
          },
        ];
      }),
    );
    const slant = -Math.PI / 3;
    const bounds = entries.map(entry => ({
      left: entry.x - 6,
      right: entry.x + entry.length * Math.cos(slant) + 6,
      top: entry.y + entry.length * Math.sin(slant) - 6,
      bottom: entry.y + 6,
    }));
    const crowded = bounds.some(
      (box, index) =>
        box.left < chartArea.left ||
        box.right > chartArea.right ||
        box.top < chartArea.top ||
        bounds
          .slice(0, index)
          .some(
            other =>
              box.left < other.right &&
              box.right > other.left &&
              box.top < other.bottom &&
              box.bottom > other.top,
          ),
    );
    // Rotate every value together rather than dropping individual values or pairs.
    const angle = crowded ? -Math.PI / 2 : slant;
    entries.forEach(entry => {
      const x = Math.min(chartArea.right - 6, Math.max(chartArea.left + 6, entry.x));
      const y = Math.min(chartArea.bottom - 6, Math.max(chartArea.top + entry.length + 6, entry.y));
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = entry.color;
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = entry.outline || entry.color;
      ctx.lineWidth = 1;
      if (pluginOptions.darkMode) ctx.stroke();
      ctx.fillStyle = pluginOptions.darkMode ? '#f8fafc' : '#334155';
      ctx.fillText(entry.label, 7, 0);
      ctx.restore();
    });
    ctx.restore();
  },
};
const isValidISODate = dateString => {
  if (!dateString) return false;
  return moment(dateString).isValid();
};

const isDevelopmentEnvironment = () => {
  if (globalThis.window === undefined) {
    return process.env.NODE_ENV === 'development';
  }
  const hostname = globalThis.window.location.hostname;
  return (
    hostname.includes('dev') ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    process.env.NODE_ENV === 'development'
  );
};

const fetchLaborDataFromAPI = async signal => {
  const token = localStorage.getItem(config.tokenKey);
  const headers = {
    'Content-Type': 'application/json',
    ...(token && { Authorization: token }),
  };

  const response = await fetch(`${ENDPOINTS.APIEndpoint()}/labor-cost`, {
    method: 'GET',
    headers,
    cache: 'no-store',
    signal,
  });

  if (!response.ok) throw new Error(`Status ${response.status}`);
  return response.json();
};

const formatApiData = apiData => {
  const dataToProcess = apiData.data || apiData || [];
  return dataToProcess
    .map(item => {
      const projName = typeof item.project === 'object' ? item.project?.name : item.project;
      const taskName =
        typeof item.task === 'object' ? item.task?.name || item.task?.taskName : item.task;
      const itemCost = Number(item.cost) || 0;
      const itemBudget =
        item.budget === null || item.budget === undefined ? itemCost * 0.9 : Number(item.budget);
      return {
        ...item,
        project: projName || 'Unknown Project',
        task: taskName || 'Unknown Task',
        cost: itemCost,
        budget: itemBudget,
        date: item.date,
      };
    })
    .filter(item => item.date && isValidISODate(item.date));
};

function aggregateData(data, taskFilter, projectFilter, dateRange) {
  if (!Array.isArray(data)) {
    return { labels: [], aggregation: {}, tasksToInclude: [] };
  }

  // Match the reporting API's UTC dates to the calendar days selected in the picker.
  const startDay = dateRange.startDate && moment(dateRange.startDate).format('YYYY-MM-DD');
  const endDay = dateRange.endDate && moment(dateRange.endDate).format('YYYY-MM-DD');
  const validData = data.filter(item => {
    const recordDay = moment.utc(item.date).format('YYYY-MM-DD');
    if (startDay && recordDay < startDay) return false;
    if (endDay && recordDay > endDay) return false;
    if (projectFilter !== 'All Projects' && item.project !== projectFilter) return false;
    if (taskFilter.length > 0 && !taskFilter.includes(item.task)) return false;
    return true;
  });

  if (validData.length === 0) {
    return { labels: [], aggregation: {}, tasksToInclude: [] };
  }

  const label = projectFilter === 'All Projects' ? 'All Projects' : projectFilter;
  const aggregation = { [label]: { totalCost: 0, totalBudget: 0, tasks: Object.create(null) } };
  const distinctTasks = [...new Set(validData.map(d => d.task))];

  const tasksToInclude = distinctTasks;

  tasksToInclude.forEach(t => {
    aggregation[label].tasks[t] = { cost: 0, budget: 0, entries: [] };
  });

  validData.forEach(item => {
    aggregation[label].totalCost += item.cost;
    aggregation[label].totalBudget += item.budget;
    if (tasksToInclude.includes(item.task)) {
      aggregation[label].tasks[item.task].cost += item.cost;
      aggregation[label].tasks[item.task].budget += item.budget;
      aggregation[label].tasks[item.task].entries.push(item);
    }
  });

  tasksToInclude.forEach(task => {
    const totals = aggregation[label].tasks[task];
    totals.laborDetails = summarizeLaborHours(totals.entries);
  });
  aggregation[label].laborDetails = summarizeLaborHours(validData);

  return { labels: [label], aggregation, tasksToInclude };
}

const calculateVarianceMetrics = (displayTotalCost, displayTotalBudget, componentStyles) => {
  const absoluteVariance = Math.abs(displayTotalCost - displayTotalBudget);
  const variancePercentage =
    displayTotalBudget > 0
      ? ((displayTotalCost - displayTotalBudget) / displayTotalBudget) * 100
      : 0;

  let varianceClass = componentStyles.varianceNeutral;
  if (absoluteVariance > 0.01) {
    varianceClass =
      displayTotalCost > displayTotalBudget
        ? componentStyles.varianceOver
        : componentStyles.varianceUnder;
  }

  return { absoluteVariance, variancePercentage, varianceClass };
};

const getOptionBackgroundColor = (darkMode, isSelected, isFocused) => {
  if (isSelected) return darkMode ? '#e8a71c' : '#0d55b3';
  if (isFocused) return darkMode ? '#3a506b' : '#f0f0f0';
  return darkMode ? '#253342' : '#fff';
};

const getOptionColor = (darkMode, isSelected) => {
  if (isSelected) return darkMode ? '#000' : '#fff';
  return darkMode ? '#ffffff' : '#000';
};

const generateSelectStyles = darkMode => ({
  control: base => ({
    ...base,
    minHeight: '38px',
    width: '100%',
    fontSize: '13px',
    backgroundColor: darkMode ? '#253342' : '#fff',
    borderColor: darkMode ? '#2d4059' : '#ccc',
    color: darkMode ? '#ffffff' : '#000',
    boxShadow: 'none',
    borderRadius: '6px',
    '&:hover': { borderColor: darkMode ? '#2d4059' : '#999' },
  }),
  valueContainer: base => ({
    ...base,
    padding: '2px 8px',
    color: darkMode ? '#ffffff' : '#000',
  }),
  input: base => ({
    ...base,
    margin: '0px',
    padding: '0px',
    color: darkMode ? '#ffffff' : '#000',
  }),
  indicatorsContainer: base => ({ ...base, padding: '0 4px' }),
  placeholder: base => ({
    ...base,
    color: darkMode ? '#94a3b8' : '#999',
    fontSize: '13px',
  }),
  singleValue: base => ({
    ...base,
    color: darkMode ? '#ffffff' : '#000',
    fontSize: '13px',
  }),
  menu: base => ({
    ...base,
    backgroundColor: darkMode ? '#253342' : '#fff',
    border: `1px solid ${darkMode ? '#2d4059' : '#ccc'}`,
    borderRadius: '6px',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
    fontSize: '13px',
    zIndex: 9999,
    marginTop: '4px',
  }),
  menuList: base => ({
    ...base,
    backgroundColor: darkMode ? '#253342' : '#fff',
    padding: '4px 0',
    borderRadius: '6px',
  }),
  option: (base, state) => ({
    ...base,
    backgroundColor: getOptionBackgroundColor(darkMode, state.isSelected, state.isFocused),
    color: getOptionColor(darkMode, state.isSelected),
    cursor: 'pointer',
    padding: '8px 12px',
    fontSize: '13px',
    ':active': { backgroundColor: darkMode ? '#3a506b' : '#e0e0e0' },
  }),
  indicatorSeparator: base => ({ ...base, backgroundColor: darkMode ? '#2d4059' : '#ccc' }),
  dropdownIndicator: base => ({
    ...base,
    color: darkMode ? '#94a3b8' : '#999',
    padding: '4px',
    ':hover': { color: darkMode ? '#ffffff' : '#666' },
  }),
  clearIndicator: base => ({
    ...base,
    color: darkMode ? '#94a3b8' : '#999',
    padding: '4px',
    ':hover': { color: darkMode ? '#ffffff' : '#666' },
  }),
});

const LaborCostSummary = ({
  hasData,
  darkMode,
  textColor,
  displayTotalBudget,
  displayTotalCost,
  absoluteVariance,
  variancePercentage,
  varianceClass,
  componentStyles,
  onDrillDown,
}) => {
  return (
    <div
      className={`${componentStyles.summaryContainer} ${
        darkMode ? componentStyles.darkSummaryContainer : ''
      }`}
    >
      <div className={componentStyles.summaryItem}>
        <span className={componentStyles.summaryLabel}>Total Budget</span>
        <span className={componentStyles.summaryValue} style={{ color: textColor }}>
          $
          {displayTotalBudget.toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
        </span>
      </div>
      <div className={componentStyles.summaryItem}>
        <span className={componentStyles.summaryLabel}>Total Actual</span>
        <button
          type="button"
          className={`${componentStyles.summaryValue} ${componentStyles.totalCostButton}`}
          style={{ color: textColor }}
          onClick={onDrillDown}
          disabled={!hasData}
          aria-label="View task breakdown of Total Actual"
          title="View task cost breakdown"
        >
          $
          {displayTotalCost.toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
        </button>
      </div>
      <div className={componentStyles.summaryItem}>
        <span className={componentStyles.summaryLabel}>Variance</span>
        <span className={`${componentStyles.summaryValue} ${varianceClass}`}>
          $
          {absoluteVariance.toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}{' '}
          ({variancePercentage > 0 ? '+' : ''}
          {variancePercentage.toFixed(1)}%)
        </span>
      </div>
    </div>
  );
};

LaborCostSummary.propTypes = {
  hasData: PropTypes.bool.isRequired,
  darkMode: PropTypes.bool.isRequired,
  textColor: PropTypes.string.isRequired,
  displayTotalBudget: PropTypes.number.isRequired,
  displayTotalCost: PropTypes.number.isRequired,
  absoluteVariance: PropTypes.number.isRequired,
  variancePercentage: PropTypes.number.isRequired,
  varianceClass: PropTypes.string.isRequired,
  // eslint-disable-next-line react/forbid-prop-types
  componentStyles: PropTypes.object.isRequired,
  onDrillDown: PropTypes.func.isRequired,
};

const MultiValue = () => null;

const ValueContainer = ({ children, ...props }) => {
  const length = props.getValue().length;
  const color = props.getStyles('singleValue', props).color || 'inherit';
  return (
    <components.ValueContainer {...props}>
      {length > 0 && (
        <div style={{ color }}>
          {length} item{length === 1 ? '' : 's'} selected
        </div>
      )}
      {children}
    </components.ValueContainer>
  );
};

ValueContainer.propTypes = {
  children: PropTypes.node,
  getValue: PropTypes.func.isRequired,
  getStyles: PropTypes.func.isRequired,
};

const Option = props => {
  return (
    <components.Option {...props}>
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <input
          type="checkbox"
          checked={props.isSelected}
          onChange={() => null}
          style={{ marginRight: '8px', cursor: 'pointer' }}
        />
        <span>{props.label}</span>
      </div>
    </components.Option>
  );
};

Option.propTypes = {
  isSelected: PropTypes.bool.isRequired,
  label: PropTypes.string.isRequired,
};

const buildChartDatasets = (tasksToInclude, labels, aggregation, darkMode, allTasks) => {
  const totals = aggregation[labels[0]];
  // Use the full task list so filtering and selection order never reassign colors.
  const colorOrder = [...allTasks].sort((first, second) => {
    if (first < second) return -1;
    if (first > second) return 1;
    return 0;
  });
  const hues = tasksToInclude.map(task => Math.round((colorOrder.indexOf(task) * 137.508) % 360));
  const actualColors = hues.map(hue => `hsl(${hue}, 65%, ${darkMode ? 60 : 40}%)`);
  const budgetColors = hues.map(hue => `hsl(${hue}, 65%, ${darkMode ? 82 : 78}%)`);
  const outlines = hues.map(hue => `hsl(${hue}, 65%, ${darkMode ? 85 : 28}%)`);
  return [
    {
      label: 'Actual',
      costType: 'actual',
      laborDetails: tasksToInclude.map(task => totals?.tasks[task]?.laborDetails),
      backgroundColor: actualColors,
      borderColor: outlines,
      borderWidth: darkMode ? 1 : 0,
      borderRadius: 4,
      data: tasksToInclude.map(task => totals?.tasks[task]?.cost || 0),
      maxBarThickness: 40,
      categoryPercentage: 0.8,
      barPercentage: 0.9,
    },
    {
      label: 'Budget',
      costType: 'budget',
      backgroundColor: budgetColors,
      borderColor: outlines,
      borderWidth: darkMode ? 1 : 0,
      borderRadius: 4,
      data: tasksToInclude.map(task => totals?.tasks[task]?.budget || 0),
      maxBarThickness: 40,
      categoryPercentage: 0.8,
      barPercentage: 0.9,
    },
  ];
};

const buildChartOptions = (textColor, darkMode, totalCost, totalBudget, onDrillDown) => ({
  responsive: true,
  maintainAspectRatio: false,
  onResize(chart, size) {
    updateTaskLabelRotation(chart, size.width);
  },
  layout: { padding: { top: 16, left: 8, right: 8, bottom: 8 } },
  interaction: { mode: 'index', intersect: false },
  onClick: (_event, elements) => {
    if (elements.length > 0) onDrillDown();
  },
  plugins: {
    barValueLabelPlugin: { darkMode },
    legend: { display: false },
    datalabels: {
      display: false,
      anchor: 'end',
      align: 'top',
      offset: 2,
      color: darkMode ? '#ffffff' : '#333333',
      font: { weight: '600', size: 11 },
      textStrokeColor: darkMode ? '#1e293b' : '#ffffff',
      textStrokeWidth: 3,
      formatter: value => {
        if (!value) return '';
        return value >= 1000 ? `$${(value / 1000).toFixed(1).replace('.0', '')}k` : `$${value}`;
      },
    },
    tooltip: {
      backgroundColor: darkMode ? '#1e293b' : '#ffffff',
      titleColor: darkMode ? '#f8fafc' : '#0f172a',
      bodyColor: darkMode ? '#f8fafc' : '#0f172a',
      borderColor: darkMode ? '#334155' : '#e2e8f0',
      borderWidth: 1,
      callbacks: {
        label(context) {
          return buildLaborCostTooltip(context, totalCost, totalBudget);
        },
      },
    },
  },
  scales: {
    x: {
      grid: { display: false },
      ticks: {
        font: { size: 12 },
        color: textColor,
        autoSkip: false,
        maxRotation: 45,
        minRotation: 0,
      },
      offset: true,
    },
    y: {
      grace: '35%',
      grid: { color: darkMode ? '#334155' : '#e2e8f0' },
      beginAtZero: true,
      title: { display: true, text: 'Cost ($)', font: { size: 12 }, color: textColor },
      ticks: {
        maxTicksLimit: 6,
        font: { size: 12 },
        color: textColor,
        callback: formatCompactCurrency,
      },
    },
  },
});

export default function PaidLaborCost() {
  const [data, setData] = useState([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [usingSampleData, setUsingSampleData] = useState(false);

  const darkMode = useSelector(state => state.theme.darkMode);
  const textColor = darkMode ? '#ffffff' : '#333';
  // Filter States
  const [taskFilter, setTaskFilter] = useState([]); // Array of selected task names, empty = all tasks
  const [projectFilter, setProjectFilter] = useState('All Projects');
  const [dateRange, setDateRange] = useState({ startDate: null, endDate: null });
  const [viewMode, setViewMode] = useState('tasks');
  const [sortOrder, setSortOrder] = useState('highest');
  const [sortColumn, setSortColumn] = useState('cost');
  const handleColumnSort = column => {
    setSortOrder(current =>
      sortColumn === column && current === 'highest' ? 'lowest' : 'highest',
    );
    setSortColumn(column);
  };
  const [hiddenTasks, setHiddenTasks] = useState([]);
  const toggleTaskVisibility = task =>
    setHiddenTasks(previous =>
      previous.includes(task) ? previous.filter(item => item !== task) : [...previous, task],
    );
  const breakdownRef = useRef(null);
  const [drillDownRequest, setDrillDownRequest] = useState(0);

  const drillDown = () => {
    setViewMode('tasks');
    setDrillDownRequest(request => request + 1);
  };

  useEffect(() => {
    if (!drillDownRequest) return undefined;
    const timer = setTimeout(() => {
      breakdownRef.current?.focus();
      breakdownRef.current?.scrollIntoView?.({ block: 'nearest' });
    }, 0);
    return () => clearTimeout(timer);
  }, [drillDownRequest]);

  useEffect(() => {
    const abortController = new AbortController();

    const loadData = async () => {
      try {
        const apiData = await fetchLaborDataFromAPI(abortController.signal);
        setData(formatApiData(apiData));
      } catch (error) {
        if (error.name === 'AbortError') return;
        if (isDevelopmentEnvironment()) {
          setUsingSampleData(true);
          setData(formatApiData({ data: MOCK_DB }));
        } else {
          logger.logError(error);
          toast.error('Error fetching data.');
          setData([]);
        }
      } finally {
        setInitialLoading(false);
      }
    };

    loadData();

    return () => {
      abortController.abort();
    };
  }, []);

  const allAvailableProjects = useMemo(() => [...new Set(data.map(d => d.project))], [data]);
  const allAvailableTasks = useMemo(() => [...new Set(data.map(d => d.task))], [data]);

  const { labels, aggregation, tasksToInclude } = useMemo(
    () => aggregateData(data, taskFilter, projectFilter, dateRange),
    [data, taskFilter, projectFilter, dateRange],
  );

  const displayTotalCost = labels.length > 0 ? aggregation[labels[0]]?.totalCost || 0 : 0;
  const displayTotalBudget = labels.length > 0 ? aggregation[labels[0]]?.totalBudget || 0 : 0;
  const sortedTasks = useMemo(
    () =>
      [...tasksToInclude].sort((first, second) => {
        const totals = aggregation[labels[0]]?.tasks;
        const firstCost = totals?.[first]?.cost || 0;
        const secondCost = totals?.[second]?.cost || 0;
        const difference =
          sortColumn === 'share'
            ? getCostPercentage(firstCost, displayTotalCost) -
              getCostPercentage(secondCost, displayTotalCost)
            : firstCost - secondCost;
        return (sortOrder === 'highest' ? -difference : difference) || first.localeCompare(second);
      }),
    [tasksToInclude, aggregation, labels, sortOrder, sortColumn, displayTotalCost],
  );
  const displayedLabels = viewMode === 'tasks' ? sortedTasks : labels;
  const showHours = tasksToInclude.some(
    task => aggregation[labels[0]]?.tasks[task]?.laborDetails.hoursStatus !== 'unavailable',
  );
  const showRates = tasksToInclude.some(
    task => aggregation[labels[0]]?.tasks[task]?.laborDetails.hourlyRate !== null,
  );

  const { absoluteVariance, variancePercentage, varianceClass } = useMemo(
    () => calculateVarianceMetrics(displayTotalCost, displayTotalBudget, styles),
    [displayTotalCost, displayTotalBudget],
  );

  const taskOptions = useMemo(() => allAvailableTasks.map(task => ({ label: task, value: task })), [
    allAvailableTasks,
  ]);

  const projectOptions = useMemo(
    () => [
      { label: 'ALL', value: 'All Projects' },
      ...allAvailableProjects.map(proj => ({ label: proj, value: proj })),
    ],
    [allAvailableProjects],
  );

  const handleStartDateChange = date => setDateRange(prev => ({ ...prev, startDate: date }));
  const handleEndDateChange = date => setDateRange(prev => ({ ...prev, endDate: date }));

  const selectStyles = useMemo(() => generateSelectStyles(darkMode), [darkMode]);

  const taskDatasets = useMemo(() => {
    const datasets = buildChartDatasets(
      sortedTasks,
      labels,
      aggregation,
      darkMode,
      allAvailableTasks,
    );
    if (viewMode === 'tasks') {
      return datasets.map(dataset => ({
        ...dataset,
        data: dataset.data.map((value, index) =>
          hiddenTasks.includes(sortedTasks[index]) ? null : value,
        ),
      }));
    }
    return datasets.map(dataset => ({
      ...dataset,
      data: [dataset.costType === 'actual' ? displayTotalCost : displayTotalBudget],
      backgroundColor: [dataset.costType === 'actual' ? '#2878b5' : '#9bc5e5'],
      borderColor: [darkMode ? '#e2e8f0' : '#2878b5'],
      laborDetails: [aggregation[labels[0]]?.laborDetails],
    }));
  }, [
    sortedTasks,
    labels,
    aggregation,
    darkMode,
    allAvailableTasks,
    viewMode,
    displayTotalCost,
    displayTotalBudget,
    hiddenTasks,
  ]);

  const legendRef = useRef(null);
  const chartPlugins = useMemo(
    () => [
      {
        ...barValueLabelPlugin,
        afterLayout(chart) {
          const legend = legendRef.current;
          if (!legend || !chart.chartArea) return;
          const { left, right } = chart.chartArea;
          legend.style.setProperty('--plot-left', `${left}px`);
          legend.style.setProperty('--plot-right', `${chart.width - right}px`);
        },
      },
    ],
    [],
  );
  const chartData = { labels: displayedLabels, datasets: taskDatasets };
  const options = buildChartOptions(
    textColor,
    darkMode,
    displayTotalCost,
    displayTotalBudget,
    drillDown,
  );

  if (initialLoading) {
    return (
      <div className={styles.paidLaborCostContainer}>
        <h4 className={styles.paidLaborCostTitle}>Paid Labor Cost</h4>
        <div className={styles.paidLaborCostLoading}>Loading data...</div>
      </div>
    );
  }

  return (
    <div className={`${styles.paidLaborCostContainer} ${darkMode ? styles.darkMode : ''}`}>
      <h4 className={styles.paidLaborCostTitle}>Paid Labor Cost</h4>
      {usingSampleData && (
        <p role="status">Showing development sample data. Database records are not loaded.</p>
      )}
      <div className={styles.filtersGrid}>
        <div className={styles.filterGroup}>
          <label className={styles.filterLabel} htmlFor="task-filter">
            Tasks
          </label>
          <Select
            inputId="task-filter"
            isMulti
            closeMenuOnSelect={false}
            hideSelectedOptions={false}
            components={{ MultiValue, ValueContainer, Option }}
            options={taskOptions}
            value={taskOptions.filter(option => taskFilter.includes(option.value))}
            onChange={selected =>
              setTaskFilter(selected ? selected.map(option => option.value) : [])
            }
            isClearable
            placeholder="All tasks"
            classNamePrefix="select"
            styles={selectStyles}
          />
        </div>
        <div className={styles.filterGroup}>
          <label className={styles.filterLabel} htmlFor="project-filter">
            Project
          </label>
          <Select
            inputId="project-filter"
            options={projectOptions}
            value={projectOptions.find(option => option.value === projectFilter)}
            onChange={selected => setProjectFilter(selected ? selected.value : 'All Projects')}
            isClearable={false}
            placeholder="Select project"
            classNamePrefix="select"
            styles={selectStyles}
          />
        </div>
        <div className={`${styles.filterGroup} ${styles.dateFilterGroup}`}>
          <label className={styles.filterLabel} htmlFor="start-date">
            Date Range
          </label>
          <div className={styles.dateRangeFlex}>
            <div className={styles.datePickerWrapper}>
              <DatePicker
                id="start-date"
                selected={dateRange.startDate}
                onChange={handleStartDateChange}
                selectsStart
                startDate={dateRange.startDate}
                endDate={dateRange.endDate}
                maxDate={
                  dateRange.endDate ? new Date(Math.min(dateRange.endDate, new Date())) : new Date()
                }
                placeholderText="Start Date"
                isClearable
                dateFormat="MM/dd/yyyy"
                aria-label="Start Date"
                className={`${styles.dateInput} ${darkMode ? styles.darkDateInput : ''}`}
                calendarClassName={
                  darkMode ? 'paid-labor-cost-dark-calendar' : 'paid-labor-cost-calendar'
                }
              />
            </div>

            <span className={styles.dateSeparator}>to</span>

            <div className={styles.datePickerWrapper}>
              <DatePicker
                id="end-date"
                aria-label="End Date"
                selected={dateRange.endDate}
                onChange={handleEndDateChange}
                selectsEnd
                startDate={dateRange.startDate}
                endDate={dateRange.endDate}
                minDate={dateRange.startDate}
                maxDate={new Date()}
                placeholderText="End Date"
                isClearable
                dateFormat="MM/dd/yyyy"
                className={`${styles.dateInput} ${darkMode ? styles.darkDateInput : ''}`}
                calendarClassName={
                  darkMode ? 'paid-labor-cost-dark-calendar' : 'paid-labor-cost-calendar'
                }
              />
            </div>
          </div>
        </div>
      </div>
      <div className={styles.viewControls}>
        <fieldset className={styles.viewToggle}>
          <legend>Cost view</legend>
          <button
            type="button"
            aria-pressed={viewMode === 'aggregate'}
            onClick={() => setViewMode('aggregate')}
          >
            Aggregate
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'tasks'}
            onClick={() => setViewMode('tasks')}
          >
            Tasks
          </button>
        </fieldset>
        {viewMode === 'tasks' && (
          <label className={styles.sortControl}>
            Sort tasks by cost
            <select
              value={sortOrder}
              onChange={event => {
                setSortColumn('cost');
                setSortOrder(event.target.value);
              }}
            >
              <option value="highest">Highest to lowest</option>
              <option value="lowest">Lowest to highest</option>
            </select>
          </label>
        )}
      </div>
      <div className={styles.chartAndLegendScroll}>
        <div
          className={styles.chartAndLegendContent}
          style={{ '--task-count': displayedLabels.length }}
        >
          <div className={styles.paidLaborCostChartWrapper}>
            <div className={styles.paidLaborCostChartContainer}>
              {labels.length === 0 ? (
                <div className={styles.emptyState}>No data available for the selected filters.</div>
              ) : (
                <Bar
                  key="theme-consistent-labor-chart"
                  data={chartData}
                  options={options}
                  plugins={chartPlugins}
                  role="img"
                  aria-label={`Paid labor cost ${viewMode} for ${projectFilter}: Actual and Budget`}
                />
              )}
            </div>
          </div>
          {labels.length > 0 && (
            <fieldset
              ref={legendRef}
              className={styles.chartLegend}
              aria-label="Paid labor cost legend"
            >
              {taskDatasets.map(dataset => (
                <div key={dataset.label} className={styles.chartLegendRow}>
                  <span className={styles.chartLegendLabel}>{dataset.label}</span>
                  <ul
                    className={styles.chartLegendValues}
                    aria-label={`${dataset.label} colors`}
                    style={{
                      gridTemplateColumns: `repeat(${displayedLabels.length}, minmax(0, 1fr))`,
                    }}
                  >
                    {displayedLabels.map((task, index) => (
                      <li
                        key={task}
                        className={styles.chartLegendValue}
                        aria-label={`${task} ${dataset.label}`}
                      >
                        <button
                          type="button"
                          className={styles.legendTaskToggle}
                          disabled={viewMode !== 'tasks'}
                          aria-label={`${
                            hiddenTasks.includes(task) ? 'Show' : 'Hide'
                          } ${task} bars (${dataset.label})`}
                          aria-pressed={!hiddenTasks.includes(task)}
                          onClick={() => toggleTaskVisibility(task)}
                          title={hiddenTasks.includes(task) ? `Show ${task}` : `Hide ${task}`}
                        >
                          <span
                            aria-hidden="true"
                            className={styles.taskLegendSwatch}
                            style={{
                              backgroundColor: dataset.backgroundColor[index],
                              borderColor: dataset.borderColor[index],
                              borderWidth: darkMode ? 1 : 0,
                            }}
                          />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </fieldset>
          )}
        </div>
      </div>
      {viewMode === 'tasks' && labels.length > 0 && (
        <section className={styles.taskBreakdown} aria-labelledby="labor-task-breakdown-title">
          <h5 id="labor-task-breakdown-title" ref={breakdownRef} tabIndex={-1}>
            Task contributions
          </h5>
          <p>Actual labor cost and percentage of the total for the selected filters.</p>
          {(showHours || showRates) && (
            <p className={styles.dataAvailability}>
              Average rates are weighted by hours. Partial hours exclude entries without recorded
              hours.
            </p>
          )}
          <div
            className={styles.contributionScroll}
            role="region"
            aria-label="Scrollable task cost breakdown"
          >
            <table
              className={`${styles.contributionTable} ${
                !showHours && !showRates ? styles.costOnlyTable : ''
              }`}
              aria-label="Task cost contributions"
            >
              <caption>Task-level paid labor breakdown</caption>
              <colgroup>
                <col className={styles.taskNameColumn} />
                {showHours && <col />}
                {showRates && <col />}
                <col />
                <col />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">Task</th>
                  {showHours && <th scope="col">Hours worked</th>}
                  {showRates && <th scope="col">Rate ($/hr)</th>}
                  {[
                    { column: 'cost', label: 'Actual cost' },
                    { column: 'share', label: 'Share of total' },
                  ].map(({ column, label }) => (
                    <th
                      key={column}
                      scope="col"
                      aria-sort={
                        sortColumn === column
                          ? sortOrder === 'highest'
                            ? 'descending'
                            : 'ascending'
                          : 'none'
                      }
                    >
                      <button
                        type="button"
                        className={styles.sortHeaderButton}
                        onClick={() => handleColumnSort(column)}
                        title={`Sort ${label.toLowerCase()} ${
                          sortColumn === column && sortOrder === 'highest'
                            ? 'ascending'
                            : 'descending'
                        }`}
                      >
                        {label}
                        <span aria-hidden="true" className={styles.sortArrows}>
                          <span data-active={sortColumn === column && sortOrder === 'lowest'}>
                            ↑
                          </span>
                          <span data-active={sortColumn === column && sortOrder === 'highest'}>
                            ↓
                          </span>
                        </span>
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sortedTasks.map(task => {
                  const cost = aggregation[labels[0]].tasks[task].cost;
                  const details = aggregation[labels[0]].tasks[task].laborDetails;
                  const percentage = getCostPercentage(cost, displayTotalCost);
                  let share = 'Unavailable';
                  if (displayTotalCost > 0) {
                    share = `${
                      percentage > 0 && percentage < 0.1 ? '<0.1' : percentage.toFixed(1)
                    }%`;
                  }
                  return (
                    <tr key={task}>
                      <th scope="row" title={task}>
                        {task}
                      </th>
                      {showHours && <td>{formatHours(details)}</td>}
                      {showRates && (
                        <td>
                          {details.hourlyRate === null
                            ? 'Unavailable'
                            : `${formatCost(details.hourlyRate)}${
                                details.rateLabel === 'Average hourly rate' ? ' (avg.)' : ''
                              }`}
                        </td>
                      )}
                      <td>{formatCost(cost)}</td>
                      <td>{share}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Filtered total</th>
                  {showHours && <td>{formatHours(aggregation[labels[0]].laborDetails)}</td>}
                  {showRates && (
                    <td>
                      {aggregation[labels[0]].laborDetails.hourlyRate === null
                        ? 'Unavailable'
                        : `${formatCost(aggregation[labels[0]].laborDetails.hourlyRate)} (avg.)`}
                    </td>
                  )}
                  <td>{formatCost(displayTotalCost)}</td>
                  <td>{displayTotalCost > 0 ? '100%' : 'Unavailable'}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}

      <LaborCostSummary
        hasData={labels.length > 0}
        darkMode={darkMode}
        textColor={textColor}
        displayTotalBudget={displayTotalBudget}
        displayTotalCost={displayTotalCost}
        absoluteVariance={absoluteVariance}
        variancePercentage={variancePercentage}
        varianceClass={varianceClass}
        componentStyles={styles}
        onDrillDown={drillDown}
      />
    </div>
  );
}
