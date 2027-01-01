import { useDispatch, useSelector } from 'react-redux';
import hasPermission from '~/utils/permissions';
import { permissions } from '~/utils/constants';
import ExtensionsGrantedCard from './ExtensionsGrantedCard';
import OverdueCard from './OverdueCard';
import ReadyForReviewCard from './ReadyForReviewCard';
import styles from './DeadlineAdmin.module.css';

const ROLES_WITH_ACCESS = new Set(['Administrator', 'Owner', 'Core Team']);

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
      <h2 id="deadline-admin-heading" className={styles.heading}>
        Deadline Administration
      </h2>
      <div className={styles.cards}>
        {/* Need Followup (Task 6) goes first when that card is on this branch. */}
        <OverdueCard />
        <ReadyForReviewCard />
        <ExtensionsGrantedCard />
      </div>
    </section>
  );
}

export default DeadlineAdminSection;
