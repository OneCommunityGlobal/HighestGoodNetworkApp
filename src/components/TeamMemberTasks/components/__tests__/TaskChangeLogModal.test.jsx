import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import { ENDPOINTS } from '../../../../utils/URL';
import TaskChangeLogModal from '../TaskChangeLogModal';

vi.mock('axios');

const task = { _id: 'task-1', taskName: 'Write docs', deadlineCount: 0 };

const log = (overrides = {}) => ({
  _id: 'log-1',
  timestamp: '2026-12-14T18:30:00.000Z', // 10:30 AM in Los Angeles
  changeType: 'status_change',
  userName: 'Admin User',
  userId: { firstName: 'Admin', lastName: 'User', email: 'admin@hgn.net' },
  changeDescription: 'Changed status',
  oldValueFormatted: 'Started',
  newValueFormatted: 'Complete',
  field: 'status',
  ...overrides,
});

const respond = (changeLogs, pagination = { page: 1, pages: 1, total: changeLogs.length }) =>
  axios.get.mockResolvedValue({ data: { changeLogs, pagination } });

const renderModal = (props = {}) => {
  const toggle = vi.fn();
  const utils = render(
    <TaskChangeLogModal isOpen toggle={toggle} task={task} darkMode={false} {...props} />,
  );
  return { ...utils, toggle };
};

const bodyRows = () =>
  within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1);

