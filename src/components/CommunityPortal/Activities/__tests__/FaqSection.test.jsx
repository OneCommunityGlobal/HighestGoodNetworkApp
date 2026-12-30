import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { getEventFaqs } from '~/actions/eventFaqActions';
import FaqSection from '../FaqSection';
import styles from '../FaqSection.module.css';

vi.mock('~/actions/eventFaqActions', () => ({
  getEventFaqs: vi.fn(),
  getEventFaqErrorMessage: (err, fallback) => err?.message || fallback,
}));

const EVENT_FAQS = [
  {
    _id: 'f1',
    question: 'What is One Community?',
    answer: 'A global nonprofit organization.',
    category: 'General',
  },
  {
    _id: 'f2',
    question: 'Where is One Community located?',
    answer: 'A virtual and physical initiative.',
    category: 'Other',
  },
  {
    _id: 'f3',
    question: 'What kind of events does One Community organize?',
    answer: 'Workshops and webinars.',
    category: 'Events',
  },
];

const mockStore = configureMockStore([]);
const mockWriteText = vi.fn();

const renderFaqSection = (darkMode = false) => {
  const store = mockStore({ theme: { darkMode } });
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/communityportal/activities/event-1/faq']}>
        <Route path="/communityportal/activities/:activityid/faq">
          <FaqSection />
        </Route>
      </MemoryRouter>
    </Provider>,
  );
};

beforeAll(() => {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: mockWriteText },
  });
});

beforeEach(() => {
  mockWriteText.mockReset();
  mockWriteText.mockResolvedValue(undefined);
  getEventFaqs.mockReset();
  getEventFaqs.mockResolvedValue({ canManage: false, faqs: EVENT_FAQS });
});

describe('FaqSection', () => {
  it('only applies the dark container class when dark mode is enabled', () => {
    const { unmount } = renderFaqSection();
    expect(screen.getByTestId('faq-section')).not.toHaveClass(styles.faqContainerDark);

    unmount();
    renderFaqSection(true);
    expect(screen.getByTestId('faq-section')).toHaveClass(styles.faqContainerDark);
  });

  it("loads the selected event's FAQs, read-only", async () => {
    renderFaqSection();
    expect(await screen.findByText('What is One Community?')).toBeInTheDocument();
    expect(getEventFaqs).toHaveBeenCalledWith('event-1');
    expect(screen.queryByRole('button', { name: /add faq|edit|delete/i })).not.toBeInTheDocument();
  });

  it('shows an empty state instead of sample questions when the event has no FAQs', async () => {
    getEventFaqs.mockResolvedValueOnce({ canManage: false, faqs: [] });
    renderFaqSection();
    expect(
      await screen.findByText('No FAQs have been added for this event yet.'),
    ).toBeInTheDocument();
  });

  it('expands and collapses an answer in dark mode', async () => {
    renderFaqSection(true);
    const question = await screen.findByRole('button', { name: /what is one community/i });

    expect(question).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(question);

    expect(question).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/global nonprofit organization/i)).toBeInTheDocument();

    fireEvent.click(question);
    expect(question).toHaveAttribute('aria-expanded', 'false');
  });

  it('filters FAQs by search text and category', async () => {
    renderFaqSection();
    await screen.findByText('What is One Community?');

    fireEvent.change(screen.getByPlaceholderText(/search faqs/i), {
      target: { value: 'virtual and physical' },
    });
    expect(screen.getByText('Where is One Community located?')).toBeInTheDocument();
    expect(screen.queryByText('What is One Community?')).not.toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/search faqs/i), {
      target: { value: '' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Events' }));
    expect(
      screen.getByText('What kind of events does One Community organize?'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Where is One Community located?')).not.toBeInTheDocument();
  });

  it('copies the contact email and confirms the action', async () => {
    renderFaqSection();

    fireEvent.click(screen.getByRole('button', { name: /contact us/i }));

    expect(mockWriteText).toHaveBeenCalledWith('onecommunityglobal@gmail.com');
    expect(await screen.findByText('Copied!')).toBeInTheDocument();
  });
});
