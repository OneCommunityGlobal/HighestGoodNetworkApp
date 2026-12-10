import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from 'redux-mock-store';
import thunk from 'redux-thunk';
import { MemoryRouter, Route } from 'react-router-dom';
import { vi } from 'vitest';
import FeedbackActivityEntry from './FeedbackActivityEntry';
import styles from './FeedbackActivityModal.module.css';

vi.mock('../../actions/communityPortal/eventFeedback', () => ({
  addEventFeedback: vi.fn(payload => ({ type: 'SAVE_EVENT_FEEDBACK', payload })),
  getEventFeedback: vi.fn(() => () =>
    Promise.resolve({ rating: 5, comments: 'Already saved for this event.' }),
  ),
}));

const mockStore = configureStore([thunk]);

describe('FeedbackActivityEntry', () => {
  it('loads feedback for the selected ObjectId event before opening the modal', async () => {
    const store = mockStore({
      auth: {
        user: { firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com' },
      },
      userProfile: {},
    });

    render(
      <Provider store={store}>
        <MemoryRouter
          initialEntries={['/communityportal/activity/507f1f77bcf86cd799439011/feedback']}
        >
          <Route path="/communityportal/activity/:activityId/feedback">
            <FeedbackActivityEntry />
          </Route>
        </MemoryRouter>
      </Provider>,
    );

    await vi.waitFor(() =>
      expect(screen.getByRole('button', { name: 'Open Feedback' })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Open Feedback' }));

    expect(screen.getByPlaceholderText('The event was...')).toHaveValue(
      'Already saved for this event.',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open Feedback' }));

    expect(screen.getByLabelText('Rate 5 stars')).toHaveClass(styles.starFilled);
  });
});
