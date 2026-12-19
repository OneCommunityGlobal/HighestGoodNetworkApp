import React, { useEffect, useState } from 'react';
import { Row, Col, Card, CardBody, Table, Alert } from 'reactstrap';
import { useSelector } from 'react-redux';
import styles from '../ClassPerformanceView/ClassPerformanceView.module.css';
import MetricCard from '../MetricCard/MetricCard';
import { fetchOverview } from '../../utils/reportsApi';

const ALERT_COLOR = { success: 'success', warning: 'warning', info: 'info' };

const OverviewReportView = () => {
  const darkMode = useSelector(state => state.theme?.darkMode || false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [overview, setOverview] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetchOverview()
      .then(data => {
        if (!cancelled) setOverview(data);
      })
      .catch(err => {
        if (!cancelled) setError(err?.response?.data?.error || 'Failed to load the overview.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <div role="alert" className={styles.loading}>
        <p>{error}</p>
      </div>
    );
  }

  const m = overview?.metrics;
  return (
    <div>
      <Row className={styles.metricsRow}>
        <Col lg={3} md={6} className={styles.metricCol}>
          <MetricCard
            title="Classes"
            value={loading ? '...' : m?.classes}
            icon="fa-layer-group"
            color="primary"
            loading={loading}
          />
        </Col>
        <Col lg={3} md={6} className={styles.metricCol}>
          <MetricCard
            title="Students"
            value={loading ? '...' : m?.students}
            icon="fa-user-graduate"
            color="info"
            loading={loading}
          />
        </Col>
        <Col lg={3} md={6} className={styles.metricCol}>
          <MetricCard
            title="Average Class Score"
            value={loading ? '...' : m?.averageScore}
            unit="%"
            icon="fa-chart-bar"
            color="success"
            loading={loading}
          />
        </Col>
        <Col lg={3} md={6} className={styles.metricCol}>
          <MetricCard
            title="Classes with Students"
            value={loading ? '...' : m?.classesWithStudents}
            icon="fa-check-circle"
            color="warning"
            loading={loading}
          />
        </Col>
      </Row>
      <Row>
        <Col lg={12}>
          <Card className={`${styles.reportCard} ${darkMode ? styles.darkMode : ''}`}>
            <CardBody className={styles.cardBody}>
              <h4 className={styles.cardTitle}>Classes by Score</h4>
              {loading ? (
                <p>Loading classes...</p>
              ) : (
                <Table responsive>
                  <thead>
                    <tr>
                      <th>Class</th>
                      <th>Students</th>
                      <th>Score</th>
                      <th>Category</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview?.rows.map(row => (
                      <tr key={row.id}>
                        <td>{row.name}</td>
                        <td>{row.students}</td>
                        <td>{row.score === null ? '-' : `${row.score}%`}</td>
                        <td>{row.category}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
      <Row>
        <Col lg={12}>
          <Card className={`${styles.reportCard} ${darkMode ? styles.darkMode : ''}`}>
            <CardBody className={styles.cardBody}>
              <h4 className={styles.cardTitle}>Actionable Insight</h4>
              {!loading &&
                overview?.insights.map(insight => (
                  <Alert
                    key={insight.title}
                    color={ALERT_COLOR[insight.type] || 'info'}
                    className={styles.insightAlert}
                  >
                    <strong>{insight.title}:</strong> {insight.message}
                  </Alert>
                ))}
            </CardBody>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default OverviewReportView;
