import { ClipboardList } from 'lucide-react';
import styles from './ProfileNotesTrigger.module.css';

const classifications = new Set(['positive', 'neutral', 'negative']);

export default function ProfileNotesTrigger({ hasNotes, unreadClassification, darkMode, onOpen }) {
  const unreadLabel = classifications.has(unreadClassification) ? unreadClassification : null;
  const label = unreadLabel
    ? `Work-history notes, unread ${unreadLabel} note`
    : 'Work-history notes';

  return (
    <button
      type="button"
      className={styles.trigger}
      data-has-notes={hasNotes ? 'true' : 'false'}
      data-theme={darkMode ? 'dark' : 'light'}
      aria-label={label}
      aria-haspopup="dialog"
      onClick={onOpen}
    >
      <ClipboardList size={20} aria-hidden="true" />
      {unreadLabel && (
        <span className={styles.badge} data-classification={unreadLabel} aria-hidden="true">
          !
        </span>
      )}
    </button>
  );
}
