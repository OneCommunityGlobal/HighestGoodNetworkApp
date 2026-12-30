import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import LessonPlanBuilder from '../LessonPlanBuilder';
import { submitLessonPlanDraft } from '../../../../../services/lessonPlanDraftService';

const { mockPush } = vi.hoisted(() => ({ mockPush: vi.fn() }));

vi.mock('react-redux', () => ({
  useSelector: selector => selector({ theme: { darkMode: false } }),
}));
vi.mock('react-router-dom', async () => ({
  ...(await vi.importActual('react-router-dom')),
  useHistory: () => ({ push: mockPush }),
}));
vi.mock('../../../../../services/lessonPlanDraftService', () => ({
  submitLessonPlanDraft: vi.fn(),
}));

const clickNext = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));

const fillWizard = () => {
  fireEvent.change(screen.getByPlaceholderText('e.g. Understand basic fractions'), {
    target: { value: 'Understand fractions' },
  });
  clickNext();
  fireEvent.change(screen.getByPlaceholderText('e.g. Fractions'), {
    target: { value: 'Fractions' },
  });
  clickNext();
  fireEvent.change(screen.getByPlaceholderText('e.g. Practice worksheet on fractions'), {
    target: { value: 'Worksheet' },
  });
  clickNext();
};

describe('LessonPlanBuilder', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('walks through the steps, submits the draft and returns to the dashboard', async () => {
    submitLessonPlanDraft.mockResolvedValue({ _id: 'draft-1' });
    render(<LessonPlanBuilder />);

    fillWizard();
    expect(screen.getByText('Understand fractions')).toBeInTheDocument();
    expect(screen.getByText('Fractions')).toBeInTheDocument();
    expect(screen.getByText('Worksheet')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Submit to Educator' }));

    expect(await screen.findByText('Draft submitted!')).toBeInTheDocument();
    expect(submitLessonPlanDraft).toHaveBeenCalledWith({
      goals: ['Understand fractions'],
      topics: ['Fractions'],
      suggestedTasks: ['Worksheet'],
    });

    fireEvent.click(screen.getByRole('button', { name: 'Back to Dashboard' }));
    expect(mockPush).toHaveBeenCalledWith('/educationportal/dashboard');
  });

  it("shows the backend's message when submitting fails", async () => {
    submitLessonPlanDraft.mockRejectedValue(new Error('Authentication required'));
    render(<LessonPlanBuilder />);

    fillWizard();
    fireEvent.click(screen.getByRole('button', { name: 'Submit to Educator' }));

    expect(await screen.findByText('Authentication required')).toBeInTheDocument();
  });

  it('goes back to the previous step and keeps what was typed', () => {
    render(<LessonPlanBuilder />);

    fireEvent.change(screen.getByPlaceholderText('e.g. Understand basic fractions'), {
      target: { value: 'Understand fractions' },
    });
    clickNext();
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));

    expect(screen.getByPlaceholderText('e.g. Understand basic fractions')).toHaveValue(
      'Understand fractions',
    );
  });
});
