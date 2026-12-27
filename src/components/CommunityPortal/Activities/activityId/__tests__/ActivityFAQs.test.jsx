import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { act } from 'react';
import { MemoryRouter, Route, Router } from 'react-router-dom';
import { createMemoryHistory } from 'history';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'react-toastify';
import {
  getEventFaqs,
  createEventFaq,
  updateEventFaq,
  deleteEventFaq,
} from '~/actions/eventFaqActions';
import ActivityFAQs from '../ActivityFAQs';
import styles from '../ActivityFAQs.module.css';

vi.mock('~/actions/eventFaqActions', () => ({
  getEventFaqs: vi.fn(),
  createEventFaq: vi.fn(),
  updateEventFaq: vi.fn(),
  deleteEventFaq: vi.fn(),
  getEventFaqErrorMessage: (err, fallback) =>
    err?.response?.data?.error || err?.message || fallback,
}));

vi.mock('react-toastify', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

const mockWriteText = vi.fn();

const renderActivityFAQs = () =>
  render(
    <MemoryRouter initialEntries={['/communityportal/activity/activity-1/faq']}>
      <Route path="/communityportal/activity/:activityid/faq">
        <ActivityFAQs />
      </Route>
    </MemoryRouter>,
  );

beforeAll(() => {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: mockWriteText },
  });
});

beforeEach(() => {
  vi.clearAllMocks();
  mockWriteText.mockReset();
  mockWriteText.mockResolvedValue(undefined);
  getEventFaqs.mockResolvedValue({
    canManage: false,
    faqs: [
      {
        _id: 'faq-1',
        question: 'How do I join?',
        answer: 'Choose an activity and register.',
        category: 'Participation',
      },
    ],
  });
});

