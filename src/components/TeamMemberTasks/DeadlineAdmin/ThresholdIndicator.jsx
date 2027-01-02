import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { InfoIcon } from './SummaryCard';
import countThresholdBands, { THRESHOLD_BANDS } from './countThresholdBands';
import styles from './DeadlineAdmin.module.css';

export const THRESHOLD_INFO_TEXT =
  'Shows how many unfinished tasks have used 50 to 74 percent (50%+), 75 to 89 percent (75%+), and 90 percent or more (90%+) of their allotted hours. Each task is counted once, in the highest threshold it has reached. Finished tasks with a check mark are not counted.';

// THRESHOLD_BANDS is highest first; the design lists the lowest first.
const ROWS = [...THRESHOLD_BANDS].reverse();

function ThresholdIndicator() {
  const usersWithTasks = useSelector(state => state.teamMemberTasks.usersWithTasks);
  const tasksLoading = useSelector(state => state.teamMemberTasks.isLoading);
  const { followUps, loaded, error } = useSelector(state => state.userFollowUp);

  const ready = loaded && !tasksLoading && usersWithTasks.length > 0;
  const failed = !loaded && Boolean(error);
  const counts = useMemo(() => (ready ? countThresholdBands(usersWithTasks, followUps) : null), [
    ready,
    usersWithTasks,
    followUps,
  ]);

  // The largest count fills its bar; the others are drawn in proportion to it.
  const largest = counts ? Math.max(...Object.values(counts), 1) : 1;
  const placeholder = failed ? '—' : '…';

  return (
    <div className={styles.threshold}>
      <div className={styles.thresholdTitleRow}>
        <h3 id="threshold-indicator-heading" className={styles.title}>
          Threshold Indicator
        </h3>
        <InfoIcon
          id="threshold-indicator-info"
          label="About Threshold Indicator"
          text={THRESHOLD_INFO_TEXT}
          className={styles.sectionInfo}
        />
      </div>
      <p className={styles.caption}>
        {failed ? 'Could not load the counts' : 'Always-visible backlog indicator'}
      </p>
      <ul className={styles.thresholdRows} aria-labelledby="threshold-indicator-heading">
        {ROWS.map(({ key, min }) => (
          <li key={key} className={styles.thresholdRow}>
            <span className={styles.thresholdLabel}>{`${min}%+`}</span>
            <span className={styles.thresholdTrack} aria-hidden="true">
              <span
                data-testid="threshold-bar"
                className={`${styles.thresholdBar} ${styles[key]}`}
                style={{ width: `${((counts?.[key] ?? 0) / largest) * 100}%` }}
              />
            </span>
            <output className={styles.thresholdCount} aria-label={`Tasks at ${min}%+`}>
              {counts?.[key] ?? placeholder}
            </output>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default ThresholdIndicator;
