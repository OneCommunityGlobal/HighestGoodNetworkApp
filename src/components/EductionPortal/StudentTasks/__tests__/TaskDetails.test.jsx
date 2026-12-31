import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route } from 'react-router-dom';
import * as reactRedux from 'react-redux';
import TaskDetails from '../TaskDetails';
import httpService from '../../../../services/httpService';
import * as educationService from '../../../../services/educationService';

vi.mock('../../../../services/httpService', () => ({ default: { get: vi.fn() } }));
vi.mock('../../../../services/educationService', () => ({
  getStudentTaskComments: vi.fn(),
  postTaskComment: vi.fn(),
  deleteTaskComment: vi.fn(),
}));

const data = {
  task: {
    _id: 't1',
    name: 'Research essay',
    type: 'write',
    status: 'in_progress',
    loggedHours: 1,
    suggestedTotalHours: 4,
    lessonPlan: { title: 'Social Studies' },
    atoms: [{ _id: 'a1', name: 'Sources', subjectId: { name: 'English' } }],
  },
  lessonPlanTasks: [
    { _id: 't1', name: 'Research essay', status: 'in_progress' },
    { _id: 't2', name: 'Reading', status: 'completed' },
  ],
};

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/educationportal/student/tasks/t1']}>
      <Route path="/educationportal/student/tasks/:id">
        <TaskDetails />
      </Route>
    </MemoryRouter>,
  );

describe('TaskDetails', () => {
  beforeEach(() => {
    vi.spyOn(reactRedux, 'useSelector').mockImplementation(selector =>
      selector({ theme: { darkMode: false }, auth: { user: { userid: 'me' } } }),
    );
    educationService.getStudentTaskComments.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("shows the student's task from the API with computed progress", async () => {
    httpService.get.mockResolvedValue({ data });
    renderPage();
    expect(screen.getByText('Loading task...')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Research essay' })).toBeInTheDocument();
    expect(screen.getByText('Social Studies / English')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'This Task' })).toHaveAttribute('value', '25');
    expect(screen.getByRole('progressbar', { name: 'Overall Lesson Plan' })).toHaveAttribute(
      'value',
      '50',
    );
    expect(httpService.get).toHaveBeenCalledWith(expect.stringContaining('/student/tasks/t1'));
  });

  it.each([400, 404])('shows not found for a %s response', async status => {
    httpService.get.mockRejectedValue({ response: { status } });
    renderPage();
    expect(await screen.findByText('Task not found.')).toBeInTheDocument();
  });

  it('shows an error and retries', async () => {
    httpService.get.mockRejectedValueOnce(new Error('network')).mockResolvedValue({ data });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('heading', { name: 'Research essay' })).toBeInTheDocument();
  });

  const comment = {
    commentId: 'c1',
    commentText: 'Need help',
    userId: 'me',
    created_at: '2026-12-01T00:00:00.000Z',
  };

  const typeComment = async value => {
    httpService.get.mockResolvedValue({ data });
    renderPage();
    const box = await screen.findByPlaceholderText('Please enter your comments/Queries here');
    fireEvent.change(box, { target: { value } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    return box;
  };

  it('posts a comment for the task in the URL and reloads the list', async () => {
    educationService.getStudentTaskComments.mockResolvedValueOnce([]).mockResolvedValue([comment]);
    educationService.postTaskComment.mockResolvedValue({});
    await typeComment('Need help');
    expect(await screen.findByText('Need help', { selector: 'div' })).toBeInTheDocument();
    expect(educationService.postTaskComment).toHaveBeenCalledWith('t1', 'Need help');
  });

  it('keeps the comment text and shows the error when posting fails', async () => {
    educationService.postTaskComment.mockRejectedValue(new Error('Comment rejected'));
    const box = await typeComment('Need help');
    expect(await screen.findByText('Comment rejected')).toBeInTheDocument();
    expect(box).toHaveValue('Need help');
  });

  it("deletes the student's own comment", async () => {
    httpService.get.mockResolvedValue({ data });
    educationService.getStudentTaskComments.mockResolvedValueOnce([comment]).mockResolvedValue([]);
    educationService.deleteTaskComment.mockResolvedValue({});
    renderPage();
    await screen.findByRole('heading', { name: 'Research essay' });
    expect(await screen.findByText('Need help')).toBeInTheDocument();
    fireEvent.click(screen.getByTitle('Delete comment'));
    expect(await screen.findByText('No comments yet.')).toBeInTheDocument();
    expect(educationService.deleteTaskComment).toHaveBeenCalledWith('t1', 'c1');
  });
});
