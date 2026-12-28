import React, { useState, useEffect } from 'react';
import { Row, Col, Card, CardBody, Table } from 'reactstrap';
import { useSelector } from 'react-redux';
import httpService from '../../../../../services/httpService';
import { ENDPOINTS } from '../../../../../utils/URL';
import styles from './IndividualReportView.module.css';
import MetricCard from '../MetricCard/MetricCard';
import ReportChart from '../ReportChart/ReportChart';
import { getStatusClass, getStatusIcon, getStatusText } from '../../utils/statusUtils';
import { getChangeType } from '../../utils/classPerformanceUtils';

const getStudentMockData = studentId => {
  const studentDataMap = {
    1: {
      student: { id: '1', name: 'Alex Johnson', grade: '5A', avatar: null },
      metrics: {
        averageScore: 82,
        lessonsCompleted: 45,
        engagementRate: 78,
        timeSpent: 24.5,
      },
      changes: { averageScore: 5.2, lessonsCompleted: 12.5, engagementRate: -2.1, timeSpent: 8.3 },
      subjectPerformance: [
        { subject: 'Arts/Trades', performance: 85 },
        { subject: 'English', performance: 88 },
        { subject: 'Health', performance: 65 },
        { subject: 'Mathematics', performance: 92 },
        { subject: 'Science', performance: 78 },
        { subject: 'Social Studies', performance: 71 },
        { subject: 'Tech & Innovation', performance: 89 },
        { subject: 'Values', performance: 95 },
      ],
      performanceTrend: {
        labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
        datasets: [
          {
            label: 'Math',
            data: [78, 82, 85, 88],
            borderColor: '#4f46e5',
            backgroundColor: '#4f46e520',
          },
          {
            label: 'English',
            data: [72, 75, 78, 82],
            borderColor: '#10b981',
            backgroundColor: '#10b98120',
          },
          {
            label: 'Science',
            data: [68, 70, 74, 78],
            borderColor: '#f59e0b',
            backgroundColor: '#f59e0b20',
          },
        ],
      },
      insights: [
        {
          type: 'success',
          title: 'Strong Performance',
          message: 'No concerns need to be addressed for this student.',
        },
        {
          type: 'info',
          title: 'Actionable Insight',
          message:
            'Student shows consistent improvement in Mathematics. Consider advancing to more challenging problems.',
        },
      ],
    },
    2: {
      student: { id: '2', name: 'Sarah Williams', grade: '5A', avatar: null },
      metrics: {
        averageScore: 91,
        lessonsCompleted: 52,
        engagementRate: 88,
        timeSpent: 32.25,
      },
      changes: { averageScore: 8.5, lessonsCompleted: 15.2, engagementRate: 5.3, timeSpent: 12.1 },
      subjectPerformance: [
        { subject: 'Arts/Trades', performance: 92 },
        { subject: 'English', performance: 95 },
        { subject: 'Health', performance: 78 },
        { subject: 'Mathematics', performance: 88 },
        { subject: 'Science', performance: 85 },
        { subject: 'Social Studies', performance: 82 },
        { subject: 'Tech & Innovation', performance: 75 },
        { subject: 'Values', performance: 98 },
      ],
      performanceTrend: {
        labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
        datasets: [
          {
            label: 'Math',
            data: [80, 84, 87, 91],
            borderColor: '#4f46e5',
            backgroundColor: '#4f46e520',
          },
          {
            label: 'English',
            data: [85, 88, 92, 95],
            borderColor: '#10b981',
            backgroundColor: '#10b98120',
          },
          {
            label: 'Science',
            data: [78, 80, 83, 85],
            borderColor: '#f59e0b',
            backgroundColor: '#f59e0b20',
          },
        ],
      },
      insights: [
        {
          type: 'success',
          title: 'Top Performer',
          message: 'Sarah is performing in the top 10% of the class across all subjects.',
        },
        {
          type: 'info',
          title: 'Recommendation',
          message: 'Consider advanced placement or enrichment activities in English and Values.',
        },
      ],
    },
    3: {
      student: { id: '3', name: 'Michael Brown', grade: '5A', avatar: null },
      metrics: {
        averageScore: 68,
        lessonsCompleted: 32,
        engagementRate: 62,
        timeSpent: 18.75,
      },
      changes: {
        averageScore: -3.2,
        lessonsCompleted: -5.1,
        engagementRate: -8.4,
        timeSpent: -4.2,
      },
      subjectPerformance: [
        { subject: 'Arts/Trades', performance: 72 },
        { subject: 'English', performance: 65 },
        { subject: 'Health', performance: 58 },
        { subject: 'Mathematics', performance: 75 },
        { subject: 'Science', performance: 70 },
        { subject: 'Social Studies', performance: 62 },
        { subject: 'Tech & Innovation', performance: 78 },
        { subject: 'Values', performance: 68 },
      ],
      performanceTrend: {
        labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
        datasets: [
          {
            label: 'Math',
            data: [78, 76, 75, 72],
            borderColor: '#4f46e5',
            backgroundColor: '#4f46e520',
          },
          {
            label: 'English',
            data: [70, 68, 66, 62],
            borderColor: '#10b981',
            backgroundColor: '#10b98120',
          },
          {
            label: 'Science',
            data: [72, 71, 70, 68],
            borderColor: '#f59e0b',
            backgroundColor: '#f59e0b20',
          },
        ],
      },
      insights: [
        {
          type: 'warning',
          title: 'Needs Support',
          message: 'Michael is struggling in English and Health. Consider additional tutoring.',
        },
        {
          type: 'info',
          title: 'Strength Area',
          message:
            'Tech & Innovation shows promise. Use this as engagement opportunity for other subjects.',
        },
      ],
    },
    4: {
      student: { id: '4', name: 'Emily Davis', grade: '5A', avatar: null },
      metrics: {
        averageScore: 76,
        lessonsCompleted: 41,
        engagementRate: 72,
        timeSpent: 21 + 20 / 60,
      },
      changes: { averageScore: 2.1, lessonsCompleted: 8.3, engagementRate: 1.2, timeSpent: 3.5 },
      subjectPerformance: [
        { subject: 'Arts/Trades', performance: 80 },
        { subject: 'English', performance: 78 },
        { subject: 'Health', performance: 72 },
        { subject: 'Mathematics', performance: 68 },
        { subject: 'Science', performance: 82 },
        { subject: 'Social Studies', performance: 75 },
        { subject: 'Tech & Innovation', performance: 85 },
        { subject: 'Values', performance: 80 },
      ],
      performanceTrend: {
        labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
        datasets: [
          {
            label: 'Math',
            data: [65, 66, 67, 68],
            borderColor: '#4f46e5',
            backgroundColor: '#4f46e520',
          },
          {
            label: 'English',
            data: [74, 76, 77, 78],
            borderColor: '#10b981',
            backgroundColor: '#10b98120',
          },
          {
            label: 'Science',
            data: [78, 80, 81, 82],
            borderColor: '#f59e0b',
            backgroundColor: '#f59e0b20',
          },
        ],
      },
      insights: [
        {
          type: 'success',
          title: 'Improving',
          message: 'Emily shows consistent improvement across most subjects.',
        },
        {
          type: 'info',
          title: 'Focus Area',
          message: 'Mathematics could benefit from additional practice. Excel in Science and Tech!',
        },
      ],
    },
  };
  const sample = studentDataMap[studentId];
  if (!sample) return null;
  const classmates = Object.values(studentDataMap);
  const average = getValue =>
    classmates.reduce((sum, student) => sum + getValue(student), 0) / classmates.length;
  return {
    ...sample,
    classAverages: {
      averageScore: average(student => student.metrics.averageScore),
      lessonsCompleted: Number(average(student => student.metrics.lessonsCompleted).toFixed(2)),
      engagementRate: average(student => student.metrics.engagementRate),
      timeSpent: average(student => student.metrics.timeSpent),
    },
    subjectPerformance: sample.subjectPerformance.map(item => ({
      ...item,
      classAverage: average(
        student => student.subjectPerformance.find(row => row.subject === item.subject).performance,
      ),
    })),
  };
};

