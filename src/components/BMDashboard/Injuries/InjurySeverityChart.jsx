import { useEffect, useMemo, useState } from 'react';
import { connect, useDispatch, useSelector } from 'react-redux';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LabelList,
  ResponsiveContainer,
} from 'recharts';
import { Select, DatePicker, Spin } from 'antd';
import { fetchInjurySeverity } from '../../../actions/bmdashboard/injuryActions';
import { fetchBMProjects } from '../../../actions/bmdashboard/projectActions';
import styles from './InjurySeverityChart.module.css';

const { Option } = Select;
const { RangePicker } = DatePicker;

const DEPARTMENT_COLOR_MAP = {
  Welding: '#d62728',
  Electrical: '#ff7f0e',
  Plumbing: '#1f77b4',
  Carpentry: '#2ca02c',
};

const SEVERITY_ORDER = ['Minor', 'Major', 'Critical'];

const DEPARTMENT_ORDER = ['Welding', 'Electrical', 'Plumbing', 'Carpentry'];

const DEPARTMENT_OPTIONS = ['Plumbing', 'Electrical', 'Carpentry', 'Welding'];

const DEFAULT_DEPARTMENTS = DEPARTMENT_OPTIONS;

function buildSingleDeptEntry(entry, sev, rawData, visibleProjects) {
  visibleProjects.forEach(project => {
    const rec = rawData.find(
      r => r.severity === sev && String(r.projectId) === String(project._id),
    );

    entry[project._id] = rec ? rec.totalInjuries : 0;
  });
}

function buildMultiDeptEntry(entry, sev, rawData, visibleProjects, visibleDepartments) {
  visibleProjects.forEach(project => {
    visibleDepartments.forEach(dept => {
      const key = `${project._id}_${dept}`;

      const rec = rawData.find(
        r =>
          r.severity === sev &&
          String(r.projectId) === String(project._id) &&
          r.department === dept,
      );

      entry[key] = rec ? rec.totalInjuries : 0;
    });
  });
}

function buildChartData(rawData, visibleProjects, visibleDepartments) {
  return SEVERITY_ORDER.map(sev => {
    const entry = { severity: sev };

    if (visibleDepartments.length <= 1) {
      buildSingleDeptEntry(entry, sev, rawData, visibleProjects);
    } else {
      buildMultiDeptEntry(entry, sev, rawData, visibleProjects, visibleDepartments);
    }

    return entry;
  });
}

function buildSingleDeptBars(visibleProjects, visibleDepartments) {
  const selectedDepartment = visibleDepartments[0];

  return visibleProjects.map(project => ({
    key: project._id,
    dataKey: String(project._id),
    name: project.name,
    projectLabel: project.name,
    showProjectLabel: true,
    fill: DEPARTMENT_COLOR_MAP[selectedDepartment] || '#1f77b4',
    stackId: String(project._id),
  }));
}

function buildMultiDeptBars(visibleProjects, visibleDepartments) {
  const bars = [];

  visibleDepartments.forEach(dept => {
    visibleProjects.forEach((project, projectIdx) => {
      bars.push({
        key: `${project._id}_${dept}`,
        dataKey: `${project._id}_${dept}`,
        name: `${project.name} - ${dept}`,
        projectLabel: dept === visibleDepartments[0] ? project.name : null,
        showProjectLabel: dept === visibleDepartments[0],
        fill: DEPARTMENT_COLOR_MAP[dept],
        stackId: String(project._id),
        legendType: projectIdx === 0 ? 'rect' : 'none',
      });
    });
  });

  return bars;
}

function buildChartBars(visibleProjects, visibleDepartments) {
  if (visibleDepartments.length <= 1) {
    return buildSingleDeptBars(visibleProjects, visibleDepartments);
  }

  return buildMultiDeptBars(visibleProjects, visibleDepartments);
}

function buildLegendPayload(visibleDepartments) {
  return visibleDepartments.map(dept => ({
    value: dept,
    type: 'rect',
    color: DEPARTMENT_COLOR_MAP[dept],
  }));
}

