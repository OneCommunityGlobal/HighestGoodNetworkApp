import { useDispatch, useSelector } from 'react-redux';
import hasPermission from '~/utils/permissions';
import { permissions } from '~/utils/constants';
import ExtensionsGrantedCard from './ExtensionsGrantedCard';
import NeedFollowupCard from './NeedFollowupCard';
import OverdueCard from './OverdueCard';
import ReadyForReviewCard from './ReadyForReviewCard';
import { InfoIcon } from './SummaryCard';
import styles from './DeadlineAdmin.module.css';

const ROLES_WITH_ACCESS = new Set(['Administrator', 'Owner', 'Core Team']);

export const DEADLINE_ADMIN_INFO_TEXT =
  'Deadline Administration shows tasks that need follow-up. Need Followup shows tasks at 50 percent, 75 percent, and 90 percent or more of allotted hours. Overdue shows tasks beyond allotted hours. Ready for Review shows tasks waiting for feedback. Extensions Granted This Week shows how many tasks were given more hours this week.';

// Summary cards above Team Member Tasks. Each new card goes inside the cards row.
function DeadlineAdminSection({ darkMode }) {
  const dispatch = useDispatch();
  const role = useSelector(state => state.auth.user.role);
  const hasBoxesPermission = useSelector(state =>
    hasPermission(permissions.viewAndInteractWithTaskDeadlinesBoxes)(dispatch, () => state),
  );

  if (!ROLES_WITH_ACCESS.has(role) && !hasBoxesPermission) return null;

  return (
    <section
      className={`${styles.section} ${darkMode ? styles.dark : ''}`}
      aria-labelledby="deadline-admin-heading"
    >
      <div className={styles.headingBar}>
        <h2 id="deadline-admin-heading" className={styles.heading}>
          Deadline Administration
        </h2>
        <InfoIcon
          id="deadline-admin-info"
          label="About Deadline Administration"
          text={DEADLINE_ADMIN_INFO_TEXT}
          className={styles.sectionInfo}
        />
      </div>
      <div className={styles.cards}>
        <NeedFollowupCard />
        <OverdueCard />
        <ReadyForReviewCard />
        <ExtensionsGrantedCard />
      </div>
    </section>
  );
}

export default DeadlineAdminSection;
