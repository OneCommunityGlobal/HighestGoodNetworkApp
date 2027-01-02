import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import SplitTimeEntryForm from '../SplitTimeEntryForm';
import { splitDraftKey } from '../splitTimeEntryUtils';
import { ENDPOINTS } from '../../../../utils/URL';

vi.mock('axios', () => ({ default: { post: vi.fn(), get: vi.fn() } }));
const personId = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const tasks = [
  { _id: 'bbbbbbbbbbbbbbbbbbbbbbbb', taskName: 'Terms checkbox' },
  { _id: 'cccccccccccccccccccccccc', taskName: 'Hours hotfix' },
];
const notes =
  'Implemented and tested the assigned task with isolated fixtures and documented the result https://example.org/pr';
let complete;
let lock;
const receipt = () => ({
  batchId: 'server-session-1234567890',
  totalMinutes: 300,
  dateOfWork: '2026-11-05',
  entryIds: ['one', 'two'],
  allocations: tasks.map((task, index) => ({
    taskId: task._id,
    minutes: index ? 120 : 180,
    notes,
  })),
});
const form = extra => (
  <SplitTimeEntryForm
    personId={personId}
    batchId="server-session-1234567890"
    dateOfWork="2026-11-05"
    totalMinutes={300}
    tasks={tasks}
    loading={false}
    connected
    darkMode={false}
    onComplete={complete}
    onLockChange={lock}
    {...extra}
  />
);
const mount = extra => render(form(extra));
const fill = () => {
  fireEvent.change(screen.getByLabelText('Task 1'), { target: { value: tasks[0]._id } });
  fireEvent.change(screen.getByLabelText('Task 2'), { target: { value: tasks[1]._id } });
  const hours = screen.getAllByLabelText('Hours');
  fireEvent.change(hours[0], { target: { value: '3' } });
  fireEvent.change(hours[1], { target: { value: '2' } });
  screen
    .getAllByLabelText('Work description and reference link')
    .forEach(input => fireEvent.change(input, { target: { value: notes } }));
};
beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  complete = vi.fn().mockResolvedValue(true);
  lock = vi.fn();
  axios.post.mockResolvedValue({ data: receipt() });
});

