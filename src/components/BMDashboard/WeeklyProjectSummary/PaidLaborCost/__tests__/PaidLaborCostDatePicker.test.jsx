import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PaidLaborCostDatePicker from '../PaidLaborCostDatePicker';

// Local constructors deliberately exercise calendar dates in the runner's timezone.
const date = (month, day, year = 2024, hour = 0) => new Date(year, month - 1, day, hour);
const openPicker = (name = /Select date range/) =>
  fireEvent.click(screen.getByRole('button', { name }));
const calendar = () => screen.getByRole('presentation');
// Day buttons have no full-date accessible name. Scope duplicate day numbers to
// the visible month until the component exposes date labels.
const days = () =>
  within(calendar())
    .getAllByRole('button')
    .filter(button => button.classList.contains('paid-labor-cost-day'));
const day = number =>
  within(calendar())
    .getAllByRole('button', { name: String(number), exact: true })
    .find(button => button.classList.contains('paid-labor-cost-current-month'));
const setup = (props = {}) => {
  const onDatesChange = vi.fn();
  return {
    onDatesChange,
    ...render(<PaidLaborCostDatePicker onDatesChange={onDatesChange} {...props} />),
  };
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(date(3, 20, 2024, 12));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('PaidLaborCostDatePicker display and dismissal', () => {
  it('starts closed with the default placeholder and forwards a custom class', () => {
    setup({ className: 'report-filter' });
    expect(screen.getByRole('button', { name: /Select date range/ })).toBeInTheDocument();
    expect(screen.queryByRole('presentation')).not.toBeInTheDocument();
    // The wrapper class is a public styling prop, with no accessible role.
    /* eslint-disable testing-library/no-node-access */
    const wrapper = screen
      .getByRole('button', { name: /Select date range/ })
      .closest('.report-filter');
    /* eslint-enable testing-library/no-node-access */
    expect(wrapper).not.toBeNull();
  });

  it('uses a custom placeholder', () => {
    setup({ placeholder: 'Choose reporting period' });
    openPicker(/Choose reporting period/);
    expect(screen.getByText('March 2024')).toBeInTheDocument();
  });

  it.each([
    [date(2, 10), null, /Feb 10, 2024 - \?/],
    [date(2, 10), date(2, 18), /Feb 10, 2024 - Feb 18, 2024/],
  ])('formats controlled dates and opens at the start month', (startDate, endDate, label) => {
    setup({ startDate, endDate });
    openPicker(label);
    expect(screen.getByText('February 2024')).toBeInTheDocument();
    expect(screen.getByText(endDate ? 'Select start date' : 'Select end date')).toBeInTheDocument();
  });

  it('toggles closed without submitting dates', () => {
    const { onDatesChange } = setup();
    openPicker();
    openPicker();
    expect(screen.queryByRole('presentation')).not.toBeInTheDocument();
    expect(onDatesChange).not.toHaveBeenCalled();
  });

  it('keeps calendar clicks inside and dismisses on an outside click', () => {
    const { onDatesChange } = setup();
    openPicker();
    fireEvent.click(screen.getByText('March 2024'));
    expect(calendar()).toBeInTheDocument();
    fireEvent.click(document.body);
    expect(screen.queryByRole('presentation')).not.toBeInTheDocument();
    expect(onDatesChange).not.toHaveBeenCalled();
    fireEvent.click(document.body);
    openPicker();
    expect(calendar()).toBeInTheDocument();
  });

  it('shows and hides instructions on info hover', () => {
    setup();
    const info = screen.getByRole('button', { name: 'Date picker info' });
    expect(screen.queryByText('Date Range Picker')).not.toBeInTheDocument();
    fireEvent.mouseEnter(info);
    expect(screen.getByText('Select start date, then end date.')).toBeInTheDocument();
    expect(screen.getByText('Disabled dates cannot be chosen.')).toBeInTheDocument();
    expect(screen.getByText('Click Reset to clear.')).toBeInTheDocument();
    fireEvent.mouseLeave(info);
    expect(screen.queryByText('Date Range Picker')).not.toBeInTheDocument();
  });

  it('can unmount while open and mount a fresh independent picker', () => {
    const { unmount, onDatesChange } = setup();
    openPicker();
    unmount();
    fireEvent.click(document.body);
    expect(onDatesChange).not.toHaveBeenCalled();
    setup();
    openPicker();
    fireEvent.click(document.body);
    expect(screen.queryByRole('presentation')).not.toBeInTheDocument();
  });
});

describe('calendar grid and navigation', () => {
  it.each([
    [date(9, 15, 2023), 'September 2023', [27, 28, 29, 30, 31, 1, 2], 30],
    [date(10, 15, 2023), 'October 2023', [1, 2, 3, 4, 5, 6, 7], 31],
    [date(2, 15, 2024), 'February 2024', [28, 29, 30, 31, 1, 2, 3], 29],
    [date(2, 15, 2023), 'February 2023', [29, 30, 31, 1, 2, 3, 4], 28],
  ])(
    'renders six weeks, correct leading days and month length for %s',
    (startDate, title, firstWeek, count) => {
      setup({ startDate });
      openPicker(/ - \?/);
      expect(screen.getByText(title)).toBeInTheDocument();
      expect(days()).toHaveLength(42);
      expect(
        days()
          .slice(0, 7)
          .map(button => Number(button.textContent)),
      ).toEqual(firstWeek);
      expect(
        days().filter(button => button.classList.contains('paid-labor-cost-current-month')),
      ).toHaveLength(count);
      expect(
        ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(
          label => screen.getByText(label).textContent,
        ),
      ).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    },
  );

  it('navigates backward and forward across a year without submitting', () => {
    const { onDatesChange } = setup({ startDate: date(1, 15) });
    openPicker(/Jan 15/);
    fireEvent.click(screen.getByRole('button', { name: '<', exact: true }));
    expect(screen.getByText('December 2023')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '>', exact: true }));
    expect(screen.getByText('January 2024')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '>', exact: true }));
    expect(screen.getByText('February 2024')).toBeInTheDocument();
    expect(onDatesChange).not.toHaveBeenCalled();
  });

  it('selects a range across months using adjacent-month days', () => {
    const { onDatesChange } = setup({ startDate: date(2, 27) });
    openPicker(/Feb 27/);
    const marchFirst = within(calendar())
      .getAllByRole('button', { name: '1', exact: true })
      .find(button => button.classList.contains('paid-labor-cost-other-month'));
    fireEvent.click(marchFirst);
    expect(onDatesChange).toHaveBeenCalledExactlyOnceWith({
      startDate: date(2, 27),
      endDate: date(3, 1),
    });
    expect(screen.queryByRole('presentation')).not.toBeInTheDocument();
  });
});

