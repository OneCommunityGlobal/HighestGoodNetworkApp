import { useRef, useEffect, useState, useMemo } from 'react';
import { useSelector } from 'react-redux';
import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';
import { Line, Bar } from 'react-chartjs-2';
import DatePicker from 'react-datepicker';
import ChartDataLabels from 'chartjs-plugin-datalabels';
import styles from './RentalChart.module.css';
import datePickerStyles from './RentalDatePicker.module.css';
import { getCurrentYearRange, formatCurrency } from './rentalChartUtils';
import { toast } from 'react-toastify';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
);

const PROJECT_COLORS = [
  { borderColor: 'rgb(53, 162, 235)', backgroundColor: 'rgba(53, 162, 235, 0.5)' },
  { borderColor: 'rgb(255, 99, 132)', backgroundColor: 'rgba(255, 99, 132, 0.5)' },
  { borderColor: 'rgb(75, 192, 192)', backgroundColor: 'rgba(75, 192, 192, 0.5)' },
  { borderColor: 'rgb(255, 159, 64)', backgroundColor: 'rgba(255, 159, 64, 0.5)' },
  { borderColor: 'rgb(153, 102, 255)', backgroundColor: 'rgba(153, 102, 255, 0.5)' },
  { borderColor: 'rgb(54, 162, 235)', backgroundColor: 'rgba(54, 162, 235, 0.5)' },
];

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const CHART_COLORS = {
  darkBg: 'transparent',
  lightBg: '#ffffff',
  darkText: '#e0e0e0',
  lightText: '#333333',
};

const FILTER_ALL = 'All';
const MIN_LABELED_CHART_WIDTH = 600;
// Below this width the chart switches to smaller fonts and shorter axis titles
const COMPACT_CHART_WIDTH = 576;

const filterRentalData = (data, selectedProject, selectedTool, dateRange) =>
  data.filter(item => {
    if (selectedProject !== 'All' && item.projectId !== selectedProject) {
      return false;
    }
    if (selectedTool !== 'All' && item.toolName !== selectedTool) {
      return false;
    }
    const itemDate = new Date(item.date);
    return itemDate >= dateRange.startDate && itemDate <= dateRange.endDate;
  });

const buildMonthsRange = dateRange => {
  const startYear = dateRange.startDate.getFullYear();
  const endYear = dateRange.endDate.getFullYear();
  const startMonth = dateRange.startDate.getMonth();
  const endMonth = dateRange.endDate.getMonth();

  const totalMonths = (endYear - startYear) * 12 + (endMonth - startMonth) + 1;

  const labels = [];
  const monthsInRange = [];

  for (let i = 0; i < totalMonths; i += 1) {
    const year = startYear + Math.floor((startMonth + i) / 12);
    const month = (startMonth + i) % 12;
    labels.push(`${MONTHS[month]} ${year}`);
    monthsInRange.push({ year, month });
  }

  return { labels, monthsInRange, totalMonths };
};

// One decimal max, e.g. 16.342 -> "16.3%", 20 -> "20%"
const formatPercent = value => `${Number(Number(value).toFixed(1))}%`;

const getProjectName = (projMap, projectId) =>
  projMap instanceof Map && projMap.has(projectId) ? projMap.get(projectId) : 'Unknown Project';

const aggregateDataByProject = (filteredData, monthsInRange, totalMonths, chartType, projMap) => {
  const groupMap = new Map();

  for (const item of filteredData) {
    const date = new Date(item.date);
    const monthIndex = monthsInRange.findIndex(
      m => m.year === date.getFullYear() && m.month === date.getMonth(),
    );
    if (monthIndex === -1) {
      continue;
    }

    const groupKey = item.projectId;
    if (!groupMap.has(groupKey)) {
      groupMap.set(groupKey, {
        key: groupKey,
        name: getProjectName(projMap, groupKey),
        rental: new Array(totalMonths).fill(0),
        material: new Array(totalMonths).fill(0),
        monthsWithData: new Set(),
      });
    }

    const group = groupMap.get(groupKey);
    group.rental[monthIndex] += Number(item.rentalCost) || 0;
    group.material[monthIndex] += Number(item.totalMaterialCost) || 0;
    group.monthsWithData.add(monthIndex);
  }

  // A month's percentage comes from that month's totals: sum(rental) / sum(materials) * 100
  for (const group of groupMap.values()) {
    group.dataPoints = group.rental.map((rental, i) => {
      if (!group.monthsWithData.has(i)) return undefined;
      if (chartType !== 'percentage') return rental;
      return group.material[i] > 0 ? (rental / group.material[i]) * 100 : undefined;
    });
  }

  return groupMap;
};