describe('ActivityFAQs event scoping', () => {
  it('loads FAQs for the event in the URL only', async () => {
    renderActivityFAQs();
    expect(await screen.findByText('How do I join?')).toBeInTheDocument();
    expect(getEventFaqs).toHaveBeenCalledWith('activity-1');
  });

  it('is read-only for participants', async () => {
    renderActivityFAQs();
    await screen.findByText('How do I join?');
    expect(screen.queryByRole('button', { name: 'Add FAQ' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /edit faq/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /delete faq/i })).not.toBeInTheDocument();
  });

  it('shows an empty state when the event has no FAQs', async () => {
    getEventFaqs.mockResolvedValueOnce({ canManage: false, faqs: [] });
    renderActivityFAQs();
    expect(await screen.findByText('No FAQs available for this event.')).toBeInTheDocument();
  });

  it('lets the organizer add, edit and delete FAQs for their event', async () => {
    getEventFaqs.mockResolvedValueOnce({
      canManage: true,
      faqs: [
        { _id: 'faq-1', question: 'How do I join?', answer: 'Register.', category: 'General' },
      ],
    });
    createEventFaq.mockResolvedValueOnce({
      _id: 'faq-2',
      question: 'Parking?',
      answer: 'Lot B',
      category: 'General',
    });
    updateEventFaq.mockResolvedValueOnce({
      _id: 'faq-1',
      question: 'How do I join?',
      answer: 'Register online.',
      category: 'General',
    });
    deleteEventFaq.mockResolvedValueOnce({ message: 'FAQ deleted' });
    renderActivityFAQs();

    fireEvent.click(await screen.findByRole('button', { name: 'Add FAQ' }));
    fireEvent.change(screen.getByLabelText('Question'), { target: { value: 'Parking?' } });
    fireEvent.change(screen.getByLabelText('Answer'), { target: { value: 'Lot B' } });
    fireEvent.submit(screen.getByRole('form', { name: 'Event FAQ form' }));
    await waitFor(() =>
      expect(createEventFaq).toHaveBeenCalledWith('activity-1', {
        question: 'Parking?',
        answer: 'Lot B',
        category: 'General',
      }),
    );
    expect(await screen.findByText('Parking?')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Edit FAQ: How do I join?' }));
    fireEvent.change(screen.getByLabelText('Answer'), { target: { value: 'Register online.' } });
    fireEvent.submit(screen.getByRole('form', { name: 'Event FAQ form' }));
    await waitFor(() =>
      expect(updateEventFaq).toHaveBeenCalledWith('activity-1', 'faq-1', {
        question: 'How do I join?',
        answer: 'Register online.',
        category: 'General',
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Delete FAQ: Parking?' }));
    await waitFor(() => expect(deleteEventFaq).toHaveBeenCalledWith('activity-1', 'faq-2'));
    await waitFor(() => expect(screen.queryByText('Parking?')).not.toBeInTheDocument());
  });

  it('ignores a save response for an event that is no longer open', async () => {
    getEventFaqs.mockImplementation(eventId =>
      Promise.resolve({
        canManage: true,
        faqs:
          eventId === 'event-b'
            ? [{ _id: 'faq-b', question: 'Event B question', answer: 'B', category: 'General' }]
            : [],
      }),
    );
    let resolveCreate;
    createEventFaq.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          resolveCreate = resolve;
        }),
    );
    const history = createMemoryHistory({
      initialEntries: ['/communityportal/activity/event-a/faq'],
    });
    render(
      <Router history={history}>
        <Route path="/communityportal/activity/:activityid/faq">
          <ActivityFAQs />
        </Route>
      </Router>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Add FAQ' }));
    fireEvent.change(screen.getByLabelText('Question'), { target: { value: 'Event A question' } });
    fireEvent.change(screen.getByLabelText('Answer'), { target: { value: 'A' } });
    fireEvent.submit(screen.getByRole('form', { name: 'Event FAQ form' }));
    await waitFor(() => expect(createEventFaq).toHaveBeenCalledWith('event-a', expect.any(Object)));

    act(() => {
      history.push('/communityportal/activity/event-b/faq');
    });
    expect(await screen.findByText('Event B question')).toBeInTheDocument();

    await act(async () => {
      resolveCreate({
        _id: 'faq-a',
        question: 'Event A question',
        answer: 'A',
        category: 'General',
      });
    });

    expect(screen.queryByText('Event A question')).not.toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalledWith('FAQ added.');
    expect(screen.getByRole('button', { name: 'Add FAQ' })).not.toBeDisabled();
  });

  it('shows the server error when a save is refused', async () => {
    getEventFaqs.mockResolvedValueOnce({ canManage: true, faqs: [] });
    createEventFaq.mockRejectedValueOnce({
      response: { status: 403, data: { error: 'You can only manage events you organize' } },
    });
    renderActivityFAQs();
    fireEvent.click(await screen.findByRole('button', { name: 'Add FAQ' }));
    fireEvent.change(screen.getByLabelText('Question'), { target: { value: 'Q' } });
    fireEvent.change(screen.getByLabelText('Answer'), { target: { value: 'A' } });
    fireEvent.submit(screen.getByRole('form', { name: 'Event FAQ form' }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('You can only manage events you organize'),
    );
  });
});

describe('ActivityFAQs', () => {
  it('copies the code-provided contact email and shows a success toast', async () => {
    renderActivityFAQs();

    const contactButton = await screen.findByRole('button', { name: 'contact' });
    expect(contactButton.tagName).toBe('BUTTON');
    expect(contactButton).toHaveClass(styles.footerLink);

    fireEvent.click(contactButton);

    expect(mockWriteText).toHaveBeenCalledWith('onecommunityglobal@gmail.com');
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Email copied!'));
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('shows an error toast when copying fails', async () => {
    mockWriteText.mockRejectedValueOnce(new Error('Clipboard unavailable'));
    renderActivityFAQs();

    fireEvent.click(await screen.findByRole('button', { name: 'contact' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Failed to copy email.'));
    expect(toast.success).not.toHaveBeenCalled();
  });
});
