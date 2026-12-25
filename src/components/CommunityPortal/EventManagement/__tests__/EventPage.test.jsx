import { render, screen, fireEvent } from '@testing-library/react';
import * as reactRedux from 'react-redux';
import EventPage from '../EventPage';

vi.mock('react-calendar', () => ({
  default: ({ onChange, tileClassName }) => (
    <div data-testid="mock-calendar">
      <button type="button" onClick={() => onChange(new Date(2999, 0, 1))}>
        pick-future
      </button>
      <button type="button" onClick={() => onChange(new Date(2000, 0, 1))}>
        pick-past
      </button>
      <span data-testid="tile-past">
        {tileClassName({ date: new Date(2000, 0, 1), view: 'month' })}
      </span>
      <span data-testid="tile-future">
        {tileClassName({ date: new Date(2999, 0, 1), view: 'month' })}
      </span>
      <span data-testid="tile-year">
        {String(tileClassName({ date: new Date(), view: 'year' }))}
      </span>
    </div>
  ),
}));

vi.mock('react-datepicker', () => ({
  default: ({ onChange, startDate, endDate }) => (
    <>
      <span data-testid="range-start">{startDate ? startDate.getFullYear() : 'none'}</span>
      <span data-testid="range-end">{endDate ? endDate.getFullYear() : 'none'}</span>
      <input
        data-testid="mock-datepicker"
        onChange={e => onChange([new Date(e.target.value), null])}
      />
      <input
        data-testid="mock-datepicker-past"
        onChange={() => onChange([new Date(2000, 0, 1), null])}
      />
    </>
  ),
}));

const mockUseSelector = vi.spyOn(reactRedux, 'useSelector');

