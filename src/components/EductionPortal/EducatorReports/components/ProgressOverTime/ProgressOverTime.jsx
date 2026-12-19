import React, { useEffect, useState } from 'react';
import { Card, CardBody } from 'reactstrap';
import { useSelector } from 'react-redux';
import httpService from '../../../../../services/httpService';
import ReportChart from '../../ReportChart';
import styles from '../../ReportsView.module.css';

export function useProgressReport(url, startDate, endDate) {
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!url) return undefined;
    let active = true;
    const request = { url, startDate, endDate };
    setResult({ ...request, loading: true });
    httpService
      .get(url, { params: { startDate, endDate }, skipGlobalErrorToast: true })
      .then(({ data }) => {
        if (active) setResult({ ...request, data });
      })
      .catch(() => {
        if (active) setResult({ ...request, error: true });
      });
    return () => {
      active = false;
    };
  }, [url, startDate, endDate]);

  if (!url) return {};
  if (result?.url !== url || result.startDate !== startDate || result.endDate !== endDate) {
    return { loading: true };
  }
  return result;
}

const formatWeek = ({ weekStart, weekEnd }) => `${weekStart} – ${weekEnd}`;
const shortDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

const ProgressOverTime = ({ report, selectionMessage }) => {
  const darkMode = useSelector(state => state.theme?.darkMode || false);
  const weeks = report.data?.progressOverTime;
  const textColor = darkMode ? '#f1f5f9' : '#1e293b';
  const taskColor = darkMode ? '#818cf8' : '#4f46e5';
  const scoreColor = darkMode ? '#34d399' : '#047857';
  const chartData = {
    labels: (weeks || []).map(formatWeek),
    datasets: [
      {
        label: 'Completed tasks',
        data: (weeks || []).map(week => week.completedTasks),
        yAxisID: 'tasks',
        borderColor: taskColor,
        backgroundColor: taskColor,
        pointRadius: 3,
      },
      {
        label: 'Average score (%)',
        data: (weeks || []).map(week => week.averageScore),
        yAxisID: 'score',
        borderColor: scoreColor,
        backgroundColor: scoreColor,
        pointRadius: 5,
        pointStyle: 'rectRot',
        spanGaps: false,
      },
    ],
  };
  const options = {
    interaction: { mode: 'index', intersect: false },
    scales: {
      x: {
        title: { display: true, text: 'Week (Pacific time)', color: textColor },
        ticks: {
          color: textColor,
          maxRotation: 0,
          autoSkip: true,
          maxTicksLimit: 6,
          callback(value) {
            const week = weeks[value];
            if (this.chart.width >= 500) return formatWeek(week);
            return [
              `${shortDate.format(new Date(week.weekStart))} –`,
              shortDate.format(new Date(week.weekEnd)),
            ];
          },
        },
        grid: { display: false },
      },
      tasks: {
        type: 'linear',
        position: 'left',
        beginAtZero: true,
        suggestedMax: 1,
        ticks: { color: taskColor, precision: 0 },
        title: { display: true, text: 'Completed tasks', color: taskColor },
        grid: { color: darkMode ? '#334155' : '#e2e8f0' },
      },
      score: {
        type: 'linear',
        position: 'right',
        min: 0,
        max: 100,
        ticks: { color: scoreColor, stepSize: 25, callback: value => `${value}%` },
        title: { display: true, text: 'Average score (%)', color: scoreColor },
        grid: { drawOnChartArea: false },
      },
    },
    plugins: {
      tooltip: {
        backgroundColor: darkMode ? '#0f172a' : '#ffffff',
        titleColor: textColor,
        bodyColor: textColor,
        borderColor: darkMode ? '#334155' : '#e2e8f0',
        borderWidth: 1,
        callbacks: {
          label: context =>
            `${context.dataset.label}: ${context.parsed.y}${context.datasetIndex === 1 ? '%' : ''}`,
          afterBody: items =>
            items.length && weeks[items[0].dataIndex].averageScore == null
              ? 'Average score: No grades'
              : '',
        },
      },
    },
  };

  return (
    <Card className={styles.reportCard}>
      <CardBody className={styles.cardBody} style={{ color: textColor }}>
        <h4 className={styles.cardTitle}>Progress Over Time</h4>
        {selectionMessage && <p>{selectionMessage}</p>}
        {report.loading && <p role="status">Loading weekly progress...</p>}
        {report.error && <p role="alert">Unable to load weekly progress. Please try again.</p>}
        {report.data && !weeks?.length && <p>No dated task completions or grades available.</p>}
        {!!weeks?.length && (
          <ReportChart type="line" data={chartData} options={options} height={320} />
        )}
      </CardBody>
    </Card>
  );
};

export default ProgressOverTime;
