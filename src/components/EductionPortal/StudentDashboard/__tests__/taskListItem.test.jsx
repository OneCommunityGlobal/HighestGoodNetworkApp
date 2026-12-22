import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import TaskListItem from '../TaskListItem';

vi.mock('../TaskUploadButton', () => ({
  default: ({ onComplete }) => (
    <button type="button" onClick={() => onComplete?.('upload-complete')}>
      Upload mock
    </button>
  ),
}));

vi.mock('../MarkAsDoneButton', () => ({
  default: ({ onMarkAsDone, task, canMarkDone, markAsDoneTooltip }) => (
    <button
      type="button"
      onClick={() => onMarkAsDone?.(task.id)}
      disabled={!canMarkDone}
      title={markAsDoneTooltip}
    >
      Mark done mock
    </button>
  ),
}));

vi.mock('../IntermediateTasksList', () => ({
  default: ({ intermediateTasks, onMarkIntermediateAsDone }) => (
    <div>
      {intermediateTasks.map(intermediateTask => (
        <button
          key={intermediateTask.id}
          type="button"
          onClick={() => onMarkIntermediateAsDone(intermediateTask.id)}
        >
          {intermediateTask.title}
        </button>
      ))}
    </div>
  ),
}));

const task = {
  id: 'task-1',
  course_name: 'Mathematics',
  title: 'Read chapter one',
  subtitle: 'Week one',
  task_type: 'read',
  status: 'in_progress',
  logged_hours: 2,
  suggested_total_hours: 4,
  created_at: '2026-01-02',
};

const intermediateTasks = [{ id: 'subtask-1', title: 'Review examples', status: 'assigned' }];

const renderTask = props => render(<TaskListItem task={task} {...props} />);

describe('TaskListItem', () => {
  it('renders task details, progress, status, and the course-name title', () => {
    renderTask();

    expect(screen.getByRole('heading', { name: 'Mathematics' })).toBeInTheDocument();
    expect(screen.getByText('Week one')).toBeInTheDocument();
    expect(screen.getByText('In Progress')).toBeInTheDocument();
    expect(screen.getByText(/Progress: 2 \/ 4 hrs \(50%\)/)).toBeInTheDocument();
    expect(screen.getByText(/2h 0m/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload mock' })).toBeInTheDocument();
  });

  it('falls back to the task title when course_name is missing', () => {
    renderTask({ task: { ...task, course_name: undefined } });

    expect(screen.getByRole('heading', { name: 'Read chapter one' })).toBeInTheDocument();
  });

  it('routes log-time, upload, and mark-done actions to their callbacks', () => {
    const onLogTime = vi.fn();
    const onUploadComplete = vi.fn();
    const onMarkAsDone = vi.fn();
    const actionTask = { ...task, logged_hours: 4 };
    renderTask({ task: actionTask, onLogTime, onUploadComplete, onMarkAsDone });

    fireEvent.click(screen.getByTitle('Log Time'));
    fireEvent.click(screen.getByRole('button', { name: 'Upload mock' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mark done mock' }));

    expect(onLogTime).toHaveBeenCalledWith(actionTask);
    expect(onUploadComplete).toHaveBeenCalledWith('upload-complete');
    expect(onMarkAsDone).toHaveBeenCalledWith(actionTask.id);
  });

  it('toggles intermediate tasks and routes subtask completion with the parent id', () => {
    const onToggleIntermediateTasks = vi.fn();
    const onMarkIntermediateAsDone = vi.fn();
    renderTask({
      intermediateTasks,
      isExpanded: true,
      onToggleIntermediateTasks,
      onMarkIntermediateAsDone,
    });

    expect(screen.getByTitle('Hide Sub-tasks')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Review examples' })).toBeInTheDocument();

    fireEvent.click(screen.getByTitle('Hide Sub-tasks'));
    fireEvent.click(screen.getByRole('button', { name: 'Review examples' }));

    expect(onToggleIntermediateTasks).toHaveBeenCalledWith(task.id);
    expect(onMarkIntermediateAsDone).toHaveBeenCalledWith('subtask-1', task.id);
  });

  it('does not render the intermediate-task controls without a toggle callback', () => {
    renderTask({ intermediateTasks, isExpanded: true });

    expect(screen.queryByTitle('Show Sub-tasks')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Review examples' })).not.toBeInTheDocument();
  });
});
