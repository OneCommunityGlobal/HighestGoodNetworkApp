import { faEyeSlash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import Collapsible from 'react-collapsible';
import { useSelector } from 'react-redux';
import styles from './AccordianWrapper.module.css';

export default function AccordianWrapper({ children, title, section, onHide }) {
  const darkMode = useSelector(state => state.theme.darkMode);
  const triggerClasses = `accordian-trigger ${
    section ? `org-section-header org-section-${section}` : ''
  } ${darkMode ? 'text-light' : ''}`;

  const trigger = onHide ? (
    <span className={styles.triggerRow}>
      <span className={styles.triggerTitle}>{title}</span>
      <button
        type="button"
        className={styles.hideSectionBtn}
        title="Hide section"
        aria-label={`Hide ${typeof title === 'string' ? title : 'this'} section`}
        data-pdf-hide
        onClick={event => {
          event.stopPropagation();
          onHide();
        }}
      >
        <FontAwesomeIcon icon={faEyeSlash} />
      </button>
    </span>
  ) : (
    title
  );

  return (
    <Collapsible
      open
      className={`${styles['accordion-wrapper']} ${darkMode ? 'bg-space-cadet text-light' : ''}`}
      openedClassName={`${styles['accordion-wrapper']} ${
        darkMode ? 'bg-space-cadet text-light' : ''
      }`}
      trigger={trigger}
      triggerClassName={triggerClasses}
      triggerOpenedClassName={triggerClasses}
    >
      {children}
    </Collapsible>
  );
}
