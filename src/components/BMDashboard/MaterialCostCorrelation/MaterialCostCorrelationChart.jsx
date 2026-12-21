import { useEffect, useMemo, useRef, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { BiErrorCircle, BiRefresh } from 'react-icons/bi';
import FilterPanel from './FilterPanel';
import logger from '../../../services/logService';
import {
  fetchMaterialCostCorrelation,
  setProjectFilter,
  setMaterialTypeFilter,
  setDateRangeFilter,
  resetFilters,
} from '../../../actions/bmdashboard/materialCostCorrelationActions';
import styles from './MaterialCostCorrelationChart.module.css';
import PropTypes from 'prop-types';

// Name the backend uses when a material's type record no longer exists
const BACKEND_UNKNOWN_TYPE_NAME = 'Unknown Material Type';
const SHORT_ID_LENGTH = 4;

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const quantityFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export const formatCurrency = value => currencyFormatter.format(Number(value) || 0);
export const formatQuantity = value => quantityFormatter.format(Number(value) || 0);

// Material types can be deleted while materials still point at them. Show which
// record each such bar belongs to instead of several identical "Unknown" labels.
export function resolveMaterialName(mat, materialTypesById) {
  const knownName = materialTypesById.get(mat.materialTypeId);
  if (knownName) return { name: knownName, typeMissing: false };
  if (mat.materialTypeName && mat.materialTypeName !== BACKEND_UNKNOWN_TYPE_NAME) {
    return { name: mat.materialTypeName, typeMissing: false };
  }
  const shortId = mat.materialTypeId ? ` (…${mat.materialTypeId.slice(-SHORT_ID_LENGTH)})` : '';
  return { name: `Deleted${shortId}`, typeMissing: true };
}

/**
 * Custom Tooltip Component for Combined Chart
 * Displays project name, total cost, and quantity used
 * @param {boolean} active - Whether tooltip is active
 * @param {Array} payload - Chart data payload
 * @param {boolean} darkMode - Whether dark mode is enabled
 */
function CustomTooltip({ active, payload, darkMode }) {
  if (!active || !payload?.length) {
    return null;
  }

  const data = payload[0]?.payload;
  if (!data) {
    return null;
  }

  const hasCost = payload.some(p => p.dataKey === 'totalCostK');
  const hasQuantity = payload.some(p => p.dataKey === 'quantityUsed');

  return (
    <div
      className={`${styles.customTooltip} ${
        darkMode ? styles.customTooltipDark : styles.customTooltipLight
      }`}
    >
      <div className={styles.tooltipTitle}>{data.materialTypeName}</div>
      {data.projectName && (
        <div className={styles.tooltipRow}>
          <strong>Project Name:</strong> {data.projectName}
        </div>
      )}
      {data.typeMissing && (
        <div className={styles.tooltipHint}>This material&apos;s type record was deleted.</div>
      )}
      {data.hasData === false ? (
        <div className={styles.tooltipRow}>No data available for this material</div>
      ) : (
        <>
          {hasCost && (
            <div className={styles.tooltipRow}>
              <strong>Total Material Cost:</strong> {formatCurrency(data.totalCost)}
            </div>
          )}
          {hasQuantity && (
            <div className={styles.tooltipRow}>
              <strong>Quantity Used:</strong> {formatQuantity(data.quantityUsed)}
            </div>
          )}
          <div className={styles.tooltipHint}>
            <strong>Cost per Unit:</strong> {formatCurrency(data.costPerUnit)}
          </div>
        </>
      )}
    </div>
  );
}

CustomTooltip.propTypes = {
  active: PropTypes.bool,
  payload: PropTypes.arrayOf(
    PropTypes.shape({
      dataKey: PropTypes.string,
      value: PropTypes.number,
      payload: PropTypes.shape({
        materialTypeName: PropTypes.string,
        projectName: PropTypes.string,
        totalCost: PropTypes.number,
        quantityUsed: PropTypes.number,
        costPerUnit: PropTypes.number,
        typeMissing: PropTypes.bool,
        hasData: PropTypes.bool,
      }),
    }),
  ),
  darkMode: PropTypes.bool,
};

CustomTooltip.defaultProps = {
  active: false,
  payload: [],
  darkMode: false,
};

// Determine error type from error message
const getErrorType = errorMessage => {
  if (!errorMessage) return 'unknown';
  const message = errorMessage.toLowerCase();
  if (message.includes('session') || message.includes('expired') || message.includes('log in')) {
    return 'authentication';
  }
  if (message.includes('permission') || message.includes('access')) {
    return 'permission';
  }
  if (message.includes('network') || message.includes('connect')) {
    return 'network';
  }
  if (
    message.includes('start date') ||
    message.includes('end date') ||
    message.includes('startdate') ||
    message.includes('enddate')
  ) {
    return 'validation';
  }
  return 'general';
};

// Label every bar when the plot is wide enough. A vertical label needs about one line
// height of horizontal room; a -45° label needs about twice that.
export function getXAxisInterval({ plotWidth, dataLength, angle, fontSize }) {
  const spacing = angle === -90 ? fontSize + 4 : fontSize * 2;
  const maxLabels = Math.max(1, Math.floor(plotWidth / spacing));
  return dataLength > maxLabels ? Math.ceil(dataLength / maxLabels) - 1 : 0;
}

function getXAxisConfig(isNarrow, isMedium) {
  if (isNarrow) {
    return {
      xAxisAngle: -90,
      xAxisHeight: 110,
      xAxisTickFontSize: 10,
      xAxisMaxNameLength: 16,
    };
  }
  if (isMedium) {
    return {
      xAxisAngle: -90,
      xAxisHeight: 120,
      xAxisTickFontSize: 11,
      xAxisMaxNameLength: 18,
    };
  }
  return {
    xAxisAngle: -45,
    xAxisHeight: 120,
    xAxisTickFontSize: 12,
    xAxisMaxNameLength: 22,
  };
}

function getMarginConfig(isNarrow, isMedium) {
  if (isNarrow) return { top: 10, right: 40, left: 40, bottom: 90 };
  if (isMedium) return { top: 10, right: 50, left: 50, bottom: 90 };
  return { top: 10, right: 60, left: 60, bottom: 80 };
}

function getYAxisWidth(isNarrow, isMedium) {
  if (isNarrow) return 44;
  if (isMedium) return 52;
  return 64;
}

function getChartHeight(width) {
  if (width < 500) return 400;
  if (width < 700) return 450;
  return 500;
}

export function formatTickValue(value, maxLength) {
  if (!value) return '';
  if (value.length > maxLength) return `${value.substring(0, maxLength - 1)}…`;
  return value;
}

// X-axis tick that keeps the full material name available on hover when it is shortened
function MaterialAxisTick({ x, y, payload, angle, fill, fontSize, maxLength }) {
  const fullName = payload?.value || '';
  return (
    <g transform={`translate(${x},${y})`}>
      <text dy={4} textAnchor="end" fill={fill} fontSize={fontSize} transform={`rotate(${angle})`}>
        <title>{fullName}</title>
        {formatTickValue(fullName, maxLength)}
      </text>
    </g>
  );
}

MaterialAxisTick.propTypes = {
  x: PropTypes.number,
  y: PropTypes.number,
  payload: PropTypes.shape({ value: PropTypes.string }),
  angle: PropTypes.number,
  fill: PropTypes.string,
  fontSize: PropTypes.number,
  maxLength: PropTypes.number,
};

MaterialAxisTick.defaultProps = {
  x: 0,
  y: 0,
  payload: { value: '' },
  angle: 0,
  fill: undefined,
  fontSize: 12,
  maxLength: 22,
};

function getYAxisProps(shortYAxisLabels, textColor, yAxisWidth) {
  const fontSize = shortYAxisLabels ? 10 : 12;
  const tick = { fill: textColor, fontSize };
  return {
    costLabel: {
      value: shortYAxisLabels ? 'Cost (×1k$)' : 'Total Material Cost (×1000$)',
      angle: -90,
      position: 'insideLeft',
      offset: 8,
      style: { textAnchor: 'middle', fill: textColor, fontSize },
    },
    quantityLabel: {
      value: shortYAxisLabels ? 'Qty Used' : 'Quantity of Materials Used',
      angle: 90,
      position: 'insideRight',
      offset: 8,
      style: { textAnchor: 'middle', fill: textColor, fontSize },
    },
    tick,
    width: yAxisWidth,
  };
}

function ErrorDisplay({ error, errorType, darkMode, onRetry, onResetFilters }) {
  const shouldShowRetry = errorType !== 'permission' && errorType !== 'authentication';
  const shouldShowReset = errorType !== 'permission' && errorType !== 'authentication';
  return (
    <div className={`${styles.container} ${darkMode ? styles.darkMode : ''}`}>
      <div className={styles.errorContainer}>
        <div className={styles.errorContent}>
          <BiErrorCircle className={styles.errorIcon} />
          <p className={styles.errorText}>{error}</p>
          {errorType === 'authentication' && (
            <p className={styles.errorHint}>You will be redirected to the login page shortly...</p>
          )}
          {errorType === 'permission' && (
            <p className={styles.errorHint}>
              This error is not transient. Please contact an administrator for assistance.
            </p>
          )}
          {errorType === 'network' && (
            <p className={styles.errorHint}>Please check your internet connection and try again.</p>
          )}
          {errorType === 'general' && (
            <p className={styles.errorHint}>
              If this problem persists, please try different filters or contact support.
            </p>
          )}
        </div>
        <div className={styles.errorActions}>
          {shouldShowRetry && (
            <button type="button" onClick={onRetry} className={styles.retryButton}>
              <BiRefresh className={styles.retryIcon} />
              Retry
            </button>
          )}
          {shouldShowReset && (
            <button type="button" onClick={onResetFilters} className={styles.resetFiltersButton}>
              Reset Filters
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

ErrorDisplay.propTypes = {
  error: PropTypes.string.isRequired,
  errorType: PropTypes.string.isRequired,
  darkMode: PropTypes.bool,
  onRetry: PropTypes.func.isRequired,
  onResetFilters: PropTypes.func.isRequired,
};

ErrorDisplay.defaultProps = {
  darkMode: false,
};

function MaterialCostCorrelationChart() {
  const dispatch = useDispatch();
  const darkMode = useSelector(state => state.theme?.darkMode);
  const { loading, data, error, filters } = useSelector(
    state => state.materialCostCorrelation || {},
  );
  const materialTypesList = useSelector(state => state.bmInvTypes?.list || []);
  const materialTypesById = useMemo(() => {
    const map = new Map();
    materialTypesList.forEach(mat => map.set(mat._id, mat.name));
    return map;
  }, [materialTypesList]);

  const chartContainerRef = useRef(null);
  const [containerWidth, setContainerWidth] = useState(400);

  useEffect(() => {
    if (!chartContainerRef.current) return undefined;
    const observer = new ResizeObserver(([entry]) => {
      setContainerWidth(entry.contentRect.width);
    });
    observer.observe(chartContainerRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    dispatch(
      fetchMaterialCostCorrelation(
        filters.selectedProjects || [],
        filters.selectedMaterialTypes || [],
        filters.startDate,
        filters.endDate,
      ),
    );
  }, [
    dispatch,
    filters.selectedProjects,
    filters.selectedMaterialTypes,
    filters.startDate,
    filters.endDate,
  ]);

  const barChartData = useMemo(() => {
    try {
      const materialMap = new Map();

      // Seed the chart with every explicitly selected material type so all of
      // them appear as categories, even if the backend returned no data for some.
      (filters.selectedMaterialTypes || []).forEach(materialTypeId => {
        const name = materialTypesById.get(materialTypeId) || materialTypeId;
        materialMap.set(materialTypeId, {
          materialTypeName: name,
          typeMissing: false,
          quantityUsed: 0,
          totalCost: 0,
          totalCostK: 0,
          costPerUnit: 0,
          projectNames: [],
          hasData: false,
        });
      });

      if (data && Array.isArray(data) && data.length > 0) {
        // Flatten byMaterialType across all projects
        data.forEach(project => {
          (project.byMaterialType || []).forEach(mat => {
            const key = mat.materialTypeId || mat.materialTypeName;
            if (!materialMap.has(key)) {
              const { name, typeMissing } = resolveMaterialName(mat, materialTypesById);
              materialMap.set(key, {
                materialTypeName: name,
                typeMissing,
                quantityUsed: 0,
                totalCost: 0,
                totalCostK: 0,
                costPerUnit: 0,
                projectNames: [],
                hasData: false,
              });
            }
            const existing = materialMap.get(key);
            if (project.projectName && !existing.projectNames.includes(project.projectName)) {
              existing.projectNames.push(project.projectName);
            }
            existing.quantityUsed += mat.quantityUsed || 0;
            existing.totalCost += mat.totalCost || 0;
            existing.totalCostK += mat.totalCostK || 0;
            existing.hasData = true;
          });
        });
      }

      if (materialMap.size === 0) {
        return null;
      }
      return Array.from(materialMap.values()).map(item => ({
        ...item,
        projectName: item.projectNames.join(', '),
        costPerUnit: item.quantityUsed > 0 ? item.totalCost / item.quantityUsed : 0,
      }));
    } catch (transformError) {
      logger.logError(
        new Error(
          `[MaterialCostCorrelation] Chart data transformation error: ${transformError.message ||
            transformError}`,
        ),
      );
      return null;
    }
  }, [data, filters.selectedMaterialTypes, materialTypesById]);

  const chartConfig = useMemo(() => {
    const textColor = darkMode ? '#f7fafc' : '#1a202c';
    const gridColor = darkMode ? '#4a5568' : '#e2e8f0';
    const isNarrow = containerWidth < 500;
    const isMedium = containerWidth < 700;
    const margin = getMarginConfig(isNarrow, isMedium);
    const dataLength = barChartData?.length || 0;
    const { xAxisAngle, xAxisHeight, xAxisTickFontSize, xAxisMaxNameLength } = getXAxisConfig(
      isNarrow,
      isMedium,
    );
    const yAxisWidth = getYAxisWidth(isNarrow, isMedium);
    const xAxisInterval = getXAxisInterval({
      plotWidth: containerWidth - margin.left - margin.right - 2 * yAxisWidth,
      dataLength,
      angle: xAxisAngle,
      fontSize: xAxisTickFontSize,
    });
    const shortYAxisLabels = isNarrow;
    return {
      textColor,
      gridColor,
      margin,
      xAxisInterval,
      xAxisAngle,
      xAxisHeight,
      xAxisTickFontSize,
      xAxisMaxNameLength,
      yAxisWidth,
      shortYAxisLabels,
    };
  }, [darkMode, containerWidth, barChartData?.length]);

  const handleProjectChange = projectIds => {
    dispatch(setProjectFilter(projectIds));
  };

  const handleMaterialTypeChange = materialTypeIds => {
    dispatch(setMaterialTypeFilter(materialTypeIds));
  };

  const handleDateRangeChange = (startDate, endDate) => {
    dispatch(setDateRangeFilter(startDate, endDate));
  };

  const handleResetFilters = () => {
    dispatch(resetFilters());
  };

  if (loading) {
    return (
      <div className={`${styles.container} ${darkMode ? styles.darkMode : ''}`}>
        <div className={styles.loadingContainer}>
          <div className={styles.spinner}></div>
          <p className={styles.loadingText}>Loading chart data...</p>
        </div>
      </div>
    );
  }

  const errorType = error ? getErrorType(error) : null;

  if (error && errorType !== 'validation') {
    return (
      <ErrorDisplay
        error={error}
        errorType={errorType}
        darkMode={darkMode}
        onRetry={() =>
          dispatch(
            fetchMaterialCostCorrelation(
              filters.selectedProjects || [],
              filters.selectedMaterialTypes || [],
              filters.startDate,
              filters.endDate,
            ),
          )
        }
        onResetFilters={handleResetFilters}
      />
    );
  }

  const hasData = barChartData;
  const yAxisProps = getYAxisProps(
    chartConfig.shortYAxisLabels,
    chartConfig.textColor,
    chartConfig.yAxisWidth,
  );

  return (
    <div
      className={`${styles.container} ${darkMode ? styles.darkMode : ''}`}
      ref={chartContainerRef}
    >
      <div className={styles.header}>
        <h2 className={styles.title}>Material Usage vs Cost Correlation</h2>
      </div>

      <FilterPanel
        correlationData={data || []}
        selectedProjects={filters.selectedProjects || []}
        selectedMaterialTypes={filters.selectedMaterialTypes || []}
        startDate={filters.startDate}
        endDate={filters.endDate}
        onProjectChange={handleProjectChange}
        onMaterialTypeChange={handleMaterialTypeChange}
        onDateRangeChange={handleDateRangeChange}
        onResetFilters={handleResetFilters}
        darkMode={darkMode}
      />

      <div className={styles.chartContainer}>
        {hasData ? (
          <ResponsiveContainer width="100%" height={getChartHeight(containerWidth)}>
            <ComposedChart data={barChartData} margin={chartConfig.margin}>
              <CartesianGrid strokeDasharray="3 3" stroke={chartConfig.gridColor} />
              <XAxis
                dataKey="materialTypeName"
                tick={
                  <MaterialAxisTick
                    angle={chartConfig.xAxisAngle}
                    fill={chartConfig.textColor}
                    fontSize={chartConfig.xAxisTickFontSize}
                    maxLength={chartConfig.xAxisMaxNameLength}
                  />
                }
                height={chartConfig.xAxisHeight}
                interval={chartConfig.xAxisInterval}
              />
              <YAxis
                yAxisId="cost"
                label={yAxisProps.costLabel}
                tick={yAxisProps.tick}
                width={yAxisProps.width}
              />
              <YAxis
                yAxisId="quantity"
                orientation="right"
                label={yAxisProps.quantityLabel}
                tick={yAxisProps.tick}
                width={yAxisProps.width}
              />
              <Tooltip
                allowEscapeViewBox={{ x: false, y: true }}
                content={<CustomTooltip darkMode={darkMode} />}
              />
              <Legend wrapperStyle={{ color: chartConfig.textColor }} />
              <Bar
                yAxisId="cost"
                dataKey="totalCostK"
                fill="#0088FE"
                name="Total Material Cost (×1000$)"
              />
              <Line
                yAxisId="quantity"
                type="monotone"
                dataKey="quantityUsed"
                stroke="#FF8042"
                strokeWidth={2}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
                name="Quantity of Materials Used"
              />
            </ComposedChart>
          </ResponsiveContainer>
        ) : (
          <div className={styles.noDataContainer}>
            <p className={styles.noDataText}>No data available for selected filters</p>
            <p className={styles.noDataHint}>
              Try expanding your date range or selecting different projects or material types.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className={styles.resetFiltersButton}
            >
              Reset Filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default MaterialCostCorrelationChart;
