import { fireEvent, render, screen } from '@testing-library/react';
import { toast } from 'react-toastify';
import LiveJournalAutoPoster from '../index';

vi.mock('react-redux', () => ({
  useSelector: selector =>
    selector({
      theme: { darkMode: false },
    }),
}));

describe('LiveJournalAutoPoster', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(globalThis, 'crypto', {
      configurable: true,
      value: { randomUUID: () => 'livejournal-test-id' },
    });
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  it('creates an entry preview, schedules it, and supports editing and deletion', () => {
    vi.spyOn(window, 'open').mockImplementation(() => null);
    render(<LiveJournalAutoPoster />);

    fireEvent.change(screen.getByLabelText(/Entry subject/i), {
      target: { value: ' Test subject ' },
    });
    fireEvent.change(screen.getByLabelText(/Original article URL/i), {
      target: { value: 'https://example.com/article' },
    });
    fireEvent.change(screen.getByLabelText(/Entry content/i), {
      target: { value: 'Test entry content' },
    });
    fireEvent.change(screen.getByLabelText(/^Tags$/i), {
      target: { value: 'Tech, #Personal, tech' },
    });
    fireEvent.change(screen.getByLabelText(/Entry privacy/i), {
      target: { value: 'friends' },
    });

    expect(screen.getByText(/LiveJournal entry preview/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy full entry' })).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: 'Schedule this entry' }));
    expect(screen.getByText(/Save a local schedule entry/i)).toBeInTheDocument();

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dateValue = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(
      2,
      '0',
    )}-${String(tomorrow.getDate()).padStart(2, '0')}`;

    fireEvent.change(screen.getByLabelText(/Scheduled date/i), {
      target: { value: dateValue },
    });
    fireEvent.change(screen.getByLabelText(/Scheduled time/i), {
      target: { value: '10:30' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save scheduled entry' }));

    expect(toast.success).toHaveBeenCalledWith('Scheduled entry saved for this session.');
    fireEvent.click(screen.getByRole('button', { name: '⏰ Scheduled Entry' }));
    expect(screen.getByText('Test subject')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getByRole('button', { name: 'Update scheduled entry' })).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: 'Update scheduled entry' }));
    expect(toast.success).toHaveBeenCalledWith('Scheduled entry updated for this session.');

    fireEvent.click(screen.getByRole('button', { name: '⏰ Scheduled Entry' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.getByText(/No scheduled entries yet/i)).toBeInTheDocument();
  });

  it('validates required fields and opens LiveJournal manually', () => {
    vi.spyOn(window, 'open').mockImplementation(() => null);
    render(<LiveJournalAutoPoster />);

    fireEvent.click(screen.getByRole('button', { name: 'Schedule this entry' }));
    expect(toast.error).toHaveBeenCalledWith('Please enter an entry subject.');

    fireEvent.change(screen.getByLabelText(/Entry subject/i), {
      target: { value: 'Valid subject' },
    });
    fireEvent.change(screen.getByLabelText(/Entry content/i), {
      target: { value: 'Valid content' },
    });
    fireEvent.change(screen.getByLabelText(/Original article URL/i), {
      target: { value: 'not-a-url' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Schedule this entry' }));
    expect(toast.error).toHaveBeenCalledWith('Enter a valid HTTP(S) URL or leave it empty.');

    fireEvent.click(screen.getByRole('button', { name: 'Open LiveJournal' }));
    expect(window.open).toHaveBeenCalledWith(
      'https://www.livejournal.com/update.bml',
      '_blank',
      'noopener,noreferrer',
    );
  });
});
