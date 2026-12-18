import React, { useMemo } from 'react';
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
import useReportData from '../../hooks/useReportData';

const REPORT_ERROR = 'Unable to load this class report.';

const Message = ({ darkMode, title, children, alert = false, icon }) => (
  <div className={`${styles.emptyState} ${darkMode ? styles.darkMode : ''}`}>
    <div className={styles.emptyContent} role={alert ? 'alert' : undefined}>
      {icon && <i className={`fa ${icon}`} aria-hidden="true" />}
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  </div>
);

const ScoreBar = ({ performance }) => (
  <div className={styles.performanceBar}>
    <div
      className={styles.performanceFill}
      style={{ width: `${performance}%`, backgroundColor: getStatusColor(performance) }}
    />
    <span className={styles.performanceText}>{performance}%</span>
  </div>
);

const StatusCells = ({ score }) => (
  <>
    <td>
      {score !== null && (
        <span className={`${styles.statusBadge} ${styles[getStatusClass(score)]}`}>
          {getStatusText(score)}
        </span>
      )}
    </td>
    <td className={styles.visualCell}>
      <span className={styles.visualIndicator}>{score !== null && getStatusIcon(score)}</span>
    </td>
  </>
);

const LoadingBlock = ({ text }) => (
  <div className={styles.loading}>
    <i className="fa fa-spinner fa-spin" aria-hidden="true" />
    <p>{text}</p>
  </div>
);

const TableHead = ({ first, second }) => (
  <thead>
    <tr>
      <th>{first}</th>
      <th>{second}</th>
      <th>Status</th>
      <th>Visual Indicator</th>
    </tr>
  </thead>
);

const StudentTable = ({ rows }) => (
  <div className={`${styles.tableContainer} ${styles.studentTableScroll}`}>
    <Table responsive className={styles.performanceTable}>
      <TableHead first="Student" second="Score" />
      <tbody>
        {rows.map(row => (
          <tr key={row.id}>
            <td className={styles.subjectCell}>{row.name}</td>
            <td className={styles.performanceCell}>
              {row.score === null ? 'No data' : <ScoreBar performance={row.score} />}
            </td>
            <StatusCells score={row.score} />
          </tr>
        ))}
      </tbody>
    </Table>
  </div>
);

const SubjectTable = ({ rows }) => (
  <div className={styles.tableContainer}>
    <Table responsive className={styles.performanceTable}>
      <TableHead first="Subject" second="Performance" />
      <tbody>
        {rows.map(item => (
          <tr key={item.subject}>
            <td className={styles.subjectCell}>{item.subject}</td>
            <td className={styles.performanceCell}>
              <ScoreBar performance={item.performance} />
            </td>
            <StatusCells score={item.performance} />
          </tr>
        ))}
      </tbody>
    </Table>
  </div>
);

const SubjectSection = ({ loading, rows }) => {
  if (loading) return <LoadingBlock text="Loading subject performance..." />;
  if (rows.length === 0) return <p>No subject data has been recorded for this class yet.</p>;
  return <SubjectTable rows={rows} />;
};

const InsightList = ({ insights }) =>
  insights.map(insight => (
    <div
      key={insight.title}
      role="alert"
      className={`${styles.insightAlert} ${
        styles[`insightAlert${insight.type.charAt(0).toUpperCase() + insight.type.slice(1)}`]
      }`}
    >
      <div className={styles.insightContent}>
        <div className={styles.insightHeader}>
          <strong>{insight.title}:</strong>
        </div>
        <div className={styles.insightMessage}>{insight.message}</div>
      </div>
    </div>
  ));

const ClassPerformanceView = ({ filters, studentNameById = {} }) => {
  const darkMode = useSelector(state => state.theme?.darkMode || false);
  const { loading, error, report } = useReportData(filters.classId, getClassReport, REPORT_ERROR);

  const classData = useMemo(
    () => (report ? buildClassReportViewModel(report, studentNameById) : null),
    [report, studentNameById],
  );

  if (!filters.classId) {
    return (
      <Message darkMode={darkMode} icon="fa-users" title="Select a Class">
        Choose a class from the filter above to view class performance analytics and insights.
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

  if (!loading && classData?.studentRows.length === 0) {
    return (
      <Message darkMode={darkMode} title={`No students in ${classData.className}`}>
        Add students to this class to see its performance report.
      </Message>
    );
  }

  const cardClass = `${styles.reportCard} ${darkMode ? styles.darkMode : ''}`;

  return (
    <div className={`${styles.classPerformance} ${darkMode ? styles.darkMode : ''}`}>
      <Row className={styles.metricsRow}>
        <Col lg={3} md={6} className={styles.metricCol}>
          <MetricCard
            title="Class Average"
            value={loading ? '...' : classData?.classAverage ?? 'No data'}
            unit={Number.isFinite(classData?.classAverage) ? '%' : ''}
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
                <LoadingBlock text="Loading student performance..." />
              ) : (
                <StudentTable rows={classData.studentRows} />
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
              <SubjectSection loading={loading} rows={classData?.subjectPerformance ?? []} />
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
                  <LoadingBlock text="Generating insights..." />
                ) : (
                  <InsightList insights={classData.insights} />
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
