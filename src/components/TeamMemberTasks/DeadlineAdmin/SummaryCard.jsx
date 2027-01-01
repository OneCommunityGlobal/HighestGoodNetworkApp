import { FaInfoCircle } from 'react-icons/fa';
import { UncontrolledTooltip } from 'reactstrap';
import styles from './DeadlineAdmin.module.css';

export function InfoIcon({ id, label, text, className }) {
  return (
    <>
      <button type="button" id={id} className={className} aria-label={label}>
        <FaInfoCircle aria-hidden="true" />
      </button>
      <UncontrolledTooltip target={id} trigger="hover focus click">
        {text}
      </UncontrolledTooltip>
    </>
  );
}

// Shared layout for Deadline Administration summary cards.
function SummaryCard({ id, variant, title, info, count, loading, failed, caption, plainCount }) {
  const placeholder = failed ? '—' : '…';
  const displayCount = loading || failed || count == null ? placeholder : count;

  return (
    <div className={`${styles.card} ${styles[variant]}`}>
      <div className={styles.titleRow}>
        <h3 className={styles.title}>{title}</h3>
        <InfoIcon id={id} label={`About ${title}`} text={info} className={styles.info} />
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
