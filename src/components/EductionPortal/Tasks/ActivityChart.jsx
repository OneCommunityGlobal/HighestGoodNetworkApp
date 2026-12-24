import React, { useState } from 'react';
import styles from './ActivityChart.module.css';

const chartSource = `${import.meta.env.BASE_URL}upload_chart.jpg`;

export default function ActivityChart() {
  const [failedToLoad, setFailedToLoad] = useState(false);

  if (failedToLoad) {
    return (
      <div className={styles.fallback} role="img" aria-label="Activity chart unavailable">
        <svg className={styles.fallbackChart} viewBox="0 0 320 150" aria-hidden="true">
          <path d="M28 12v112h280" />
          <path d="M48 99h28v25H48zm52-29h28v54h-28zm52-18h28v72h-28zm52-22h28v94h-28zm52 12h28v82h-28z" />
        </svg>
        <span>Activity chart is temporarily unavailable.</span>
      </div>
    );
  }

  return (
    <img
      src={chartSource}
      alt="Activity chart"
      className={styles.chartImage}
      draggable="false"
      onError={() => setFailedToLoad(true)}
    />
  );
}
