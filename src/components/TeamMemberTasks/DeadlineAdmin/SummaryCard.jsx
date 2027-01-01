import { FaInfoCircle } from 'react-icons/fa';
import { UncontrolledTooltip } from 'reactstrap';
import styles from './DeadlineAdmin.module.css';

// Shared layout for Deadline Administration summary cards.
function SummaryCard({ id, variant, title, info, count, loading, failed, caption, plainCount }) {
  const placeholder = failed ? '—' : '…';
  const displayCount = loading || failed || count == null ? placeholder : count;

  return (
    <div className={`${styles.card} ${styles[variant]}`}>
      <div className={styles.titleRow}>
        <h3 className={styles.title}>{title}</h3>
        <button type="button" id={id} className={styles.info} aria-label={`About ${title}`}>
          <FaInfoCircle aria-hidden="true" />
        </button>
        <UncontrolledTooltip target={id} trigger="hover focus click">
          {info}
        </UncontrolledTooltip>
      </div>
      <output
        className={`${styles.count} ${plainCount ? styles.plainCount : ''}`}
        aria-label={title}
      >
        {displayCount}
      </output>
      <p className={styles.caption}>{failed ? 'Could not load the count' : caption}</p>
    </div>
  );
}

export default SummaryCard;
