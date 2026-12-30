import { useEffect, useState } from 'react';
import axios from 'axios';
import { FaInfoCircle } from 'react-icons/fa';
import { UncontrolledTooltip } from 'reactstrap';
import { ENDPOINTS } from '~/utils/URL';
import styles from './DeadlineAdmin.module.css';

const INFO_ID = 'extensions-granted-info';
export const EXTENSIONS_INFO_TEXT =
  "Counts each time this week (Sunday to Saturday, Pacific Time) that a task's estimated hours were increased. Two increases on one task count as two. Lowering hours does not count.";

function ExtensionsGrantedCard() {
  const [count, setCount] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    axios
      .get(ENDPOINTS.TASK_EXTENSIONS_THIS_WEEK())
      .then(response => {
        if (active) setCount(response.data.count);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const placeholder = failed ? '—' : '…';

  return (
    <div className={`${styles.card} ${styles.extensions}`}>
      <div className={styles.titleRow}>
        <h3 className={styles.title}>Extensions Granted This Week</h3>
        <button
          type="button"
          id={INFO_ID}
          className={styles.info}
          aria-label="About Extensions Granted This Week"
        >
          <FaInfoCircle aria-hidden="true" />
        </button>
        <UncontrolledTooltip target={INFO_ID} trigger="hover focus click">
          {EXTENSIONS_INFO_TEXT}
        </UncontrolledTooltip>
      </div>
      <output className={styles.count}>{count ?? placeholder}</output>
      <p className={styles.caption}>{failed ? 'Could not load the count' : 'Granted this week'}</p>
    </div>
  );
}

export default ExtensionsGrantedCard;