describe('date limits', () => {
  it('allows today and rejects tomorrow even without an explicit maximum', () => {
    const { onDatesChange } = setup();
    openPicker();
    expect(day(20)).toBeEnabled();
    expect(day(21)).toBeDisabled();
    fireEvent.click(day(21));
    expect(screen.getByText('Select start date')).toBeInTheDocument();
    expect(onDatesChange).not.toHaveBeenCalled();
    fireEvent.click(day(19));
    fireEvent.click(day(20));
    expect(onDatesChange).toHaveBeenCalledExactlyOnceWith({
      startDate: date(3, 19),
      endDate: date(3, 20),
    });
  });

  it('includes min/max calendar days regardless of their time of day', () => {
    const { onDatesChange } = setup({
      minDate: date(3, 10, 2024, 23),
      maxDate: date(3, 15, 2024, 9),
    });
    openPicker();
    expect(day(9)).toBeDisabled();
    expect(day(10)).toBeEnabled();
    expect(day(15)).toBeEnabled();
    expect(day(16)).toBeDisabled();
    fireEvent.click(day(9));
    fireEvent.click(day(10));
    fireEvent.click(day(16));
    expect(onDatesChange).not.toHaveBeenCalled();
    expect(screen.getByText('Select end date')).toBeInTheDocument();
    fireEvent.click(day(15));
    expect(onDatesChange).toHaveBeenCalledExactlyOnceWith({
      startDate: date(3, 10),
      endDate: date(3, 15),
    });
  });

  it('still disables future days when maxDate is in the future', () => {
    setup({ maxDate: date(4, 30) });
    openPicker();
    expect(day(20)).toBeEnabled();
    expect(day(21)).toBeDisabled();
  });

  it('allows a single valid boundary day but does not submit a zero-length range', () => {
    const { onDatesChange } = setup({ minDate: date(3, 10), maxDate: date(3, 10) });
    openPicker();
    expect(day(9)).toBeDisabled();
    expect(day(10)).toBeEnabled();
    expect(day(11)).toBeDisabled();
    fireEvent.click(day(10));
    fireEvent.click(day(10));
    expect(onDatesChange).not.toHaveBeenCalled();
    expect(screen.getByText('Select end date')).toBeInTheDocument();
  });
});