describe('Split timer allocations', () => {
  it('disables submission until all rows are complete and time matches exactly', () => {
    mount();
    expect(screen.getByRole('button', { name: 'Submit 2 time entries' })).toBeDisabled();
    fill();
    expect(screen.getByRole('button', { name: 'Submit 2 time entries' })).toBeEnabled();
    fireEvent.change(screen.getAllByLabelText('Hours')[0], { target: { value: '4' } });
    expect(screen.getByText('Over allocated')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit 2 time entries' })).toBeDisabled();
  });
  it('refreshes an unsubmitted draft total and date after the same timer session resumes', async () => {
    const view = mount();
    fill();
    view.unmount();
    mount({ totalMinutes: 360, dateOfWork: '2026-11-06' });

    expect(screen.getByText('6:00')).toBeInTheDocument();
    expect(screen.getByText('1:00')).toBeInTheDocument();
    expect(screen.getByText('2026-11-06')).toBeInTheDocument();
    expect(screen.getByLabelText('Task 1')).toHaveValue(tasks[0]._id);
    expect(screen.getAllByLabelText('Work description and reference link')[0]).toHaveValue(notes);
    expect(screen.getByRole('button', { name: 'Submit 2 time entries' })).toBeDisabled();
    expect(axios.post).not.toHaveBeenCalled();

    fireEvent.change(screen.getAllByLabelText('Hours')[0], { target: { value: '4' } });
    axios.post.mockImplementationOnce(async (_url, body) => ({
      data: { ...body, entryIds: ['one', 'two'] },
    }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit 2 time entries' }));
    await waitFor(() => expect(complete).toHaveBeenCalled());
    expect(axios.post.mock.calls[0][1]).toMatchObject({
      totalMinutes: 360,
      dateOfWork: '2026-11-06',
      allocations: [
        { taskId: tasks[0]._id, minutes: 240, notes },
        { taskId: tasks[1]._id, minutes: 120, notes },
      ],
    });
  });

  it('updates an editable total while mounted and keeps the existing rows', () => {
    const view = mount();
    fill();
    view.rerender(form({ totalMinutes: 360, dateOfWork: '2026-11-06' }));
    expect(screen.getByText('6:00')).toBeInTheDocument();
    expect(screen.getByText('2026-11-06')).toBeInTheDocument();
    expect(screen.getAllByLabelText('Hours')[0]).toHaveValue(3);
    expect(screen.getByRole('button', { name: 'Submit 2 time entries' })).toBeDisabled();
  });

  it('keeps the exact attempted body after the timer total and date change', async () => {
    axios.post.mockRejectedValueOnce(new Error('Lost response'));
    const view = mount();
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Submit 2 time entries' }));
    await screen.findByRole('button', { name: 'Retry split save' });
    const original = JSON.stringify(axios.post.mock.calls[0][1]);
    view.unmount();
    mount({ totalMinutes: 360, dateOfWork: '2026-11-06' });
    expect(screen.getAllByText('5:00')).toHaveLength(2);
    expect(screen.getByText('2026-11-05')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry split save' }));
    await waitFor(() => expect(complete).toHaveBeenCalled());
    expect(JSON.stringify(axios.post.mock.calls[1][1])).toBe(original);
  });

  it('posts one batch with separate task descriptions and total minutes', async () => {
    mount();
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Submit 2 time entries' }));
    await waitFor(() => expect(complete).toHaveBeenCalledTimes(1));
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios.post).toHaveBeenCalledWith(
      ENDPOINTS.TIME_ENTRY_SPLIT(),
      expect.objectContaining({
        personId,
        totalMinutes: 300,
        batchId: 'server-session-1234567890',
        allocations: receipt().allocations,
      }),
    );
    expect(localStorage.getItem(splitDraftKey(personId))).toBeNull();
  });
  it('keeps and locks the submitted draft on an uncertain failure, then retries the exact payload', async () => {
    axios.post.mockRejectedValueOnce(new Error('Lost response'));
    mount();
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Submit 2 time entries' }));
    const retry = await screen.findByRole('button', { name: 'Retry split save' });
    expect(screen.getByLabelText('Task 1')).toBeDisabled();
    expect(JSON.parse(localStorage.getItem(splitDraftKey(personId))).attempted).toBe(true);
    fireEvent.click(retry);
    await waitFor(() => expect(complete).toHaveBeenCalled());
    expect(axios.post.mock.calls[0][1]).toEqual(axios.post.mock.calls[1][1]);
  });
  it('recovers an uncertain draft after unmount without losing its original session key', async () => {
    axios.post.mockRejectedValueOnce(new Error('offline'));
    const view = mount();
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Submit 2 time entries' }));
    await screen.findByRole('button', { name: 'Retry split save' });
    view.unmount();
    mount({ batchId: 'newer-timer-session' });
    expect(screen.getByLabelText('Task 1')).toHaveValue(tasks[0]._id);
    fireEvent.click(screen.getByRole('button', { name: 'Retry split save' }));
    await waitFor(() => expect(complete).toHaveBeenCalled());
    expect(axios.post.mock.calls[1][1].batchId).toBe('server-session-1234567890');
  });
  it('does not repost entries when timer-stop confirmation fails', async () => {
    complete.mockResolvedValueOnce(false);
    mount();
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Submit 2 time entries' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Finish timer' }));
    await waitFor(() => expect(complete).toHaveBeenCalledTimes(2));
    expect(axios.post).toHaveBeenCalledTimes(1);
  });
  it('refreshes the original receipt if another tab already saved this session', async () => {
    axios.post.mockRejectedValueOnce({ response: { status: 409 } });
    axios.get.mockResolvedValueOnce({ data: receipt() });
    mount();
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Submit 2 time entries' }));
    await waitFor(() => expect(complete).toHaveBeenCalled());
    expect(axios.get).toHaveBeenCalledWith(
      ENDPOINTS.TIME_ENTRY_SPLIT_RECEIPT('server-session-1234567890'),
    );
    expect(axios.post).toHaveBeenCalledTimes(1);
  });
  it('unlocks a rejected request without clearing allocations', async () => {
    axios.post.mockRejectedValueOnce({
      response: { status: 403, data: { error: 'Task assignment changed' } },
    });
    mount();
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Submit 2 time entries' }));
    await screen.findByText('Task assignment changed');
    expect(screen.getByLabelText('Task 1')).toBeEnabled();
    expect(screen.getAllByLabelText('Hours')[0]).toHaveValue(3);
    expect(complete).not.toHaveBeenCalled();
  });
  it('blocks rapid double-clicks while the request is in flight', async () => {
    let resolve;
    axios.post.mockImplementationOnce(
      () =>
        new Promise(done => {
          resolve = done;
        }),
    );
    mount();
    fill();
    const button = screen.getByRole('button', { name: 'Submit 2 time entries' });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(axios.post).toHaveBeenCalledTimes(1);
    resolve({ data: receipt() });
    await waitFor(() => expect(complete).toHaveBeenCalled());
  });
  it.each([{ loading: true }, { connected: false }])(
    'does not submit while unavailable: %j',
    extra => {
      mount(extra);
      expect(screen.getByRole('button', { name: 'Submit 2 time entries' })).toBeDisabled();
      expect(axios.post).not.toHaveBeenCalled();
    },
  );
  it('blocks invalid minutes, missing references and duplicate tasks', () => {
    mount();
    fill();
    fireEvent.change(screen.getAllByLabelText('Minutes')[0], { target: { value: '60' } });
    expect(screen.getByRole('button', { name: 'Submit 2 time entries' })).toBeDisabled();
    fireEvent.change(screen.getAllByLabelText('Minutes')[0], { target: { value: '0' } });
    fireEvent.change(screen.getByLabelText('Task 2'), { target: { value: tasks[0]._id } });
    expect(screen.getByText('Each task may appear only once.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Task 2'), { target: { value: tasks[1]._id } });
    fireEvent.change(screen.getAllByLabelText('Work description and reference link')[0], {
      target: { value: 'Insufficient notes' },
    });
    expect(screen.getByRole('button', { name: 'Submit 2 time entries' })).toBeDisabled();
  });
  it('fails safely without sending a request when recovery storage is unavailable', () => {
    mount();
    fill();
    vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => {
      throw new Error('Storage unavailable');
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit 2 time entries' }));
    expect(axios.post).not.toHaveBeenCalled();
    expect(complete).not.toHaveBeenCalled();
  });
});

describe('Split between projects when no tasks are assigned', () => {
  const projects = [
    { projectId: 'dddddddddddddddddddddddd', projectName: 'Jae project one' },
    { projectId: 'eeeeeeeeeeeeeeeeeeeeeeee', projectName: 'Jae project two' },
    { projectId: 'ffffffffffffffffffffffff', projectName: 'Closed project', isActive: false },
  ];
  const fillProjects = () => {
    fireEvent.change(screen.getByLabelText('Project 1'), {
      target: { value: projects[0].projectId },
    });
    fireEvent.change(screen.getByLabelText('Project 2'), {
      target: { value: projects[1].projectId },
    });
    const hours = screen.getAllByLabelText('Hours');
    fireEvent.change(hours[0], { target: { value: '3' } });
    fireEvent.change(hours[1], { target: { value: '2' } });
    screen
      .getAllByLabelText('Work description and reference link')
      .forEach(input => fireEvent.change(input, { target: { value: notes } }));
  };

  it('lists only active projects and posts projectId rows', async () => {
    axios.post.mockImplementationOnce(async (_url, body) => ({
      data: { ...body, entryIds: ['one', 'two'] },
    }));
    mount({ tasks: [], projects });
    expect(
      screen.getByText(/Divide this session between your projects\./),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('option', { name: 'Select a project' })).toHaveLength(2);
    expect(screen.queryByRole('option', { name: 'Closed project' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add another project' })).toBeDisabled();
    fillProjects();
    fireEvent.click(screen.getByRole('button', { name: 'Submit 2 time entries' }));
    await waitFor(() => expect(complete).toHaveBeenCalled());
    expect(axios.post.mock.calls[0][1].allocations).toEqual([
      { projectId: projects[0].projectId, minutes: 180, notes },
      { projectId: projects[1].projectId, minutes: 120, notes },
    ]);
    expect(complete.mock.calls[0][0].allocations[0].projectId).toBe(projects[0].projectId);
  });

  it('flags a repeated project with project wording', () => {
    mount({ tasks: [], projects });
    fillProjects();
    fireEvent.change(screen.getByLabelText('Project 2'), {
      target: { value: projects[0].projectId },
    });
    expect(screen.getByText('Each project may appear only once.')).toBeInTheDocument();
  });

  it('shows only tasks to someone who has assigned tasks', () => {
    mount({ projects });
    expect(screen.getByLabelText('Task 1')).toBeInTheDocument();
    expect(screen.queryByLabelText('Project 1')).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Jae project one' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('option', { name: tasks[0].taskName })).toHaveLength(2);
  });

  it('still loads and submits a draft saved before project splitting existed', async () => {
    localStorage.setItem(
      splitDraftKey(personId),
      JSON.stringify({
        payload: {
          personId,
          batchId: 'server-session-1234567890',
          dateOfWork: '2026-11-05',
          totalMinutes: 300,
        },
        rows: tasks.map((task, index) => ({
          id: String(index),
          taskId: task._id,
          hours: index ? '2' : '3',
          minutes: '0',
          notes,
        })),
        attempted: false,
        saved: false,
      }),
    );
    mount({ projects });
    expect(screen.getByLabelText('Task 1')).toHaveValue(tasks[0]._id);
    fireEvent.click(screen.getByRole('button', { name: 'Submit 2 time entries' }));
    await waitFor(() => expect(complete).toHaveBeenCalled());
    expect(axios.post.mock.calls[0][1].allocations).toEqual(receipt().allocations);
  });
});
