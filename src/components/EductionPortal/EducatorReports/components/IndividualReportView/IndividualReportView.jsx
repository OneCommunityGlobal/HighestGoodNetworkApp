import React, { useMemo } from 'react';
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
import useReportData from '../../hooks/useReportData';

const REPORT_ERROR = 'Unable to load this student report.';

const STATUS_BADGES = {
  excellent: styles.statusBadgeExcellent,
  good: styles.statusBadgeGood,
  needsImprovement: styles.statusBadgeNeedsImprovement,
  critical: styles.statusBadgeCritical,
};

const Message = ({ darkMode, title, children, alert = false, icon }) => (
  <div className={`${styles.emptyState} ${darkMode ? styles.darkMode : ''}`}>
    <div className={styles.emptyContent} role={alert ? 'alert' : undefined}>
      {icon && <i className={`fa ${icon}`} aria-hidden="true" />}
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  </div>
);

const LoadingBlock = ({ text, className }) => (
  <div className={className}>
    <i aria-hidden="true" />
    <p>{text}</p>
  </div>
);

const SubjectRow = ({ item }) => (
  <tr>
    <td className={styles.subjectCell}>{item.subject}</td>
    <td className={styles.performanceCell}>
      <div className={styles.performanceBar}>
        <div
          className={styles.performanceFill}
          style={{
            width: `${item.performance}%`,
            backgroundColor: getStatusColor(item.performance),
          }}
        />
        <span className={styles.performanceText}>{item.performance}%</span>
      </div>
    </td>
    <td>
      <span
        className={`${styles.statusBadge} ${STATUS_BADGES[getStatusClass(item.performance)] || ''}`}
      >
        {getStatusText(item.performance)}
      </span>
    </td>
    <td className={styles.visualCell}>
      <span className={styles.visualIndicator}>{getStatusIcon(item.performance)}</span>
    </td>
  </tr>
);

const SubjectTable = ({ rows }) => (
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
        {rows.length === 0 && (
          <tr>
            <td colSpan={4}>No lesson data for this student yet.</td>
          </tr>
        )}
        {rows.map(item => (
          <SubjectRow key={item.subject} item={item} />
        ))}
      </tbody>
    </Table>
  </div>
);

const InsightList = ({ insights }) =>
  insights.map(insight => (
    <div
      key={`${insight.type || 'info'}-${insight.title}`}
      role="alert"
      className={`${styles.insightAlert} ${
        styles[`insightAlert${insight.type.charAt(0).toUpperCase() + insight.type.slice(1)}`]
      }`}
    >
      <div className={styles.insightContent}>
        <strong>{insight.title}:</strong> {insight.message}
      </div>
    </div>
  ));

const IndividualReportView = ({ filters }) => {
  const darkMode = useSelector(state => state.theme?.darkMode || false);
  const { loading, error, report } = useReportData(
    filters.studentId,
    getStudentReport,
    REPORT_ERROR,
  );
  const studentData = useMemo(() => (report ? buildStudentReportViewModel(report) : null), [
    report,
  ]);

  if (!filters.studentId) {
    return (
      <Message darkMode={darkMode} icon="fa-user-circle" title="Select a Student">
        Choose a student from the filter above to view their individual performance report.
      </Message>
    );
  }

  if (error) {
    return (
      <Message darkMode={darkMode} alert title="Could not load report">
        {error}
      </Message>
    );
  }

  if (!loading && studentData?.isEmpty) {
    return (
      <Message darkMode={darkMode} title="No report data yet">
        {studentData.student.name || 'This student'} has no tasks or lessons to report on.
      </Message>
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
                  <LoadingBlock className={styles.loading} text="Loading student data..." />
                ) : (
                  <SubjectTable rows={studentData.subjectPerformance} />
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
                    <LoadingBlock className={styles.chartLoading} text="Loading chart data..." />
                  ) : (
                    <ReportChart
                      type="line"
                      data={studentData.performanceTrend}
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
                    <LoadingBlock className={styles.loading} text="Generating insights..." />
                  ) : (
                    <InsightList insights={studentData.insights} />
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
