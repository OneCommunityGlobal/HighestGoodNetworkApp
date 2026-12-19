import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from 'redux-mock-store';
import { toast } from 'react-toastify';
import LiveJournalAutoPoster from '../index';

vi.mock('react-toastify', () => ({
  toast: { success: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

const LIVEJOURNAL_URL = 'https://www.livejournal.com/update.bml';
const writeText = vi.fn();

const renderPoster = () =>
  render(
    <Provider store={configureStore([])({ theme: { darkMode: false } })}>
      <LiveJournalAutoPoster />
    </Provider>,
  );

const type = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = name => fireEvent.click(screen.getByRole('button', { name }));

const fillEntry = ({ subject = 'My subject', content = 'My content' } = {}) => {
  type('Entry subject *', subject);
  type('Entry content *', content);
};

const saveEntry = (date = '2026-06-20', time = '09:15') => {
  fillEntry();
  click('Schedule this entry');
  type('Scheduled date *', date);
  type('Scheduled time *', time);
  click('Save scheduled entry');
  click(/Scheduled Entry/);
};

describe('LiveJournalAutoPoster', () => {
  beforeEach(() => {
    // Only Date is faked so Testing Library's own timers keep working.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 5, 15, 12, 30));
    writeText.mockReset().mockResolvedValue();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    vi.spyOn(window, 'open').mockImplementation(() => null);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  describe('Make Entry', () => {
    it('enables copying once the subject and content are filled, and copies the full entry', async () => {
      renderPoster();
      const copyButton = screen.getByRole('button', { name: 'Copy full entry' });
      expect(copyButton).toBeDisabled();

      fillEntry();
      type('Tags', 'Travel, #travel, Food');
      fireEvent.change(screen.getByRole('combobox'), { target: { value: 'friends' } });
      expect(copyButton).toBeEnabled();
      fireEvent.click(copyButton);

      await waitFor(() =>
        expect(writeText).toHaveBeenCalledWith(
          'Subject\nMy subject\n\nContent\nMy content\n\nTags\n#travel, #Food\n\nOriginal URL\n—\n\nPrivacy\nfriends',
        ),
      );
    });

    it('copies and clears each field', async () => {
      renderPoster();
      fillEntry();
      type('Original article URL', 'https://example.com/a');
      type('Tags', 'One, Two');

      click('Copy subject');
      click('Copy URL');
      click('Copy content');
      click('Copy tags');
      await waitFor(() => expect(writeText).toHaveBeenCalledTimes(4));
      expect(writeText.mock.calls.flat()).toEqual([
        'My subject',
        'https://example.com/a',
        'My content',
        'One, Two',
      ]);

      click('Remove tag One');
      expect(screen.getByLabelText('Tags')).toHaveValue('Two');

      click('Clear subject');
      click('Clear URL');
      click('Clear content');
      click('Clear tags');
      ['Entry subject *', 'Original article URL', 'Entry content *', 'Tags'].forEach(label =>
        expect(screen.getByLabelText(label)).toHaveValue(''),
      );
    });

    it('clears all fields at once', () => {
      renderPoster();
      fillEntry();
      click('Clear fields');

      expect(screen.getByLabelText('Entry subject *')).toHaveValue('');
      expect(screen.getByLabelText('Entry content *')).toHaveValue('');
      expect(toast.info).toHaveBeenCalledWith('Editor fields cleared.');
    });

    it('opens LiveJournal in a new tab', () => {
      renderPoster();
      click('Open LiveJournal');

      expect(window.open).toHaveBeenCalledWith(LIVEJOURNAL_URL, '_blank', 'noopener,noreferrer');
    });

    it('does not schedule an entry with a missing subject, missing content or invalid URL', () => {
      renderPoster();

      click('Schedule this entry');
      expect(toast.error).toHaveBeenLastCalledWith('Please enter an entry subject.');

      type('Entry subject *', 'My subject');
      click('Schedule this entry');
      expect(toast.error).toHaveBeenLastCalledWith('Please enter entry content.');

      type('Entry content *', 'My content');
      type('Original article URL', 'not a url');
      expect(screen.getByText('Enter a valid HTTP(S) URL.')).toBeInTheDocument();
      click('Schedule this entry');
      expect(toast.error).toHaveBeenLastCalledWith('Enter a valid HTTP(S) URL or leave it empty.');
      expect(screen.queryByLabelText('Scheduled date *')).not.toBeInTheDocument();
    });
  });

  describe('Scheduled Entry', () => {
    it('keeps the date and time from going into the past', () => {
      renderPoster();
      fillEntry();
      click('Schedule this entry');
      const date = screen.getByLabelText('Scheduled date *');
      const time = screen.getByLabelText('Scheduled time *');

      fireEvent.change(date, { target: { value: '2026-06-10' } });
      expect(date).toHaveValue('2026-06-15');
      fireEvent.change(time, { target: { value: '08:00' } });
      expect(time).toHaveValue('12:30');

      fireEvent.change(date, { target: { value: '2026-06-16' } });
      fireEvent.change(time, { target: { value: '08:00' } });
      expect(date).toHaveValue('2026-06-16');
      expect(time).toHaveValue('08:00');
    });

    it('refuses to save an entry for the current minute', () => {
      renderPoster();
      fillEntry();
      click('Schedule this entry');
      click('Save scheduled entry');

      expect(toast.error).toHaveBeenCalledWith('Choose a future date and time.');
      expect(screen.getByText(/No scheduled entries yet/)).toBeInTheDocument();
    });

    it('saves an entry, then copies it and opens LiveJournal from the list', async () => {
      renderPoster();
      saveEntry();

      const saved = screen.getByRole('article');
      expect(within(saved).getByText('My subject')).toBeInTheDocument();
      expect(within(saved).getByText('My content')).toBeInTheDocument();

      fireEvent.click(within(saved).getByRole('button', { name: 'Copy' }));
      await waitFor(() =>
        expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Subject\nMy subject')),
      );
      fireEvent.click(within(saved).getByRole('button', { name: 'Open LiveJournal' }));
      expect(window.open).toHaveBeenCalledWith(LIVEJOURNAL_URL, '_blank', 'noopener,noreferrer');
    });

    it('updates a saved entry instead of adding a second one', () => {
      renderPoster();
      saveEntry();

      click('Edit');
      expect(screen.getByText(/Editing "My subject"/)).toBeInTheDocument();
      expect(screen.getByLabelText('Scheduled date *')).toHaveValue('2026-06-20');
      expect(screen.getByLabelText('Scheduled time *')).toHaveValue('09:15');

      type('Scheduled time *', '10:45');
      click('Update scheduled entry');
      expect(toast.success).toHaveBeenLastCalledWith('Scheduled entry updated for this session.');

      click(/Scheduled Entry/);
      expect(screen.getAllByRole('article')).toHaveLength(1);
      click('Edit');
      expect(screen.getByLabelText('Scheduled time *')).toHaveValue('10:45');
    });

    it('deletes the entry being edited and clears its draft', () => {
      renderPoster();
      saveEntry();
      click('Edit');
      click('Delete');

      expect(screen.queryByRole('article')).not.toBeInTheDocument();
      expect(screen.getByLabelText('Scheduled entry')).toHaveValue('');
      expect(screen.getByRole('button', { name: 'Save scheduled entry' })).toBeDisabled();
    });

    it('copies the draft and goes back to Make Entry with the fields kept', async () => {
      renderPoster();
      fillEntry();
      click('Schedule this entry');
      click('Copy scheduled entry');
      await waitFor(() =>
        expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Content\nMy content')),
      );

      click('Back to Make Entry');
      expect(screen.getByLabelText('Entry subject *')).toHaveValue('My subject');
    });
  });
});