describe('TaskChangeLogModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('loading the history', () => {
    it('requests the first page of 10 changes for the task when opened', async () => {
      respond([log()]);
      renderModal();

      await screen.findByText('Changed status');
      expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.TASK_CHANGE_LOGS('task-1'), {
        params: { page: 1, limit: 10 },
      });
      expect(screen.getByText('Task Change History - Write docs')).toBeInTheDocument();
    });

    it('does not request anything while closed', () => {
      renderModal({ isOpen: false });
      expect(axios.get).not.toHaveBeenCalled();
    });

    it('does not request anything without a task id', () => {
      renderModal({ task: { taskName: 'Unsaved task' } });
      expect(axios.get).not.toHaveBeenCalled();
    });

    it('shows a spinner while the history is loading', async () => {
      let resolve;
      axios.get.mockReturnValue(
        new Promise(r => {
          resolve = r;
        }),
      );
      renderModal();

      expect(await screen.findByText('Loading change history...')).toBeInTheDocument();

      resolve({ data: { changeLogs: [], pagination: {} } });
      expect(
        await screen.findByText('No change history available for this task.'),
      ).toBeInTheDocument();
      expect(screen.queryByText('Loading change history...')).not.toBeInTheDocument();
    });

    it('shows an empty message when the response has no change logs', async () => {
      axios.get.mockResolvedValue({ data: {} });
      renderModal();

      expect(
        await screen.findByText('No change history available for this task.'),
      ).toBeInTheDocument();
    });
  });

  describe('change rows', () => {
    it('shows the time in Pacific time, the user, the change type, and from/to values', async () => {
      respond([log({ metadata: { reason: 'Volunteer asked for more time' } })]);
      renderModal();

      const [row] = await waitFor(() => bodyRows());
      expect(within(row).getByText('Dec 14, 2026 10:30 AM')).toBeInTheDocument();
      expect(within(row).getByText('Admin User')).toBeInTheDocument();
      expect(within(row).getByText('admin@hgn.net')).toBeInTheDocument();
      expect(within(row).getByText('Status Changed')).toBeInTheDocument();
      expect(within(row).getByText('From: Started')).toBeInTheDocument();
      expect(within(row).getByText('To: Complete')).toBeInTheDocument();
      expect(within(row).getByText('Reason: Volunteer asked for more time')).toBeInTheDocument();
    });

    it.each([
      ['deadline_change', 'Deadline Changed', 'rgb(255, 107, 107)'],
      ['assignment_change', 'Assignment Changed', 'rgb(78, 205, 196)'],
      ['status_change', 'Status Changed', 'rgb(69, 183, 209)'],
      ['priority_change', 'Priority Changed', 'rgb(249, 202, 36)'],
      ['task_created', 'Task Created', 'rgb(108, 92, 231)'],
      ['hours_change', 'Hours Changed', 'rgb(255, 159, 67)'],
      ['field_change', 'Field Updated', 'rgb(168, 168, 168)'],
      ['something_new', 'Task Updated', 'rgb(168, 168, 168)'],
    ])('labels %s as "%s" with its color', async (changeType, label, color) => {
      respond([log({ changeType })]);
      renderModal();

      const badge = await screen.findByText(label);
      expect(badge).toHaveStyle({ backgroundColor: color });
    });

    it('builds the user name from the profile when there is no userName', async () => {
      respond([log({ userName: undefined })]);
      renderModal();

      expect(await screen.findByText('Admin User')).toBeInTheDocument();
    });

    it('shows "Unknown User" when there is no name at all', async () => {
      respond([log({ userName: undefined, userId: { firstName: 'Admin' } })]);
      renderModal();

      expect(await screen.findByText('Unknown User')).toBeInTheDocument();
    });

    it('shows the profile picture when there is one', async () => {
      respond([log({ userId: { ...log().userId, profilePic: 'https://example.com/pic.png' } })]);
      renderModal();

      await screen.findByText('Changed status');
      // The picture is decorative (alt=""), so find it by its alt attribute.
      const picture = screen.getByAltText((alt, element) => element.tagName === 'IMG');
      expect(picture).toHaveAttribute('src', 'https://example.com/pic.png');
    });

    it('falls back to "Updated <field>" and hides from/to when they are missing', async () => {
      respond([
        log({
          changeDescription: undefined,
          oldValueFormatted: undefined,
          newValueFormatted: 'Complete',
          userId: undefined,
        }),
      ]);
      renderModal();

      expect(await screen.findByText('Updated status')).toBeInTheDocument();
      expect(screen.queryByText('To: Complete')).not.toBeInTheDocument();
      expect(screen.queryByText('admin@hgn.net')).not.toBeInTheDocument();
    });

    it('shows the change count, page, and deadline follow-ups', async () => {
      respond([log(), log({ _id: 'log-2' })], { page: 1, pages: 1, total: 2 });
      renderModal({ task: { ...task, deadlineCount: 3 } });

      expect(
        await screen.findByText(/Showing 2 of 2 changes • 3 deadline follow-ups/),
      ).toBeInTheDocument();
      expect(screen.getByText('Page 1 of 1')).toBeInTheDocument();
      expect(bodyRows()).toHaveLength(2);
    });
  });

  describe('errors', () => {
    it.each([
      [401, 'Authentication required. Please log in again.'],
      [403, 'You do not have permission to view change history.'],
    ])('explains a %s response', async (status, message) => {
      axios.get.mockRejectedValue({ response: { status } });
      renderModal();

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
    });

    it('shows the status and message for other errors and retries on demand', async () => {
      axios.get.mockRejectedValueOnce({ response: { status: 500, data: { message: 'Boom' } } });
      renderModal();

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent('Failed to load change history. Error: 500 - Boom');
      expect(alert).toHaveClass('alert-danger');

      respond([log()]);
      fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }));

      expect(await screen.findByText('Changed status')).toBeInTheDocument();
      expect(axios.get).toHaveBeenCalledTimes(2);
      expect(axios.get).toHaveBeenLastCalledWith(ENDPOINTS.TASK_CHANGE_LOGS('task-1'), {
        params: { page: 1, limit: 10 },
      });
    });

    it('shows "Unknown" and the error message when there is no response', async () => {
      axios.get.mockRejectedValue(new Error('Network Error'));
      renderModal();

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Failed to load change history. Error: Unknown - Network Error',
      );
    });

    it('offers a mock-data preview when the endpoint is missing (404)', async () => {
      axios.get.mockRejectedValue({ response: { status: 404 } });
      renderModal();

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent('Backend API not yet implemented.');
      expect(alert).toHaveClass('alert-warning');
      expect(within(alert).queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();

      fireEvent.click(within(alert).getByRole('button', { name: 'Show Preview with Mock Data' }));

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(bodyRows()).toHaveLength(3);
      expect(screen.getByText('Added user to task')).toBeInTheDocument();
      expect(screen.getByText('Task was created')).toBeInTheDocument();
      expect(screen.getByText(/Showing 3 of 3 changes/)).toBeInTheDocument();
    });
  });

  describe('pagination', () => {
    const pageOf = (page, pages = 7) => ({
      data: {
        changeLogs: [log({ _id: `log-${page}`, changeDescription: `Change on page ${page}` })],
        pagination: { page, pages, total: pages * 10 },
      },
    });

    beforeEach(() => {
      axios.get.mockImplementation((_url, { params }) => Promise.resolve(pageOf(params.page)));
    });

    const lastRequestedPage = () => axios.get.mock.calls.at(-1)[1].params.page;

    it('hides pagination when there is only one page', async () => {
      respond([log()]);
      renderModal();

      await screen.findByText('Changed status');
      expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    });

    it('shows up to 5 page numbers and disables Previous on the first page', async () => {
      renderModal();

      await screen.findByText('Change on page 1');
      ['1', '2', '3', '4', '5'].forEach(page =>
        expect(screen.getByRole('button', { name: page })).toBeInTheDocument(),
      );
      expect(screen.queryByRole('button', { name: '6' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
      expect(screen.getAllByRole('listitem').find(li => li.textContent === '1')).toHaveClass(
        'active',
      );
    });

    it('loads the next, previous, and a chosen page', async () => {
      renderModal();
      await screen.findByText('Change on page 1');

      fireEvent.click(screen.getByRole('button', { name: 'Next' }));
      expect(await screen.findByText('Change on page 2')).toBeInTheDocument();
      expect(lastRequestedPage()).toBe(2);

      fireEvent.click(screen.getByRole('button', { name: '4' }));
      expect(await screen.findByText('Change on page 4')).toBeInTheDocument();
      expect(lastRequestedPage()).toBe(4);
      // The window of page numbers moves with the current page (2 before it).
      expect(screen.getByRole('button', { name: '2' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '6' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: '1' })).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
      expect(await screen.findByText('Change on page 3')).toBeInTheDocument();
      expect(lastRequestedPage()).toBe(3);
    });

    it('disables Next on the last page and stops numbering after it', async () => {
      axios.get.mockImplementation((_url, { params }) => Promise.resolve(pageOf(params.page, 2)));
      renderModal();
      await screen.findByText('Change on page 1');

      fireEvent.click(screen.getByRole('button', { name: '2' }));
      await screen.findByText('Change on page 2');

      expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
      expect(screen.queryByRole('button', { name: '3' })).not.toBeInTheDocument();
    });

    it('goes back to the first page when the modal is reopened', async () => {
      const { rerender, toggle } = renderModal();
      await screen.findByText('Change on page 1');
      fireEvent.click(screen.getByRole('button', { name: '3' }));
      await screen.findByText('Change on page 3');

      rerender(<TaskChangeLogModal isOpen={false} toggle={toggle} task={task} darkMode={false} />);
      rerender(<TaskChangeLogModal isOpen toggle={toggle} task={task} darkMode={false} />);

      expect(await screen.findByText('Change on page 1')).toBeInTheDocument();
      expect(lastRequestedPage()).toBe(1);
    });
  });

  describe('modal controls', () => {
    it('calls toggle when Close is clicked', async () => {
      respond([]);
      const { toggle } = renderModal();

      // The header's "×" button is also named Close, so use the footer button's text.
      fireEvent.click(await screen.findByText('Close', { selector: 'button' }));
      expect(toggle).toHaveBeenCalledTimes(1);
    });

    it('uses the dark mode styles', async () => {
      respond([log()]);
      renderModal({ darkMode: true });

      await screen.findByText('Changed status');
      expect(screen.getByRole('table')).toHaveClass('text-light');
      expect(screen.getByText(/Showing 1 of 1 changes/)).toHaveClass('text-light');
    });
  });
});