describe('range selection and preview', () => {
  it('submits exactly once only after both dates are selected and closes', () => {
    const { onDatesChange } = setup();
    openPicker();
    fireEvent.click(day(10));
    expect(day(10)).toHaveClass('paid-labor-cost-start-date');
    expect(screen.getByText('Select end date')).toBeInTheDocument();
    expect(onDatesChange).not.toHaveBeenCalled();
    fireEvent.click(day(14));
    expect(onDatesChange).toHaveBeenCalledExactlyOnceWith({
      startDate: date(3, 10),
      endDate: date(3, 14),
    });
    expect(screen.queryByRole('presentation')).not.toBeInTheDocument();
    // Display is controlled by the parent rather than the temporary selection.
    expect(screen.getByRole('button', { name: /Select date range/ })).toBeInTheDocument();
  });

  it('moves the start earlier while continuing to wait for an end date', () => {
    const { onDatesChange } = setup();
    openPicker();
    fireEvent.click(day(12));
    fireEvent.click(day(8));
    expect(day(8)).toHaveClass('paid-labor-cost-start-date');
    expect(day(12)).not.toHaveClass('paid-labor-cost-start-date');
    expect(onDatesChange).not.toHaveBeenCalled();
    fireEvent.click(day(15));
    expect(onDatesChange).toHaveBeenCalledExactlyOnceWith({
      startDate: date(3, 8),
      endDate: date(3, 15),
    });
  });

  it('does not finish a range when the same start day is clicked twice', () => {
    const { onDatesChange } = setup({ startDate: date(3, 10) });
    openPicker(/Mar 10/);
    fireEvent.click(day(10));
    expect(calendar()).toBeInTheDocument();
    expect(screen.getByText('Select end date')).toBeInTheDocument();
    expect(onDatesChange).not.toHaveBeenCalled();
  });

  it('compares existing start/end choices by calendar day for highlights', () => {
    setup({ startDate: date(3, 8, 2024, 14), endDate: date(3, 12, 2024, 20) });
    openPicker(/Mar 8/);
    expect(day(8)).toHaveClass('paid-labor-cost-start-date', 'in-range');
    expect(day(10)).toHaveClass('in-range');
    expect(day(12)).toHaveClass('paid-labor-cost-end-date', 'in-range');
    expect(day(7)).not.toHaveClass('in-range');
    expect(day(13)).not.toHaveClass('in-range');
  });

  it('previews the inclusive forward range and clears it on calendar mouse leave', () => {
    setup();
    openPicker();
    fireEvent.click(day(8));
    fireEvent.mouseEnter(day(12));
    [8, 9, 10, 11, 12].forEach(number => expect(day(number)).toHaveClass('in-range'));
    expect(day(7)).not.toHaveClass('in-range');
    expect(day(13)).not.toHaveClass('in-range');
    fireEvent.mouseLeave(calendar());
    expect(day(10)).not.toHaveClass('in-range');
    expect(day(8)).toHaveClass('paid-labor-cost-start-date');
  });

  it('does not preview a reversed range before choosing an earlier start', () => {
    setup();
    openPicker();
    fireEvent.click(day(12));
    fireEvent.mouseEnter(day(8));
    expect(day(10)).not.toHaveClass('in-range');
    expect(day(12)).not.toHaveClass('in-range');
    fireEvent.click(day(8));
    fireEvent.mouseEnter(day(11));
    expect(day(10)).toHaveClass('in-range');
  });

  it('clears the old end and highlight when starting a replacement range', () => {
    const { onDatesChange } = setup({ startDate: date(3, 5), endDate: date(3, 8) });
    openPicker(/Mar 5/);
    expect(day(8)).toHaveClass('paid-labor-cost-end-date');
    fireEvent.click(day(12));
    expect(day(8)).not.toHaveClass('paid-labor-cost-end-date', 'in-range');
    expect(onDatesChange).not.toHaveBeenCalled();
    fireEvent.click(day(16));
    expect(onDatesChange).toHaveBeenCalledExactlyOnceWith({
      startDate: date(3, 12),
      endDate: date(3, 16),
    });
  });
});

