import React, { useState, useEffect } from 'react';
import { Row, Col, Card, CardBody, Table } from 'reactstrap';
import { useSelector } from 'react-redux';
import styles from './IndividualReportView.module.css';
import MetricCard from '../MetricCard/MetricCard';
import ReportChart from '../ReportChart/ReportChart';
import { getStatusClass, getStatusIcon, getStatusText } from '../../utils/statusUtils';
import { fetchStudentReport } from '../../utils/reportsApi';
import { getChangeType } from '../../utils/classPerformanceUtils';

const IndividualReportView = ({ filters }) => {
  const [loading, setLoading] = useState(true);
  const [studentData, setStudentData] = useState(null);
  const [error, setError] = useState(null);
  const darkMode = useSelector(state => state.theme?.darkMode || false);

  useEffect(() => {
    // Ignore a response that arrives after the student was changed again
    let cancelled = false;
    const fetchStudentData = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchStudentReport(filters.studentId);
        if (!cancelled) setStudentData(data);
      } catch (err) {
        if (!cancelled) {
          setStudentData(null);
          setError(err?.response?.data?.error || 'Failed to load the student report.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    if (filters.studentId) {
      fetchStudentData();
    } else {
      setStudentData(null);
      setLoading(false);
    }
    return () => {
      cancelled = true;
    };
  }, [filters.studentId, filters.subject, filters.dateRange]);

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

  const formatPerformance = performance => `${Math.round(performance)}%`;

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

  if (!loading && error) {
    return (
      <div className={styles.loading} role="alert">
        <p>{error}</p>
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
              change={studentData?.changes.averageScore}
              changeType={getChangeType(studentData?.changes.averageScore)}
              icon="fa-chart-line"
              color="primary"
              loading={loading}
            />
          </Col>
          <Col lg={3} md={6} className={styles.metricCol}>
            <MetricCard
              title="Tasks Completed"
              value={loading ? '...' : studentData?.metrics.lessonsCompleted}
              change={studentData?.changes.lessonsCompleted}
              changeType={getChangeType(studentData?.changes.lessonsCompleted)}
              icon="fa-book"
              color="success"
              loading={loading}
            />
          </Col>
          <Col lg={3} md={6} className={styles.metricCol}>
            <MetricCard
              title="Completion Rate"
              value={loading ? '...' : studentData?.metrics.engagementRate}
              unit="%"
              change={studentData?.changes.engagementRate}
              changeType={getChangeType(studentData?.changes.engagementRate)}
              icon="fa-heart"
              color="warning"
              loading={loading}
            />
          </Col>
          <Col lg={3} md={6} className={styles.metricCol}>
            <MetricCard
              title="Time Spent"
              value={loading ? '...' : studentData?.metrics.timeSpent}
              change={studentData?.changes.timeSpent}
              changeType={getChangeType(studentData?.changes.timeSpent)}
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
                  <h4 className={`${styles.cardTitle}`}>Strengths & Gaps by Lesson Theme</h4>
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
                          <th>Lesson theme</th>
                          <th>Completed</th>
                          <th>Status</th>
                          <th>Visual Indicator</th>
                        </tr>
                      </thead>
                      <tbody>
                        {studentData?.subjectPerformance.map(item => (
                          <tr key={item.subject}>
                            <td className={`${styles.subjectCell}`}>{item.subject}</td>
                            <td className={`${styles.performanceCell}`}>
                              <strong>{formatPerformance(item.performance)}</strong>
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
                <h4 className={`${styles.cardTitle}`}>Tasks by Status</h4>
                <div className={`${styles.chartContainer}`}>
                  {loading ? (
                    <div className={`${styles.chartLoading}`}>
                      <i aria-hidden="true" />
                      <p>Loading chart data...</p>
                    </div>
                  ) : (
                    <ReportChart
                      type="bar"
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
