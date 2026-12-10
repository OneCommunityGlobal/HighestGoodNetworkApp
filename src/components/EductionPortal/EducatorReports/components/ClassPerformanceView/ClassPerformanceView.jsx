import React, { useState, useEffect } from 'react';
import { Row, Col, Card, CardBody, Table } from 'reactstrap';
import { useSelector } from 'react-redux';
import styles from './ClassPerformanceView.module.css';
import MetricCard from '../MetricCard/MetricCard';
import ReportChart from '../ReportChart/ReportChart';
import { getStatusClass, getStatusIcon, getStatusText } from '../../utils/statusUtils';
import { getChangeType, withStrategyColors } from '../../utils/classPerformanceUtils';
import { fetchClassReport } from '../../utils/reportsApi';

const ClassPerformanceView = ({ filters }) => {
  const [loading, setLoading] = useState(true);
  const [classData, setClassData] = useState(null);
  const [error, setError] = useState(null);
  const darkMode = useSelector(state => state.theme?.darkMode || false);

  useEffect(() => {
    // Ignore a response that arrives after the class was changed again
    let cancelled = false;
    const fetchClassData = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchClassReport(filters.classId);
        if (!cancelled) setClassData(data);
      } catch (err) {
        if (!cancelled) {
          setClassData(null);
          setError(err?.response?.data?.error || 'Failed to load the class report.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    if (filters.classId) {
      fetchClassData();
    } else {
      setClassData(null);
      setLoading(false);
    }
    return () => {
      cancelled = true;
    };
  }, [filters.classId, filters.subject, filters.dateRange]);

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

  if (!loading && error) {
    return (
      <div className={styles.loading} role="alert">
        <p>{error}</p>
      </div>
    );
  }

  return (
    <div className={`${styles.classPerformance} ${darkMode ? styles.darkMode : ''}`}>
      {/* Key Metrics Row */}
      <Row className={styles.metricsRow}>
        <Col lg={3} md={6} className={styles.metricCol}>
          <MetricCard
            title="Class Score"
            value={loading ? '...' : classData?.metrics.classAverage}
            unit="%"
            change={classData?.changes.classAverage}
            changeType={getChangeType(classData?.changes.classAverage)}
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
            change={classData?.changes.completionRate}
            changeType={getChangeType(classData?.changes.completionRate)}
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
            change={classData?.changes.engagementRate}
            changeType={getChangeType(classData?.changes.engagementRate)}
            icon="fa-heart"
            color="warning"
            loading={loading}
          />
        </Col>
        <Col lg={3} md={6} className={styles.metricCol}>
          <MetricCard
            title="Students"
            value={loading ? '...' : classData?.metrics.activeLearners}
            unit=" students"
            change={classData?.changes.activeLearners}
            changeType={getChangeType(classData?.changes.activeLearners)}
            icon="fa-user-graduate"
            color="info"
            loading={loading}
          />
        </Col>
      </Row>

      <Row>
        {/* Strengths & Gaps by Subject */}
        <Col lg={12} className={styles.chartCol}>
          <Card className={`${styles.reportCard} ${darkMode ? styles.darkMode : ''}`}>
            <CardBody className={styles.cardBody}>
              <div className={styles.cardHeader}>
                <h4 className={styles.cardTitle}>Students by Score</h4>
              </div>

              {loading && (
                <div className={styles.loading}>
                  <i className="fa fa-spinner fa-spin" aria-hidden="true" />
                  <p>Loading subject performance...</p>
                </div>
              )}

              {!loading && (
                <div className={styles.tableContainer}>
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
                      {classData?.subjectPerformance?.map(item => (
                        <tr key={item.subject}>
                          <td className={styles.subjectCell}>{item.subject}</td>
                          <td className={styles.performanceCell}>
                            <div className={styles.performanceBar}>
                              <div
                                className={styles.performanceFill}
                                style={{
                                  width: `${item.performance}%`,
                                  backgroundColor: item.color,
                                }}
                              />
                              <span className={styles.performanceText}>{item.performance}%</span>
                            </div>
                          </td>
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

        {/* Teaching Strategies Effectiveness */}
        {classData?.teachingStrategies && (
          <Col lg={6} className={styles.chartCol}>
            <Card className={`${styles.reportCard} ${darkMode ? styles.darkMode : ''}`}>
              <CardBody className={styles.cardBody}>
                <div className={styles.cardHeader}>
                  <h4 className={styles.cardTitle}>Effectiveness of Teaching Strategies</h4>
                </div>

                {loading ? (
                  <div className={styles.loading}>
                    <i className="fa fa-spinner fa-spin" aria-hidden="true" />
                    <p>Loading strategies data...</p>
                  </div>
                ) : (
                  <div className={styles.chartContainer}>
                    <ReportChart
                      type="bar"
                      data={withStrategyColors(classData?.teachingStrategies)}
                      height={350}
                      showLegend={false}
                    />
                    <div className={styles.legend}>
                      <div className={styles.legendItem}>
                        <span className={`${styles.legendColor} ${styles.highlyEffective}`} />
                        <span>Highly Effective (85%+)</span>
                      </div>
                      <div className={styles.legendItem}>
                        <span className={`${styles.legendColor} ${styles.effective}`} />
                        <span>Effective (70–84%)</span>
                      </div>
                      <div className={styles.legendItem}>
                        <span className={`${styles.legendColor} ${styles.needsImprovement}`} />
                        <span>Needs Improvement (below 70%)</span>
                      </div>
                    </div>
                  </div>
                )}
              </CardBody>
            </Card>
          </Col>
        )}

        {/* Impact of Life Strategies */}
        {classData?.lifeStrategies && (
          <Col lg={6} className={styles.chartCol}>
            <Card className={`${styles.reportCard} ${darkMode ? styles.darkMode : ''}`}>
              <CardBody className={styles.cardBody}>
                <div className={styles.cardHeader}>
                  <h4 className={styles.cardTitle}>Impact of Life Strategies</h4>
                </div>

                {loading ? (
                  <div className={styles.loading}>
                    <i className="fa fa-spinner fa-spin" aria-hidden="true" />
                    <p>Loading impact data...</p>
                  </div>
                ) : (
                  <div className={styles.chartContainer}>
                    <ReportChart
                      type="bar"
                      data={classData?.lifeStrategies}
                      height={350}
                      showLegend={false}
                    />
                    <div className={styles.legend}>
                      <div className={styles.legendItem}>
                        <span className={`${styles.legendColor} ${styles.veryGood}`} />
                        <span>Very Good (89%)</span>
                      </div>
                      <div className={styles.legendItem}>
                        <span className={`${styles.legendColor} ${styles.good}`} />
                        <span>Good Impact (76%)</span>
                      </div>
                      <div className={styles.legendItem}>
                        <span className={`${styles.legendColor} ${styles.moderate}`} />
                        <span>Moderate Impact (76%)</span>
                      </div>
                      <div className={styles.legendItem}>
                        <span className={`${styles.legendColor} ${styles.low}`} />
                        <span>Low Impact (76%)</span>
                      </div>
                    </div>
                  </div>
                )}
              </CardBody>
            </Card>
          </Col>
        )}
      </Row>

      {/* Actionable Insights */}
      <Row>
        <Col>
          <Card className={`${styles.reportCard} ${darkMode ? styles.darkMode : ''}`}>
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
                        {insight.action && (
                          <div className={styles.insightAction}>
                            <button className={styles.actionButton} type="button">
                              {insight.action}
                            </button>
                          </div>
                        )}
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
