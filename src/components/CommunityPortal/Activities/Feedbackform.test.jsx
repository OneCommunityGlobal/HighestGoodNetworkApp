import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from 'redux-mock-store';
import { MemoryRouter, Route } from 'react-router-dom';
import { vi } from 'vitest';
import thunk from 'redux-thunk';
import axios from 'axios';
import Feedbackform from './Feedbackform';
import { addEventFeedback, getEventFeedback } from '../../../actions/communityPortal/eventFeedback';
import styles from './Feedbackform.module.css';

vi.mock('../../../actions/communityPortal/eventFeedback', () => ({
  addEventFeedback: vi.fn(payload => ({ type: 'SAVE_EVENT_FEEDBACK', payload })),
  getEventFeedback: vi.fn(() => () => Promise.resolve(null)),
}));
vi.mock('axios');

const mockStore = configureStore([thunk]);

const renderForm = ({ darkMode = false, savedFeedback = null } = {}) => {
  getEventFeedback.mockReturnValue(() => Promise.resolve(savedFeedback));
  axios.get.mockResolvedValue({
    data: {
      _id: '507f1f77bcf86cd799439011',
      title: 'P3-FB-01 Manual Event A',
      date: '2026-12-01T12:00:00.000Z',
    },
  });
  const store = mockStore({ theme: { darkMode }, communityEvents: { events: [] } });
  render(
    <Provider store={store}>
      <MemoryRouter
        initialEntries={[
          '/communityportal/activities/Feedbackform/507f1f77bcf86cd799439011/ada%40example.com',
        ]}
      >
        <Route path="/communityportal/activities/Feedbackform/:eventId/:email">
          <Feedbackform />
        </Route>
      </MemoryRouter>
    </Provider>,
  );
};

describe('Feedbackform', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([4, 5])('sends a blank-comment %i-star submission', rating => {
    renderForm();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ada Lovelace' } });
    fireEvent.click(screen.getByLabelText(`${rating} star${rating > 1 ? 's' : ''}`));
    fireEvent.click(screen.getByText('Submit Feedback'));

    expect(addEventFeedback).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: '507f1f77bcf86cd799439011',
        rating,
        comments: '',
      }),
    );
  });

  it('visually marks the selected stars in dark mode', () => {
    renderForm({ darkMode: true });

    fireEvent.click(screen.getByLabelText('4 stars'));

    expect(screen.getByLabelText('3 stars')).toHaveClass(styles.selected);
    expect(screen.getByLabelText('4 stars')).toHaveClass(styles.selected);
    expect(screen.getByLabelText('5 stars')).not.toHaveClass(styles.selected);
  });

  it('loads the selected event context when the form is opened directly', async () => {
    renderForm();

    expect(await screen.findByText('P3-FB-01 Manual Event A')).toBeInTheDocument();
    expect(screen.getByText(/December 1, 2026/)).toBeInTheDocument();
  });

  it('restores a saved rating in the alternate email form', async () => {
    renderForm({ darkMode: true, savedFeedback: { rating: 4, comments: 'Saved feedback' } });

    await waitFor(() =>
      expect(screen.getByLabelText('4 stars')).toHaveAttribute('aria-checked', 'true'),
    );
    expect(screen.getByLabelText('4 stars')).toHaveClass(styles.selected);
    expect(screen.getByLabelText('5 stars')).not.toHaveClass(styles.selected);
  });

  it.each([1, 2, 3])('does not send a blank-comment %i-star submission', rating => {
    renderForm();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ada Lovelace' } });
    fireEvent.click(screen.getByLabelText(`${rating} star${rating > 1 ? 's' : ''}`));
    fireEvent.click(screen.getByText('Submit Feedback'));

    expect(screen.getByText('Comments are required for ratings of 1–3 stars.')).toBeInTheDocument();
    expect(addEventFeedback).not.toHaveBeenCalled();
  });
});
