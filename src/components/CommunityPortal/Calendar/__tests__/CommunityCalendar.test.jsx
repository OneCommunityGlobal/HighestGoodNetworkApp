import { Component } from 'react';
import PropTypes from 'prop-types';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import axios from 'axios';
import CommunityCalendar from '../CommunityCalendar';
import styles from '../CommunityCalendar.module.css';

const mockStore = configureMockStore([]);
const events = [
  {
    id: 'planning-session',
    title: 'Planning session',
    type: 'Meeting',
    location: 'Virtual',
    startTime: new Date(2026, 10, 13, 14).toISOString(),
    endTime: new Date(2026, 10, 13, 15).toISOString(),
    status: 'New',
    description: 'Plan the community launch.',
  },
  {
    id: 'workshop-session',
    title: 'Workshop session',
    type: 'Workshop',
    location: 'In person',
    startTime: new Date(2026, 10, 13, 16).toISOString(),
    endTime: new Date(2026, 10, 13, 17).toISOString(),
    status: 'New',
    description: 'Practice a different activity.',
  },
];

class RenderBoundary extends Component {
  static propTypes = { children: PropTypes.node.isRequired };

  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    const { error } = this.state;
    const { children } = this.props;
    return error ? <div role="alert">{error.message}</div> : children;
  }
}

const renderCalendar = darkMode =>
  render(
    <RenderBoundary>
      <Provider store={mockStore({ theme: { darkMode } })}>
        <CommunityCalendar />
      </Provider>
    </RenderBoundary>,
  );

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 13, 12));
  axios.get.mockResolvedValue({ data: { events } });
});

afterEach(() => {
  vi.useRealTimers();
});

describe.each([false, true])('Community Calendar details (dark mode: %s)', darkMode => {
  test.each(['activity summary', 'selected-day card'])(
    'opens the matching event from the %s and renders its metadata',
    async entryPoint => {
      renderCalendar(darkMode);
      await screen.findByRole('heading', { name: 'Community Calendar', level: 1 });
      let trigger;
      if (entryPoint === 'activity summary') {
        trigger = screen.getByRole('button', { name: 'View details for Planning session' });
      } else {
        const card = screen
          .getAllByRole('article')
          .find(article =>
            within(article).queryByRole('heading', { name: 'Planning session', level: 3 }),
          );
        trigger = within(card).getByRole('button', { name: 'View details', exact: true });
      }
      fireEvent.click(trigger);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      const dialog = screen.getByRole('dialog');
      expect(within(dialog).getByRole('heading', { name: 'Planning session' })).toBeInTheDocument();
      expect(dialog).toHaveTextContent('Meeting');
      expect(dialog).toHaveTextContent('Virtual');
      expect(dialog).toHaveTextContent('Plan the community launch.');
      expect(dialog).not.toHaveTextContent('Practice a different activity.');
      for (const label of ['Type:', 'Location:', 'Date:', 'Time:']) {
        expect(within(dialog).getByText(label)).toBeInTheDocument();
      }
      fireEvent.click(within(dialog).getByRole('button', { name: 'Close modal' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    },
  );

  test('opens a different event after closing the first details dialog', async () => {
    renderCalendar(darkMode);
    await screen.findByRole('button', { name: 'View details for Planning session' });
    fireEvent.click(screen.getByRole('button', { name: 'View details for Planning session' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Close modal' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'View details for Workshop session' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Workshop session' })).toBeInTheDocument();
    expect(dialog).toHaveTextContent('In person');
    expect(dialog).toHaveTextContent('Practice a different activity.');
    expect(dialog).not.toHaveTextContent('Plan the community launch.');
  });
});

describe.each([false, true])('Holiday navigation (dark mode: %s)', darkMode => {
  test('keeps selected holidays while navigating between years without duplicates', async () => {
    vi.setSystemTime(new Date(2026, 11, 25, 12));
    renderCalendar(darkMode);
    await screen.findByRole('heading', { name: 'Community Calendar', level: 1 });
    expect(screen.getAllByText('1 event scheduled')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: '›', exact: true }));
    expect(screen.getByRole('button', { name: 'January 2027' })).toBeInTheDocument();
    const newYear = screen.getByRole('button', { name: /^🎉 New Year's Day$/ });
    expect(newYear).toHaveClass(styles.statusHoliday);
    expect(
      screen.getByRole('button', { name: /^🎉 Martin Luther King Jr. Day$/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /December 25, 2026/ })).toBeInTheDocument();
    expect(screen.getAllByText('1 event scheduled')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'View details for Christmas Day' }));
    let dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('All Day')).toBeInTheDocument();
    expect(dialog).toHaveTextContent(new Date(2026, 11, 25).toLocaleDateString());
    expect(
      within(dialog).queryByRole('button', { name: /Register|Event Ended/ }),
    ).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close modal' }));

    fireEvent.click(screen.getByRole('button', { name: '‹', exact: true }));
    expect(screen.getByRole('button', { name: 'December 2026' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^🎉 Christmas Day$/ })).toHaveLength(1);
    expect(screen.getAllByText('1 event scheduled')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: '›', exact: true }));
    fireEvent.click(screen.getByRole('button', { name: /^🎉 New Year's Day$/ }));
    dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(new Date(2027, 0, 1).toLocaleDateString());
    expect(within(dialog).getByText('All Day')).toBeInTheDocument();
    expect(
      within(dialog).queryByRole('button', { name: /Register|Event Ended/ }),
    ).not.toBeInTheDocument();
    if (darkMode) expect(dialog).toHaveClass(styles.eventModalDark);
    else expect(dialog).not.toHaveClass(styles.eventModalDark);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close modal' }));

    fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'Meeting' } });
    expect(screen.getByRole('button', { name: /^🎉 New Year's Day$/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '‹', exact: true }));
    expect(screen.getByRole('heading', { name: /January 1, 2027/ })).toBeInTheDocument();
    expect(screen.getAllByText('1 event scheduled')).toHaveLength(2);
    expect(
      screen.getByRole('button', { name: "View details for New Year's Day" }),
    ).toBeInTheDocument();
  });
});
