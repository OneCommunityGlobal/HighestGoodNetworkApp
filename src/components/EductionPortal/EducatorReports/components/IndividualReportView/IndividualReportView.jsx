import React, { useState, useEffect } from 'react';
import { Row, Col, Card, CardBody, Table } from 'reactstrap';
import { useSelector } from 'react-redux';
import styles from './IndividualReportView.module.css';
import MetricCard from '../MetricCard/MetricCard';
import ReportChart from '../ReportChart/ReportChart';
import {
  getStatusClass,
  getStatusColor,
  getStatusIcon,
  getStatusText,
} from '../../utils/statusUtils';
import { buildStudentReportViewModel } from '../../utils/reportDataUtils';
import { getStudentReport } from '../../../../../services/educatorReportsService';

const IndividualReportView = ({ filters }) => {
  const [loading, setLoading] = useState(true);
  const [studentData, setStudentData] = useState(null);
  const [error, setError] = useState(null);
  const darkMode = useSelector(state => state.theme?.darkMode || false);

  useEffect(() => {
    if (!filters.studentId) {
      setStudentData(null);
      setError(null);
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    getStudentReport(filters.studentId)
      .then(report => {
        if (!cancelled) setStudentData(buildStudentReportViewModel(report));
      })
      .catch(err => {
        if (cancelled) return;
        setStudentData(null);
        setError(err?.response?.data?.error || 'Unable to load this student report.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [filters.studentId]);

  const getStatusBadgeClass = performance => {
    const status = getStatusClass(performance);
    const statusMap = {
      excellent: styles.statusBadgeExcellent,
      good: styles.statusBadgeGood,
      needsImprovement: styles.statusBadgeNeedsImprovement,
      critical: styles.statusBadgeCritical,
    };
    return statusMap[status] || '';
  };

  const formatPerformance = performance => `${performance}%`;

  if (!filters.studentId) {
    return (
      <div className={`${styles.emptyState} ${darkMode ? styles.darkMode : ''}`}>
        <div className={styles.emptyContent}>
          <i className="fa fa-user-circle" aria-hidden="true" />
          <h3>Select a Student</h3>
          <p>Choose a student from the filter above to view their individual performance report.</p>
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

  if (!loading && studentData?.isEmpty) {
    return (
      <div className={`${styles.emptyState} ${darkMode ? styles.darkMode : ''}`}>
        <div className={styles.emptyContent}>
          <h3>No report data yet</h3>
          <p>{studentData.student.name || 'This student'} has no tasks or lessons to report on.</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`${darkMode ? styles.darkMode : ''}`}>
      <div className={`${styles.individualReport}`}>
        {/* Key Metrics Row */}
        <Row className={`${styles.metricsRow}`}>
          <Col lg={3} md={6} className={styles.metricCol}>
            <MetricCard
              title="Average Score"
              value={loading ? '...' : studentData?.metrics.averageScore}
              unit="%"
              icon="fa-chart-line"
              color="primary"
              loading={loading}
            />
          </Col>
          <Col lg={3} md={6} className={styles.metricCol}>
            <MetricCard
              title="Lessons Completed"
              value={loading ? '...' : studentData?.metrics.lessonsCompleted}
              icon="fa-book"
              color="success"
              loading={loading}
            />
          </Col>
          <Col lg={3} md={6} className={styles.metricCol}>
            <MetricCard
              title="Task Completion"
              value={loading ? '...' : studentData?.metrics.completionRate}
              unit="%"
              icon="fa-heart"
              color="warning"
              loading={loading}
            />
          </Col>
          <Col lg={3} md={6} className={styles.metricCol}>
            <MetricCard
              title="Time Spent"
              value={loading ? '...' : studentData?.metrics.timeSpent}
              icon="fa-clock"
              color="info"
              loading={loading}
            />
          </Col>
        </Row>

        <Row>
          {/* Strengths & Gaps Table */}
          <Col className={`${styles.tableCol}`}>
            <Card className={`${styles.reportCard}`}>
              <CardBody className={`${styles.cardBody}`}>
                <div className={`${styles.cardHeader}`}>
                  <h4 className={`${styles.cardTitle}`}>Strengths & Gaps by Subject</h4>
                  <div className={`${styles.headerActions}`}>
                    <span className={`${styles.subjectCount}`}>All Subjects</span>
                  </div>
                </div>

                {loading ? (
                  <div className={`${styles.loading}`}>
                    <i aria-hidden="true" />
                    <p>Loading student data...</p>
                  </div>
                ) : (
                  <div className={`${styles.tableContainer}`}>
                    <Table responsive className={`${styles.performanceTable}`}>
                      <thead>
                        <tr>
                          <th>Subject</th>
                          <th>Performance</th>
                          <th>Status</th>
                          <th>Visual Indicator</th>
                        </tr>
                      </thead>
                      <tbody>
                        {studentData?.subjectPerformance.length === 0 && (
                          <tr>
                            <td colSpan={4}>No lesson data for this student yet.</td>
                          </tr>
                        )}
                        {studentData?.subjectPerformance.map(item => (
                          <tr key={item.subject}>
                            <td className={`${styles.subjectCell}`}>{item.subject}</td>
                            <td className={`${styles.performanceCell}`}>
                              <div className={styles.performanceBar}>
                                <div
                                  className={styles.performanceFill}
                                  style={{
                                    width: `${item.performance}%`,
                                    backgroundColor: getStatusColor(item.performance),
                                  }}
                                />
                                <span className={styles.performanceText}>
                                  {formatPerformance(item.performance)}
                                </span>
                              </div>
                            </td>
                            <td>
                              <span
                                className={`${styles.statusBadge} ${getStatusBadgeClass(
                                  item.performance,
                                )}`}
                              >
                                {getStatusText(item.performance)}
                              </span>
                            </td>
                            <td className={`${styles.visualCell}`}>
                              <span className={`${styles.visualIndicator}`}>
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

          {/* Performance Trend Chart */}
          <Col className={`${styles.chartCol}`}>
            <Card className={`${styles.reportCard}`}>
              <CardBody className={`${styles.cardBody}`}>
                <h4 className={`${styles.cardTitle}`}>Performance Trend by Subject Over Time</h4>
                <div className={`${styles.chartContainer}`}>
                  {loading ? (
                    <div className={`${styles.chartLoading}`}>
                      <i aria-hidden="true" />
                      <p>Loading chart data...</p>
                    </div>
                  ) : (
                    <ReportChart
                      type="line"
                      data={studentData?.performanceTrend}
                      height={300}
                      showLegend
                    />
                  )}
                </div>
              </CardBody>
            </Card>
          </Col>
        </Row>

        {/* Actionable Insights */}
        <Row>
          <Col>
            <Card className={`${styles.reportCard}`}>
              <CardBody className={`${styles.cardBody}`}>
                <h4 className={`${styles.cardTitle}`}>Actionable Insight</h4>
                <div className={`${styles.insightsContainer}`}>
                  {loading ? (
                    <div className={`${styles.loading}`}>
                      <i aria-hidden="true" />
                      <p>Generating insights...</p>
                    </div>
                  ) : (
                    studentData?.insights.map(insight => (
                      <div
                        key={`${insight.type || 'info'}-${insight.title}`}
                        role="alert"
                        className={`${styles.insightAlert} ${
                          styles[
                            `insightAlert${insight.type.charAt(0).toUpperCase() +
                              insight.type.slice(1)}`
                          ]
                        }`}
                      >
                        <div className={`${styles.insightContent}`}>
                          <strong>{insight.title}:</strong> {insight.message}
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
    </div>
  );
};

export default IndividualReportView;
