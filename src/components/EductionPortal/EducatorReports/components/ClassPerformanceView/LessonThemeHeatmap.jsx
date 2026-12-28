import React, { useEffect, useState } from 'react';
import { Card, CardBody } from 'reactstrap';
import httpService from '~/services/httpService';
import { ENDPOINTS } from '~/utils/URL';
import { getStatusClass } from '../../utils/statusUtils';
import styles from './ClassPerformanceView.module.css';

// Match the performance bands used elsewhere in Educator Reports.
const legend = [
  { status: 'critical', label: 'Below 50%' },
  { status: 'needsImprovement', label: '50% to <70%' },
  { status: 'good', label: '70% to <85%' },
  { status: 'excellent', label: '85–100%' },
  { status: 'unavailable', label: 'N/A (no applicable lessons)' },
];

const formatCompletion = value => {
  if (value > 0 && value < 0.1) return '<0.1%';
  return `${Math.floor(value * 10) / 10}%`;
};

const LessonThemeHeatmap = ({ classId, darkMode }) => {
  const [report, setReport] = useState({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    httpService
      .get(ENDPOINTS.EDUCATOR_CLASS_REPORT(classId), { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setReport({ status: 'ready', ...data });
      })
      .catch(() => {
        if (!controller.signal.aborted) setReport({ status: 'error' });
      });
    return () => controller.abort();
  }, [classId]);

  const { status, students = [], lessonThemes = [] } = report;

  return (
    <Card
      tag="section"
      aria-labelledby="lesson-theme-heatmap-title"
      className={`${styles.reportCard} ${darkMode ? styles.darkMode : ''}`}
    >
      <CardBody className={styles.cardBody}>
        <div className={styles.cardHeader}>
          <h3 id="lesson-theme-heatmap-title" className={styles.cardTitle}>
            Lesson Theme Completion
          </h3>
        </div>

        {status === 'loading' && <p role="status">Loading lesson theme completion…</p>}
        {status === 'error' && <p role="alert">Unable to load lesson theme completion.</p>}
        {status === 'ready' && students.length === 0 && <p>No students in this class.</p>}
        {status === 'ready' && students.length > 0 && lessonThemes.length === 0 && (
          <p>No themed lessons are assigned to this class.</p>
        )}
        {status === 'ready' && students.length > 0 && lessonThemes.length > 0 && (
          <>
            <ul aria-label="Lesson completion legend" className={styles.heatmapLegend}>
              {legend.map(({ status: band, label }) => (
                <li key={band} className={`${styles.statusBadge} ${styles[band]}`}>
                  {label}
                </li>
              ))}
            </ul>
            <div className={styles.heatmapScroll}>
              <table className={styles.heatmapTable} aria-labelledby="lesson-theme-heatmap-title">
                <thead>
                  <tr>
                    <th scope="col">Student</th>
                    {lessonThemes.map(theme => (
                      <th key={theme} scope="col">
                        {theme}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {students.map(({ studentId, studentName, themeCompletion = [] }) => {
                    const values = new Map(
                      themeCompletion.map(({ theme, completionPercentage }) => [
                        theme,
                        completionPercentage,
                      ]),
                    );
                    return (
                      <tr key={studentId}>
                        <th scope="row">{studentName || studentId}</th>
                        {lessonThemes.map(theme => {
                          const value = values.get(theme);
                          const available = Number.isFinite(value) && value >= 0 && value <= 100;
                          const band = available ? getStatusClass(value) : 'unavailable';
                          return (
                            <td
                              key={theme}
                              className={`${styles.statusBadge} ${styles.heatmapCell} ${styles[band]}`}
                            >
                              {available ? formatCompletion(value) : 'N/A'}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </CardBody>
    </Card>
  );
};

export default LessonThemeHeatmap;
