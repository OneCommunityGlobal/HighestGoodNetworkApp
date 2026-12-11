import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { MemoryRouter, Route } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getEventFaqs } from '~/actions/eventFaqActions';
import Activity from '../Activity';
import styles from '../Activity.module.css';

vi.mock('~/actions/eventFaqActions', () => ({
  getEventFaqs: vi.fn(),
}));

const initialState = { theme: { darkMode: false } };
const faqResponse = {
  faqs: [
    {
      _id: 'faq-1',
      question: 'How do I join?',
      answer: 'Choose an activity and register.',
      category: 'Participation',
    },
  ],
};

const renderActivity = (props = {}) => {
  const store = createStore(() => initialState);

  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/communityportal/activity/activity-1']}>
        <Route path="/communityportal/activity/:activityid">
          <Activity {...props} />
        </Route>
      </MemoryRouter>
    </Provider>,
  );
};

describe('Activity', () => {
  beforeEach(() => {
    getEventFaqs.mockResolvedValue({ ...faqResponse, canManage: false });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('renders the activity details and highlights today in the calendar', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-10T12:00:00'));
    renderActivity();

    expect(screen.getByRole('heading', { name: 'Event Name' })).toBeInTheDocument();
    expect(screen.getByText('Event or Course / In-person or Remote')).toBeInTheDocument();
    expect(screen.getByText('San Francisco, CA 94108')).toBeInTheDocument();
    expect(screen.getByText('Monday, Sept 2')).toBeInTheDocument();
    expect(screen.getByText(/this is activity comments\./)).toBeInTheDocument();
    expect(screen.getByText('December 2026')).toBeInTheDocument();
    expect(screen.getByText('10')).toHaveClass(styles.activeDate);
  });

  it('opens the requested tab when initialTab is provided', () => {
    renderActivity({ initialTab: 'Participates' });

    expect(screen.getByText('Summer')).toBeInTheDocument();
    expect(screen.getByText('Jimmy')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Participates' })).toHaveClass(styles.active);
  });

  it('switches between participants and comments', () => {
    renderActivity();

    fireEvent.click(screen.getByRole('button', { name: 'Participates' }));
    expect(screen.getByText('Summer')).toBeInTheDocument();
    expect(screen.getByText('Jimmy')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Comments' }));
    expect(screen.getAllByText(/this is activity comments\./)).toHaveLength(3);
    expect(screen.getByText('Summer -')).toBeInTheDocument();
    expect(screen.getByText('Jason -')).toBeInTheDocument();
  });

  it('loads FAQs and expands an answer from the FAQs tab', async () => {
    renderActivity();

    fireEvent.click(screen.getByRole('button', { name: 'FAQs' }));
    await waitFor(() => expect(getEventFaqs).toHaveBeenCalledWith('activity-1'));
    const question = await screen.findByRole('button', { name: 'How do I join?' });

    expect(screen.getByText('Participation')).toBeInTheDocument();

    fireEvent.click(question);
    expect(screen.getByText('Choose an activity and register.')).toBeInTheDocument();
  });

  it('updates the selected tab when the initialTab prop changes', async () => {
    const { rerender } = renderActivity();

    rerender(
      <Provider store={createStore(() => initialState)}>
        <MemoryRouter initialEntries={['/communityportal/activity/activity-1']}>
          <Route path="/communityportal/activity/:activityid">
            <Activity initialTab="Participates" />
          </Route>
        </MemoryRouter>
      </Provider>,
    );

    await screen.findByText('Summer');
    expect(screen.getByRole('button', { name: 'Participates' })).toHaveClass(styles.active);
  });
});