describe('EventPage', () => {
  beforeEach(() => {
    mockUseSelector.mockReturnValue(false);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing', () => {
    render(<EventPage />);
    expect(screen.getByPlaceholderText(/Enter event description/i)).toBeInTheDocument();
  });

  it('renders event name input with default value', () => {
    render(<EventPage />);
    expect(screen.getByDisplayValue('Event Name')).toBeInTheDocument();
  });

  it('renders status dropdown with Active as default', () => {
    render(<EventPage />);
    const selects = screen.getAllByRole('combobox');
    const statusSelect = selects.find(s => s.value === 'Active');
    expect(statusSelect).toBeInTheDocument();
  });

  it('renders Post Description button', () => {
    render(<EventPage />);
    expect(screen.getByRole('button', { name: /Post Description/i })).toBeInTheDocument();
  });

  it('shows validation error when posting empty description', () => {
    render(<EventPage />);
    fireEvent.click(screen.getByRole('button', { name: /Post Description/i }));
    expect(screen.getByText(/Description cannot be empty/i)).toBeInTheDocument();
  });

  it('shows success message when posting non-empty description', () => {
    render(<EventPage />);
    fireEvent.change(screen.getByPlaceholderText(/Enter event description/i), {
      target: { value: 'A great event' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Post Description/i }));
    expect(screen.getByText(/Description is ready/i)).toBeInTheDocument();
  });

  it('updates text fields and selects', () => {
    render(<EventPage />);
    fireEvent.change(screen.getByDisplayValue('Event Name'), { target: { value: 'New Name' } });
    fireEvent.change(screen.getByDisplayValue('San Francisco, CA 94108'), {
      target: { value: 'Austin' },
    });
    fireEvent.change(screen.getByDisplayValue('9:00 AM - 11:00 AM EDT'), {
      target: { value: '1 PM' },
    });
    fireEvent.change(screen.getByDisplayValue('Alex Brain'), { target: { value: 'Sam' } });
    fireEvent.change(screen.getByDisplayValue('120/200'), { target: { value: '10/20' } });
    const selects = screen.getAllByRole('combobox');
    const typeSelect = selects.find(s => s.value === 'In-person');
    const statusSelect = selects.find(s => s.value === 'Active');
    fireEvent.change(typeSelect, { target: { value: typeSelect.options[1].value } });
    fireEvent.change(statusSelect, { target: { value: statusSelect.options[1].value } });
    expect(screen.getByDisplayValue('New Name')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Austin')).toBeInTheDocument();
    expect(screen.getByDisplayValue('1 PM')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Sam')).toBeInTheDocument();
    expect(screen.getByDisplayValue('10/20')).toBeInTheDocument();
  });

  it('handles date range and calendar selection', () => {
    render(<EventPage />);
    fireEvent.change(screen.getByTestId('mock-datepicker'), { target: { value: '2999-01-01' } });
    fireEvent.change(screen.getByTestId('mock-datepicker-past'), { target: { value: 'x' } });
    fireEvent.click(screen.getByText('pick-future'));
    fireEvent.click(screen.getByText('pick-past'));
    expect(screen.getByTestId('mock-calendar')).toBeInTheDocument();
  });

  it('keeps the end date empty after the first click of a range', () => {
    render(<EventPage />);
    fireEvent.change(screen.getByTestId('mock-datepicker'), { target: { value: '2999-06-15' } });
    expect(screen.getByTestId('range-start')).toHaveTextContent('2999');
    expect(screen.getByTestId('range-end')).toHaveTextContent('none');
  });

  it('updates the rating when a star is clicked', () => {
    render(<EventPage />);
    expect(screen.getByRole('button', { name: 'Rate 4 out of 5' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Rate 5 out of 5' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Rate 5 out of 5' }));
    expect(screen.getByRole('button', { name: 'Rate 5 out of 5' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Rate 2 out of 5' }));
    expect(screen.getByRole('button', { name: 'Rate 3 out of 5' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('returns tile class names by date and view', () => {
    render(<EventPage />);
    expect(screen.getByTestId('tile-past').textContent).toMatch(/calendarTileDisabled/);
    expect(screen.getByTestId('tile-future').textContent).toMatch(/calendarTileAvailable/);
    expect(screen.getByTestId('tile-year').textContent).toBe('null');
  });

  it('uses dark tile classes in dark mode', () => {
    mockUseSelector.mockReturnValue(true);
    render(<EventPage />);
    expect(screen.getByTestId('tile-past').textContent).toMatch(/calendarTileDisabledDark/);
    expect(screen.getByTestId('tile-future').textContent).toMatch(/calendarTileAvailableDark/);
  });

  it('uploads media and shows the preview', async () => {
    const { container } = render(<EventPage />);
    const file = new File(['x'], 'a.png', { type: 'image/png' });
    // The file input has no label or role, so the container is the only way to reach it
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
    const input = container.querySelector('input[type="file"]');
    fireEvent.change(input, { target: { files: [file] } });
    expect(await screen.findByAltText('Event Media')).toBeInTheDocument();
    fireEvent.change(input, { target: { files: [] } });
  });

  it('removes the uploaded media and returns to the placeholder', async () => {
    const { container } = render(<EventPage />);
    const file = new File(['x'], 'a.png', { type: 'image/png' });
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
    const input = container.querySelector('input[type="file"]');
    fireEvent.change(input, { target: { files: [file] } });
    await screen.findByAltText('Event Media');
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(screen.queryByAltText('Event Media')).not.toBeInTheDocument();
    expect(screen.getByText('No Media')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument();
  });

  it('clears description errors and posted state on edit', () => {
    render(<EventPage />);
    const box = screen.getByPlaceholderText(/Enter event description/i);
    fireEvent.click(screen.getByRole('button', { name: /Post Description/i }));
    fireEvent.change(box, { target: { value: 'a' } });
    expect(screen.queryByText(/Description cannot be empty/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Post Description/i }));
    fireEvent.change(box, { target: { value: 'ab' } });
    expect(screen.queryByText(/Description is ready/i)).not.toBeInTheDocument();
  });
});
