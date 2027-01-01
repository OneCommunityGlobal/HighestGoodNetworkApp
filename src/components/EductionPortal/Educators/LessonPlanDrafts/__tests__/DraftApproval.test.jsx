import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import DraftApproval from '../DraftApproval';
import {
  getLessonPlanDrafts,
  updateLessonPlanDraft,
} from '../../../../../services/lessonPlanDraftService';

vi.mock('react-redux', () => ({
  useSelector: selector => selector({ theme: { darkMode: false } }),
}));
vi.mock('../../../../../services/lessonPlanDraftService', () => ({
  getLessonPlanDrafts: vi.fn(),
  updateLessonPlanDraft: vi.fn(),
}));

const draft = {
  _id: 'd1',
  goals: ['Goal A'],
  topics: ['Math'],
  suggestedTasks: ['Task A'],
  status: 'draft',
};

const openDraft = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Review' }));
};

describe('DraftApproval', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    let n = 0;
    vi.stubGlobal('crypto', {
      randomUUID: () => {
        n += 1;
        return `form-${n}`;
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows an empty state when there are no pending drafts', async () => {
    getLessonPlanDrafts.mockResolvedValue([]);
    render(<DraftApproval />);

    expect(await screen.findByText('No pending drafts to review.')).toBeInTheDocument();
  });

  it("shows the backend's message when loading fails", async () => {
    getLessonPlanDrafts.mockRejectedValue(new Error('Only educators can view lesson plan drafts'));
    render(<DraftApproval />);

    expect(
      await screen.findByText('Only educators can view lesson plan drafts'),
    ).toBeInTheDocument();
  });

  it('pre-fills the draft, adds and removes forms, and approves it', async () => {
    getLessonPlanDrafts.mockResolvedValueOnce([draft]).mockResolvedValueOnce([]);
    updateLessonPlanDraft.mockResolvedValue({});
    render(<DraftApproval />);
    await openDraft();

    expect(screen.getByDisplayValue('Goal A')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Math')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Task A')).toBeInTheDocument();

    // Two forms with the same title get separate keys, and one can be removed
    for (let i = 0; i < 2; i += 1) {
      fireEvent.change(screen.getByPlaceholderText('Form title'), { target: { value: 'Quiz' } });
      fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    }
    const removeButtons = screen.getAllByRole('button', { name: 'Remove assessment form Quiz' });
    expect(removeButtons).toHaveLength(2);
    fireEvent.click(removeButtons[0]);
    expect(screen.getAllByRole('button', { name: 'Remove assessment form Quiz' })).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Approve & Finalize' }));

    await waitFor(() =>
      expect(updateLessonPlanDraft).toHaveBeenCalledWith('d1', {
        goals: ['Goal A'],
        topics: ['Math'],
        suggestedTasks: ['Task A'],
        assessmentForms: [{ title: 'Quiz', description: '' }],
      }),
    );
    expect(await screen.findByText('No pending drafts to review.')).toBeInTheDocument();
  });

  it('does not approve a draft without any topic', async () => {
    getLessonPlanDrafts.mockResolvedValue([draft]);
    render(<DraftApproval />);
    await openDraft();

    fireEvent.change(screen.getByDisplayValue('Math'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Approve & Finalize' }));

    expect(
      screen.getByText('Please keep at least one topic before approving.'),
    ).toBeInTheDocument();
    expect(updateLessonPlanDraft).not.toHaveBeenCalled();
  });

  it('closes the editor on Cancel', async () => {
    getLessonPlanDrafts.mockResolvedValue([draft]);
    render(<DraftApproval />);
    await openDraft();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByDisplayValue('Goal A')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Review' })).toBeInTheDocument();
  });
});
