import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import SummaryCard from './SummaryCard';
import countOverdueTasks from './countOverdueTasks';

export const OVERDUE_INFO_TEXT =
  'Counts tasks whose logged hours are greater than their allotted hours and that are not complete. A task shared by two volunteers is counted once. Completed tasks are not counted.';

function OverdueCard() {
  const usersWithTasks = useSelector(state => state.teamMemberTasks.usersWithTasks);
  const tasksLoaded = useSelector(state => state.teamMemberTasks.tasksLoaded);
  const tasksError = useSelector(state => state.teamMemberTasks.error);

  const count = useMemo(() => (tasksLoaded ? countOverdueTasks(usersWithTasks) : null), [
    tasksLoaded,
    usersWithTasks,
  ]);

  return (
    <SummaryCard
      id="overdue-info"
      variant="overdue"
      title="Overdue"
      info={OVERDUE_INFO_TEXT}
      count={count}
      loading={!tasksLoaded && !tasksError}
      failed={Boolean(tasksError)}
      caption="Beyond allotted hours"
    />
  );
}

export default OverdueCard;
