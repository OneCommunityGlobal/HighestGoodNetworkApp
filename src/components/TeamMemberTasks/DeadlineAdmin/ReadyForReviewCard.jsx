import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import SummaryCard from './SummaryCard';
import countReadyForReviewTasks from './countReadyForReviewTasks';

export const READY_FOR_REVIEW_INFO_TEXT =
  'Counts tasks marked Ready for Review. That means the work was submitted and is waiting for feedback. Completed tasks are not counted.';

function ReadyForReviewCard() {
  const usersWithTasks = useSelector(state => state.teamMemberTasks.usersWithTasks);
  const tasksLoaded = useSelector(state => state.teamMemberTasks.tasksLoaded);
  const tasksError = useSelector(state => state.teamMemberTasks.error);

  const count = useMemo(() => (tasksLoaded ? countReadyForReviewTasks(usersWithTasks) : null), [
    tasksLoaded,
    usersWithTasks,
  ]);

  return (
    <SummaryCard
      id="ready-for-review-info"
      variant="readyForReview"
      title="Ready for Review"
      info={READY_FOR_REVIEW_INFO_TEXT}
      count={count}
      loading={!tasksLoaded && !tasksError}
      failed={Boolean(tasksError)}
      caption="Waiting for feedback"
      plainCount
    />
  );
}

export default ReadyForReviewCard;
