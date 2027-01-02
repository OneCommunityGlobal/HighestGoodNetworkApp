import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import DropOffTracking, { TrendIndicator } from '../DropOffTracking';
import getListStyles from '../GetListButton.module.css';
import { expect, vi, describe, it } from 'vitest';

// Mocking the mockData to provide a "Today" date so the filter doesn't hide rows
vi.mock('../mockData', () => ({
  default: [
    {
      id: 1,
      eventName: 'Yoga Class',
      eventType: 'Yoga Class',
      eventDate: new Date().toISOString(),
      eventTime: '10:00 AM',
      noShowRate: '5%',
      dropOffRate: '2%',
    },
    {
      id: 2,
      eventName: 'Evening Yoga Class',
      eventType: 'Yoga Class',
      eventDate: new Date().toISOString(),
      eventTime: '11:00 AM',
      noShowRate: '40%',
      dropOffRate: '10%',
    },
  ],
}));

// Mock CSS Modules
vi.mock('../Participation.module.css', () => ({
  default: {
    trackingContainer: 'trackingContainer',
    trackingHeader: 'trackingHeader',
    trackingListContainer: 'trackingListContainer',
    trackingTable: 'trackingTable',
    modalOverlay: 'modalOverlay',
  },
}));

const renderWithStore = (ui, { darkMode = false } = {}) => {
  const store = configureStore({
    reducer: {
      theme: () => ({ darkMode }),
    },
  });
  return render(<Provider store={store}>{ui}</Provider>);
};

it.each([
  [5, 'increased by 5 percent', '+5%'],
  [-5, 'decreased by 5 percent', '-5%'],
  [0, 'unchanged', '0%'],
  [null, 'trend unavailable', 'N/A'],
  [undefined, 'trend unavailable', 'N/A'],
  [Infinity, 'trend unavailable', 'N/A'],
])('displays the trend for %s', (value, description, displayValue) => {
  render(<TrendIndicator value={value} metricLabel="No-show rate" />);
  expect(
    screen.getByLabelText(`No-show rate ${description} compared with Last week`),
  ).toHaveTextContent(displayValue);
});

describe('DropOffTracking', () => {
  it('shows semantic trend direction indicators for rate changes', () => {
    renderWithStore(<DropOffTracking />);

    expect(
      screen.getByLabelText(/drop-off rate increased by 5 percent compared with last week/i),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(/no-show rate decreased by 5 percent compared with last week/i),
    ).toBeInTheDocument();
  });

  it('renders the section title', () => {
    renderWithStore(<DropOffTracking />);
    expect(screen.getByText(/Drop-off and no-show rate tracking/i)).toBeInTheDocument();
  });

  it('defaults to mock owned events and can show all events', () => {
    renderWithStore(<DropOffTracking />);

    const scope = screen.getByRole('combobox', { name: 'Filter by event' });
    expect(scope).toHaveValue('My Event');
    expect(screen.getByRole('cell', { name: 'Evening Yoga Class' })).toBeInTheDocument();
    expect(screen.queryByRole('cell', { name: 'Yoga Class' })).not.toBeInTheDocument();

    fireEvent.change(scope, { target: { value: 'All Events' } });
    expect(screen.getByRole('cell', { name: 'Yoga Class' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Evening Yoga Class' })).toBeInTheDocument();
  });

  it.each([false, true])('styles labeled Get List buttons with dark mode set to %s', darkMode => {
    renderWithStore(<DropOffTracking />, { darkMode });
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter by event' }), {
      target: { value: 'All Events' },
    });

    const buttons = [
      screen.getByRole('button', { name: 'Get no-show list for Yoga Class' }),
      screen.getByRole('button', { name: 'Get no-show list for Evening Yoga Class' }),
    ];

    for (const button of buttons) {
      expect(button).toHaveAttribute('aria-haspopup', 'dialog');
      expect(button).toHaveClass(getListStyles.getListBtn);
      if (darkMode) {
        expect(button).toHaveClass(getListStyles.getListDark);
      } else {
        expect(button).not.toHaveClass(getListStyles.getListDark);
      }
    }
  });

  it('opens the selected event and enables email only when attendees are selected', async () => {
    renderWithStore(<DropOffTracking />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Get no-show list for Evening Yoga Class' }),
    );
    const dialog = screen.getByRole('dialog', { name: /no-show list/i });
    expect(within(dialog).getByText('Evening Yoga Class | 11:00 AM')).toBeInTheDocument();

    const sendEmail = within(dialog).getByRole('button', { name: /send email/i });
    const selectAll = within(dialog).getByRole('checkbox', { name: /select all/i });
    const attendee = within(dialog).getByRole('checkbox', { name: /no-show person 1/i });
    expect(sendEmail).toBeDisabled();
    fireEvent.click(selectAll);
    expect(attendee).toBeChecked();
    expect(within(dialog).getByRole('checkbox', { name: /no-show person 2/i })).toBeChecked();
    expect(sendEmail).toBeEnabled();
    fireEvent.click(selectAll);
    expect(attendee).not.toBeChecked();
    expect(sendEmail).toBeDisabled();
    fireEvent.click(selectAll);
    fireEvent.click(attendee);
    expect(selectAll).not.toBeChecked();
    expect(sendEmail).toBeEnabled();
    fireEvent.click(within(dialog).getByRole('checkbox', { name: /no-show person 2/i }));
    expect(sendEmail).toBeDisabled();

    fireEvent.click(within(dialog).getByRole('button', { name: /close no-show list/i }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
  });

  it('updates selection when filtering by Event Type', () => {
    renderWithStore(<DropOffTracking />);

    const eventSelect = screen.getByRole('combobox', { name: 'Filter by event' });

    // Change filter to something that doesn't exist in our mock
    fireEvent.change(eventSelect, { target: { value: 'Dance Class' } });

    // Check that the Yoga Class row is removed from the document
    expect(screen.queryAllByRole('cell', { name: /yoga class/i })).toHaveLength(0);
  });

  it('sorts rows by rate columns in ascending then descending order', () => {
    renderWithStore(<DropOffTracking />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter by event' }), {
      target: { value: 'All Events' },
    });
    const getRates = col =>
      screen
        .getAllByRole('row')
        .slice(1)
        .map(row => within(row).getAllByRole('cell')[col].textContent);

    fireEvent.click(screen.getByText(/No-show rate/i, { selector: 'span' }));
    expect(getRates(1)).toEqual(['5%', '40%']);

    fireEvent.click(screen.getByText(/No-show rate/i, { selector: 'span' }));
    expect(getRates(1)).toEqual(['40%', '5%']);

    fireEvent.click(screen.getByText(/Drop-off rate/i, { selector: 'span' }));
    expect(getRates(2)).toEqual(['2%', '10%']);
  });
});