function formatBarLabel(value) {
  return value > 0 ? value : '';
}

function CustomTooltip({ active, payload, label, darkMode, visibleDepartments, visibleProjects }) {
  if (!active || !payload || payload.length === 0) return null;

  const projectData = {};

  payload.forEach(entry => {
    if (entry.value <= 0) return;

    const match = /^([^_]+)_(.+)$/.exec(String(entry.dataKey));

    if (match) {
      const [, projectId, department] = match;
      const projectName =
        visibleProjects.find(project => String(project._id) === projectId)?.name || projectId;

      if (!projectData[projectId]) {
        projectData[projectId] = {
          name: projectName,
          departments: [],
        };
      }

      projectData[projectId].departments.push({
        department,
        value: entry.value,
        color: entry.color,
      });

      return;
    }

    if (visibleDepartments.length === 1) {
      const projectId = String(entry.dataKey);
      const projectName =
        visibleProjects.find(project => String(project._id) === projectId)?.name || projectId;
      const department = visibleDepartments[0];

      if (!projectData[projectId]) {
        projectData[projectId] = {
          name: projectName,
          departments: [],
        };
      }

      projectData[projectId].departments.push({
        department,
        value: entry.value,
        color: entry.color,
      });
    }
  });

  return (
    <div className={`${styles.customTooltip} ${darkMode ? styles.dark : ''}`}>
      <p
        style={{
          margin: '0 0 8px 0',
          fontWeight: 'bold',
          color: darkMode ? '#f5f5f5' : '#333',
        }}
      >
        {label}
      </p>

      {Object.entries(projectData).map(([projectId, { name, departments }]) => (
        <div key={projectId} style={{ marginBottom: '6px' }}>
          <div
            style={{
              fontWeight: 'bold',
              color: darkMode ? '#f5f5f5' : '#333',
              marginBottom: '2px',
            }}
          >
            {name}:
          </div>

          <div
            style={{
              paddingLeft: '8px',
              color: darkMode ? '#e0e0e0' : '#666',
            }}
          >
            {departments.map(({ department, value, color }, idx) => (
              <span key={department}>
                <span style={{ color }}>
                  {department}: {value}
                </span>

                {idx < departments.length - 1 ? ', ' : ''}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
function ProjectBarLabel({ x, width, value, darkMode, viewBox }) {
  if (!value || x == null || width == null || !viewBox) {
    return null;
  }

  return (
    <text
      x={x + width / 2}
      y={viewBox.y + viewBox.height + 12}
      textAnchor="middle"
      fontSize={11}
      fill="currentColor"
    >
      {value}
    </text>
  );
}
function renderProjectBarLabel(props) {
  return <ProjectBarLabel {...props} />;
}
function InjurySeverityBarChart({
  chartData,
  chartBars,
  visibleProjects,
  visibleDepartments,
  darkMode,
}) {
  const axisTextColor = darkMode ? '#f5f5f5' : '#333333';
  const legendPayload = buildLegendPayload(visibleDepartments);

  return (
    <div style={{ width: '100%', overflowX: 'auto' }}>
      <div style={{ minWidth: '900px' }}>
        <ResponsiveContainer width="100%" height={400}>
          <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" />

            <XAxis
              dataKey="severity"
              height={80}
              tick={{ fill: axisTextColor, dy: 35 }}
              label={{
                value: 'Severity',
                position: 'bottom',
                dy: 0,
                fill: axisTextColor,
              }}
            />

            <YAxis
              tick={{ fill: axisTextColor }}
              label={{
                value: 'Injury Count',
                angle: -90,
                position: 'insideLeft',
                fill: axisTextColor,
              }}
            />

            <Tooltip
              cursor={false}
              content={
                <CustomTooltip
                  visibleProjects={visibleProjects}
                  visibleDepartments={visibleDepartments}
                  darkMode={darkMode}
                />
              }
            />

            <Legend
              verticalAlign="bottom"
              wrapperStyle={{ paddingTop: 30 }}
              payload={legendPayload}
            />

            {chartBars.map(bar => (
              <Bar
                key={bar.key}
                dataKey={bar.dataKey}
                name={bar.name}
                fill={bar.fill}
                stackId={bar.stackId}
                legendType={bar.legendType}
              >
                <LabelList
                  dataKey={bar.dataKey}
                  position="center"
                  fill="#ffffff"
                  style={{
                    fontSize: '10px',
                    fontWeight: 'bold',
                  }}
                  formatter={formatBarLabel}
                />
                {bar.showProjectLabel && (
                  <LabelList dataKey={() => bar.projectLabel} content={renderProjectBarLabel} />
                )}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function InjurySeverityDashboard(props) {
  const dispatch = useDispatch();
  const bmProjects = useSelector(state => state.bmProjects);
  const rawData = useSelector(state => state.bmInjury?.severityData || []);
  const { darkMode } = props;

  const [selProjects, setSelProjects] = useState([]);
  const [selTypes, setSelTypes] = useState([]);
  const [selDepts, setSelDepts] = useState(DEFAULT_DEPARTMENTS);
  const [dateRange, setDateRange] = useState([null, null]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    dispatch(fetchBMProjects());
  }, [dispatch]);

  useEffect(() => {
    setLoading(true);

    dispatch(
      fetchInjurySeverity({
        projectIds: selProjects,
        types: selTypes,
        departments: selDepts,
        startDate: dateRange[0]?.format('YYYY-MM-DD'),
        endDate: dateRange[1]?.format('YYYY-MM-DD'),
      }),
    ).finally(() => setLoading(false));
  }, [dispatch, selProjects, selTypes, selDepts, dateRange]);

  const isEmptyState =
    selProjects.length === 0 &&
    selTypes.length === 0 &&
    selDepts.length === 0 &&
    !dateRange[0] &&
    !dateRange[1];

  const hasNoData = !loading && !isEmptyState && rawData.length === 0;

  const visibleProjects = useMemo(() => {
    const base =
      selProjects.length > 0 ? bmProjects.filter(p => selProjects.includes(p._id)) : bmProjects;

    const projectIdsWithData = new Set(rawData.map(r => String(r.projectId)));

    return base.filter(p => projectIdsWithData.has(String(p._id)));
  }, [bmProjects, selProjects, rawData]);

  const visibleDepartments = useMemo(() => {
    const departmentsWithData = new Set(rawData.map(r => r.department).filter(Boolean));

    return DEPARTMENT_ORDER.filter(dept => departmentsWithData.has(dept));
  }, [rawData]);

  const chartData = useMemo(() => buildChartData(rawData, visibleProjects, visibleDepartments), [
    rawData,
    visibleProjects,
    visibleDepartments,
  ]);

  const chartBars = useMemo(() => buildChartBars(visibleProjects, visibleDepartments), [
    visibleProjects,
    visibleDepartments,
  ]);

  const filterStyle = {
    flex: 1,
    minWidth: 180,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    color: darkMode ? '#f5f5f5' : '#333333',
    borderColor: darkMode ? 'rgb(255 255 255 / 20%)' : '#d9d9d9',
  };

  const dropdownClassName = darkMode ? 'oxideDark-dropdown' : '';

  const dateDropdownClassName = `injurySeverityDateDropdown${
    darkMode ? ' oxideDark-dropdown' : ''
  }`;

  return (
    <div
      style={{ padding: '0 24px' }}
      className={`${styles.injurySeverityContainer} container-fluid h-100 ${
        darkMode ? `${styles.oxideDark} text-light` : ''
      }`}
    >
      <h2
        style={{
          textAlign: 'center',
          color: '#007bff',
          fontSize: '2rem',
          fontWeight: 'bold',
          marginTop: darkMode ? '25px' : '0px',
          marginBottom: '40px',
        }}
        className={`${darkMode && 'text-light'}`}
      >
        Injury Severity by Projects
      </h2>

      {/* Filters */}
      <div
        style={{
          display: 'flex',
          gap: 12,
          flexWrap: 'wrap',
          marginBottom: 20,
          paddingLeft: 20,
        }}
      >
        <div style={{ flex: 1, minWidth: 180 }}>
          <label htmlFor="injury-projects" style={{ fontSize: '15px' }}>
            Projects
          </label>
          <Select
            className={styles.filterSelect}
            popupClassName={dropdownClassName}
            mode="multiple"
            allowClear
            id="injury-projects"
            placeholder="Select"
            style={{ ...filterStyle, width: '100%' }}
            value={selProjects}
            onChange={setSelProjects}
            maxTagCount="responsive"
            maxTagPlaceholder={omitted => `+${omitted.length}`}
          >
            {bmProjects.map(p => (
              <Option key={p._id} value={p._id}>
                {p.name}
              </Option>
            ))}
          </Select>
        </div>

        <div style={{ flex: 1, minWidth: 180 }}>
          <label htmlFor="injury-date-range" style={{ fontSize: '15px' }}>
            Date Range
          </label>
          <RangePicker
            className={styles.filterSelect}
            popupClassName={`${dateDropdownClassName} ${
              darkMode ? styles.oxideDark : styles.lightCalendar
            }`}
            value={dateRange}
            onChange={dates => setDateRange(dates || [null, null])}
            id="injury-date-range"
            style={{ ...filterStyle, width: '100%' }}
          />
        </div>

        <div style={{ flex: 1, minWidth: 180 }}>
          <label htmlFor="injury-types" style={{ fontSize: '15px' }}>
            Injury Types
          </label>
          <Select
            className={styles.filterSelect}
            popupClassName={dropdownClassName}
            mode="multiple"
            allowClear
            id="injury-types"
            placeholder="Select"
            style={{ ...filterStyle, width: '100%' }}
            value={selTypes}
            onChange={setSelTypes}
            maxTagCount="responsive"
            maxTagPlaceholder={omitted => `+${omitted.length}`}
          >
            {['Cut', 'Bruise', 'Fracture', 'Burn', 'Electric Shock'].map(t => (
              <Option key={t} value={t}>
                {t}
              </Option>
            ))}
          </Select>
        </div>

        <div style={{ flex: 1, minWidth: 180 }}>
          <label htmlFor="injury-departments" style={{ fontSize: '15px' }}>
            Departments
          </label>
          <Select
            className={styles.filterSelect}
            popupClassName={dropdownClassName}
            mode="multiple"
            allowClear
            id="injury-departments"
            placeholder="Select"
            style={{ ...filterStyle, width: '100%' }}
            value={selDepts}
            onChange={setSelDepts}
            maxTagCount="responsive"
            maxTagPlaceholder={omitted => `+${omitted.length}`}
          >
            {DEPARTMENT_OPTIONS.map(d => (
              <Option key={d} value={d}>
                {d}
              </Option>
            ))}
          </Select>
        </div>
      </div>

      {/* Chart */}
      <div className={styles.chartStateContainer}>
        {loading ? (
          <div className={styles.chartStateCenter}>
            <Spin size="large" />
          </div>
        ) : isEmptyState ? (
          <button type="button" className={`${styles.chartPlaceholder} ${styles.chartStateCenter}`}>
            <div className={styles.placeholderGraphic} />

            <div className={styles.placeholderTooltip}>
              Select filters to generate visualization
            </div>
          </button>
        ) : hasNoData ? (
          <div className={`${styles.noDataState} ${styles.chartStateCenter}`}>
            No data available for the selected filters
          </div>
        ) : (
          <InjurySeverityBarChart
            chartData={chartData}
            chartBars={chartBars}
            visibleProjects={visibleProjects}
            visibleDepartments={visibleDepartments}
            darkMode={darkMode}
          />
        )}
      </div>
    </div>
  );
}

const mapStateToProps = state => ({
  darkMode: state.theme.darkMode,
});

export default connect(mapStateToProps)(InjurySeverityDashboard);