const buildDatasetsFromGroupMap = groupMap =>
  Array.from(groupMap.values()).map((group, index) => {
    const colorIndex = index % PROJECT_COLORS.length;

    return {
      label: group.name,
      data: group.dataPoints,
      borderColor: PROJECT_COLORS[colorIndex].borderColor,
      backgroundColor: PROJECT_COLORS[colorIndex].backgroundColor,
      marginRight: 20,
      tension: 0.4,
      fill: false,
      pointRadius: ctx => (group.monthsWithData.has(ctx.dataIndex) ? 5 : 0),
      pointHoverRadius: 8,
      spanGaps: true,
    };
  });

// Label above the point when it's the month's highest visible value, below otherwise,
// so labels for nearby points split apart instead of covering each other
const isHighestInMonth = ({ chart, dataIndex, datasetIndex, dataset }) => {
  const value = dataset.data[dataIndex];
  return !chart.data.datasets.some(
    (other, i) => i !== datasetIndex && chart.isDatasetVisible(i) && other.data[dataIndex] > value,
  );
};

const getDatalabelFormatter = (value, chartType) => {
  if (value == null || Number.isNaN(value)) return '';
  if (chartType === 'percentage') {
    return formatPercent(value);
  }
  return formatCurrency(value);
};

const getYAxisTitle = (chartType, isCompact) => {
  if (chartType === 'percentage') {
    return isCompact ? '% of Materials Cost' : 'Percentage of Total Materials Cost (%)';
  }
  return isCompact ? 'Rental Cost ($)' : 'Total Rental Cost ($)';
};

const formatDate = date => `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()}`;

const buildChartTitle = (
  selectedProject,
  selectedTool,
  dateRange,
  availableProjects,
  chartType,
) => {
  const toolPart = selectedTool === FILTER_ALL ? '' : ` for ${selectedTool}`;
  // The cost view draws one total line; only the percentage view has a line per project
  let projectPart = ` in ${getProjectName(availableProjects, selectedProject)}`;
  if (selectedProject === FILTER_ALL) {
    projectPart = chartType === 'percentage' ? ' by Project' : ' for All Projects';
  }

  return `Rental Costs${toolPart}${projectPart} (${formatDate(dateRange.startDate)} - ${formatDate(
    dateRange.endDate,
  )})`;
};

