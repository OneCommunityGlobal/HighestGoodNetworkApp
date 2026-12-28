import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import SummaryCard from './SummaryCard';
import countNeedFollowUp from './countNeedFollowUp';

export const NEED_FOLLOWUP_INFO_TEXT =
  'Counts the follow-up boxes below that need your attention: red boxes (50%, 75%, 90% or 100% of allotted hours passed since the last follow-up) and check marks with a warning sign. A task with two volunteers can count twice.';

function NeedFollowupCard() {
  const usersWithTasks = useSelector(state => state.teamMemberTasks.usersWithTasks);
  const tasksLoading = useSelector(state => state.teamMemberTasks.isLoading);
  const { followUps, loaded, error } = useSelector(state => state.userFollowUp);

  const ready = loaded && !tasksLoading && usersWithTasks.length > 0;
  const count = useMemo(() => (ready ? countNeedFollowUp(usersWithTasks, followUps) : null), [
    ready,
    usersWithTasks,
    followUps,
  ]);

  return (
    <SummaryCard
      id="need-followup-info"
      variant="needFollowup"
      title="Need Followup"
      info={NEED_FOLLOWUP_INFO_TEXT}
      count={count}
      failed={!loaded && Boolean(error)}
      caption="50%+ · 75%+ · 90%+"
    />
  );
}

export default NeedFollowupCard;
