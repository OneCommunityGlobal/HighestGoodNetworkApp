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

// count: a number, or null while loading / after a failure.
function SummaryCard({ id, variant, title, info, count, failed, caption }) {
  const placeholder = failed ? '—' : '…';

  return (
    <div className={`${styles.card} ${styles[variant]}`}>
      <div className={styles.titleRow}>
        <h3 className={styles.title}>{title}</h3>
        <InfoIcon id={id} label={`About ${title}`} text={info} className={styles.info} />
      </div>
      <output className={styles.count} aria-label={title}>
        {count ?? placeholder}
      </output>
      <p className={styles.caption}>{failed ? 'Could not load the count' : caption}</p>
    </div>
  );
}

export default SummaryCard;