export default function RentalChart() {
  const chartRef = useRef(null);
  const chartWrapperRef = useRef(null);
  const [chartWidth, setChartWidth] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [chartType, setChartType] = useState('cost');
  const [selectedProject, setSelectedProject] = useState(FILTER_ALL);
  const [selectedTool, setSelectedTool] = useState(FILTER_ALL);
  const darkMode = useSelector(state => state.theme.darkMode);
  const bmProjects = useSelector(state => state.bmProjects);

  const [dateRange, setDateRange] = useState(getCurrentYearRange);

  const [fallbackProjectNames, setFallbackProjectNames] = useState(new Map());
  const [rawData, setRawData] = useState([]);
  const [rentalCostData, setRentalCostData] = useState([]);
  const [costBreakdownData, setCostBreakdownData] = useState([]);

  // Only list projects that have rental data; prefer names from the BM projects list
  const availableProjects = useMemo(() => {
    const bmProjectNames = new Map(
      (Array.isArray(bmProjects) ? bmProjects : []).map(p => [p._id, p.name]),
    );
    const projectMap = new Map();
    rawData.forEach(item => {
      if (item.projectId && !projectMap.has(item.projectId)) {
        projectMap.set(
          item.projectId,
          bmProjectNames.get(item.projectId) ||
            fallbackProjectNames.get(item.projectId) ||
            getProjectName(null, item.projectId),
        );
      }
    });
    return projectMap;
  }, [rawData, bmProjects, fallbackProjectNames]);

  // Tools are picked per project, so the list only has the selected project's tools
  const availableTools = useMemo(() => {
    if (selectedProject === FILTER_ALL) return [];
    const projectData = rawData.filter(item => item.projectId === selectedProject);
    return [...new Set(projectData.map(item => item.toolName))].sort((a, b) =>
      a.localeCompare(b, undefined, { sensitivity: 'base' }),
    );
  }, [rawData, selectedProject]);

  useEffect(() => {
    if (selectedTool !== FILTER_ALL && !availableTools.includes(selectedTool)) {
      setSelectedTool(FILTER_ALL);
    }
  }, [availableTools, selectedTool]);

  const chartData = useMemo(() => {
    if (chartType === 'percentage') {
      const filtered = filterRentalData(rawData, selectedProject, selectedTool, dateRange);
      const { labels, monthsInRange, totalMonths } = buildMonthsRange(dateRange);
      const groupMap = aggregateDataByProject(
        filtered,
        monthsInRange,
        totalMonths,
        chartType,
        availableProjects,
      );
      return { labels, datasets: buildDatasetsFromGroupMap(groupMap) };
    }
    return {
      labels: rentalCostData.map(item => item.date),
      datasets: [
        {
          label: 'Total Rental Cost',
          data: rentalCostData.map(item => item.value),
          borderColor: 'rgb(53, 162, 235)',
          backgroundColor: 'rgba(53, 162, 235, 0.5)',
          tension: 0.4,
          fill: false,
        },
      ],
    };
  }, [
    chartType,
    rawData,
    selectedProject,
    selectedTool,
    dateRange,
    availableProjects,
    rentalCostData,
  ]);

  const stackedBarData = useMemo(
    () => ({
      labels: costBreakdownData.map(item => item.projectName),
      datasets: [
        {
          label: 'Tools costs due to owned tools',
          data: costBreakdownData.map(item => item.ownedToolsCost),
          backgroundColor: 'rgba(53, 162, 235, 0.7)',
        },
        {
          label: 'Tools costs due to rented tools',
          data: costBreakdownData.map(item => item.rentedToolsCost),
          backgroundColor: 'rgba(255, 99, 132, 0.7)',
        },
      ],
    }),
    [costBreakdownData],
  );

  const stackedBarOptions = useMemo(() => {
    const textColor = darkMode ? '#ffffff' : '#000000';
    const gridColor = darkMode ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)';

    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
          labels: {
            color: textColor,
          },
        },
        title: {
          display: true,
          text: 'How Much of Tools Costs Are Due to Rentals?',
          color: textColor,
        },
        datalabels: {
          display: true,
          color: textColor,
          formatter: value => formatCurrency(value),
        },
      },
      scales: {
        x: {
          stacked: true,
          title: {
            display: true,
            text: 'Projects',
            color: textColor,
          },
          ticks: {
            color: textColor,
          },
          grid: {
            color: gridColor,
          },
        },
        y: {
          stacked: true,
          beginAtZero: true,
          title: {
            display: true,
            text: 'Cost',
            color: textColor,
          },
          ticks: {
            color: textColor,
          },
          grid: {
            color: gridColor,
          },
        },
      },
    };
  }, [darkMode]);
  useEffect(() => {
    const fetchRentalData = async () => {
      try {
        setLoading(true);
        const headers = { Authorization: localStorage.getItem('token') };
        const [rentalResponse, projectsResponse] = await Promise.allSettled([
          axios.get(ENDPOINTS.BM_RENTAL_CHART),
          axios.get(ENDPOINTS.BM_TOOLS_RETURNED_LATE_PROJECTS, { headers }),
        ]);

        if (rentalResponse.status === 'fulfilled' && rentalResponse.value.data.success) {
          const { data } = rentalResponse.value.data;

          // Fallback names for projects missing from the BM projects list
          const projectMap = new Map();
          if (projectsResponse.status === 'fulfilled') {
            let pData = projectsResponse.value.data;
            if (pData && !Array.isArray(pData)) pData = pData.data || pData.results || [];

            if (Array.isArray(pData)) {
              pData.forEach(p => {
                const pId = p.projectId || p._id;
                const pName = p.projectName || p.name;
                if (pId && pName) {
                  projectMap.set(pId, pName);
                }
              });
            }
          }

          data.forEach(item => {
            if (item.projectId && item.projectName && !projectMap.has(item.projectId)) {
              projectMap.set(item.projectId, item.projectName);
            }
          });

          setFallbackProjectNames(projectMap);
          setRawData(data);
        } else {
          setError('Failed to fetch data');
        }
      } catch (err) {
        if (err.response) {
          toast.error('Error fetching data');
        }
        setError('Error loading chart data');
      } finally {
        setLoading(false);
      }
    };

    // Errors are handled inside fetchRentalData
    fetchRentalData().catch(() => {});
  }, []);
  useEffect(() => {
    const fetchChartData = async () => {
      try {
        const headers = {
          Authorization: localStorage.getItem('token'),
        };

        const params = {
          startDate: dateRange.startDate.toISOString(),
          endDate: dateRange.endDate.toISOString(),
        };

        if (selectedProject !== FILTER_ALL) {
          params.projectId = selectedProject;
        }

        if (selectedTool !== FILTER_ALL) {
          params.toolName = selectedTool;
        }

        const breakdownParams = {
          startDate: dateRange.startDate.toISOString(),
          endDate: dateRange.endDate.toISOString(),
        };

        if (selectedProject !== FILTER_ALL) {
          breakdownParams.projects = selectedProject;
        }

        const [rentalResult, breakdownResult, projectsResult] = await Promise.allSettled([
          axios.get(ENDPOINTS.BM_RENTAL_COST_OVER_TIME, {
            headers,
            params,
          }),
          axios.get(ENDPOINTS.BM_TOOLS_COST_BREAKDOWN, {
            headers,
            params: breakdownParams,
          }),
          axios.get(ENDPOINTS.BM_TOOLS_RETURNED_LATE_PROJECTS, {
            headers,
          }),
        ]);
        if (rentalResult.status === 'rejected') {
          toast.error('Error fetching rental cost chart data');
          setError('Error loading rental cost chart data');
          return;
        }

        const rentalData =
          rentalResult.status === 'fulfilled' && Array.isArray(rentalResult.value.data)
            ? rentalResult.value.data
            : [];

        const breakdownData =
          breakdownResult.status === 'fulfilled' && Array.isArray(breakdownResult.value.data)
            ? breakdownResult.value.data
            : [];

        const projects =
          projectsResult.status === 'fulfilled' && Array.isArray(projectsResult.value.data?.data)
            ? projectsResult.value.data.data
            : [];

        const projectNames = new Map(
          projects.map(project => [project.projectId, project.projectName]),
        );

        const breakdownWithNames = breakdownData.map(item => ({
          ...item,
          projectName: projectNames.get(item.projectId) || item.projectName || 'Unknown Project',
        }));

        setRentalCostData(rentalData);
        setCostBreakdownData(breakdownWithNames);
        setError(null);
      } catch {
        toast.error('Error fetching rental cost chart data');
        setError('Error loading rental cost chart data');
      }
    };

    void fetchChartData();
  }, [selectedProject, selectedTool, dateRange]);

  // Track the chart area's width so fonts and labels can shrink on small screens
  useEffect(() => {
    const wrapper = chartWrapperRef.current;
    if (!wrapper || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(([entry]) => setChartWidth(entry.contentRect.width));
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, []);

  const isCompact = chartWidth > 0 && chartWidth < COMPACT_CHART_WIDTH;

  const options = useMemo(() => {
    const textColor = darkMode ? '#ffffff' : '#000000';
    const tooltipBorder = darkMode ? '#ffffff' : '#000000';
    const tooltipBg = darkMode ? '#343a40' : '#f8f9fa';
    const titleColor = darkMode ? '#ffffff' : '#000000';
    const gridXColor = darkMode ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)';
    const gridYColor = darkMode ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)';

    return {
      responsive: true,
      maintainAspectRatio: false,
      backgroundColor: darkMode ? CHART_COLORS.darkBg : CHART_COLORS.lightBg,
      // Hovering anywhere in a month lists every project, so hidden labels stay readable
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'top',
          labels: {
            color: textColor,
            font: { size: isCompact ? 12 : 16 },
            boxWidth: isCompact ? 24 : 40,
          },
        },
        title: {
          display: true,
          text: buildChartTitle(
            selectedProject,
            selectedTool,
            dateRange,
            availableProjects,
            chartType,
          ),
          font: {
            size: isCompact ? 12 : 14,
          },
          color: darkMode ? CHART_COLORS.darkText : CHART_COLORS.lightText,
          padding: {
            bottom: isCompact ? 10 : 20,
          },
        },
        tooltip: {
          filter: item => Number.isFinite(item.parsed.y),
          callbacks: {
            label({ dataset, parsed }) {
              let label = dataset.label ? `${dataset.label}: ` : '';
              if (parsed.y !== null) {
                label +=
                  chartType === 'percentage' ? formatPercent(parsed.y) : formatCurrency(parsed.y);
              }
              return label;
            },
          },
          backgroundColor: tooltipBg,
          titleColor,
          bodyColor: textColor,
          borderColor: tooltipBorder,
          borderWidth: 2,
          titleFont: { size: isCompact ? 14 : 18 },
          bodyFont: { size: isCompact ? 12 : 16 },
        },
        datalabels: {
          color: darkMode ? '#e0e0e0' : '#333333',
          backgroundColor: darkMode ? 'rgba(27, 42, 65, 0.85)' : 'rgba(255, 255, 255, 0.85)',
          borderRadius: 4,
          padding: { top: 2, bottom: 2, left: 4, right: 4 },
          anchor: ctx => (isHighestInMonth(ctx) ? 'end' : 'start'),
          align: ctx => (isHighestInMonth(ctx) ? 'top' : 'bottom'),
          offset: 4,
          // Too narrow for per-point labels (the tooltip still shows values); otherwise hide
          // only labels that would collide, and keep the rest inside the plot
          display: ctx => (ctx.chart.width < MIN_LABELED_CHART_WIDTH ? false : 'auto'),
          clamp: true,
          font: {
            size: 12,
          },

          formatter: value => getDatalabelFormatter(value, chartType),
        },
      },
      scales: {
        x: {
          // Pad both ends so edge points and their labels clear the y-axis ticks
          offset: true,
          title: {
            display: true,
            // The cost view plots single days; the percentage view is grouped by month
            text: chartType === 'percentage' ? 'Month/Year' : 'Date',
            color: textColor,
            font: { size: isCompact ? 13 : 18 },
          },
          ticks: {
            color: textColor,
            font: { size: isCompact ? 10 : 12 },
            maxRotation: isCompact ? 60 : 50,
            autoSkip: true,
            autoSkipPadding: isCompact ? 4 : 10,
          },
          grid: { color: gridXColor },
        },
        y: {
          beginAtZero: true,
          // Headroom above the highest point so its label doesn't hit the legend
          grace: '10%',
          title: {
            display: true,
            text: getYAxisTitle(chartType, isCompact),
            color: textColor,
            font: { size: isCompact ? 13 : 18 },
          },
          ticks: {
            callback: value => (chartType === 'percentage' ? formatPercent(value) : `$${value}`),
            color: textColor,
            font: { size: isCompact ? 10 : 12 },
          },
          grid: { color: gridYColor },
        },
      },
    };
  }, [darkMode, chartType, dateRange, selectedProject, selectedTool, availableProjects, isCompact]);

  const handleTypeChange = e => {
    setChartType(e.target.value);
  };

  const handleProjectChange = e => {
    setSelectedProject(e.target.value);
    setSelectedTool(FILTER_ALL);
  };

  const handleToolChange = e => {
    setSelectedTool(e.target.value);
  };

  const handleStartDateChange = date => {
    setDateRange(prev => {
      const newStart = date;
      const newEndTime = Math.max(newStart.getTime(), prev.endDate.getTime());
      return {
        startDate: newStart,
        endDate: new Date(newEndTime),
      };
    });
  };

  const handleEndDateChange = date => {
    setDateRange(prev => {
      const newEnd = date;
      const newStartTime = Math.min(prev.startDate.getTime(), newEnd.getTime());
      return {
        startDate: new Date(newStartTime),
        endDate: newEnd,
      };
    });
  };

  const renderChartContent = () => {
    if (loading) {
      return (
        <div className={`${styles.loading} ${darkMode ? styles['text-light'] : ''}`}>
          Loading Chart Data....
        </div>
      );
    }

    if (error) {
      return (
        <div className={`${styles.error} ${darkMode ? styles['text-light'] : ''}`}>{error}</div>
      );
    }

    const hasChartData =
      chartType === 'percentage' ? chartData.datasets.length > 0 : rentalCostData.length > 0;
    if (!hasChartData) {
      return (
        <div className={`${styles['no-data']} ${darkMode ? styles['text-light'] : ''}`}>
          No data available for the selected filters
        </div>
      );
    }

    return <Line ref={chartRef} data={chartData} options={options} plugins={[ChartDataLabels]} />;
  };

  return (
    <div className={`${styles['rental-container']} ${darkMode ? styles['dark-mode'] : ''}`}>
      <h1 className={darkMode ? styles['text-light'] : ''}>Rental Cost Over Time</h1>

      <div className={styles['chart-filters']}>
        <div className={styles['filter-row']}>
          <div className={styles['filter-group']}>
            <label htmlFor="chart-type" className={darkMode ? styles['text-light'] : ''}>
              Display:{' '}
            </label>
            <select
              id="chart-type"
              value={chartType}
              onChange={handleTypeChange}
              className={`${styles['rental-chart-select']} ${
                darkMode ? styles['dark-select'] : ''
              }`}
            >
              <option value="cost">Total Rental Cost</option>
              <option value="percentage">% of Materials Cost</option>
            </select>
          </div>

          <div className={styles['filter-group']}>
            <label htmlFor="project-filter" className={darkMode ? styles['text-light'] : ''}>
              Project:{' '}
            </label>
            <select
              id="project-filter"
              value={selectedProject}
              onChange={handleProjectChange}
              className={`${styles['rental-chart-select']} ${
                darkMode ? styles['dark-select'] : ''
              }`}
            >
              <option value="All">All Projects</option>
              {Array.from(availableProjects.entries()).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className={styles['filter-group']}>
            <label htmlFor="tool-filter" className={darkMode ? styles['text-light'] : ''}>
              Tool:{' '}
            </label>
            <select
              id="tool-filter"
              value={selectedTool}
              onChange={handleToolChange}
              disabled={selectedProject === FILTER_ALL}
              title={
                selectedProject === FILTER_ALL ? 'Select a project to filter by tool' : undefined
              }
              className={`${styles['rental-chart-select']} ${
                darkMode ? styles['dark-select'] : ''
              }`}
            >
              <option value="All">All Tools</option>
              {availableTools.map(tool => (
                <option key={tool} value={tool}>
                  {tool}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className={styles['filter-row']}>
          <div className={styles['filter-group']}>
            <label className={`${darkMode ? styles['text-light'] : ''} ${styles['date-label']}`}>
              From:{' '}
            </label>
            <DatePicker
              selected={dateRange.startDate}
              onChange={handleStartDateChange}
              selectsStart
              startDate={dateRange.startDate}
              endDate={dateRange.endDate}
              dateFormat="MM/dd/yyyy"
              showYearDropdown
              showMonthDropdown
              dropdownMode="select"
              calendarClassName={`${datePickerStyles.calendar} ${
                darkMode ? datePickerStyles.dark : ''
              }`}
              className={`${styles['date-picker']} ${darkMode ? styles['dark-date-picker'] : ''}`}
            />
          </div>

          <div className={styles['filter-group']}>
            <label className={`${darkMode ? styles['text-light'] : ''} ${styles['date-label']}`}>
              To:{' '}
            </label>
            <DatePicker
              selected={dateRange.endDate}
              onChange={handleEndDateChange}
              selectsEnd
              startDate={dateRange.startDate}
              endDate={dateRange.endDate}
              minDate={dateRange.startDate}
              dateFormat="MM/dd/yyyy"
              showYearDropdown
              showMonthDropdown
              dropdownMode="select"
              calendarClassName={`${datePickerStyles.calendar} ${
                darkMode ? datePickerStyles.dark : ''
              }`}
              className={`${styles['date-picker']} ${darkMode ? styles['dark-date-picker'] : ''}`}
            />
          </div>
        </div>
      </div>

      <div
        ref={chartWrapperRef}
        className={`${styles['chart-wrapper']} ${darkMode ? styles['dark-chart'] : ''}`}
      >
        {renderChartContent()}
      </div>
      <div className={`${styles['chart-wrapper']} ${darkMode ? styles['dark-chart'] : ''}`}>
        {costBreakdownData.length > 0 ? (
          <Bar data={stackedBarData} options={stackedBarOptions} plugins={[ChartDataLabels]} />
        ) : (
          <div className={`${styles['no-data']} ${darkMode ? styles['text-light'] : ''}`}>
            No tool cost breakdown data available for the selected filters
          </div>
        )}
      </div>
    </div>
  );
}