const formatPerformance = value => (Number.isFinite(value) ? `${Math.round(value)}%` : 'N/A');

const formatTime = hours => {
  if (!Number.isFinite(hours)) return 'N/A';
  const minutes = Math.round(hours * 60);
  return `${Math.floor(minutes / 60)}h ${minutes % 60}min`;
};

const ComparisonBar = ({ value, average }) => {
  const position = percent => `${Math.min(100, Math.max(0, Math.round(percent)))}%`;
  return (
    <div className={styles.progressBar} aria-hidden="true">
      <div className={styles.progressFill} style={{ width: position(value) }} />
      {Number.isFinite(average) && (
        <span
          className={styles.averageMarker}
          title={`Class avg ${formatPerformance(average)}`}
          style={{ left: position(average) }}
        />
      )}
    </div>
  );
};

const IndividualReportView = ({ filters }) => {
  const [error, setError] = useState(false);
  const [studentData, setStudentData] = useState(null);
  const darkMode = useSelector(state => state.theme?.darkMode || false);
  const { studentId, dateRange } = filters;
  const sample = React.useMemo(() => getStudentMockData(studentId), [studentId]);

  useEffect(() => {
    if (!studentId || sample) return undefined;
    const controller = new AbortController();
    setStudentData(null);
    setError(false);
    httpService
      .get(ENDPOINTS.EDUCATOR_STUDENT_REPORT(studentId), {
        params: dateRange,
        signal: controller.signal,
      })
      .then(({ data }) => {
        if (!controller.signal.aborted) setStudentData(data ?? {});
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [studentId, sample, dateRange]);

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

  if (error) return <p role="alert">Could not load the student report.</p>;
  const report = sample || studentData;
  const loading = !report;
  const metrics = report?.metrics ?? {};
  const classAverages = report?.classAverages ?? {};
  const classNames = report?.classNames ?? [];
  const rows = sample
    ? report.subjectPerformance
    : (report?.lessonThemes ?? []).map(({ theme, completionPercentage, classAverage }) => ({
        subject: theme,
        performance: completionPercentage,
        classAverage,
      }));

  return (
    <div className={`${darkMode ? styles.darkMode : ''}`}>
      <div className={`${styles.individualReport}`}>
        {classNames.length > 0 && <p>{classNames.join(', ')}</p>}
        {/* Key Metrics Row */}
        <Row className={`${styles.metricsRow}`}>
          <Col lg={3} md={6} className={styles.metricCol}>
            <MetricCard
              title="Average Score"
              value={formatPerformance(metrics.averageScore)}
              description={`Class avg ${formatPerformance(classAverages.averageScore)}`}
              change={sample?.changes.averageScore}
              changeType={getChangeType(sample?.changes.averageScore)}
              icon="fa-chart-line"
              color="primary"
              loading={loading}
            >
              {Number.isFinite(metrics.averageScore) && (
                <ComparisonBar value={metrics.averageScore} average={classAverages.averageScore} />
              )}
            </MetricCard>
          </Col>
          <Col lg={3} md={6} className={styles.metricCol}>
            <MetricCard
              title="Lessons Completed"
              value={metrics.lessonsCompleted ?? 'N/A'}
              description={`Class avg ${classAverages.lessonsCompleted ?? 'N/A'}`}
              change={sample?.changes.lessonsCompleted}
              changeType={getChangeType(sample?.changes.lessonsCompleted)}
              icon="fa-book"
              color="success"
              loading={loading}
            />
          </Col>
          <Col lg={3} md={6} className={styles.metricCol}>
            <MetricCard
              title="Engagement Rate"
              value={formatPerformance(metrics.engagementRate)}
              description={`Class avg ${formatPerformance(classAverages.engagementRate)}`}
              change={sample?.changes.engagementRate}
              changeType={getChangeType(sample?.changes.engagementRate)}
              icon="fa-heart"
              color="warning"
              loading={loading}
            >
              {Number.isFinite(metrics.engagementRate) && (
                <ComparisonBar
                  value={metrics.engagementRate}
                  average={classAverages.engagementRate}
                />
              )}
            </MetricCard>
          </Col>
          <Col lg={3} md={6} className={styles.metricCol}>
            <MetricCard
              title="Time Spent"
              value={formatTime(metrics.timeSpent)}
              description={`Class avg ${formatTime(classAverages.timeSpent)}`}
              change={sample?.changes.timeSpent}
              changeType={getChangeType(sample?.changes.timeSpent)}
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
                  <h4 className={styles.cardTitle}>
                    {sample ? 'Strengths & Gaps by Subject' : 'Completion by Lesson Theme'}
                  </h4>
                  {sample && <span className={styles.subjectCount}>All Subjects</span>}
                </div>

                {loading ? (
                  <div className={`${styles.loading}`}>
                    <i aria-hidden="true" />
                    <p>Loading student data...</p>
                  </div>
                ) : (
                  <div className={`${styles.tableContainer}`}>
                    {rows.length === 0 && <p>No lesson data available.</p>}
                    {rows.length > 0 && (
                      <Table responsive className={`${styles.performanceTable}`}>
                        <thead>
                          <tr>
                            <th>{sample ? 'Subject' : 'Lesson Theme'}</th>
                            <th>{sample ? 'Performance' : 'Completion'}</th>
                            <th>Status</th>
                            <th>Visual Indicator</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map(item => (
                            <tr key={item.subject}>
                              <td className={`${styles.subjectCell}`}>{item.subject}</td>
                              <td className={`${styles.performanceCell}`}>
                                <strong>{formatPerformance(item.performance)}</strong>
                                {', class avg '}
                                {formatPerformance(item.classAverage)}
                                <ComparisonBar
                                  value={item.performance}
                                  average={item.classAverage}
                                />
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
                    )}
                  </div>
                )}
              </CardBody>
            </Card>
          </Col>

          {/* Performance Trend Chart */}
          {sample && (
            <Col className={`${styles.chartCol}`}>
              <Card className={`${styles.reportCard}`}>
                <CardBody className={`${styles.cardBody}`}>
                  <h4 className={`${styles.cardTitle}`}>Performance Trend by Subject Over Time</h4>
                  <div className={`${styles.chartContainer}`}>
                    <ReportChart
                      type="line"
                      data={sample.performanceTrend}
                      height={300}
                      showLegend
                    />
                  </div>
                </CardBody>
              </Card>
            </Col>
          )}
        </Row>

        {/* Actionable Insights */}
        {sample && (
          <Row>
            <Col>
              <Card className={`${styles.reportCard}`}>
                <CardBody className={`${styles.cardBody}`}>
                  <h4 className={`${styles.cardTitle}`}>Actionable Insight</h4>
                  <div className={`${styles.insightsContainer}`}>
                    {sample.insights.map(insight => (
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
                    ))}
                  </div>
                </CardBody>
              </Card>
            </Col>
          </Row>
        )}
      </div>
    </div>
  );
};

export default IndividualReportView;
