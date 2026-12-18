import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route } from 'react-router-dom';
import * as reactRedux from 'react-redux';
import TaskDetails from '../TaskDetails';
import httpService from '../../../../services/httpService';

vi.mock('../../../../services/httpService', () => ({ default: { get: vi.fn() } }));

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
    vi.spyOn(reactRedux, 'useSelector').mockReturnValue(false);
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
});
