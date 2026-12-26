import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import axios from 'axios';
import { toast } from 'react-toastify';
import postNewLesson from '~/actions/bmdashboard/lessonActions';
import { ENDPOINTS } from '~/utils/URL';
import LessonForm from '../LessonForm';

let mockProjectId;
const mockDispatch = vi.fn();
const mockThunkDispatch = action =>
  typeof action === 'function' ? action(mockDispatch) : mockDispatch(action);
const mockState = {
  auth: { user: { userid: 'user-1' } },
  role: { roles: [] },
  bmProjects: [{ _id: 'project-1', name: 'Building 1' }],
  theme: { darkMode: false },
};

vi.mock('react-redux', () => ({
  useDispatch: () => mockThunkDispatch,
  useSelector: selector => selector(mockState),
}));
vi.mock('react-router-dom', () => ({
  useParams: () => ({ projectId: mockProjectId }),
  useHistory: () => ({ goBack: vi.fn() }),
}));
vi.mock('axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('~/actions/bmdashboard/lessonActions', () => ({ default: vi.fn() }));
vi.mock('~/actions/role', () => ({ getAllRoles: vi.fn(() => ({ type: 'NOOP' })) }));

const getTitleInput = () => screen.getByPlaceholderText('Enter title here');
const getContentInput = () => screen.getByPlaceholderText('Enter the lesson you learn...');

const fillAndPost = title => {
  fireEvent.change(getTitleInput(), { target: { value: title } });
  fireEvent.change(getContentInput(), { target: { value: 'Lesson body' } });
  fireEvent.change(screen.getByDisplayValue('Select Project'), {
    target: { value: 'project-1' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Post' }));
};

describe('LessonForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDispatch.mockReset();
    mockState.bmProjects = [{ _id: 'project-1', name: 'Building 1' }];
    mockProjectId = undefined;
    axios.get.mockResolvedValue({ data: [] });
    postNewLesson.mockImplementation(data => ({ type: 'POST', data }));
  });

  it('selects the dashboard project when projects load and posts its ID', async () => {
    mockProjectId = 'project-1';
    const projects = mockState.bmProjects;
    mockState.bmProjects = [];
    const { rerender } = render(<LessonForm />);
    mockState.bmProjects = projects;
    rerender(<LessonForm />);
    expect(await screen.findByDisplayValue('Building 1')).toBeDisabled();
    mockDispatch.mockResolvedValue({ _id: 'lesson-1' });
    fireEvent.change(getTitleInput(), { target: { value: 'Project lesson' } });
    fireEvent.change(getContentInput(), { target: { value: 'Lesson body' } });
    fireEvent.click(screen.getByRole('button', { name: 'Post' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Lesson Added'));
    expect(postNewLesson).toHaveBeenCalledWith(
      expect.objectContaining({ relatedProject: 'project-1' }),
    );
  });

  it.each(['undefined', 'null', 'unknown'])('allows recovery from %s', async id => {
    mockProjectId = id;
    mockDispatch.mockResolvedValue({ _id: 'lesson-1' });
    render(<LessonForm />);
    expect(await screen.findByText(/original project could not be found/i)).toBeInTheDocument();
    expect(screen.getByDisplayValue('Select Project')).toBeEnabled();
    fillAndPost('Recovered lesson');
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Lesson Added'));
    expect(postNewLesson).toHaveBeenCalledWith(
      expect.objectContaining({ relatedProject: 'project-1' }),
    );
  });

  it('blocks selection and posting while loading, then explains an empty list', async () => {
    mockState.bmProjects = [];
    render(<LessonForm />);
    expect(screen.getByText('Loading projects...')).toBeInTheDocument();
    expect(screen.getByLabelText('Belongs to')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Post' })).toBeDisabled();
    expect(await screen.findByText('No projects are currently available.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Post' })).toBeDisabled();
  });

  it('retries a failed project request without losing the draft or posting', async () => {
    axios.get.mockImplementation(url =>
      url === ENDPOINTS.BM_PROJECTS
        ? Promise.reject(new Error('Offline'))
        : Promise.resolve({ data: [] }),
    );
    render(<LessonForm />);
    const retry = await screen.findByRole('button', { name: 'Retry' });
    expect(screen.getByLabelText('Belongs to')).toBeDisabled();
    fireEvent.change(getTitleInput(), { target: { value: 'Draft' } });
    fireEvent.change(getContentInput(), { target: { value: 'Keep this' } });
    axios.get.mockResolvedValue({ data: mockState.bmProjects });
    fireEvent.click(retry);
    await waitFor(() => expect(screen.getByLabelText('Belongs to')).toBeEnabled());
    expect(getTitleInput()).toHaveValue('Draft');
    expect(getContentInput()).toHaveValue('Keep this');
    expect(postNewLesson).not.toHaveBeenCalled();
  });

  it('focuses the missing project and clears the inline error on selection', async () => {
    render(<LessonForm />);
    const select = screen.getByLabelText('Belongs to');
    await waitFor(() => expect(select).toBeEnabled());
    fireEvent.change(getTitleInput(), { target: { value: 'Draft' } });
    fireEvent.change(getContentInput(), { target: { value: 'Body' } });
    fireEvent.click(screen.getByRole('button', { name: 'Post' }));
    expect(select).toHaveFocus();
    expect(select).toHaveAccessibleDescription('Select a project before posting your lesson.');
    expect(postNewLesson).not.toHaveBeenCalled();
    fireEvent.change(select, { target: { value: 'project-1' } });
    expect(select).toHaveAttribute('aria-invalid', 'false');
    expect(screen.queryByText(/before posting/)).not.toBeInTheDocument();
  });

  it('shows the 40 character limit and a message when it is reached', () => {
    render(<LessonForm />);
    expect(screen.getByText('0/40 characters')).toBeInTheDocument();
    expect(getTitleInput()).toHaveAttribute('maxLength', '40');

    fireEvent.change(getTitleInput(), { target: { value: 'SBN-test lesson: colon check' } });
    expect(screen.getByText('28/40 characters')).toBeInTheDocument();

    fireEvent.change(getTitleInput(), { target: { value: 'x'.repeat(40) } });
    expect(screen.getByText('Maximum 40 characters reached')).toBeInTheDocument();
  });

  it('posts a title containing a colon and clears the form afterwards', async () => {
    mockDispatch.mockImplementation(action =>
      action.type === 'POST' ? Promise.resolve({ _id: 'lesson-1' }) : action,
    );
    render(<LessonForm />);
    await screen.findByText('Select the project this lesson belongs to.');
    fillAndPost('SBN-test lesson: colon check');

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Lesson Added'));
    expect(postNewLesson).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'SBN-test lesson: colon check', content: 'Lesson body' }),
    );
    expect(getTitleInput()).toHaveValue('');
    expect(getContentInput()).toHaveValue('');
    expect(screen.getByText('0/40 characters')).toBeInTheDocument();
  });

  it('shows the server reason when posting fails and keeps the entered text', async () => {
    const error = new Error('Request failed with status code 400');
    error.response = { data: { error: 'Lesson title must be 40 characters or fewer' } };
    mockDispatch.mockImplementation(action =>
      action.type === 'POST' ? Promise.reject(error) : action,
    );
    render(<LessonForm />);
    await screen.findByText('Select the project this lesson belongs to.');
    fillAndPost('Some lesson');

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Error Adding Lesson: Lesson title must be 40 characters or fewer',
      ),
    );
    expect(getTitleInput()).toHaveValue('Some lesson');
  });
});
