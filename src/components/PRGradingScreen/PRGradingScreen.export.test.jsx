import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PRGradingScreen from './PRGradingScreen';
import { downloadWeeklyPRGradingCsv } from './csvExport';
import { teamData, makeBulkResponse, mockNativeDialog } from '../../utils/gradingTestUtils';

mockNativeDialog();

const { fetchPREntriesBulkMock, addPREntryMock } = vi.hoisted(() => ({
  fetchPREntriesBulkMock: vi.fn(),
  addPREntryMock: vi.fn(),
}));

vi.mock('react-redux', () => ({
  useSelector: selector => selector({ theme: { darkMode: false } }),
}));

vi.mock('../../actions/promotionActions', () => ({
  fetchPREntriesBulk: fetchPREntriesBulkMock,
  updatePRRating: vi.fn(),
  addPREntry: addPREntryMock,
  importPREntries: vi.fn(),
  updatePRsNeeded: vi.fn(),
}));

vi.mock('./csvExport', () => ({
  downloadWeeklyPRGradingCsv: vi.fn(),
}));

const reviewers = [
  { id: '1', reviewerName: 'Alice', role: 'Mentor', prsNeeded: 2, gradedPrs: [] },
  { id: '2', reviewerName: 'Bob', role: 'Reviewer', prsNeeded: 1, gradedPrs: [] },
  { id: '3', reviewerName: 'Alex', role: 'Reviewer', prsNeeded: 1, gradedPrs: [] },
];

describe('weekly PR grading Export to CSV button', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchPREntriesBulkMock.mockResolvedValue(makeBulkResponse(reviewers));
    addPREntryMock.mockResolvedValue({});
  });

  it('exports only reviewers matching the current search and role filters', async () => {
    render(
      <PRGradingScreen teamData={teamData} reviewers={reviewers} currentUser={{ id: 'u1' }} />,
    );

    await screen.findByText('Alice');

    const headerActions = within(screen.getByRole('group', { name: 'Grading actions' }));
    expect(headerActions.getByRole('button', { name: 'Export to CSV' })).toBeInTheDocument();
    expect(headerActions.getByRole('button', { name: 'Done' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Promote/ })).toHaveLength(reviewers.length);

    fireEvent.change(screen.getByPlaceholderText('Search reviewers by name...'), {
      target: { value: 'al' },
    });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Mentor' } });
    fireEvent.click(screen.getByRole('button', { name: 'Export to CSV' }));

    expect(downloadWeeklyPRGradingCsv).toHaveBeenCalledExactlyOnceWith(
      [{ reviewer: 'Alice', prsNeeded: 2, prsReviewed: 0, gradedPrs: [] }],
      teamData.dateRange,
    );
  });

  it('exports a newly added PR without requiring Done', async () => {
    const soloReviewer = [reviewers[0]];
    fetchPREntriesBulkMock
      .mockResolvedValueOnce(makeBulkResponse(soloReviewer))
      .mockResolvedValueOnce(
        makeBulkResponse([{ ...soloReviewer[0], gradedPrs: [{ id: 'pr1', prNumber: '1234' }] }]),
      );

    render(
      <PRGradingScreen teamData={teamData} reviewers={soloReviewer} currentUser={{ id: 'u1' }} />,
    );

    const addNewButton = await screen.findByRole('button', { name: '+ Add new' });
    fireEvent.click(addNewButton);
    fireEvent.change(screen.getByPlaceholderText('1070 or 1070 + 1256'), {
      target: { value: '1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));

    await waitFor(() => expect(addPREntryMock).toHaveBeenCalledWith('1', '1234', { id: 'u1' }));
    await waitFor(() => expect(fetchPREntriesBulkMock).toHaveBeenCalledTimes(2));

    fireEvent.click(screen.getByRole('button', { name: 'Export to CSV' }));

    expect(downloadWeeklyPRGradingCsv).toHaveBeenCalledExactlyOnceWith(
      [
        expect.objectContaining({
          reviewer: 'Alice',
          prsReviewed: 1,
          gradedPrs: [expect.objectContaining({ prNumbers: '1234' })],
        }),
      ],
      teamData.dateRange,
    );
  });
});