describe('controlled updates, cancellation and reset', () => {
  it('discards an unfinished selection and month navigation when reopened', () => {
    const { onDatesChange } = setup();
    openPicker();
    fireEvent.click(day(8));
    fireEvent.click(screen.getByRole('button', { name: '<', exact: true }));
    fireEvent.click(document.body);
    openPicker();
    expect(screen.getByText('March 2024')).toBeInTheDocument();
    expect(screen.getByText('Select start date')).toBeInTheDocument();
    expect(day(8)).not.toHaveClass('paid-labor-cost-start-date');
    expect(onDatesChange).not.toHaveBeenCalled();
  });

  it('restores the controlled range after an uncommitted replacement', () => {
    setup({ startDate: date(3, 5), endDate: date(3, 8) });
    openPicker(/Mar 5/);
    fireEvent.click(day(12));
    fireEvent.click(document.body);
    openPicker(/Mar 5/);
    expect(day(5)).toHaveClass('paid-labor-cost-start-date');
    expect(day(8)).toHaveClass('paid-labor-cost-end-date');
    expect(day(12)).not.toHaveClass('paid-labor-cost-start-date');
    expect(screen.getByText('Select start date')).toBeInTheDocument();
  });

  it('accepts changed dates while open and continues selection from the new start', () => {
    const { rerender, onDatesChange } = setup();
    openPicker();
    fireEvent.click(day(8));
    rerender(<PaidLaborCostDatePicker startDate={date(2, 10)} onDatesChange={onDatesChange} />);
    expect(screen.getByText('February 2024')).toBeInTheDocument();
    expect(day(10)).toHaveClass('paid-labor-cost-start-date');
    expect(screen.getByText('Select end date')).toBeInTheDocument();
    fireEvent.click(day(14));
    expect(onDatesChange).toHaveBeenCalledExactlyOnceWith({
      startDate: date(2, 10),
      endDate: date(2, 14),
    });
  });

  it('accepts a new completed range while closed and refreshed limits while open', () => {
    const { rerender, onDatesChange } = setup();
    rerender(
      <PaidLaborCostDatePicker
        startDate={date(2, 6)}
        endDate={date(2, 9)}
        onDatesChange={onDatesChange}
      />,
    );
    openPicker(/Feb 6/);
    expect(day(9)).toHaveClass('paid-labor-cost-end-date');
    rerender(
      <PaidLaborCostDatePicker
        startDate={date(2, 6)}
        endDate={date(2, 9)}
        minDate={date(2, 8)}
        maxDate={date(2, 12)}
        onDatesChange={onDatesChange}
      />,
    );
    expect(day(7)).toBeDisabled();
    expect(day(8)).toBeEnabled();
    expect(day(13)).toBeDisabled();
    expect(onDatesChange).not.toHaveBeenCalled();
  });

  it.each([false, true])(
    'reset clears dates, closes and accepts the parent update (existing range: %s)',
    existing => {
      const { rerender, onDatesChange } = setup(
        existing ? { startDate: date(3, 5), endDate: date(3, 8) } : {},
      );
      openPicker(existing ? /Mar 5/ : /Select date range/);
      if (!existing) fireEvent.click(day(10));
      fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
      expect(onDatesChange).toHaveBeenCalledExactlyOnceWith({ startDate: null, endDate: null });
      expect(screen.queryByRole('presentation')).not.toBeInTheDocument();
      rerender(
        <PaidLaborCostDatePicker startDate={null} endDate={null} onDatesChange={onDatesChange} />,
      );
      openPicker();
      expect(screen.getByText('Select start date')).toBeInTheDocument();
      expect(day(5)).not.toHaveClass('paid-labor-cost-start-date');
      fireEvent.click(day(9));
      fireEvent.click(day(11));
      expect(onDatesChange).toHaveBeenLastCalledWith({
        startDate: date(3, 9),
        endDate: date(3, 11),
      });
    },
  );
});
