import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { createPortal } from 'react-dom';
import { createPopper } from '@popperjs/core';
import { Link } from 'react-router-dom';
import { Line, LineChart, ResponsiveContainer } from 'recharts';
import styles from './ProjectKpiCard.module.css';

function ProjectKpiCard({
  title,
  metricKey,
  value,
  unit,
  loading,
  availability,
  unavailableReason,
  dataExplanation,
  alertAvailability,
  alertNotice,
  comparisons,
  comparisonContext,
  trend,
  status,
  alertDescription,
  tooltip,
  detailsTo,
  detailsContext,
  darkMode,
}) {
  const tooltipId = useId();
  const descriptionId = useId();
  const triggerRef = useRef(null);
  const tooltipRef = useRef(null);
  const pointerType = useRef(null);
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const hasValue =
    availability !== 'UNAVAILABLE' &&
    ((typeof value === 'number' && Number.isFinite(value)) ||
      (typeof value === 'string' && value.trim() !== ''));
  const kpiReason = !hasValue ? unavailableReason || 'Data is not available.' : tooltip;
  const reason = kpiReason;
  const showTrend =
    hasValue &&
    [7, 30, 90].includes(trend?.days) &&
    Array.isArray(trend?.points) &&
    trend.points.length >= 2 &&
    trend.points.every(point => point && (point.value === null || Number.isFinite(point.value))) &&
    trend.points.filter(point => Number.isFinite(point.value)).length >= 2;

  useEffect(() => {
    if (loading || !reason) setTooltipOpen(false);
  }, [loading, reason]);

  useLayoutEffect(() => {
    if (!tooltipOpen || loading || !reason || !triggerRef.current || !tooltipRef.current) {
      return undefined;
    }

    const popper = createPopper(triggerRef.current, tooltipRef.current, {
      placement: 'bottom',
      strategy: 'fixed',
      modifiers: [{ name: 'preventOverflow', options: { rootBoundary: 'viewport' } }],
    });
    return () => popper.destroy();
  }, [tooltipOpen, loading, reason]);

  useEffect(() => {
    if (!tooltipOpen || loading || !reason) return undefined;

    const handleKeyDown = event => {
      if (event.key === 'Escape') {
        setTooltipOpen(false);
      }
    };
    const handleOutsideClick = event => {
      if (
        !triggerRef.current?.contains(event.target) &&
        !tooltipRef.current?.contains(event.target)
      ) {
        setTooltipOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('click', handleOutsideClick);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('click', handleOutsideClick);
    };
  }, [tooltipOpen, loading, reason]);

  const handlePointerLeave = event => {
    if (event.pointerType === 'touch') return;
    if (
      !(event.relatedTarget instanceof Node) ||
      (!triggerRef.current?.contains(event.relatedTarget) &&
        !tooltipRef.current?.contains(event.relatedTarget))
    ) {
      setTooltipOpen(false);
    }
  };

  const trendSummary = showTrend
    ? (() => {
        if (trend.points.some(point => point.value === null)) {
          return `${title} trend over ${trend.days} days: includes unrecorded or incomplete days.`;
        }
        const first = trend.points[0].value;
        const last = trend.points[trend.points.length - 1].value;
        const direction = last > first ? 'increased' : last < first ? 'decreased' : 'unchanged';
        return `${title} trend over ${trend.days} days: ${direction} from ${first} to ${last}${
          unit ? ` ${unit}` : ''
        }.`;
      })()
    : null;
  const comparisonTone = change => {
    if (!Number.isFinite(change) || change === 0) return 'neutral';
    if (metricKey === 'wastePercentage') return change > 0 ? 'negative' : 'positive';
    return 'neutral';
  };
  const alertLabel =
    status === 'normal' ? 'Verified normal' : status === 'critical' ? 'Critical' : 'Warning';
  const showAlertStatus =
    alertAvailability === 'AVAILABLE' && ['normal', 'warning', 'critical'].includes(status);

  return (
    <article
      className={`${styles.card} ${darkMode ? styles.darkCard : ''}`}
      aria-busy={loading}
      aria-label={title}
      data-kpi-key={metricKey}
      data-kpi-availability={
        !hasValue ? 'UNAVAILABLE' : availability === 'PARTIAL' ? 'PARTIAL' : 'AVAILABLE'
      }
      data-kpi-reason={kpiReason || undefined}
      data-kpi-alert-availability={alertAvailability || undefined}
      data-kpi-alert-status={showAlertStatus ? status : undefined}
    >
      <div className={styles.heading}>
        <h3 className={styles.title}>{title}</h3>
        {!loading && reason && (
          <>
            <button
              ref={triggerRef}
              type="button"
              className={styles.infoButton}
              aria-describedby={tooltipOpen ? tooltipId : descriptionId}
              onPointerDown={event => {
                pointerType.current = event.pointerType;
              }}
              onPointerEnter={event => {
                if (event.pointerType !== 'touch') setTooltipOpen(true);
              }}
              onPointerLeave={handlePointerLeave}
              onFocus={() => {
                if (pointerType.current !== 'touch') setTooltipOpen(true);
              }}
              onBlur={() => {
                pointerType.current = null;
                setTooltipOpen(false);
              }}
              onClick={() => {
                pointerType.current = null;
                setTooltipOpen(open => !open);
              }}
            >
              <span aria-hidden="true">i</span>
              <span className={styles.srOnly}>About {title}</span>
            </button>
            <span id={descriptionId} className={styles.srOnly}>
              {reason}
            </span>
            {tooltipOpen &&
              createPortal(
                <div
                  id={tooltipId}
                  ref={tooltipRef}
                  role="tooltip"
                  className={styles.tooltip}
                  onPointerEnter={event => {
                    if (event.pointerType !== 'touch') setTooltipOpen(true);
                  }}
                  onPointerLeave={handlePointerLeave}
                >
                  {reason}
                </div>,
                document.body,
              )}
          </>
        )}
      </div>
      {loading ? (
        <div className={styles.skeleton} role="status">
          <span className={styles.srOnly}>Loading {title}</span>
        </div>
      ) : (
        <>
          <div className={styles.value}>
            {hasValue ? value : 'N/A'}
            {hasValue && unit && <span className={styles.unit}> {unit}</span>}
          </div>
          {dataExplanation && <div className={styles.comparison}>{dataExplanation}</div>}
          {alertNotice && <div className={styles.comparison}>{alertNotice}</div>}
          {showAlertStatus && (
            <div
              className={styles[status]}
              role="status"
              aria-label={`${title} alert status: ${alertLabel}${
                alertDescription ? `: ${alertDescription}` : ''
              }`}
            >
              {status === 'normal' ? 'Verified: Normal' : alertLabel}
              {alertDescription && `: ${alertDescription}`}
            </div>
          )}
          {!showAlertStatus && alertDescription && (
            <div className={styles.comparison}>{alertDescription}</div>
          )}
          {hasValue &&
            ['wow', 'mom'].map(period => {
              const change = comparisons?.[period];
              return Number.isFinite(change) ? (
                <div
                  className={`${styles.comparison} ${styles[comparisonTone(change)]}`}
                  key={period}
                >
                  {change > 0 ? '+' : ''}
                  {change}% {period === 'wow' ? 'WoW' : 'MoM'}
                  {comparisonContext?.[period] && ` (${comparisonContext[period]})`}
                </div>
              ) : null;
            })}
          {showTrend && (
            <div className={styles.sparkline} role="img" aria-label={trendSummary}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trend.points}>
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke="#1682a5"
                    dot={false}
                    connectNulls={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
          {detailsTo && (
            <Link className={styles.details} to={detailsTo}>
              View Details <span className={styles.srOnly}>for {title}</span>
              {detailsContext && <span> ({detailsContext})</span>}
            </Link>
          )}
        </>
      )}
    </article>
  );
}

ProjectKpiCard.propTypes = {
  title: PropTypes.string.isRequired,
  metricKey: PropTypes.string,
  value: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  unit: PropTypes.string,
  loading: PropTypes.bool,
  availability: PropTypes.oneOf(['AVAILABLE', 'PARTIAL', 'UNAVAILABLE']),
  unavailableReason: PropTypes.string,
  dataExplanation: PropTypes.string,
  alertAvailability: PropTypes.oneOf(['AVAILABLE', 'UNAVAILABLE']),
  alertNotice: PropTypes.string,
  comparisons: PropTypes.shape({ wow: PropTypes.number, mom: PropTypes.number }),
  comparisonContext: PropTypes.shape({ wow: PropTypes.string, mom: PropTypes.string }),
  trend: PropTypes.shape({
    days: PropTypes.oneOf([7, 30, 90]),
    points: PropTypes.arrayOf(PropTypes.shape({ date: PropTypes.string, value: PropTypes.number })),
  }),
  status: PropTypes.oneOf(['normal', 'warning', 'critical']),
  alertDescription: PropTypes.string,
  tooltip: PropTypes.string,
  detailsTo: PropTypes.string,
  detailsContext: PropTypes.string,
  darkMode: PropTypes.bool,
};

export default ProjectKpiCard;
