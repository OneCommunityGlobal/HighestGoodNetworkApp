import React, { useState, useEffect, useMemo } from 'react';
import { Row, Col, Card, CardBody, Table } from 'reactstrap';
import { useSelector } from 'react-redux';
import styles from './ClassPerformanceView.module.css';
import MetricCard from '../MetricCard/MetricCard';
import {
  getStatusClass,
  getStatusColor,
  getStatusIcon,
  getStatusText,
} from '../../utils/statusUtils';
import { buildClassReportViewModel } from '../../utils/reportDataUtils';
import { getClassReport } from '../../../../../services/educatorReportsService';

const ClassPerformanceView = ({ filters, studentNameById = {} }) => {
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);
  const darkMode = useSelector(state => state.theme?.darkMode || false);

  useEffect(() => {
    if (!filters.classId) {
      setReport(null);
      setError(null);
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    getClassReport(filters.classId)
      .then(data => {
        if (!cancelled) setReport(data);
      })
      .catch(err => {
        if (cancelled) return;
        setReport(null);
        setError(err?.response?.data?.error || 'Unable to load this class report.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [filters.classId]);

  const classData = useMemo(
    () => (report ? buildClassReportViewModel(report, studentNameById) : null),
    [report, studentNameById],
  );

  if (!filters.classId) {
    return (
      <div className={`${styles.emptyState} ${darkMode ? styles.darkMode : ''}`}>
        <div className={styles.emptyContent}>
          <i className="fa fa-users" aria-hidden="true" />
          <h3>Select a Class</h3>
          <p>
            Choose a class from the filter above to view class performance analytics and insights.
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`${styles.emptyState} ${darkMode ? styles.darkMode : ''}`}>
        <div className={styles.emptyContent} role="alert">
          <h3>Could not load report</h3>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  if (!loading && classData && classData.studentRows.length === 0) {
    return (
      <div className={`${styles.emptyState} ${darkMode ? styles.darkMode : ''}`}>
        <div className={styles.emptyContent}>
          <h3>No students in {classData.className}</h3>
          <p>Add students to this class to see its performance report.</p>
        </div>
      </div>
    );
  }

  const cardClass = `${styles.reportCard} ${darkMode ? styles.darkMode : ''}`;
  const renderBar = item => (
    <div className={styles.performanceBar}>
      <div
        className={styles.performanceFill}
        style={{ width: `${item.performance}%`, backgroundColor: getStatusColor(item.performance) }}
      />
      <span className={styles.performanceText}>{item.performance}%</span>
    </div>
  );

  return (
    <div className={`${styles.classPerformance} ${darkMode ? styles.darkMode : ''}`}>
      <Row className={styles.metricsRow}>
        <Col lg={3} md={6} className={styles.metricCol}>
          <MetricCard
            title="Class Average"
            value={loading ? '...' : classData?.classAverage}
            unit="%"
            icon="fa-chart-bar"
            color="primary"
            loading={loading}
          />
        </Col>
        <Col lg={3} md={6} className={styles.metricCol}>
          <MetricCard
            title="Completion Rate"
            value={loading ? '...' : classData?.metrics.completionRate}
            unit="%"
            icon="fa-check-circle"
            color="success"
            loading={loading}
          />
        </Col>
        <Col lg={3} md={6} className={styles.metricCol}>
          <MetricCard
            title="Engagement Rate"
            value={loading ? '...' : classData?.metrics.engagementRate}
            unit="%"
            icon="fa-heart"
            color="warning"
            loading={loading}
          />
        </Col>
        <Col lg={3} md={6} className={styles.metricCol}>
          <MetricCard
            title="Active Learners"
            value={loading ? '...' : classData?.metrics.activeLearners}
            unit={loading ? '' : ` of ${classData?.totalStudents}`}
            icon="fa-user-graduate"
            color="info"
            loading={loading}
          />
        </Col>
      </Row>

      <Row>
        <Col lg={12} className={styles.chartCol}>
          <Card className={cardClass}>
            <CardBody className={styles.cardBody}>
              <div className={styles.cardHeader}>
                <h4 className={styles.cardTitle}>Student Performance</h4>
              </div>
              {loading ? (
                <div className={styles.loading}>
                  <i className="fa fa-spinner fa-spin" aria-hidden="true" />
                  <p>Loading student performance...</p>
                </div>
              ) : (
                <div className={`${styles.tableContainer} ${styles.studentTableScroll}`}>
                  <Table responsive className={styles.performanceTable}>
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Score</th>
                        <th>Status</th>
                        <th>Visual Indicator</th>
                      </tr>
                    </thead>
                    <tbody>
                      {classData?.studentRows.map(row => (
                        <tr key={row.id}>
                          <td className={styles.subjectCell}>{row.name}</td>
                          <td className={styles.performanceCell}>
                            {row.score === null ? 'No data' : renderBar({ performance: row.score })}
                          </td>
                          <td>
                            {row.score !== null && (
                              <span
                                className={`${styles.statusBadge} ${
                                  styles[getStatusClass(row.score)]
                                }`}
                              >
                                {getStatusText(row.score)}
                              </span>
                            )}
                          </td>
                          <td className={styles.visualCell}>
                            <span className={styles.visualIndicator}>
                              {row.score !== null && getStatusIcon(row.score)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              )}
            </CardBody>
          </Card>
        </Col>

        <Col lg={12} className={styles.chartCol}>
          <Card className={cardClass}>
            <CardBody className={styles.cardBody}>
              <div className={styles.cardHeader}>
                <h4 className={styles.cardTitle}>Strengths & Gaps by Subject</h4>
              </div>
              {loading && (
                <div className={styles.loading}>
                  <i className="fa fa-spinner fa-spin" aria-hidden="true" />
                  <p>Loading subject performance...</p>
                </div>
              )}
              {!loading && classData?.subjectPerformance.length === 0 && (
                <p>No subject data has been recorded for this class yet.</p>
              )}
              {!loading && classData?.subjectPerformance.length > 0 && (
                <div className={styles.tableContainer}>
                  <Table responsive className={styles.performanceTable}>
                    <thead>
                      <tr>
                        <th>Subject</th>
                        <th>Performance</th>
                        <th>Status</th>
                        <th>Visual Indicator</th>
                      </tr>
                    </thead>
                    <tbody>
                      {classData.subjectPerformance.map(item => (
                        <tr key={item.subject}>
                          <td className={styles.subjectCell}>{item.subject}</td>
                          <td className={styles.performanceCell}>{renderBar(item)}</td>
                          <td>
                            <span
                              className={`${styles.statusBadge} ${
                                styles[getStatusClass(item.performance)]
                              }`}
                            >
                              {getStatusText(item.performance)}
                            </span>
                          </td>
                          <td className={styles.visualCell}>
                            <span className={styles.visualIndicator}>
                              {getStatusIcon(item.performance)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>

      <Row>
        <Col>
          <Card className={cardClass}>
            <CardBody className={styles.cardBody}>
              <h4 className={styles.cardTitle}>Actionable Insight</h4>
              <div className={styles.insightsContainer}>
                {loading ? (
                  <div className={styles.loading}>
                    <i className="fa fa-spinner fa-spin" aria-hidden="true" />
                    <p>Generating insights...</p>
                  </div>
                ) : (
                  classData?.insights.map(insight => (
                    <div
                      key={insight.title}
                      role="alert"
                      className={`${styles.insightAlert} ${
                        styles[
                          `insightAlert${insight.type.charAt(0).toUpperCase() +
                            insight.type.slice(1)}`
                        ]
                      }`}
                    >
                      <div className={styles.insightContent}>
                        <div className={styles.insightHeader}>
                          <strong>{insight.title}:</strong>
                        </div>
                        <div className={styles.insightMessage}>{insight.message}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default ClassPerformanceView;
